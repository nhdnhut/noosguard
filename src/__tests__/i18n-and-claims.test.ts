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

  it('keeps NoosShield and NoosPulse strictly marked as ROADMAP', () => {
    expect(getProductById('noosshield').status).toBe('ROADMAP');
    expect(getProductById('noospulse').status).toBe('ROADMAP');
    expect(getProductById('api').status).toBe('IN_DEVELOPMENT');
    expect(PRODUCT_CATALOG).toHaveLength(5);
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
