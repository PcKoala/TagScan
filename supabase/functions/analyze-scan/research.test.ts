// Unit tests for listing verification and variant rules. No network.
//   npx deno@2 test supabase/functions/analyze-scan/research.test.ts
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { conflictsWith, emptyCounts, isSafeImageUrl, isSingleProductPage, isTemporary, parseRupiah, productLinks, productPhoto, searchMarket, stripMarkdown, timing, variantOf, verifyListings, type Page } from './research.ts';

// No real waiting in tests.
timing.retry503Ms = 0;
timing.geminiBackoffMs = [0, 0];

const TOKO = 'https://www.tokopedia.com/toko/iphone-13';
const page = (text: string, url = TOKO): Page => ({ title: '', url, text });
const raw = (title: string, price_text: string, source = 0) => ({ source, title, price_text });
const titles = (ls: { title: string }[]) => ls.map((l) => l.title);

// ---- verifyListings: source checks -----------------------------------------

Deno.test('keeps a price only if its text is on the cited page', () => {
  const pages = [page('iPhone 13 128GB mulus Rp5.400.000')];
  const out = verifyListings([raw('iPhone 13 128GB', 'Rp5.400.000'), raw('iPhone 13 128GB B', 'Rp9.999.000')], pages);
  assertEquals(out, [{ title: 'iPhone 13 128GB', price: 5_400_000, url: TOKO }]);
});

Deno.test('price text match ignores spacing and case', () => {
  const out = verifyListings([raw('Vario 160', 'rp 21.500.000')], [page('Harga RP21.500.000 nego')]);
  assertEquals(out[0]?.price, 21_500_000);
});

Deno.test('the number comes from the quoted text, not from a model-supplied price', () => {
  const out = verifyListings([{ ...raw('iPhone 13', 'Rp5,4 juta'), price: 1 }], [page('cuma Rp5,4 juta')]);
  assertEquals(out[0]?.price, 5_400_000);
});

Deno.test('drops unknown sources, non-marketplace URLs, empty titles and bad titles', () => {
  const pages = [page('Rp5.400.000'), page('Rp5.400.000', 'https://scam-shop.example/iphone'), page('Rp5.400.000', 'http://www.tokopedia.com/x')];
  const out = verifyListings(
    [
      raw('iPhone 13', 'Rp5.400.000', 7), // no such source
      raw('iPhone 13', 'Rp5.400.000', 1), // not a marketplace
      raw('iPhone 13', 'Rp5.400.000', 2), // not https
      raw('', 'Rp5.400.000'),
      raw('iPhone 13 iCloud locked', 'Rp5.400.000'),
      raw('iPhone 13 bypass', 'Rp5.400.000'),
    ],
    pages,
  );
  assertEquals(out, []);
});

Deno.test('non-array input gives no listings', () => {
  assertEquals(verifyListings(undefined, []), []);
  assertEquals(verifyListings({ listings: 1 }, [page('x')]), []);
});

Deno.test('drops duplicates (same host and title) and outliers', () => {
  const pages = [page('Rp5.400.000 Rp5.500.000 Rp5.600.000 Rp20.000.000 Rp1.000.000')];
  const out = verifyListings(
    [
      raw('iPhone 13 A', 'Rp5.400.000'),
      raw('iphone 13  a', 'Rp5.500.000'), // duplicate title on the same host
      raw('iPhone 13 B', 'Rp5.500.000'),
      raw('iPhone 13 C', 'Rp5.600.000'),
      raw('iPhone 13 D', 'Rp20.000.000'),
      raw('iPhone 13 E', 'Rp1.000.000'),
    ],
    pages,
  );
  assertEquals(titles(out), ['iPhone 13 A', 'iPhone 13 B', 'iPhone 13 C']);
});

Deno.test('parseRupiah formats', () => {
  assertEquals(parseRupiah('Rp5.400.000'), 5_400_000);
  assertEquals(parseRupiah('Rp 8,300,000'), 8_300_000);
  assertEquals(parseRupiah('Rp7,5 juta'), 7_500_000);
  assertEquals(parseRupiah('12 jt'), 12_000_000);
  assertEquals(parseRupiah('Rp 999'), null);
});

// ---- variantOf ---------------------------------------------------------------

Deno.test('storage: "8/256GB" is 256, RAM is ignored, TB is converted', () => {
  assertEquals(variantOf('Samsung A54 8/256GB').storage, [256]);
  assertEquals(variantOf('Samsung A54 8/256 GB').storage, [256]);
  assertEquals(variantOf('Redmi 8GB/256GB').storage, [256]);
  assertEquals(variantOf('iPhone 13 128GB').storage, [128]);
  assertEquals(variantOf('iPhone 13 128 gb').storage, [128]);
  assertEquals(variantOf('iPhone 15 Pro 1TB').storage, [1024]);
  assertEquals(variantOf('Laptop RAM 32GB SSD 512GB').storage, [512]);
  assertEquals(variantOf('Laptop 32GB RAM 1TB SSD').storage, [1024]);
  assertEquals(variantOf('Laptop RAM: 32GB SSD 512GB').storage, [512]);
  assertEquals(variantOf('Oppo Reno RAM 8/256GB').storage, [256]);
  assertEquals(variantOf('iPhone 13 2021 5G').storage, []);
});

