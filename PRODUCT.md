# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Enterprise evaluators and hackathon judges, with equal weight.** NoosGuard is built as a real platform from a real company (Noosforge) and will be shown at a tech hackathon. The public site must be credible to real enterprise buyers, such as CTOs, CISOs and risk or fraud leads at Vietnamese PSPs, banks and digital-commerce platforms who are deciding whether to pilot or integrate. It must also be clear to hackathon judges, who assess technical depth and honesty in a short demo.
- **Security and FraudOps operators** use the Admin Console (`/admin/*`) to review organizations, products, integrations, security events, AI governance (`ng-window-v1`), RBAC structure and settings.
- **Integrating engineers** read the sandbox contracts (NoosGuard API, NoosID signing) to judge how hard integration would be.

## Product Purpose

NoosGuard is the flagship security and transaction-risk intelligence platform from Noosforge, a lab for research, cryptography engineering and AI experimentation. It combines cryptographic device identity (NoosID), explainable risk AI (NoosAI), and enterprise integration (NoosGuard API). It also includes the planned protections NoosShield and NoosPulse. Together these help businesses secure digital transactions and keep human accountability over them. In Milestone 1, success means a corporate site, an enterprise deployment experience, a product ecosystem with honest status, and an initial admin shell. All of it has to hold up under scrutiny from buyers and judges.

## Positioning

NoosGuard is a **complementary trust layer** that runs *alongside* existing banks, PSPs and card networks and never replaces them. Its mechanism has three parts:

- device-bound cryptographic signing of a fixed 10-field `approve`/`deny` payload;
- an explainable 3-class risk window (`ng-window-v1`) that refuses to propose policy below 5 signed orders;
- human-in-the-loop governance designed with Vietnamese regulation in mind (SBV Circular 77/2025/TT-NHNN, Circular 53/2026/TT-NHNN).

The product states its implementation status openly and makes a point of it.

## Operating Context

- Hierarchy: **Noosforge** (organization) → **NoosGuard** (platform) → **NoosID · NoosAI · NoosGuard API · NoosShield · NoosPulse** (modules).
- Public routes: `/`, `/platform`, `/solutions`, `/ecosystem`, `/about`, `/contact`, `/architecture`, `/security`, `/enterprise`, `/products`, `/products/:slug`, `/privacy`, `/terms`.
- Admin routes: `/admin` (+ `/login`), `/organizations`, `/products`, `/integrations`, `/security`, `/ai`, `/access`, `/settings`. The admin is a real console on the NoosGuard service (`server/`): password sign-in, four roles, live sandbox data.
- Amazoo (https://github.com/nhdnhut/amazoo) is the live sandbox merchant: its card checkout calls NoosGuard (NoosID signing, NoosPulse, NoosShield telemetry, verdicts, held-order webhooks). The hackathon demo runs both locally (`npm run demo` or `docker compose up`).
- `/enterprise` contains the 5-layer C4 target architecture, the deployment models, a 5-stage onboarding stepper, and a Zod-validated consultation form that returns a client-only demonstration receipt.
- Amazoo appears only as an ecosystem reference merchant in sandbox docs and admin listings. Its storefront, checkout and live payments are out of scope.
- Regulatory frame: Vietnamese banking circulars above, plus PCI DSS v4.0.1 Req. 6.4.3 / 11.6.1 for NoosShield. These are always worded as "designed with consideration for" and never as compliance or certification.

## Capabilities and Constraints

- Status governance follows `docs/PRODUCT_STATUS_MATRIX.md`. `AVAILABLE` means implemented, testable and bounded. `IN_DEVELOPMENT` means contracts are progressing. `ROADMAP` means designed but not implemented.
- Available in the sandbox (running with Amazoo): NoosID browser P-256 (`extractable=false`) enrollment, unlink and 10-field canonical signing; NoosGuard API (6 ops, HTTP 409 idempotency, 15-minute policy snapshots, signed webhooks); NoosAI `ng-window-v1` on live 5-minute windows with the `< 5` signed-order lock and maker-checker human review; NoosShield script inventory and tamper / CSP alerts; NoosPulse device and BIN velocity.
- In development: out-of-time and unseen-merchant evaluation.
- Roadmap: native hardware attestation (StrongBox, App Attest, RASP); FIDO2/SPC/DBSC; GNN plus NoosCopilot; NoosShield AST/ML analysis and exfiltration monitoring; NoosPulse Redis scale-out and bot scoring; a live PSP adapter and settlement; OIDC + hardware-MFA console sign-in.
- API secret keys are shown once and stored hashed; webhook secrets are encrypted at rest. Development secrets are fixed and refused in production mode.
- Stack: React 19, TypeScript, React Router 7, Vite 6, Tailwind v4, Zod, Phosphor Icons, Framer Motion, Vitest (SPA); Hono + PostgreSQL / PGlite + tsx (NoosGuard service). User-chosen AI scope: ng-window-v1 only — no LLM in this build.

## Brand Commitments

All of the following are binding:

- **Honest status governance.** Every capability carries `AVAILABLE` / `IN_DEVELOPMENT` / `ROADMAP`. Benchmarks and regulatory references are always caveated.
- **Vietnamese-first, bilingual.** `vi` is the default locale and `en` is a full parallel. Every user-facing string goes through the type-checked i18n dictionaries (`src/i18n/locales/{vi,en}`).
- **Names and tagline.** The Noosforge → NoosGuard → five-module naming is fixed. The tagline is "Human Centered. AI Powered." and the origin line is "NOOSFORGE — WE BEGIN HERE." The existing Noos mark assets are in `public/noos-mark-*.png` and `public/favicon.svg`.
- **Never a payment processor.** NoosGuard is always positioned as a complementary layer and never as a bank, PSP or card network.

## Evidence on Hand

- `docs/PRODUCT_STATUS_MATRIX.md` and `docs/ARCHITECTURE.md` record capability scope and boundaries.
- NoosAI benchmark: `87.17%` accuracy, `0.844` Macro-F1 and `79.43%` review recall, measured on **600 synthetic test windows (180 groups)** only. It must never be presented as a live fraud-catch claim.
- Contact: `architecture@noosforge.dev`. Canonical URL: `https://noosguard.noosforge.dev`.
- **Open:** the user said more evidence exists beyond the repo (team, pilots, awards or a live demo) but has not yet named it. Until it is provided, future work must not invent customers, pilots, partners, testimonials, press, certifications, team bios or pricing.

## Product Principles

1. **Show the boundary.** Every claim states what is real today and what is planned; candor is the credibility.
2. **Complement, don't replace.** Frame every flow as working alongside existing payment and banking infrastructure.
3. **Humans decide.** AI proposes and explains, and accountable people approve. The product keeps maker-checker separation and auditability visible.
4. **Engineered, not asserted.** Lead with mechanisms (keys, payloads, thresholds, contracts) over adjectives, so both a CISO and a judge can verify them.
5. **Vietnamese context first.** Design for Vietnamese enterprises and regulation, with English as an equal peer.

## Accessibility & Inclusion

- Full parity between Vietnamese and English. Layouts must hold Vietnamese diacritics and longer strings.
- The site has dark and light themes, and both must meet contrast requirements. The existing token notes target body text at ≥ 9:1 and accent text at ≥ 5.9:1.
- The admin trend chart has an accessible equivalent (`AccessibleTrendChart`). Data visualizations should keep text or tabular alternatives.
