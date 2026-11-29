import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from '../db';
import { uuid } from '../lib/crypto';
import { clientIp, limiter } from '../lib/clientIp';
import { ApiError, badRequest, parse, readJson } from '../lib/http';
import { opsUrl } from '../services/mail';
import { sendTemplate } from '../services/mailer';

/* Public contact / enterprise inquiries (site → /api/public/inquiries).
   Stored for platform staff (Ops → Inquiries) and, when mail is set up,
   forwarded to the staff address. Five per IP per hour. */

const byIp = limiter(5, 3600_000);
const MODULES = ['noosid', 'noosai', 'api', 'noosshield', 'noospulse'] as const;

export const inquirySchema = z.object({
  companyName: z.string().trim().min(2).max(160),
  businessEmail: z.string().trim().email().max(200),
  industry: z.enum(['banking', 'fintech', 'ecommerce', 'digital_platform', 'other']),
  role: z.string().trim().min(2).max(120),
  transactionVolume: z.string().max(40).optional(),
  integrationInterests: z.array(z.enum(MODULES)).min(1).max(5),
  deploymentRequirements: z.string().min(1).max(60),
  message: z.string().trim().min(20).max(4000),
  locale: z.enum(['vi', 'en']).optional(),
  website: z.string().max(0).optional(), // honeypot: people never fill it
});

export function inquiryRoutes(db: Db) {
  const app = new Hono();
  app.post('/', async (c) => {
    const ip = clientIp(c);
    if (byIp.blocked(ip)) throw new ApiError(429, 'rate_limited', 'Too many messages from this address. Try again in an hour.');
    byIp.hit(ip);
    const b = parse(inquirySchema, await readJson(c));
    if (b.website) throw badRequest('Rejected.');
    const reference = `NG-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${uuid().slice(0, 6).toUpperCase()}`;
    await db.query(
      `INSERT INTO inquiries (id, reference, company, email, industry, role, volume, interests, requirement, message, locale)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [uuid(), reference, b.companyName, b.businessEmail.toLowerCase(), b.industry, b.role, b.transactionVolume || null, b.integrationInterests, b.deploymentRequirements, b.message, b.locale ?? null],
    );
    const to = process.env.NG_STAFF_EMAIL;
    const mailed = to
      ? await sendTemplate(
          db,
          'inquiry_staff',
          to,
          {
            company: b.companyName,
            email: b.businessEmail,
            role: b.role,
            industry: b.industry,
            volume: b.transactionVolume || '—',
            modules: b.integrationInterests.join(', ') || '—',
            focus: b.deploymentRequirements,
            message: b.message,
            reference,
            opsUrl: opsUrl('/ops/inquiries'),
          },
          { locale: 'vi', replyTo: b.businessEmail },
        )
      : false;
    // Receipt to the sender: reference only, never their message text (so the
    // form cannot be used to send arbitrary content to arbitrary addresses).
    void sendTemplate(db, 'inquiry_receipt', b.businessEmail, { company: b.companyName.slice(0, 80), reference, message: '' }, { locale: b.locale === 'en' ? 'en' : 'vi' });
    return c.json({ reference, receivedAt: new Date().toISOString(), emailed: mailed }, 201);
  });
  return app;
}