Deno.test('storage: "8/128" without a unit is 128 GB; other bare numbers are not sizes', () => {
  assertEquals(variantOf('8/128').storage, [128]);
  assertEquals(variantOf('iPhone 14 Pro Max 8/128 2023').storage, [128]);
  assertEquals(variantOf('Redmi Note 12 4/64').storage, [64]);
  assertEquals(variantOf('Samsung A54 8 / 256').storage, [256]);
  assertEquals(variantOf('iPhone 13 128').storage, []); // a lone number is too ambiguous
  assertEquals(variantOf('128/256').storage, []); // not RAM/storage
  assertEquals(variantOf('cicilan 8/12 bulan').storage, []);
  assertEquals(variantOf('tgl 12/2023').storage, []);
  assertEquals(variantOf('32/128').storage, []); // 32 is not a phone RAM size here
});

Deno.test('storage: unit-less item storage filters other sizes', () => {
  const item = variantOf('iPhone 14 Pro Max 8/128 2023');
  assert(conflictsWith(item, variantOf('iPhone 14 Pro Max 256GB')));
  assert(conflictsWith(item, variantOf('iPhone 14 Pro Max 8/256')));
  assert(!conflictsWith(item, variantOf('iPhone 14 Pro Max 128GB iBox')));
  assert(!conflictsWith(item, variantOf('iPhone 14 Pro Max resmi ibox internal 128 GB')));
});

Deno.test('storage: several sizes in one title are all reported', () => {
  assertEquals(variantOf('iPhone 13 128GB/256GB').storage, [128, 256]);
  assertEquals(variantOf('iPhone 13 128/256GB').storage, [128, 256]);
  assertEquals(variantOf('iPhone 13 128GB 256GB 512GB').storage, [128, 256, 512]);
});

Deno.test('origin: iBox and ex-inter spellings, whole words only', () => {
  assertEquals(variantOf('iPhone 13 iBox').origin, ['ibox']);
  assertEquals(variantOf('iPhone 13 ex-inter').origin, ['inter']);
  assertEquals(variantOf('iPhone 13 ex inter').origin, ['inter']);
  assertEquals(variantOf('iPhone 13 EXINTER').origin, ['inter']);
  assertEquals(variantOf('iPhone 13 Inter').origin, ['inter']);
  assertEquals(variantOf('iPhone 13 internasional').origin, ['inter']);
  assertEquals(variantOf('iPhone 13 internal 128GB').origin, []);
  assertEquals(variantOf('iPhone 13 interior mulus').origin, []);
});

Deno.test('tier: whole words, glued and "+" forms', () => {
  assertEquals(variantOf('iPhone 13').tier, '');
  assertEquals(variantOf('iPhone 13 Pro').tier, 'pro');
  assertEquals(variantOf('iPhone 13 Pro Max').tier, 'max pro');
  assertEquals(variantOf('iphone13promax').tier, 'max pro');
  assertEquals(variantOf('Galaxy S23+').tier, 'plus');
  assertEquals(variantOf('Galaxy S23 Ultra').tier, 'ultra');
  assertEquals(variantOf('Galaxy S23 FE').tier, 'fe');
  assertEquals(variantOf('iPhone 13 mini').tier, 'mini');
  assertEquals(variantOf('iPhone 13 promo murah').tier, '');
  assertEquals(variantOf('iPhone 13 produk original').tier, '');
  assertEquals(variantOf('iPhone 13 fullset plus charger').tier, '');
});

// ---- conflictsWith / verifyListings with an item -------------------------------

Deno.test('conflicts: storage, origin and tier; details left out are not conflicts', () => {
  const item = variantOf('iPhone 13 128GB iBox');
  assert(conflictsWith(item, variantOf('iPhone 13 256GB')));
  assert(conflictsWith(item, variantOf('iPhone 13 128GB ex-inter')));
  assert(conflictsWith(item, variantOf('iPhone 13 128GB iBox/Inter')));
  assert(conflictsWith(item, variantOf('iPhone 13 Pro 128GB')));
  assert(conflictsWith(item, variantOf('iPhone 13 128GB/256GB')));
  assert(!conflictsWith(item, variantOf('iPhone 13 128GB iBox')));
  assert(!conflictsWith(item, variantOf('iPhone 13 mulus'))); // no storage or origin stated
  assert(!conflictsWith(variantOf('iPhone 13'), variantOf('iPhone 13 256GB inter'))); // item says nothing
  assert(conflictsWith(variantOf('iPhone 13 Pro'), variantOf('iPhone 13 Pro Max')));
});

