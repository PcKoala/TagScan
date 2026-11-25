import type { CategoryId } from '@/domain/categories';

/**
 * DEMO REFERENCE CATALOG (simulated data).
 *
 * Typical secondhand prices for popular products in Indonesia, in "good,
 * fully working" condition, approximated for late 2026. These are TagScan's
 * own illustrative reference values. They are NOT scraped from Tokopedia or
 * any marketplace. A later phase replaces this file with live marketplace
 * research behind the same PriceEstimator interface.
 */
export interface ReferenceProduct {
  id: string;
  categoryId: CategoryId;
  productType: string;
  brand: string;
  /** Display name, e.g. "iPhone 13". */
  name: string;
  /** Phrases that identify the product. Any phrase matching counts. */
  match: string[];
  /** Phrases that rule this product out (e.g. "pro" for the base iPhone 13). */
  exclude?: string[];
  /** Typical used price in IDR for the reference variant. */
  usedPrice: number;
  /** Typical new price, when the product is still sold new. */
  newPrice?: number;
  /** Storage of the reference variant, in GB (phones, tablets, laptops). */
  baseStorageGb?: number;
  /** Vehicles: the model year usedPrice refers to. */
  referenceYear?: number;
  /** Variant label shown in listing titles, e.g. "128GB". */
  variant?: string;
}

const phone = (p: Omit<ReferenceProduct, 'categoryId' | 'productType'>): ReferenceProduct => ({
  categoryId: 'electronics',
  productType: 'smartphone',
  ...p,
});

