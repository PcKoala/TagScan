// Unit tests for listing verification and variant rules. No network.
//   npx deno@2 test supabase/functions/analyze-scan/research.test.ts
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { conflictsWith, parseRupiah, variantOf, verifyListings, type Page } from './research.ts';

const TOKO = 'https://www.tokopedia.com/toko/iphone-13';
const page = (text: string, url = TOKO): Page => ({ title: 'p', url, text });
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