Deno.test('electronics: other variants are dropped before the outlier filter', () => {
  const pages = [page('Rp5.400.000 Rp5.600.000 Rp5.500.000 Rp6.200.000 Rp7.900.000 Rp5.000.000 Rp6.000.000')];
  const out = verifyListings(
    [
      raw('iPhone 13 128GB mulus', 'Rp5.400.000'),
      raw('iPhone 13 128 GB iBox', 'Rp5.600.000'),
      raw('iPhone 13 promo 128GB', 'Rp5.500.000'),
      raw('iPhone 13 256GB', 'Rp6.200.000'),
      raw('iPhone 13 Pro 128GB', 'Rp7.900.000'),
      raw('iPhone 13 128GB ex-inter', 'Rp5.000.000'),
      raw('iPhone 13 128GB/256GB', 'Rp6.000.000'),
    ],
    pages,
    'Apple iPhone 13 128 GB iBox',
    'electronics',
  );
  assertEquals(titles(out), ['iPhone 13 128GB mulus', 'iPhone 13 128 GB iBox', 'iPhone 13 promo 128GB']);
});

Deno.test('vehicles: storage and tier words are not applied', () => {
  const pages = [page('Rp21.500.000 Rp22.000.000 Rp23.000.000')];
  const out = verifyListings(
    [raw('Honda Vario 160 ABS 2023', 'Rp21.500.000'), raw('Yamaha NMAX 155 2023 Max', 'Rp22.000.000'), raw('Honda PCX 160 2023 pro', 'Rp23.000.000')],
    pages,
    'Honda Vario 160 2023',
    'vehicles',
  );
  assertEquals(out.length, 3);
});

// ---- Listing photos ---------------------------------------------------------------

const PHOTO = 'https://images.tokopedia.net/img/cache/700/product-1/2026/1/5/iphone13.jpg';
const LOGO = 'https://images.tokopedia.net/img/logo/tokopedia-logo.png';

Deno.test('isSafeImageUrl: https photos only', () => {
  assert(isSafeImageUrl(PHOTO));
  assert(!isSafeImageUrl('http://images.tokopedia.net/a.jpg'));
  assert(!isSafeImageUrl('data:image/png;base64,AAAA'));
  assert(!isSafeImageUrl('javascript:alert(1)'));
  assert(!isSafeImageUrl('https://cdn.example/icon.svg'));
  assert(!isSafeImageUrl('https://cdn.example/icon.SVGZ'));
  assert(!isSafeImageUrl('https://user:pass@cdn.example/a.jpg'));
  assert(!isSafeImageUrl(`https://cdn.example/${'a'.repeat(2100)}.jpg`));
  assert(!isSafeImageUrl({ url: PHOTO }));
  assert(!isSafeImageUrl(undefined));
});

Deno.test('productPhoto: skips logos, icons, banners, avatars and GIFs', () => {
  assertEquals(productPhoto([LOGO, 'https://x.id/static/icons/star.png', 'https://x.id/banner/promo.jpg', 'https://x.id/u/avatar.jpg', 'https://x.id/spinner.gif', PHOTO]), PHOTO);
  assertEquals(productPhoto([LOGO, 'http://x.id/a.jpg', 'https://x.id/a.svg']), undefined);
  assertEquals(productPhoto(undefined), undefined);
});

Deno.test('isSingleProductPage: per-marketplace product URL shapes', () => {
  assert(isSingleProductPage('https://www.tokopedia.com/tokoabc/iphone-13-128gb-second-mulus'));
  assert(!isSingleProductPage('https://www.tokopedia.com/search?q=iphone+13'));
  assert(!isSingleProductPage('https://www.tokopedia.com/find/iphone-13-bekas'));
  assert(!isSingleProductPage('https://www.tokopedia.com/p/handphone-tablet/handphone'));
  assert(!isSingleProductPage('https://www.tokopedia.com/tokoabc'));
  assert(!isSingleProductPage('https://www.tokopedia.com/tokoabc/iphone-13?extParam=x'));
  assert(isSingleProductPage('https://www.olx.co.id/item/iphone-13-128gb-iid-912345678'));
  assert(!isSingleProductPage('https://www.olx.co.id/jakarta-dki_g2000007/q-iphone-13'));
  assert(isSingleProductPage('https://shopee.co.id/iPhone-13-128GB-Second-i.12345.67890'));
  assert(!isSingleProductPage('https://shopee.co.id/search?keyword=iphone'));
  assert(isSingleProductPage('https://www.bukalapak.com/p/handphone/hp-smartphone/4kzv3mq-jual-iphone-13-128gb'));
  assert(!isSingleProductPage('https://www.bukalapak.com/products?search%5Bkeywords%5D=iphone'));
  assert(!isSingleProductPage('https://www.mobil123.com/mobil-dijual/honda'));
  assert(!isSingleProductPage('not a url'));
});

const PRODUCT = 'https://www.tokopedia.com/tokoabc/iphone-13-128gb-second';
const SEARCH = 'https://www.tokopedia.com/search?q=iphone+13';

Deno.test('photo: one listing from a product page gets that page\'s first product photo', () => {
  const out = verifyListings([raw('iPhone 13 128GB', 'Rp5.400.000')], [{ title: '', url: PRODUCT, text: 'Rp5.400.000', images: [LOGO, PHOTO] }]);
  assertEquals(out, [{ title: 'iPhone 13 128GB', price: 5_400_000, url: PRODUCT, imageUrl: PHOTO }]);
});

