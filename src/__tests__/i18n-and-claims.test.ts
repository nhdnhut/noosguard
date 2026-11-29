import { describe, expect, it } from 'vitest';
import { getProductById, PRODUCT_CATALOG } from '../config/products';
import { enMessages } from '../i18n/locales/en';
import { viMessages } from '../i18n/locales/vi';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') {
    return [prefix];
  }
  if (Array.isArray(obj)) {
    return [
      `${prefix}[]`,
      ...(obj.length > 0 ? collectKeys(obj[0], `${prefix}[0]`) : []),
    ];
  }
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const nextPrefix = prefix ? `${prefix}.${k}` : k;
    keys.push(...collectKeys(v, nextPrefix));
  }
  return keys;
}

describe('i18n key parity and honest claims enforcement', () => {
  it('maintains 100% recursive key parity between vi and en dictionaries', () => {
    const viKeys = collectKeys(viMessages).sort();
    const enKeys = collectKeys(enMessages).sort();
    expect(viKeys).toEqual(enKeys);
  });

  it('lists only what runs: every module and capability is AVAILABLE, nothing is described as a plan', () => {
    expect(PRODUCT_CATALOG).toHaveLength(5);
    for (const p of PRODUCT_CATALOG) {
      expect(getProductById(p.id).status).toBe('AVAILABLE');
      for (const c of p.capabilities) expect(c.status).toBe('AVAILABLE');
    }
    expect(JSON.stringify(PRODUCT_CATALOG)).not.toMatch(/roadmap|lộ trình|coming soon|planned/i);
  });

  it('contains zero prohibited regulatory certification or fabricated metric claims', () => {
    const serialized = `${JSON.stringify(viMessages)} ${JSON.stringify(enMessages)}`;
    const prohibited = [
      'PCI DSS Certified',
      'SBV Approved',
      '100Gbps+',
      '$48,295',
      'SOC 2 Type II Certified',
    ];
    for (const phrase of prohibited) {
      expect(serialized).not.toContain(phrase);
    }
  });
});
