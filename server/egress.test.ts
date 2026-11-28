import { describe, expect, it } from 'vitest';
import { isPrivateAddress, validateWebhookUrl } from './lib/egress';

describe('webhook egress (SSRF protection, security review E-05)', () => {
  it('classifies private, loopback, link-local and metadata addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.5', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1']) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) expect(isPrivateAddress(ip), ip).toBe(false);
  });
  it('rejects credentials and non-http schemes', () => {
    expect(() => validateWebhookUrl('ftp://example.com/x')).toThrow();
    expect(() => validateWebhookUrl('https://user:pw@example.com/x')).toThrow();
    expect(validateWebhookUrl('https://hooks.example.com/noosguard').hostname).toBe('hooks.example.com');
  });
});