Deno.test('photo: none when the page yields several listings, even if only one survives', () => {
  const pages: Page[] = [{ title: '', url: PRODUCT, text: 'Rp5.400.000 Rp5.500.000', images: [PHOTO] }];
  const both = verifyListings([raw('iPhone 13 A', 'Rp5.400.000'), raw('iPhone 13 B', 'Rp5.500.000')], pages);
  assertEquals(both.map((l) => l.imageUrl), [undefined, undefined]);
  const oneVerified = verifyListings([raw('iPhone 13 A', 'Rp5.400.000'), raw('iPhone 13 B', 'Rp9.999.000')], pages);
  assertEquals(oneVerified.length, 1);
  assertEquals(oneVerified[0].imageUrl, undefined);
});

Deno.test('photo: none from a search page, none without usable images', () => {
  const search = verifyListings([raw('iPhone 13', 'Rp5.400.000')], [{ title: 'p', url: SEARCH, text: 'Rp5.400.000', images: [PHOTO] }]);
  assertEquals(search[0].imageUrl, undefined);
  const logoOnly = verifyListings([raw('iPhone 13', 'Rp5.400.000')], [{ title: '', url: PRODUCT, text: 'Rp5.400.000', images: [LOGO] }]);
  assert(!('imageUrl' in logoOnly[0]));
  const noImages = verifyListings([raw('iPhone 13', 'Rp5.400.000')], [page('Rp5.400.000', PRODUCT)]);
  assert(!('imageUrl' in noImages[0]));
});

Deno.test('photo: each product page keeps its own photo', () => {
  const OTHER = 'https://www.tokopedia.com/tokoxyz/iphone-13-128gb';
  const PHOTO2 = 'https://images.tokopedia.net/img/cache/700/product-1/2026/2/1/other.jpg';
  const out = verifyListings(
    [raw('iPhone 13 A', 'Rp5.400.000', 0), raw('iPhone 13 B', 'Rp5.600.000', 1)],
    [{ title: '', url: PRODUCT, text: 'Rp5.400.000', images: [PHOTO] }, { title: '', url: OTHER, text: 'Rp5.600.000', images: [PHOTO2] }],
  );
  assertEquals(out.map((l) => l.imageUrl), [PHOTO, PHOTO2]);
});

// ---- Option B: product links followed from search pages -----------------------

Deno.test('stripMarkdown keeps link labels and drops URLs and images', () => {
  assertEquals(
    stripMarkdown('![img](https://x.id/a.jpg) [iPhone 13 Rp5.400.000](https://www.tokopedia.com/a/b) see https://x.id/c').trim(),
    'iPhone 13 Rp5.400.000 see',
  );
});

Deno.test('productLinks: single product pages on known marketplaces, canonical, deduplicated, capped', () => {
  const md = [
    '[a](https://www.tokopedia.com/tokoa/iphone-13-128gb?extParam=ivf%3Dfalse) [a again](https://m.tokopedia.com/tokoa/iphone-13-128gb)',
    '[find](https://www.tokopedia.com/find/iphone-13) [shop](https://www.tokopedia.com/tokoa) [fake](https://tokopedia.com.evil.example/x/y)',
    '[olx](https://www.olx.co.id/item/iphone-13-iid-123) [searched](https://www.tokopedia.com/tokob/iphone-13-mulus)',
  ];
  assertEquals(productLinks(md, ['https://www.tokopedia.com/tokob/iphone-13-mulus?x=1']), [
    'https://www.tokopedia.com/tokoa/iphone-13-128gb',
    'https://www.olx.co.id/item/iphone-13-iid-123',
  ]);
  const many = Array.from({ length: 15 }, (_, i) => `https://www.tokopedia.com/toko${i}/iphone-13`).join(' ');
  assertEquals(productLinks([many]).length, 10);
  assertEquals(productLinks([many], [], 3).length, 3);
});

const FIND = 'https://www.tokopedia.com/find/iphone-13-128gb-second';
const LINKED = 'https://www.tokopedia.com/tokoa/iphone-13-128gb-second';
const KEYS = { tavily: 'tvly-TEST', gemini: 'AIzaTEST', model: 'test-model' };
const geminiReply = (listings: unknown[]) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ listings }) }] } }] });

