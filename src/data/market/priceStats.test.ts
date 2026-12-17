/// <reference types="node" />
// Unit tests for the pure price rules. No dependencies:
//   node --test src/data/market/priceStats.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ItemSubmission } from '@/domain/scan';
import type { Recognition } from '../recognitionMerge';
import { itemQuery, MIN_LISTINGS, modelQuery, priceStats, roundPrice, type MarketListing } from './priceStats.ts';

const listings = (...prices: number[]): MarketListing[] => prices.map((price, i) => ({ title: `item ${i}`, price, url: 'https://www.tokopedia.com/x' }));
const M = 1_000_000;

const submission = (s: Partial<ItemSubmission>): ItemSubmission => ({ categoryId: 'electronics', description: '', defects: 'none', ...s });
const recognition = (r: Partial<Recognition>): Recognition => ({
  matchesCategory: true, productType: '', brand: '', name: '', model: '', year: '', storage: '', color: '', visibleCondition: '', confidence: 0.9, ...r,
});

test('priceStats: fewer than MIN_LISTINGS gives null', () => {
  assert.equal(MIN_LISTINGS, 3);
  assert.equal(priceStats([]), null);
  assert.equal(priceStats(listings(5 * M, 6 * M)), null);
});

test('priceStats: odd count, unsorted input', () => {
  assert.deepEqual(priceStats(listings(3 * M, 1 * M, 2 * M)), { median: 2 * M, low: 1.5 * M, high: 2.5 * M });
});

test('priceStats: even count interpolates', () => {
  assert.deepEqual(priceStats(listings(4 * M, 1 * M, 3 * M, 2 * M)), { median: 2.5 * M, low: 1.75 * M, high: 3.25 * M });
});

test('priceStats: equal prices', () => {
  assert.deepEqual(priceStats(listings(5 * M, 5 * M, 5 * M)), { median: 5 * M, low: 5 * M, high: 5 * M });
});

test('priceStats: one outlier barely moves the median', () => {
  assert.equal(priceStats(listings(5.4 * M, 5.5 * M, 5.6 * M, 5.7 * M, 30 * M))?.median, 5.6 * M);
});

test('roundPrice: step grows with the price', () => {
  assert.equal(roundPrice(123_456), 120_000); // 10k step
  assert.equal(roundPrice(999_999), 1_000_000);
  assert.equal(roundPrice(5_424_000), 5_400_000); // 50k step
  assert.equal(roundPrice(5_426_000), 5_450_000);
  assert.equal(roundPrice(12_340_000), 12_300_000); // 100k step
  assert.equal(roundPrice(51_234_567), 51_000_000); // 500k step
});

test('itemQuery: recognised name plus the typed storage', () => {
  const q = itemQuery(submission({ extras: { storage: '8/256 GB' } }), recognition({ name: 'iPhone 13', storage: '128 GB' }));
  assert.equal(q, 'iPhone 13 8/256 GB');
});

test('itemQuery: falls back to the recognised storage', () => {
  assert.equal(itemQuery(submission({}), recognition({ name: 'iPhone 13', storage: '128 GB' })), 'iPhone 13 128 GB');
});

test('itemQuery: typed model wins over the recognised model', () => {
  assert.equal(itemQuery(submission({ model: 'Pro Max' }), recognition({ name: 'iPhone 13', model: 'A2484' })), 'iPhone 13 Pro Max');
});

test('itemQuery: motorcycle with year, no recognition', () => {
  assert.equal(itemQuery(submission({ categoryId: 'vehicles', model: 'Honda Vario 160', year: 2023 }), null), 'Honda Vario 160 2023');
});

test('itemQuery: does not repeat storage or year already in the model', () => {
  assert.equal(itemQuery(submission({ model: 'iPhone 13 128GB', extras: { storage: '128gb' } }), null), 'iPhone 13 128GB');
  assert.equal(itemQuery(submission({ categoryId: 'vehicles', model: 'Vario 160 2023', year: 2023 }), null), 'Vario 160 2023');
});

test('itemQuery: no model → first line of the description, capped', () => {
  assert.equal(itemQuery(submission({ description: 'Kamera Canon EOS M50\nlensa kit, mulus' }), null), 'Kamera Canon EOS M50');
  assert.equal(itemQuery(submission({ description: 'x'.repeat(300) }), null).length, 80);
  assert.ok(itemQuery(submission({ model: 'y'.repeat(200) }), null).length <= 120);
});

// ---- Brand, spacing duplicates, year and the model-only query --------------------

test('itemQuery: brand first, "GF65"/"GF 65" not repeated, no year for electronics', () => {
  const q = itemQuery(
    submission({ model: 'GF 65 Thin', year: 2020, extras: { storage: '8/512' } }),
    recognition({ brand: 'MSI', name: 'GF65 Thin' }),
  );
  assert.equal(q, 'MSI GF65 Thin 8/512');
});

test('itemQuery: brand already in the name is not added twice', () => {
  assert.equal(itemQuery(submission({}), recognition({ brand: 'Apple', name: 'Apple iPhone 13', storage: '128 GB' })), 'Apple iPhone 13 128 GB');
  assert.equal(itemQuery(submission({}), recognition({ brand: 'apple', name: 'iPhone 13' })), 'apple iPhone 13');
});

test('itemQuery: a part that contains everything so far replaces it', () => {
  assert.equal(itemQuery(submission({ model: 'iPhone 13 Pro Max' }), recognition({ brand: 'Apple', name: 'iPhone 13' })), 'Apple iPhone 13 Pro Max');
});

test('itemQuery: vehicles keep the year and use the typed brand', () => {
  assert.equal(itemQuery(submission({ categoryId: 'vehicles', model: 'Vario 160', year: 2023, extras: { brand: 'Honda' } }), null), 'Honda Vario 160 2023');
});

test('modelQuery: brand + model only, no storage or year', () => {
  assert.equal(modelQuery(submission({ model: 'GF 65 Thin', year: 2020, extras: { storage: '8/512' } }), recognition({ brand: 'MSI', name: 'GF65 Thin' })), 'MSI GF65 Thin');
  assert.equal(modelQuery(submission({ categoryId: 'vehicles', model: 'Vario 160', year: 2023, extras: { brand: 'Honda' } }), null), 'Honda Vario 160');
  assert.equal(modelQuery(submission({ description: 'Kamera Canon EOS M50\nmulus' }), null), 'Kamera Canon EOS M50');
});
