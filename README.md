# NoosGuard — Corporate Website, Enterprise Solutions & Admin Console

> **Noosforge** (`Organization`) → **NoosGuard** (`Platform`) → **NoosID · NoosAI · NoosGuard API · NoosShield · NoosPulse** (`Modules`)  
> Philosophy: **Human Centered. AI Powered.**

---

## 1. Overview & Milestone Scope

This repository implements Milestone 1 of **NoosGuard**, the flagship security and transaction-risk intelligence platform developed under the **Noosforge** technology laboratory:

1. **Corporate Website (`/`, `/platform`, `/solutions`, `/ecosystem`, `/about`, `/contact`, `/architecture`, `/security`)**: Establishes NoosGuard's positioning as a complementary trust infrastructure layer—not a bank, payment gateway, or card network.
2. **Enterprise Deployment Experience (`/enterprise`)**: Presents the interactive 5-layer C4 target architecture, deployment models, interactive 5-stage onboarding workflow, and a Zod-validated consultation inquiry form with transparent client-only demonstration receipts.
3. **Product Ecosystem (`/products` and `/products/:slug`)**: Details `NoosID`, `NoosAI`, `NoosGuard API`, `NoosShield`, and `NoosPulse` with explicit `AVAILABLE`, `IN_DEVELOPMENT`, and `ROADMAP` status governance.
4. **Initial Admin Console (`/admin/*`)**: Provides a distinct, responsive operational shell covering Overview, Organizations, Products, Integrations, Security Events, AI Governance (`ng-window-v1`), RBAC Access Structure, and Settings.

**Strict Scope Boundary**: `Amazoo` is represented strictly as an associated ecosystem reference merchant in sandbox documentation and Admin organization listings. Amazoo's storefront, shopping cart, checkout flow, and live payment processing are outside this milestone.

---

## 2. Tech Stack & Project Structure

- **Runtime**: React 19, TypeScript 5.8, React Router DOM 7, Zod 3, Phosphor Icons (`@phosphor-icons/react`)
- **Build & Styling**: Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), custom CSS variables (`src/styles/tokens.css`)
- **Testing**: Vitest 3 + React Testing Library + JSDOM (`npm test`)

```text
├── design-system/noosguard/   # Design System Master & Admin override specs
├── docs/                      # Architecture boundaries & Product Status Matrix
├── public/                    # favicon.svg, robots.txt, sitemap.xml, _headers
└── src/
    ├── app/
    │   ├── layouts/           # PublicLayout & AdminLayout
    │   └── routes/            # public/, enterprise/, products/, admin/*
    ├── components/
    │   ├── admin/             # AdminSidebar, AdminTopbar, DemoBanner, AccessibleTrendChart
    │   ├── architecture/      # TrustNetworkHeroDiagram, FragmentedVsUnifiedDiagram, EnterpriseC4Canvas, DeploymentStageStepper, AiWindowInspector
    │   ├── common/            # BrandLogo, StatusBadge, Button, SectionHeader, ErrorBoundary
    │   ├── enterprise/        # EnterpriseInquiryForm
    │   └── navigation/        # PublicNavbar, PublicFooter
    ├── config/                # brand.ts, products.ts, adminDemoData.ts
    ├── hooks/                 # useDocumentMeta.ts, usePreferences.ts
    ├── i18n/                  # I18nProvider.tsx + type-checked vi/ and en/ dictionaries
    ├── modules/ai/            # Deterministic ng-window-v1 Softmax (T=1.25) engine
    ├── styles/                # tokens.css & index.css
    └── types/                 # product.ts, admin.ts, inquiry.ts, i18n.ts
```

---

## 3. Quick Start & Commands

Requires **Node.js `>= 20.18.0`** and **npm**.

```bash
# 1. Install dependencies
npm install

# 2. Configure local environment variables (optional; no secrets required)
cp .env.example .env.local

# 3. Start local development server
npm run dev

# 4. Run TypeScript check
npm run typecheck

# 5. Run automated tests
npm test

# 6. Build production bundle (runs tsc --noEmit + vite build)
npm run build
```

---

## 4. Environment Variables

See [`.env.example`](./.env.example):

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_APP_ENV` | Explicit runtime mode marker | `demo` |
| `VITE_PUBLIC_SITE_URL` | Base URL for canonical link tags | `https://noosguard.noosforge.dev` |

Never place API keys, HMAC secrets, or private credentials in `VITE_*` variables or frontend code.

---

## 5. Security & Admin Authentication Limitations

- **Frontend-Only Admin Shell**: `/admin/*` establishes the UI layout, data schema structure, and interactive `ng-window-v1` workbench. It does **not** connect to a live OIDC identity provider or backend authorization server in Milestone 1.
- **No Simulated Client Authorization**: We intentionally do not provide fake login forms or client-side role switchers pretending to grant privileged access. All simulated rows are clearly badged `DEMO`.
- **No Fake Secret Generators**: `/admin/integrations` intentionally omits client-side API key generators. Secret provisioning must occur in server-side KMS/HSM.
- **Required Backend Contracts**: See `/admin/access` and [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for required server-side OIDC + hardware MFA sessions, `tenant_id` enforcement, maker-checker controls, and separated `audit_event` logging.

---

## 6. Product Capability & Status Matrix

See [`docs/PRODUCT_STATUS_MATRIX.md`](./docs/PRODUCT_STATUS_MATRIX.md) for the full breakdown:

| Module | Status | Honest Scope |
| --- | --- | --- |
| **NoosID** | `AVAILABLE` (Browser Sandbox) / `ROADMAP` (Hardware) | P-256 `extractable=false` browser key enrollment & 10-field canonical signing available in sandbox; StrongBox, App Attest, FIDO2/SPC & RASP on Roadmap. |
| **NoosAI (`ng-window-v1`)** | `AVAILABLE` (Sandbox Model) / `IN_DEVELOPMENT` (Out-of-time) / `ROADMAP` (GNN & Copilot) | 3-class Softmax (`T = 1.25`) with `< 5` signed-order proposal lock; benchmark metrics (`87.17%` accuracy) measured on 600 synthetic test windows only. |
| **NoosGuard API** | `IN_DEVELOPMENT` | 6-op REST contract, HTTP 409 idempotency, and policy snapshot specification evolving into multi-tenant endpoints + PSP raw-body webhooks. |
| **NoosShield** | `ROADMAP` | Client-side DOM skimming telemetry (`MutationObserver`), AST/ML inspection, and PCI DSS 6.4.3 / 11.6.1 workflow automation planned. |
| **NoosPulse** | `ROADMAP` | Pre-authorization Redis sliding-window BIN velocity, bot sequence scoring, and adaptive challenges planned. |

---

## 7. Deployment

Build artifacts output to `dist/` (`npm run build`). Any static host or CDN (Cloudflare Pages, Vercel, Netlify, Nginx) serving SPAs should map all unknown non-asset routes to `index.html` and apply the security headers documented in `public/_headers`.