export const referenceCatalog: ReferenceProduct[] = [
  // Phones
  phone({ id: 'iphone-11', brand: 'Apple', name: 'iPhone 11', match: ['iphone 11'], exclude: ['pro'], usedPrice: 3_300_000, baseStorageGb: 64, variant: '64GB' }),
  phone({ id: 'iphone-12', brand: 'Apple', name: 'iPhone 12', match: ['iphone 12'], exclude: ['pro', 'mini'], usedPrice: 4_000_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-13', brand: 'Apple', name: 'iPhone 13', match: ['iphone 13'], exclude: ['pro', 'mini'], usedPrice: 5_250_000, newPrice: 8_999_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-13-pro', brand: 'Apple', name: 'iPhone 13 Pro', match: ['iphone 13 pro'], exclude: ['max'], usedPrice: 7_100_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-13-pro-max', brand: 'Apple', name: 'iPhone 13 Pro Max', match: ['iphone 13 pro max'], usedPrice: 8_300_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-14', brand: 'Apple', name: 'iPhone 14', match: ['iphone 14'], exclude: ['pro', 'plus'], usedPrice: 6_700_000, newPrice: 10_999_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-14-pro-max', brand: 'Apple', name: 'iPhone 14 Pro Max', match: ['iphone 14 pro max'], usedPrice: 10_600_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-15', brand: 'Apple', name: 'iPhone 15', match: ['iphone 15'], exclude: ['pro', 'plus'], usedPrice: 9_000_000, newPrice: 12_999_000, baseStorageGb: 128, variant: '128GB' }),
  phone({ id: 'iphone-15-pro-max', brand: 'Apple', name: 'iPhone 15 Pro Max', match: ['iphone 15 pro max'], usedPrice: 14_200_000, newPrice: 20_999_000, baseStorageGb: 256, variant: '256GB' }),
  phone({ id: 'galaxy-s23-ultra', brand: 'Samsung', name: 'Galaxy S23 Ultra', match: ['s23 ultra'], usedPrice: 10_300_000, baseStorageGb: 256, variant: '12/256GB' }),
  phone({ id: 'galaxy-s23', brand: 'Samsung', name: 'Galaxy S23', match: ['galaxy s23', 'samsung s23'], exclude: ['ultra', 'plus', 'fe'], usedPrice: 6_700_000, baseStorageGb: 256, variant: '8/256GB' }),
  phone({ id: 'galaxy-a54', brand: 'Samsung', name: 'Galaxy A54 5G', match: ['galaxy a54', 'samsung a54'], usedPrice: 3_400_000, baseStorageGb: 128, variant: '8/128GB' }),
  phone({ id: 'redmi-note-13', brand: 'Xiaomi', name: 'Redmi Note 13', match: ['redmi note 13'], exclude: ['pro'], usedPrice: 1_900_000, newPrice: 2_699_000, baseStorageGb: 128, variant: '8/128GB' }),

  // Computers, tablets, audio, consoles, cameras
  { id: 'macbook-air-m1', categoryId: 'electronics', productType: 'laptop', brand: 'Apple', name: 'MacBook Air M1', match: ['macbook air m1', 'macbook air 2020'], usedPrice: 7_400_000, baseStorageGb: 256, variant: '8/256GB' },
  { id: 'macbook-air-m2', categoryId: 'electronics', productType: 'laptop', brand: 'Apple', name: 'MacBook Air M2', match: ['macbook air m2'], usedPrice: 10_800_000, newPrice: 15_499_000, baseStorageGb: 256, variant: '8/256GB' },
  { id: 'ipad-9', categoryId: 'electronics', productType: 'tablet', brand: 'Apple', name: 'iPad 9th Gen', match: ['ipad 9', 'ipad gen 9', 'ipad 9th'], usedPrice: 3_300_000, baseStorageGb: 64, variant: 'Wi-Fi 64GB' },
  { id: 'airpods-pro-2', categoryId: 'electronics', productType: 'headphones', brand: 'Apple', name: 'AirPods Pro (2nd gen)', match: ['airpods pro 2', 'airpods pro gen 2', 'airpods pro 2nd'], usedPrice: 2_300_000, newPrice: 3_799_000 },
  { id: 'ps5', categoryId: 'electronics', productType: 'console', brand: 'Sony', name: 'PlayStation 5', match: ['ps5', 'playstation 5', 'ps 5'], usedPrice: 6_200_000, newPrice: 8_499_000, variant: 'Disc Edition' },
  { id: 'switch-oled', categoryId: 'electronics', productType: 'console', brand: 'Nintendo', name: 'Nintendo Switch OLED', match: ['switch oled'], usedPrice: 3_700_000, newPrice: 4_999_000 },
  { id: 'canon-eos-r50', categoryId: 'electronics', productType: 'camera', brand: 'Canon', name: 'Canon EOS R50', match: ['eos r50', 'canon r50'], usedPrice: 8_600_000, newPrice: 11_999_000, variant: 'Kit 18-45mm' },
  { id: 'sony-a6400', categoryId: 'electronics', productType: 'camera', brand: 'Sony', name: 'Sony A6400', match: ['a6400', 'alpha 6400'], usedPrice: 9_300_000, variant: 'Body + 16-50mm' },

  // Motorcycles (price is for referenceYear)
  { id: 'honda-vario-125', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Honda', name: 'Honda Vario 125', match: ['vario 125'], usedPrice: 15_800_000, referenceYear: 2021, variant: 'CBS ISS' },
  { id: 'honda-vario-160', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Honda', name: 'Honda Vario 160', match: ['vario 160'], usedPrice: 23_500_000, referenceYear: 2023, variant: 'CBS' },
  { id: 'honda-beat', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Honda', name: 'Honda BeAT', match: ['honda beat', 'beat street', 'beat deluxe'], usedPrice: 12_000_000, referenceYear: 2021, variant: 'CBS' },
  { id: 'honda-pcx-160', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Honda', name: 'Honda PCX 160', match: ['pcx 160', 'pcx'], usedPrice: 27_500_000, referenceYear: 2022, variant: 'CBS' },
  { id: 'honda-scoopy', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Honda', name: 'Honda Scoopy', match: ['scoopy'], usedPrice: 17_000_000, referenceYear: 2022 },
  { id: 'yamaha-nmax', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Yamaha', name: 'Yamaha NMAX 155', match: ['nmax'], usedPrice: 24_500_000, referenceYear: 2022, variant: 'Connected' },
  { id: 'yamaha-aerox', categoryId: 'vehicles', productType: 'motorcycle', brand: 'Yamaha', name: 'Yamaha Aerox 155', match: ['aerox'], usedPrice: 21_000_000, referenceYear: 2022, variant: 'Connected' },

  // Cars
  { id: 'toyota-avanza', categoryId: 'vehicles', productType: 'car', brand: 'Toyota', name: 'Toyota Avanza', match: ['avanza'], usedPrice: 158_000_000, referenceYear: 2019, variant: '1.3 G MT' },
  { id: 'honda-brio', categoryId: 'vehicles', productType: 'car', brand: 'Honda', name: 'Honda Brio', match: ['brio'], usedPrice: 135_000_000, referenceYear: 2020, variant: 'Satya E CVT' },
  { id: 'toyota-innova', categoryId: 'vehicles', productType: 'car', brand: 'Toyota', name: 'Toyota Kijang Innova', match: ['innova'], usedPrice: 255_000_000, referenceYear: 2018, variant: '2.0 G AT' },
];

/**
 * Category baselines for items not in the catalog. These keep the result
 * screen useful, and it clearly flags that reference data is limited.
 */
export interface CategoryBaseline {
  categoryId: CategoryId;
  productType: string;
  label: string;
  keywords: string[];
  usedPrice: number;
  referenceYear?: number;
}

export const categoryBaselines: CategoryBaseline[] = [
  // Other Items
  { categoryId: 'other', productType: 'fashion', label: 'Used fashion item', keywords: ['jacket', 'jaket', 'shirt', 'kemeja', 'kaos', 'dress', 'shoes', 'sepatu', 'sneakers', 'bag', 'tas', 'jeans', 'hoodie', 'watch', 'jam tangan', 'uniqlo', 'zara', 'nike', 'adidas'], usedPrice: 350_000 },
  { categoryId: 'other', productType: 'furniture', label: 'Used furniture', keywords: ['sofa', 'chair', 'kursi', 'table', 'meja', 'desk', 'bed', 'kasur', 'lemari', 'wardrobe', 'cabinet', 'rak', 'shelf', 'ikea', 'informa'], usedPrice: 1_200_000 },
  { categoryId: 'other', productType: 'home_appliance', label: 'Used home appliance', keywords: ['fridge', 'kulkas', 'refrigerator', 'washing machine', 'mesin cuci', 'ac', 'air conditioner', 'tv', 'television', 'microwave', 'rice cooker', 'blender', 'vacuum', 'dispenser', 'kipas', 'fan', 'sharp', 'lg', 'polytron'], usedPrice: 1_800_000 },
  { categoryId: 'other', productType: 'collectible', label: 'Collectible', keywords: ['collectible', 'koleksi', 'figure', 'action figure', 'lego', 'vintage', 'antique', 'antik', 'coin', 'koin', 'stamp', 'perangko', 'card', 'kartu', 'hot wheels'], usedPrice: 600_000 },
  // Vehicles
  { categoryId: 'vehicles', productType: 'bicycle', label: 'Used bicycle', keywords: ['bicycle', 'sepeda', 'bike', 'mtb', 'road bike', 'brompton', 'polygon', 'united', 'pacific', 'element', 'fixie', 'lipat'], usedPrice: 2_500_000 },
  { categoryId: 'vehicles', productType: 'car', label: 'Used car', keywords: ['car', 'mobil', 'toyota', 'daihatsu', 'mitsubishi', 'suzuki ertiga', 'sedan', 'suv', 'mpv'], usedPrice: 140_000_000, referenceYear: 2019 },
  { categoryId: 'vehicles', productType: 'motorcycle', label: 'Used motorcycle', keywords: ['motor', 'motorcycle', 'motorbike', 'scooter', 'yamaha', 'honda', 'suzuki', 'kawasaki', 'vespa', 'skuter'], usedPrice: 15_000_000, referenceYear: 2021 },
  { categoryId: 'electronics', productType: 'laptop', label: 'Used laptop', keywords: ['laptop', 'notebook', 'macbook', 'thinkpad', 'asus', 'lenovo', 'acer', 'dell', 'hp pavilion'], usedPrice: 5_000_000 },
  { categoryId: 'electronics', productType: 'camera', label: 'Used camera', keywords: ['camera', 'kamera', 'canon', 'nikon', 'fujifilm', 'sony alpha', 'mirrorless', 'dslr'], usedPrice: 5_500_000 },
  { categoryId: 'electronics', productType: 'smartphone', label: 'Used smartphone', keywords: ['iphone', 'phone', 'smartphone', 'hp', 'samsung', 'galaxy', 'xiaomi', 'redmi', 'oppo', 'vivo', 'realme', 'infinix', 'pixel'], usedPrice: 2_500_000 },
  { categoryId: 'electronics', productType: 'tablet', label: 'Used tablet', keywords: ['ipad', 'tablet', 'tab'], usedPrice: 3_000_000 },
];

/** Last-resort baseline per category, when nothing in the description is recognized. */
export const genericBaselines: Record<CategoryId, CategoryBaseline> = {
  electronics: { categoryId: 'electronics', productType: 'gadget', label: 'Used gadget', keywords: [], usedPrice: 1_500_000 },
  vehicles: { categoryId: 'vehicles', productType: 'other_vehicle', label: 'Used vehicle', keywords: [], usedPrice: 12_000_000, referenceYear: 2020 },
  other: { categoryId: 'other', productType: 'other_goods', label: 'Used item', keywords: [], usedPrice: 500_000 },
};