/** Fake fetch routed by URL; each handler returns [status, body]. Records calls. */
async function withFetch(
  routes: { search: () => [number, unknown]; extract?: () => [number, unknown]; gemini: (prompt: string) => [number, unknown] },
  run: () => Promise<void>,
) {
  const real = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = ((url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const [status, reply] = url.includes('/search')
      ? (calls.push('search'), routes.search())
      : url.includes('/extract')
      ? (calls.push('extract'), routes.extract!())
      : (calls.push('gemini'), routes.gemini(body.contents[0].parts[0].text));
    return Promise.resolve(new Response(JSON.stringify(reply), { status }));
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = real;
  }
  return calls;
}

const SEARCH_REPLY = (): [number, unknown] => [200, {
  results: [{
    title: 'Jual iPhone 13 128GB second',
    url: FIND,
    content: '',
    raw_content: `[iPhone 13 128GB A Rp5.400.000](${LINKED}?extParam=1) [iPhone 13 128GB B Rp5.500.000](https://www.tokopedia.com/find/x) iPhone 13 128GB C Rp5.600.000`,
    images: [{ url: PHOTO }],
  }],
}];
const SEARCH_LISTINGS = [
  { source: 1, title: 'iPhone 13 128GB A', price_text: 'Rp5.400.000' },
  { source: 1, title: 'iPhone 13 128GB B', price_text: 'Rp5.500.000' },
  { source: 1, title: 'iPhone 13 128GB C', price_text: 'Rp5.600.000' },
];

Deno.test('searchMarket: follows a product link, extracts it, and only that listing gets a photo', async () => {
  let prompt = '';
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: SEARCH_REPLY,
    extract: () => [200, { results: [{ url: LINKED, raw_content: '# iPhone 13 128GB Second Mulus\nHarga Rp5.450.000\n', images: [LOGO, PHOTO] }], failed_results: [] }],
    gemini: (p) => {
      prompt = p;
      return [200, geminiReply([{ source: 0, title: 'iPhone 13 128GB Second Mulus', price_text: 'Rp5.450.000' }, ...SEARCH_LISTINGS])];
    },
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls, ['search', 'extract', 'gemini']);
  assert(prompt.includes('### Sumber 0 (halaman produk)'));
  assert(!prompt.includes('extParam'), 'URLs are stripped from the prompt text');
  assertEquals(out.listings.map((l) => [l.url, l.imageUrl]), [[LINKED, PHOTO], [FIND, undefined], [FIND, undefined], [FIND, undefined]]);
  const { exact, similar, ...rest } = out.stats;
  assertEquals(rest, { search_results: 1, links: 1, extract_ok: 1, extract_failed: 0, fallback: null, verified: 4, from_product_pages: 1, with_photo: 1, gemini_retries: 0, temporary: false, photo_only: false, match: 'exact' });
  assertEquals([exact.candidates, exact.verified, similar], [4, 4, null]);
});

Deno.test('searchMarket: /extract failing falls back to the search pages', async () => {
  let prompt = '';
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: SEARCH_REPLY,
    extract: () => [500, { error: 'boom' }],
    gemini: (p) => {
      prompt = p;
      return [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))];
    },
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls, ['search', 'extract', 'gemini']);
  assert(!prompt.includes('halaman produk'));
  assertEquals(out.listings.length, 3);
  assertEquals(out.stats.fallback, 'extract_error');
  assertEquals(out.stats.with_photo, 0);
});

Deno.test('searchMarket: a failing combined Gemini call is retried with the search pages alone', async () => {
  let n = 0;
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: SEARCH_REPLY,
    extract: () => [200, { results: [{ url: LINKED, raw_content: 'Rp5.450.000', images: [PHOTO] }] }],
    gemini: () => (++n === 1 ? [400, { error: 'too long' }] : [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))]),
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls, ['search', 'extract', 'gemini', 'gemini']);
  assertEquals(out.listings.length, 3);
  assertEquals(out.stats.fallback, 'combined_error');
});

Deno.test('searchMarket: no product links → no /extract call, same as before', async () => {
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: () => [200, { results: [{ title: 't', url: FIND, content: 'iPhone 13 128GB A Rp5.400.000 B Rp5.500.000 C Rp5.600.000', raw_content: 'no links here' }] }],
    gemini: () => [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))],
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls, ['search', 'gemini']);
  assertEquals(out.stats.fallback, 'no_links');
  assertEquals(out.listings.length, 3);
});

// ---- Temporary errors, backoff and caching ------------------------------------------

Deno.test('isTemporary: rate limits, 5xx, timeouts and network errors only', () => {
  assert(isTemporary(new Error('gemini_http_503: high demand')));
  assert(isTemporary(new Error('gemini_http_429: quota')));
  assert(isTemporary(new Error('tavily_extract_http_502: bad gateway')));
  assert(isTemporary(new DOMException('timed out', 'TimeoutError')));
  assert(isTemporary(new TypeError('error sending request')));
  assert(!isTemporary(new Error('gemini_http_400: too long')));
  assert(!isTemporary(new Error('tavily_extract_http_401: invalid key')));
  assert(!isTemporary(new SyntaxError('Unexpected token')));
});

const EXTRACT_ONE = (): [number, unknown] => [200, { results: [{ url: LINKED, raw_content: '# iPhone 13 128GB\nRp5.450.000', images: [PHOTO] }] }];
const COMBINED_LISTINGS = [{ source: 0, title: 'iPhone 13 128GB Second', price_text: 'Rp5.450.000' }, ...SEARCH_LISTINGS];

