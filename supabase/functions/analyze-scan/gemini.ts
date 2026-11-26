// Gemini call for analyze-scan (action "recognize"). Its own module, so the
// exact deployed request code can also be run by local tests.
//
// Endpoint: POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
// Auth:     x-goog-api-key header (key from the function's secrets only)
// Images:   parts[].inlineData { mimeType, data(base64) }
// JSON:     documented REST form generationConfig.responseFormat.text.{mimeType, schema};
//           if a model/API version rejects that *field* (HTTP 400), fall back to
//           responseMimeType + responseJsonSchema, then plain JSON mode.
// Retry:    exactly ONE retry, ~1 s later, for transient HTTP 429 / 500 / 503,
//           and only if it still fits the 25 s overall budget. Nothing else is
//           retried (bad key, bad model, bad request, 4xx…): those fail at once
//           and the caller falls back to the user's description.
// Secrets:  the API key is never logged; it's scrubbed from every error text.

export const GEMINI_TIMEOUT_MS = 25_000; // overall budget for all attempts
export const RETRY_DELAY_MS = 1_000;
export const RETRYABLE_STATUS = new Set([429, 500, 503]);
/** A retry is only worth it with at least this much budget left after the delay. */
const MIN_ATTEMPT_MS = 2_000;

export const RECOGNITION_SCHEMA = {
  type: 'object',
  properties: {
    matches_category: { type: 'boolean', description: 'Does the photo plausibly show an item of the chosen category?' },
    product_type: { type: 'string', description: 'Generic type, e.g. smartphone, laptop, motorcycle, car, watch.' },
    brand: { type: 'string', description: 'Brand, or empty if unknown.' },
    name: { type: 'string', description: 'Common product name, e.g. "iPhone 13" or "Honda Vario 125". Empty if unknown.' },
    model: { type: 'string', description: 'Model or variant if identifiable, else empty.' },
    year: { type: 'string', description: 'Approximate model year if identifiable, else empty.' },
    storage: { type: 'string', description: 'Storage capacity if visible (e.g. "128 GB"), else empty.' },
    color: { type: 'string', description: 'Main colour, else empty.' },
    visible_condition: { type: 'string', description: 'One short sentence on visible wear or damage only. Empty if none visible.' },
    confidence: { type: 'number', description: 'Confidence in the identification, 0 to 1.' },
  },
  required: ['matches_category', 'product_type', 'brand', 'name', 'model', 'confidence'],
};

export type JsonFormat = 'responseFormat' | 'responseJsonSchema' | 'jsonMode';

const FORMATS: [JsonFormat, Record<string, unknown>][] = [
  ['responseFormat', { temperature: 0.2, responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: RECOGNITION_SCHEMA } } }],
  ['responseJsonSchema', { temperature: 0.2, responseMimeType: 'application/json', responseJsonSchema: RECOGNITION_SCHEMA }],
  ['jsonMode', { temperature: 0.2, responseMimeType: 'application/json' }],
];

/** A 400 that rejects a request *field* (so another JSON form may work). */
const FIELD_REJECTED = /unknown name|invalid json payload|cannot find field|response_?format|response_?json_?schema|response_?mime_?type|schema/i;

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export interface GeminiResult {
  json: Record<string, unknown>;
  /** Which JSON request form the API accepted (diagnostics). */
  format: JsonFormat;
  /** HTTP 400 messages from rejected forms, if any (diagnostics). */
  rejected: string[];
  /** 0 or 1: transient retries used. */
  retries: number;
}

/** Injectable for tests; production uses the real fetch / timers / clock. */
export interface GeminiDeps {
  fetch: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  budgetMs: number;
}

const defaultDeps: GeminiDeps = {
  fetch: (...args) => fetch(...args),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
  budgetMs: GEMINI_TIMEOUT_MS,
};

export async function callGemini(
  apiKey: string,
  model: string,
  parts: unknown[],
  deps: Partial<GeminiDeps> = {},
): Promise<GeminiResult> {
  const d = { ...defaultDeps, ...deps };
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const deadline = d.now() + d.budgetMs;
  const scrub = (s: string) => (apiKey ? s.split(apiKey).join('[redacted]') : s);
  const fail = (msg: string) => new Error(scrub(msg));
  const rejected: string[] = [];
  let retries = 0;

  for (let f = 0; f < FORMATS.length; ) {
    const [format, generationConfig] = FORMATS[f];
    const remaining = deadline - d.now();
    if (remaining <= 0) throw fail('gemini_timeout: overall budget used up');

    // One attempt, aborted when the overall budget runs out.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    let res: Response;
    try {
      res = await d.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig }),
        signal: controller.signal,
      });
    } catch (e) {
      throw fail(controller.signal.aborted ? 'gemini_timeout: no response within the budget' : `gemini_network: ${String(e)}`);
    } finally {
      clearTimeout(timer);
    }

    // Transient: retry once (same form), if the budget allows.
    if (RETRYABLE_STATUS.has(res.status)) {
      const body = (await res.text()).slice(0, 300);
      const canRetry = retries === 0 && deadline - d.now() >= RETRY_DELAY_MS + MIN_ATTEMPT_MS;
      if (!canRetry) throw fail(`gemini_http_${res.status}: ${body}`);
      retries = 1;
      await d.sleep(RETRY_DELAY_MS);
      continue; // same format again
    }

    if (res.status === 400) {
      const message = await res.text();
      if (FIELD_REJECTED.test(message)) {
        rejected.push(scrub(`${format}: ${message.slice(0, 200)}`));
        f++; // next documented JSON form
        continue;
      }
      throw fail(`gemini_http_400: ${message.slice(0, 300)}`); // bad key / image / request
    }
    if (!res.ok) throw fail(`gemini_http_${res.status}: ${(await res.text()).slice(0, 300)}`); // 401/403/404/…

    const data = await res.json();
    // Skip thought-summary parts if a model returns them.
    const text = (data?.candidates?.[0]?.content?.parts ?? [])
      .filter((p: { thought?: boolean }) => p.thought !== true)
      .map((p: { text?: string }) => p.text ?? '')
      .join('');
    if (!text) throw fail(`gemini_empty: ${data?.promptFeedback?.blockReason ?? data?.candidates?.[0]?.finishReason ?? 'no text'}`);
    let json: unknown;
    try {
      json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
    } catch {
      throw fail('gemini_bad_json: response was not valid JSON');
    }
    if (typeof json !== 'object' || json === null || Array.isArray(json)) throw fail('gemini_not_object');
    return { json: json as Record<string, unknown>, format, rejected, retries };
  }
  throw fail(`gemini_http_400: every JSON request form was rejected. ${rejected.join(' | ')}`);
}
