// Unit tests for the Gemini retry / fallback rules. No network.
//   npx deno@2 test supabase/functions/analyze-scan/gemini.test.ts
import { assert, assertEquals, assertRejects, assertStringIncludes } from 'jsr:@std/assert@1';
import { callGemini, RETRY_DELAY_MS } from './gemini.ts';

const KEY = 'AIzaTEST_SECRET_KEY_123';
const OK_BODY = {
  candidates: [{ content: { parts: [{ text: JSON.stringify({ matches_category: true, product_type: 'smartphone', brand: 'Apple', name: 'iPhone 13', model: '', confidence: 0.9 }) }] } }],
};

type Reply = { status: number; body?: unknown; takesMs?: number } | 'hang';

/** Fake fetch that returns the scripted replies in order and records calls. */
function harness(replies: Reply[], budgetMs = 25_000) {
  let clock = 0;
  const calls: { body: Record<string, unknown> }[] = [];
  const sleeps: number[] = [];
  const fakeFetch = ((_url: string, init: RequestInit) => {
    calls.push({ body: JSON.parse(String(init.body)) });
    const r = replies.shift() ?? { status: 200, body: OK_BODY };
    if (r === 'hang') {
      return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
    }
    clock += r.takesMs ?? 0; // simulated time spent waiting for this response
    const text = typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? {});
    return Promise.resolve(new Response(text, { status: r.status }));
  }) as typeof fetch;
  return {
    calls,
    sleeps,
    deps: { fetch: fakeFetch, sleep: async (ms: number) => { sleeps.push(ms); clock += ms; }, now: () => clock, budgetMs },
  };
}

const call = (h: ReturnType<typeof harness>) => callGemini(KEY, 'gemini-3.5-flash-lite', [{ text: 'x' }], h.deps);

for (const status of [429, 500, 503]) {
  Deno.test(`${status} once → one retry after ~1 s → success`, async () => {
    const h = harness([{ status, body: 'busy' }]);
    const r = await call(h);
    assertEquals(h.calls.length, 2);
    assertEquals(h.sleeps, [RETRY_DELAY_MS]);
    assertEquals(r.retries, 1);
    assertEquals(r.json.name, 'iPhone 13');
  });
}

Deno.test('503 twice → exactly one retry, then fails (caller falls back)', async () => {
  const h = harness([{ status: 503 }, { status: 503 }]);
  await assertRejects(() => call(h), Error, 'gemini_http_503');
  assertEquals(h.calls.length, 2);
  assertEquals(h.sleeps.length, 1);
});

Deno.test('mixed transient errors still get only one retry', async () => {
  const h = harness([{ status: 429 }, { status: 500 }]);
  await assertRejects(() => call(h), Error, 'gemini_http_500');
  assertEquals(h.calls.length, 2);
});

const nonRetryable: [string, Reply][] = [
  ['invalid API key (400)', { status: 400, body: { error: { message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } } }],
  ['permission denied (403)', { status: 403, body: { error: { message: 'Permission denied' } } }],
  ['unknown model (404)', { status: 404, body: { error: { message: 'models/x is not found' } } }],
  ['unauthorized (401)', { status: 401 }],
  ['bad gateway (502)', { status: 502 }],
];
for (const [label, reply] of nonRetryable) {
  Deno.test(`${label} → no retry, fails at once`, async () => {
    const h = harness([reply]);
    await assertRejects(() => call(h));
    assertEquals(h.calls.length, 1);
    assertEquals(h.sleeps.length, 0);
  });
}

Deno.test('rejected JSON field (400) → next format, not counted as a retry', async () => {
  const h = harness([{ status: 400, body: 'Invalid JSON payload received. Unknown name "responseFormat"' }]);
  const r = await call(h);
  assertEquals(h.calls.length, 2);
  assertEquals(r.format, 'responseJsonSchema');
  assertEquals(r.retries, 0);
  assert('responseFormat' in (h.calls[0].body.generationConfig as object));
  assert('responseJsonSchema' in (h.calls[1].body.generationConfig as object));
});

Deno.test('format fallback + a transient error still use at most one retry', async () => {
  const h = harness([{ status: 400, body: 'Unknown name "responseFormat"' }, { status: 503 }, { status: 503 }]);
  await assertRejects(() => call(h), Error, 'gemini_http_503');
  assertEquals(h.calls.length, 3);
  assertEquals(h.sleeps.length, 1);
});

Deno.test('no retry when the remaining budget is too small', async () => {
  // The first attempt takes 23.5 s, leaving 1.5 s: < 1 s delay + 2 s minimum attempt.
  const h = harness([{ status: 503, takesMs: 23_500 }], 25_000);
  await assertRejects(() => call(h), Error, 'gemini_http_503');
  assertEquals(h.calls.length, 1);
  assertEquals(h.sleeps.length, 0);
});

Deno.test('a hanging request is aborted at the overall budget', async () => {
  const h = harness(['hang'], 50); // real 50 ms budget for this test
  const started = Date.now();
  await assertRejects(() => callGemini(KEY, 'm', [], { ...h.deps, now: () => Date.now() }), Error, 'gemini_timeout');
  assert(Date.now() - started < 2_000);
  assertEquals(h.calls.length, 1);
});

Deno.test('the API key is scrubbed from errors, even if echoed back', async () => {
  const h = harness([{ status: 400, body: `API key not valid: ${KEY}` }]);
  const err = await assertRejects(() => call(h));
  assert(!String((err as Error).message).includes(KEY));
  assertStringIncludes((err as Error).message, '[redacted]');
});

Deno.test('the key is sent only in the x-goog-api-key header, never in the URL or body', async () => {
  let seen: { url: string; headers: Headers; body: string } | undefined;
  const fakeFetch = ((url: string, init: RequestInit) => {
    seen = { url, headers: new Headers(init.headers), body: String(init.body) };
    return Promise.resolve(new Response(JSON.stringify(OK_BODY), { status: 200 }));
  }) as typeof fetch;
  await callGemini(KEY, 'm', [{ text: 'x' }], { fetch: fakeFetch });
  assertEquals(seen!.headers.get('x-goog-api-key'), KEY);
  assert(!seen!.url.includes(KEY));
  assert(!seen!.body.includes(KEY));
});

Deno.test('invalid JSON from the model → clean error (caller falls back)', async () => {
  const h = harness([{ status: 200, body: { candidates: [{ content: { parts: [{ text: 'not json' }] } }] } }]);
  await assertRejects(() => call(h), Error, 'gemini_bad_json');
  assertEquals(h.sleeps.length, 0);
});

Deno.test('retry still happens when enough budget is left after a slow first attempt', async () => {
  const h = harness([{ status: 503, takesMs: 20_000 }]); // 5 s left ≥ 1 s + 2 s
  const r = await call(h);
  assertEquals(r.retries, 1);
  assertEquals(h.calls.length, 2);
});