Deno.test('searchMarket: a 503 on the combined call is retried with backoff, then succeeds', async () => {
  let n = 0;
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: SEARCH_REPLY,
    extract: EXTRACT_ONE,
    // post() itself retries a 503 once, so the first two HTTP calls are one failed attempt.
    gemini: () => (++n <= 2 ? [503, { error: 'high demand' }] : [200, geminiReply(COMBINED_LISTINGS)]),
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls, ['search', 'extract', 'gemini', 'gemini', 'gemini']);
  assertEquals(out.stats.gemini_retries, 1);
  assertEquals(out.stats.fallback, null);
  assertEquals(out.stats.temporary, false);
  assertEquals(out.stats.from_product_pages, 1);
});

Deno.test('searchMarket: still 503 after the backoff → search pages alone, marked temporary (not cached)', async () => {
  let n = 0;
  let prompt = '';
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: SEARCH_REPLY,
    extract: EXTRACT_ONE,
    gemini: (p) => {
      prompt = p;
      return ++n <= 6 ? [503, { error: 'high demand' }] : [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))];
    },
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls.filter((c) => c === 'gemini').length, 7); // 3 attempts × 2 HTTP calls + the fallback
  assert(!prompt.includes('halaman produk'), 'the last call used the search pages only');
  assertEquals(out.stats.gemini_retries, 2);
  assertEquals(out.stats.fallback, 'combined_error');
  assertEquals(out.stats.temporary, true);
  assertEquals(out.listings.length, 3);
});

Deno.test('searchMarket: a non-temporary combined error falls back at once and may be cached', async () => {
  let n = 0;
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withFetch({
    search: SEARCH_REPLY,
    extract: EXTRACT_ONE,
    gemini: () => (++n === 1 ? [400, { error: 'too long' }] : [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))]),
  }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(calls, ['search', 'extract', 'gemini', 'gemini']);
  assertEquals(out.stats.gemini_retries, 0);
  assertEquals(out.stats.temporary, false);
});

Deno.test('searchMarket: /extract 5xx is temporary, /extract 4xx is not', async () => {
  for (const [status, temporary] of [[503, true], [400, false]] as const) {
    let out!: Awaited<ReturnType<typeof searchMarket>>;
    await withFetch({
      search: SEARCH_REPLY,
      extract: () => [status, { error: 'x' }],
      gemini: () => [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))],
    }, async () => {
      out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
    });
    assertEquals(out.stats.fallback, 'extract_error');
    assertEquals(out.stats.temporary, temporary, `extract ${status}`);
  }
});

// ---- Preferring listings with a photo ------------------------------------------------

const productSearchReply = (photos: number): [number, unknown] => [200, {
  results: [
    // Single product pages found directly by the search, each with a photo.
    ...Array.from({ length: photos }, (_, i) => ({
      title: `p${i}`, url: `https://www.tokopedia.com/toko${i}/iphone-13-128gb`, content: `Rp5.${4 + i}00.000`, raw_content: '', images: [{ url: `https://images.tokopedia.net/img/cache/700/product-1/p${i}.jpg` }],
    })),
    { title: 'find', url: FIND, content: 'Rp5.400.000 Rp5.500.000', raw_content: '' },
  ],
}];
const productListings = (photos: number) => [
  ...Array.from({ length: photos }, (_, i) => ({ source: i, title: `iPhone 13 128GB P${i}`, price_text: `Rp5.${4 + i}00.000` })),
  { source: photos, title: 'iPhone 13 128GB A', price_text: 'Rp5.400.000' },
  { source: photos, title: 'iPhone 13 128GB B', price_text: 'Rp5.500.000' },
];

Deno.test('searchMarket: with 3+ photo listings, only those are kept', async () => {
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  await withFetch({ search: () => productSearchReply(3), gemini: () => [200, geminiReply(productListings(3))] }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(out.listings.length, 3);
  assert(out.listings.every((l) => l.imageUrl && isSingleProductPage(l.url)));
  assertEquals(out.stats.photo_only, true);
  assertEquals(out.stats.with_photo, 3);
});

Deno.test('searchMarket: with fewer than 3 photo listings, all listings are kept', async () => {
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  await withFetch({ search: () => productSearchReply(2), gemini: () => [200, geminiReply(productListings(2))] }, async () => {
    out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS);
  });
  assertEquals(out.listings.length, 4);
  assertEquals(out.stats.photo_only, false);
  assertEquals(out.stats.with_photo, 2);
});

// ---- Rejection counts ------------------------------------------------------------------

