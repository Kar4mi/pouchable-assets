import { Product } from './catalog';

export interface SubBrandGroup {
  name: string;
  count: number;
  sampleProduct: Product;
}

export function getProductSubBrand(product: Product): string | null {
  const brand = product.brandName.toLowerCase();
  const n = product.name.toLowerCase();

  if (brand === 'pablo') {
    if (n.includes('exclusive')) return 'Exclusive';
    if (n.includes('gold')) return 'Gold';
    if (n === 'red' || n.startsWith('red ')) return 'Red';
    return 'Classic';
  }

  if (brand === 'cuba') {
    if (n.includes('black')) return 'Black';
    if (n.includes('white')) return 'White';
    if (n.includes('ninja')) return 'Ninja';
    if (n.includes('exclusive')) return 'Exclusive';
    return 'Classic';
  }

  if (brand === 'killa') {
    if (n.includes('exclusive')) return 'Exclusive';
    return 'Classic';
  }

  if (brand === 'velo') {
    if (n.includes('shift')) return 'Shift';
    if (n.includes('flame')) return 'Flame';
    if (n.includes('freezing') || n.includes('storm')) return 'Freezing';
    if (n.includes('mini') || product.format === 'Mini') return 'Mini';
    return 'Classic';
  }

  if (brand === 'zyn') {
    if (n.includes('mini') || product.format === 'Mini') return 'Mini Dry';
    return 'Slim';
  }

  if (brand === 'iceberg') {
    if (n.includes('arasaka')) return 'Arasaka';
    if (n.includes('gum')) return 'Gum';
    if (n.includes('black') || n.includes('emerald')) return 'Black & Emerald';
    return 'Classic';
  }

  if (brand === 'loop') {
    if (
      n.includes('hot') ||
      n.includes('jalapeño') ||
      n.includes('habanero') ||
      n.includes('chili') ||
      n.includes('spicy')
    ) {
      return 'Hot & Spicy';
    }
    if (n.includes('mini') || product.format === 'Mini') return 'Mini';
    if (n.includes('mint')) return 'Mint';
    return 'Classic';
  }

  if (brand === 'ace') {
    if (n.includes('ace x')) return 'Ace X';
    return 'Classic';
  }

  if (brand === 'lucy') {
    if (n.includes('breaker')) return 'Breakers';
    return 'Classic';
  }

  if (brand === 'fumi') {
    if (n.includes('fiery')) return 'Fiery';
    if (n.includes('salty')) return 'Salty';
    return 'Classic';
  }

  return null;
}

export function getSubBrandsForBrand(catalog: Product[], brandName: string): SubBrandGroup[] {
  const target = brandName.toLowerCase();
  const map = new Map<string, SubBrandGroup>();

  for (const p of catalog) {
    if (p.brandName.toLowerCase() !== target) continue;
    const sub = getProductSubBrand(p);
    if (!sub) continue;
    const existing = map.get(sub);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(sub, { name: sub, count: 1, sampleProduct: p });
    }
  }

  const groups = Array.from(map.values()).sort((a, b) => b.count - a.count);
  return groups.length >= 2 ? groups : [];
}
