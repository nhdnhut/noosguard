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

  it('marks sandbox-live modules AVAILABLE while their unbuilt capabilities stay ROADMAP', () => {
    for (const id of ['noosshield', 'noospulse', 'api'] as const) {
      const p = getProductById(id);
      expect(p.status).toBe('AVAILABLE');
      expect(p.statusNote.en.toLowerCase()).toContain('sandbox');
    }
    const cap = (pid: 'noosshield' | 'noospulse' | 'api', cid: string) =>
      getProductById(pid).capabilities.find((c) => c.id === cid)?.status;
    expect(cap('noosshield', 'ast-analyzer')).toBe('ROADMAP');
    expect(cap('noospulse', 'bot-sequence')).toBe('ROADMAP');
    expect(cap('api', 'psp-webhooks')).toBe('ROADMAP');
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