Deno.test('verifyListings counts every candidate and why it was rejected', () => {
  const counts = emptyCounts();
  const pages = [page('iPhone 13 128GB Rp5.400.000 Rp5.500.000 Rp5.600.000 Rp20.000.000 Rp 999 iCloud Rp5.000.000 256GB Rp6.000.000'), page('Rp5.400.000', 'https://scam.example/a/b')];
  verifyListings(
    [
      raw('a', 'Rp5.400.000', 9), // incomplete: unknown source
      raw('', 'Rp5.400.000'), // incomplete: no title
      raw('iPhone 13 128GB', 'Rp7.777.000'), // price not on page
      raw('iPhone 13 128GB', 'Rp 999'), // no usable price
      raw('iPhone 13 128GB', 'Rp5.400.000', 1), // not a marketplace
      raw('iPhone 13 128GB iCloud', 'Rp5.000.000'), // broken / locked
      raw('iPhone 13 256GB', 'Rp6.000.000'), // other variant
      raw('iPhone 13 128GB', 'Rp5.400.000'),
      raw('iphone 13  128gb', 'Rp5.500.000'), // duplicate
      raw('iPhone 13 128GB B', 'Rp5.600.000'),
      raw('iPhone 13 128GB C', 'Rp20.000.000'), // outlier
    ],
    pages,
    'iPhone 13 128GB',
    'electronics',
    'exact',
    counts,
  );
  const { title_from_page: _a, title_unverified: _b, ...c } = counts;
  assertEquals(c, {
    candidates: 11, incomplete: 2, price_not_on_page: 1, no_price: 1, not_marketplace: 1, broken_or_locked: 1,
    other_variant: 1, duplicate: 1, outlier: 1, verified: 2,
  });
});

// ---- Similar mode ------------------------------------------------------------------------

Deno.test('similar mode: storage, RAM, year and iBox/ex-inter may differ; the tier may not', () => {
  const item = variantOf('Apple iPhone 13 128GB iBox');
  assert(!conflictsWith(item, variantOf('iPhone 13 256GB ex-inter'), 'similar'));
  assert(!conflictsWith(item, variantOf('iPhone 13 128GB/256GB'), 'similar'));
  assert(conflictsWith(item, variantOf('iPhone 13 Pro 128GB'), 'similar'));
  assert(conflictsWith(item, variantOf('iPhone 13 mini'), 'similar'));
  assert(conflictsWith(variantOf('iPhone 13 Pro'), variantOf('iPhone 13 Pro Max 128GB'), 'similar'));
  assert(conflictsWith(item, variantOf('iPhone 13 256GB'), 'exact'));
});

Deno.test('similar mode in verifyListings: keeps other variants, still drops other tiers and broken items, tags listings', () => {
  const pages = [page('Rp5.400.000 Rp6.100.000 Rp5.200.000 Rp7.900.000 Rp5.000.000')];
  const out = verifyListings(
    [
      raw('iPhone 13 256GB', 'Rp6.100.000'),
      raw('iPhone 13 128GB inter', 'Rp5.200.000'),
      raw('iPhone 13 128GB', 'Rp5.400.000'),
      raw('iPhone 13 Pro 128GB', 'Rp7.900.000'),
      raw('iPhone 13 128GB iCloud locked', 'Rp5.000.000'),
    ],
    pages,
    'iPhone 13 128GB iBox',
    'electronics',
    'similar',
  );
  assertEquals(titles(out), ['iPhone 13 256GB', 'iPhone 13 128GB inter', 'iPhone 13 128GB']);
  assert(out.every((l) => l.similar === true));
  assert(verifyListings([raw('iPhone 13 128GB', 'Rp5.400.000')], pages).every((l) => !('similar' in l)));
});

// ---- Real listing titles ---------------------------------------------------------------

Deno.test('title: kept when on the page, else a product page\'s own title, else kept and counted', () => {
  const counts = emptyCounts();
  const onPage = verifyListings([raw('MSI GF65 Thin 9SD 16/512', 'Rp7.500.000')], [page('MSI GF65 Thin 9SD 16/512 Rp7.500.000')], '', '', 'exact', counts);
  assertEquals(onPage[0].title, 'MSI GF65 Thin 9SD 16/512');
  const renamed = verifyListings(
    [raw('MSI GF65 Thin', 'Rp7.500.000')], // the model wrote the item's name
    [{ title: 'Jual MSI GF65 9SD i7 RTX2060 16GB | Tokopedia', url: TOKO, text: 'Harga Rp7.500.000' }],
    '', '', 'exact', counts,
  );
  assertEquals(renamed[0].title, 'MSI GF65 9SD i7 RTX2060 16GB');
  const searchPage = verifyListings([raw('MSI GF65 Thin', 'Rp7.500.000')], [{ title: 'Jual Gf65 Murah', url: FIND, text: 'Rp7.500.000' }], '', '', 'exact', counts);
  assertEquals(searchPage[0].title, 'MSI GF65 Thin');
  assertEquals([counts.title_from_page, counts.title_unverified], [1, 1]);
});

Deno.test('title: the page title is checked by the broken/locked and variant filters too', () => {
  const out = verifyListings(
    [raw('iPhone 13 128GB', 'Rp5.400.000')],
    [{ title: 'Jual iPhone 13 128GB iCloud | Tokopedia', url: TOKO, text: 'Rp5.400.000' }],
    'iPhone 13 128GB',
    'electronics',
  );
  assertEquals(out, []);
});

// ---- Two-step search --------------------------------------------------------------------

