import type { MarketplaceId } from '@/domain/categories';

const LABELS: Record<MarketplaceId, string> = {
  tokopedia: 'Tokopedia',
  shopee: 'Shopee',
  olx: 'OLX',
  facebook: 'Facebook Marketplace',
  other: 'Marketplace',
};

export const marketplaceLabel = (id: MarketplaceId) => LABELS[id] ?? 'Marketplace';
