import dns from 'node:dns/promises';
import net from 'node:net';
import { env } from '../env';

/* Outbound requests to merchant-supplied URLs (webhooks). Prevents SSRF:
   only http(s), https-only in production, and the destination must resolve to
   public addresses — loopback, private, link-local (cloud metadata),
   CGNAT and unique-local ranges are refused. Hosts listed in
   NG_WEBHOOK_INTERNAL_HOSTS (e.g. the reference shop on the compose network)
   are exempt. Resolution happens right before each request; DNS rebinding
   between check and connect remains a residual risk (documented). */

export class EgressError extends Error {}

function isPrivateV4(ip: string) {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateV6(ip: string) {
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;
  if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateV4(mapped[1]) : false;
}

export function isPrivateAddress(ip: string) {
  return net.isIPv4(ip) ? isPrivateV4(ip) : net.isIPv6(ip) ? isPrivateV6(ip) : true;
}

const internalHosts = () =>
  (process.env.NG_WEBHOOK_INTERNAL_HOSTS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/** Syntactic check for a webhook URL being saved. */
export function validateWebhookUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new EgressError('Webhook URL is not a valid URL.');
  }
  if (u.username || u.password) throw new EgressError('Webhook URL must not contain credentials.');
  const internal = internalHosts().includes(u.hostname.toLowerCase());
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (env.mode !== 'production' || internal))) {
    throw new EgressError(env.mode === 'production' ? 'Webhook URL must use https.' : 'Webhook URL must use http or https.');
  }
  if (!internal && env.mode === 'production' && net.isIP(u.hostname) && isPrivateAddress(u.hostname)) {
    throw new EgressError('Webhook URL must point to a public address.');
  }
  return u;
}

/** Network check right before sending. Dev/test may target localhost. */
export async function assertPublicDestination(raw: string) {
  const u = validateWebhookUrl(raw);
  if (internalHosts().includes(u.hostname.toLowerCase()) || env.mode !== 'production') return;
  const addrs = net.isIP(u.hostname) ? [{ address: u.hostname }] : await dns.lookup(u.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) {
    throw new EgressError('Webhook destination resolves to a non-public address.');
  }
}