const exactOnly = [{ source: 0, title: 'MSI GF65 Thin 8/512', price_text: 'Rp7.200.000' }];
const looseReply = [
  { source: 0, title: 'MSI GF65 Thin 8/512', price_text: 'Rp7.200.000' },
  { source: 1, title: 'MSI GF65 Thin 16/512', price_text: 'Rp7.900.000' },
  { source: 1, title: 'MSI GF65 Thin 8/256 2019', price_text: 'Rp6.800.000' },
  { source: 1, title: 'MSI GF65 Thin 16/1TB', price_text: 'Rp8.300.000' },
];
const gfSearch = (query: string): [number, unknown] => [200, {
  results: query.includes('8/512')
    ? [{ title: '', url: 'https://www.tokopedia.com/find/gf65-8-512', content: 'MSI GF65 Thin 8/512 Rp7.200.000', raw_content: '' }]
    : [{ title: '', url: 'https://www.tokopedia.com/find/gf65', content: 'MSI GF65 Thin 16/512 Rp7.900.000 MSI GF65 Thin 8/256 2019 Rp6.800.000 MSI GF65 Thin 16/1TB Rp8.300.000', raw_content: '' }],
}];

/** Fake fetch that also passes the Tavily query to the search route. */
async function withSearchFetch(search: (q: string) => [number, unknown], gemini: (prompt: string) => [number, unknown], run: () => Promise<void>) {
  const real = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = ((url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    let reply: [number, unknown];
    if (url.includes('/search')) {
      calls.push(`search:${body.query}`);
      reply = search(body.query);
    } else {
      calls.push('gemini');
      reply = gemini(body.contents[0].parts[0].text);
    }
    return Promise.resolve(new Response(JSON.stringify(reply[1]), { status: reply[0] }));
  }) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = real;
  }
  return calls;
}

Deno.test('two-step: under 3 exact listings → brand + model search and a similar-variant prompt', async () => {
  const prompts: string[] = [];
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withSearchFetch(gfSearch, (p) => {
    prompts.push(p);
    return [200, geminiReply(prompts.length === 1 ? exactOnly : looseReply)];
  }, async () => {
    out = await searchMarket('MSI GF65 Thin 8/512', 'electronics', KEYS, 'MSI GF65 Thin');
  });
  assertEquals(calls, ['search:harga MSI GF65 Thin 8/512 bekas second', 'gemini', 'search:harga MSI GF65 Thin bekas second', 'gemini']);
  assert(!prompts[0].includes('MODEL YANG SAMA'));
  assert(prompts[1].includes('MODEL YANG SAMA') && prompts[1].includes('Tipe (Pro, Pro Max, Plus, mini, Ultra, FE) harus sama'));
  assertEquals(out.stats.match, 'similar');
  assertEquals(out.listings.length, 4);
  assert(out.listings.every((l) => l.similar === true));
  assertEquals(titles(out.listings), looseReply.map((l) => l.title)); // real titles, not renamed to the item
  assertEquals(out.stats.exact.verified, 1);
  assertEquals(out.stats.similar?.search, 'ok');
  assertEquals(out.stats.similar?.verified, 4);
});

Deno.test('two-step: no second step when the exact step has 3+ listings', async () => {
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withSearchFetch(
    () => [200, { results: [{ title: '', url: FIND, content: 'iPhone 13 128GB A Rp5.400.000 B Rp5.500.000 C Rp5.600.000', raw_content: '' }] }],
    () => [200, geminiReply(SEARCH_LISTINGS.map((l) => ({ ...l, source: 0 })))],
    async () => {
      out = await searchMarket('iPhone 13 128GB', 'electronics', KEYS, 'Apple iPhone 13');
    },
  );
  assertEquals(calls.length, 2);
  assertEquals(out.stats.match, 'exact');
  assertEquals(out.stats.similar, null);
});

Deno.test('two-step: same query → no extra search; a failing second step keeps the exact listings, temporary', async () => {
  let n = 0;
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  const calls = await withSearchFetch(gfSearch, () => (++n === 1 ? [200, geminiReply(exactOnly)] : [503, { error: 'busy' }]), async () => {
    out = await searchMarket('MSI GF65 Thin 8/512', 'electronics', KEYS, 'msi gf65 thin 8/512');
  });
  assertEquals(calls.filter((c) => c.startsWith('search')).length, 1);
  assertEquals(out.stats.match, 'exact');
  assertEquals(out.listings.length, 1);
  assertEquals(out.stats.similar?.search, 'none');
  assertEquals(out.stats.temporary, true);
});

Deno.test('two-step: a failing model search still runs the similar step on the first pages', async () => {
  const prompts: string[] = [];
  let out!: Awaited<ReturnType<typeof searchMarket>>;
  await withSearchFetch(
    (q) => (q.includes('8/512') ? gfSearch(q) : [500, { error: 'down' }]),
    (p) => {
      prompts.push(p);
      return [200, geminiReply(exactOnly)];
    },
    async () => {
      out = await searchMarket('MSI GF65 Thin 8/512', 'electronics', KEYS, 'MSI GF65 Thin');
    },
  );
  assertEquals(prompts.length, 2);
  assertEquals(out.stats.similar?.search, 'error');
  assertEquals(out.stats.temporary, true);
  assertEquals(out.stats.match, 'exact'); // the similar step found no more than the exact one
});
