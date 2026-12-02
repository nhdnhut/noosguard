<a id="top"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/noos-mark-sky.png">
  <img src="public/noos-mark-sky-deep.png" alt="NoosGuard" width="96">
</picture>

<h1>NoosGuard</h1>

<p><b>Trust infrastructure for every digital payment</b></p>

<p>Stops payment fraud <b>before the money moves</b>: six explainable checks,<br>the owner's own passkey, and an AI assistant that acts only when you click <b>Agree</b>.</p>

<p>
<a href="https://site.noosguard.workers.dev"><img src="https://img.shields.io/website?url=https%3A%2F%2Fsite.noosguard.workers.dev&style=for-the-badge&label=live%20demo&up_message=online&down_message=offline" alt="Live demo"></a>
<a href="#7c-tests"><img src="https://img.shields.io/badge/E2E-9%2F9%20passed-2EAD33?style=for-the-badge" alt="E2E 9/9 passed"></a>
<a href="#7c-tests"><img src="https://img.shields.io/badge/tests-227%20passed-2EAD33?style=for-the-badge&logo=vitest&logoColor=white" alt="227 unit and API tests passed"></a>
<img src="https://img.shields.io/badge/payments-sandbox%20only-F5A623?style=for-the-badge" alt="Sandbox payments only">
</p>

<p>
<img src="https://img.shields.io/badge/Node.js-22-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22">
<img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Hono-4-E36002?style=flat-square&logo=hono&logoColor=white" alt="Hono">
<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19">
<img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
<img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
<img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16">
<img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15 (Amazoo)">
<br>
<img src="https://img.shields.io/badge/Passkeys-WebAuthn-3423A6?style=flat-square&logo=webauthn&logoColor=white" alt="Passkeys / WebAuthn">
<img src="https://img.shields.io/badge/Claude-AI_assistant-D97757?style=flat-square&logo=claude&logoColor=white" alt="Claude AI assistant">
<img src="https://img.shields.io/badge/Stripe-test_mode-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe test mode">
<img src="https://img.shields.io/badge/PayPal-sandbox-003087?style=flat-square&logo=paypal&logoColor=white" alt="PayPal sandbox">
<img src="https://img.shields.io/badge/Docker_Compose-deploy-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose">
<img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white" alt="Cloudflare Workers">
<a href="https://www.conventionalcommits.org"><img src="https://img.shields.io/badge/Conventional_Commits-1.0-FE5196?style=flat-square&logo=conventionalcommits&logoColor=white" alt="Conventional Commits"></a>
</p>

<p>
<a href="#1-try-it-now"><b>Try it</b></a> · <a href="#4-using-the-api---the-real-merch-shop-code"><b>API integration</b></a> · <a href="#5-v1-api-reference"><b>API reference</b></a> · <a href="#7-running-and-deploying"><b>Run & deploy</b></a> · <a href="docs/HANDOFF.md"><b>Technical handoff</b></a> · <a href="README.md"><b>Tiếng Việt</b></a>
</p>

</div>

---

> Topics: **AI assistant · Cybersecurity · Anti-fraud**  
> Noosforge → **NoosGuard** (platform) → **NoosID · NoosShield · NoosPulse · NoosAI · AI assistant · API/SDK**

> **Authors:** Nguyễn Huỳnh Đăng Nhựt ([@nhdnhut](https://github.com/nhdnhut)), AI - UIT · Hoàng Lê Khiêm ([@hoanglekhiem1-lab](https://github.com/hoanglekhiem1-lab)), APCS - HCMUS

> **Why we built it**
>
> NoosGuard grew out of the team's study, research and hands-on look at how security works in online payment ecosystems, especially the widely used and widely integrated ones: Stripe, PayPal and the VISA, Mastercard and NAPAS card networks.
>
> Online card payments give both shoppers and businesses broad reach. With that reach come risks: payment details are stolen, transactions are abused, and fraud is automated.
>
> While studying the field, the team focused on a few groups of threat behaviour:
>
> - **Card Testing / Card Enumeration:** stolen card details are tried in many payment or verification attempts to find out which ones still work.
> - **Online Card Skimming:** a compromised website or payment component secretly collects the payment details a shopper types in.
> - **Phishing & Fake Checkout:** a fake payment page tricks people into handing over personal and payment data.
> - **Automated Fraud & Device Abuse:** automation tools, devices or distributed sessions carry out abnormal activity and make fraud harder to recognise.
>
> Automation and AI make these behaviours harder to recognise, analyse and respond to. This is not only a problem for large payment platforms; it hits small and medium businesses directly, and they rarely have the resources to build a dedicated fraud monitoring and prevention system.
>
> From these observations, the team built **NoosGuard** as an additional security layer that combines device recognition, owner verification, behaviour analysis, anomaly detection and AI-assisted decisions.
>
> The project does not aim to replace existing payment gateways. It studies how an independent security layer can work alongside them to reduce risk before a transaction goes through.

### NOOSGUARD - Landing page

![Fraud moves in milliseconds. NoosGuard checks every payment before the money moves.](docs/images/en-hero.jpg)

### Demo

<p align="center"><a href="https://github.com/nhdnhut/noosguard/releases/download/demo-video/NoosGuard-Demo-en.mp4"><img src="docs/images/en-demo.gif" alt="Clips from the demo video: Amazoo checkout, NoosID passkey approval, NoosPulse stopping card testing, payment map, AI assistant, platform admin" width="100%"></a></p>
<p align="center"><sub>A 15-second excerpt. <b><a href="https://github.com/nhdnhut/noosguard/releases/download/demo-video/NoosGuard-Demo-en.mp4">Watch the full video (English, MP4 1080p, 135 MB)</a></b> · <a href="https://github.com/nhdnhut/noosguard/releases/download/demo-video/NoosGuard-Demo-vi.mp4">Vietnamese version</a> · <a href="https://github.com/nhdnhut/noosguard/releases/tag/demo-video">Release page</a><br>Recorded on the live system with the jury accounts; payments are Stripe test mode and PayPal sandbox.</sub></p>

NoosGuard is an anti-fraud layer that runs **next to** an online shop's payment provider (Stripe,
PayPal…). Every order is checked **before money moves**, then **allowed**, **held for a person**, or
**denied**, always with reasons. The **AI assistant (Claude)** reads the business's real data,
analyses it, and **acts on the user's behalf when they click “Agree”**, with their own permissions and
an audit trail.

| Layer | What it does | Topic |
|---|---|---|
| **NoosPulse** | Stops card-testing botnets by velocity and block lists | Cybersecurity |
| **Device signature** | A non-extractable browser P-256 key signs the exact 10 fields of the order | Anti-fraud |
| **NoosID** | The account owner approves with a passkey, seeing the exact amount and shop; no password or OTP to be phished | Anti-fraud |
| **NoosShield** | Detects foreign scripts reading the card field on the checkout page (Magecart) | Cybersecurity |
| **NoosAI** | ML models and fraud-ring graphs, every score explained; new models need a second approver | Cybersecurity |
| **AI assistant** | Understands requests, analyses, proposes actions, executes them when the user agrees | AI assistant |

## Real-world problems

### Evidence and how we studied it

Besides technical documents and public reports, the team gathered, observed and classified material on fraud in the online payment ecosystem.

Part of this material comes from online communities that advertise, trade or discuss services and behaviour linked to payment fraud.

The aim of this section is not to reproduce those activities. It records the real threat landscape, identifies the groups of behaviour, and looks for signals that can feed into the research, design and testing of NoosGuard.

### 1. Underground activity

The images below illustrate activity the team observed and classified during the research.

<table>
<tr>
<td width="50%" valign="top">
  <img src="docs/images/evidence/card-checker.png" alt="Card Testing tools and scripts" width="100%">
  <br>
  <sub><b>01 - Card Testing & Payment Card Abuse</b><br>
  Apps, tools and scripts shared or advertised in online communities that show signs of testing card details through payment gateways such as Stripe/Braintree.</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/images/evidence/card-skimmer.png" alt="Phishing and card skimming evidence" width="100%">
  <br>
  <sub><b>02 - Phishing & Fake Payment Interfaces</b><br>
  Signs of building, distributing or advertising fake payment interfaces that collect user information and payment data.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
  <img src="docs/images/evidence/chat-data.png" alt="Underground fraud-related discussions" width="100%">
  <br>
  <sub><b>03 - Underground Fraud-related Services</b><br>
  Conversations, service adverts and other signs of trading stolen data and payment fraud.</sub>
</td>
<td width="50%" valign="top">
  <img src="docs/images/evidence/amazon-check.png" alt="Automated fraud and suspicious account activities" width="100%">
  <br>
  <sub><b>04 - Automated Activities & Device Abuse</b><br>
  Signs of automation, account checking and abnormal access on e-commerce platforms.</sub>
</td>
</tr>
</table>

<p align="center">
  <sub><i>Evidence collected for research and threat-intelligence purposes. Sensitive information and identifying details have been redacted.</i></sub>
</p>

> **Research note:** this material was gathered from activity and content observed in the wild. Because it comes from communities that do not use standard language, some images may contain words, jargon or phrasing unsuited to an academic tone. The team kept the context needed for the material to stay truthful, and removed sensitive information and unneeded content before publishing.

### 2. Related reports and material

Besides the observed material, the team consulted public documents from organisations that work directly in payments and retail.

| Source | Content |
|---|---|
| [Stripe - How Stripe Responded to a Wave of Card Testing Attacks](https://stripe.com/newsroom/news/card-testing-surge) | Stripe's report on a wave of card testing, including small or zero-value attempts and the difficulty of spotting abnormal activity. |
| [Stripe - What Is Card Testing Fraud?](https://stripe.com/resources/more/what-is-card-testing-fraud-heres-how-you-can-protect-your-business) | How card testing works, how to recognise it and how to prevent it. |
| [Walmart - Annual Report 2026](https://stock.walmart.com/sec-filings/all-sec-filings/content/0000104169-26-000055/wmt-20260131.htm) | Disclosures on the business, cybersecurity risks and the protection of information and data in a large retail ecosystem. |

These documents give a view of the security risks and protection requirements in payments, e-commerce and retail. They are also the basis for the team's further study of independent protection layers for systems with limited resources. Industry reports are used as references for context and security risk; they are not taken as proof that a given organisation has met every form of fraud mentioned in this section.

### 3. How the evidence shaped our solution

The observed groups of behaviour guided the research and the building of the matching parts of NoosGuard. From there, the team proposes the following:

| Threat | Approach | Related part |
|---|---|---|
| Card Testing | Analyse abnormal transaction frequency and behaviour | NoosPulse |
| Device Abuse | Recognise and verify device signals | Device Signing / NoosID |
| Phishing & Fake Checkout | Verify the owner and monitor payment components | NoosID / NoosShield |
| Suspicious Scripts | Detect unauthorised scripts on the payment page | NoosShield |
| Fraud Networks | Analyse relationships and propagate risk signals | NoosAI |
| Complex Security Events | Help analyse, explain and handle alerts | AI Assistant |

To test this approach, the team rebuilt these behaviours as simulated attack scenarios in the **Sandbox Lab** (Test mode, no real card data) and measured the results on the running system (the run used to record the demo video):

| Simulated scenario | Matching behaviour | Measured result |
|---|---|---|
| `card_testing` | A botnet tries 60 cards through one payment gateway | **59/60** attempts stopped before the bank (57 by NoosPulse, 2 held by the model) |
| `ato` | Right password, wrong device | **12/12** account takeovers blocked |
| `skimmer` | A foreign script listens on the card field of the payment page | NoosShield raised **3 alerts** (`DOM_INPUT_LISTENER`, `NEW_SCRIPT`, `DOM_SCRIPT_ADDED`) |

> This is why the team took these problems as the guide and shared goal for the project. How the solution was built and tested is described in the sections that follow.

### The solutions illustrated

<table>
<tr>
<td width="50%"><img src="docs/images/en-checkout-noosid.jpg" alt="Amazoo checkout asks the owner to confirm in NoosID"><br><sub><b>Shoppers:</b> a real order on the Amazoo demo shop asks the card owner to confirm</sub></td>
<td width="50%"><img src="docs/images/en-passkey.jpg" alt="NoosID passkey approval on a phone"><br><sub><b>NoosID:</b> one tap with a passkey, showing the exact amount and shop</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/en-fraud-ring.jpg" alt="NoosAI fraud-ring graph"><br><sub><b>NoosAI:</b> shared devices and cards linked into fraud rings, each one explained</sub></td>
<td width="50%"><img src="docs/images/en-assistant.jpg" alt="AI assistant proposes an action, the user clicks Agree"><br><sub><b>AI assistant:</b> it prepares the action; it runs only after you click <b>Agree</b></sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/en-ops.jpg" alt="Platform operations console"><br><sub><b>Operations:</b> one console for the platform team, with its own assistant</sub></td>
<td width="50%"><img src="docs/images/en-results.jpg" alt="Results measured in the Sandbox Lab"><br><sub><b>Measured</b> in our Sandbox Lab (simulated attacks) and on the live product</sub></td>
</tr>
</table>

<sub>Frames from the 75-second English product video, recorded on the live product.</sub>

<p align="center"><img src="docs/images/en-noosid.jpg" alt="The NoosID app on a phone: welcome screen, payment approvals history, passkeys" width="100%"></p>
<p align="center"><sub><b>NoosID</b> (<a href="https://id.noosguard.workers.dev">id.noosguard.workers.dev</a>): the cardholder sees the exact amount, shop and order, then approves with a <b>passkey</b> or refuses. No password and no SMS code to be tricked out of.</sub></p>

<p align="center"><img src="docs/images/en-noosshield.jpg" alt="Security monitoring page, NoosShield tab, list of payment-page alerts" width="100%"></p>
<p align="center"><sub><b>NoosShield</b> (Dashboard → Shield &amp; Pulse): a script that listens on the card-number field (<code>DOM_INPUT_LISTENER</code>) or is missing from the page's authorised script list (<code>NEW_SCRIPT</code>) becomes an alert. Captured from Sandbox Lab data in Test mode.</sub></p>

### Architecture and the life of one payment

<p align="center"><img src="docs/images/vi-architecture.jpg" alt="NoosGuard architecture diagram" width="100%"></p>
<p align="center"><sub><b>Architecture</b> (diagram labels in Vietnamese): NoosGuard runs next to the payment provider. The shop calls the <code>/v1</code> API; money still flows through Stripe/PayPal, and only once NoosGuard allows it.</sub></p>

<p align="center"><img src="docs/images/vi-transaction-flow.jpg" alt="One payment through five checks" width="100%"></p>
<p align="center"><sub><b>One payment:</b> five checks each record their reason; the result is ALLOW, HOLD for review, or DENY, and a reviewer's decision becomes a NoosAI training label.</sub></p>

### Logic diagrams

The four diagrams below are written in [Mermaid](https://mermaid.js.org): GitHub draws them directly, and they can be edited as text.

#### 1. Hosting: the sites, their addresses and the server

```mermaid
flowchart LR
  subgraph U["Users"]
    buyer["Shopper<br/>browser · phone"]
    merchant["Business · seller"]
    staff["NoosGuard staff"]
    dev["Developer · jury"]
  end

  subgraph CF["Cloudflare · *.noosguard.workers.dev"]
    site["site.<br/>website · SDK · docs"]
    dash["dash.<br/>business dashboard"]
    admin["admin.<br/>platform admin"]
    idw["id.<br/>NoosID (PWA)"]
    amz["amazoo.<br/>demo marketplace"]
    mer["merch.<br/>demo shop"]
  end

  subgraph HOST["One server · Docker Compose"]
    direction TB
    tg["tunnel-guard"]
    ts["tunnel-shop"]
    tm["tunnel-merch"]
    caddy["Caddy<br/>serves only requests carrying the Worker secret"]
    ng["noosguard :8787<br/>API · console · NoosID · background jobs"]
    amzapp["amazoo :3000<br/>Next.js 15"]
    merapp["merch :8080<br/>Hono + React"]
    pg[("PostgreSQL 16<br/>noosguard · amazoo · merch")]
    e2e["e2e-runner<br/>Playwright · 9 journeys"]
    wp["wp-test<br/>WooCommerce (optional)"]
  end

  subgraph EXT["Outside services (test mode)"]
    stripe["Stripe test mode"]
    paypal["PayPal sandbox"]
    claude["Claude · Anthropic API<br/>via the team gateway"]
    smtp["SMTP · email"]
  end

  buyer --> amz & mer & idw
  merchant --> dash
  staff --> admin
  dev --> site
  site & dash & admin & idw --> tg
  amz --> ts
  mer --> tm
  tg & ts & tm --> caddy
  caddy --> ng & amzapp & merapp
  ng & amzapp & merapp --> pg
  amzapp -- "SDK · /v1" --> ng
  merapp -- "SDK · /v1" --> ng
  wp -- "plugin · /v1" --> ng
  e2e -- "runs against the live addresses" --> CF
  amzapp & merapp --> stripe & paypal
  ng --> claude & smtp
```

<sub><code>site.</code> <code>dash.</code> <code>admin.</code> <code>id.</code> are four Workers in front of the same NoosGuard app; each Worker sends a page to the address that owns it. The Quick Tunnel address changes after every restart, and <code>watchdog.sh</code> (cron, every 3 minutes) re-points the Workers.</sub>

#### 2. API groups and who may call them

```mermaid
flowchart LR
  shopsrv["Shop server<br/>SDK @noosguard/node"] -- "secret key ngk_" --> v1
  browser["Browser<br/>noosguard.js"] -- "public key ngp_ + origin" --> shield
  phone["NoosID app"] -- "passkey WebAuthn" --> nid
  console["Dashboard · Admin"] -- "session + CSRF" --> capi
  psp["Stripe · PayPal"] -- "signed webhook" --> conn
  runner["e2e-runner"] -- "internal token" --> internal
  public["Anyone"] --> pub

  subgraph NG["NoosGuard server · Hono"]
    v1["/v1/*<br/>sessions · devices · events<br/>checkout pages · pulse · risk"]
    shield["/v1/shield/* · /sdk/*"]
    nid["/noosid/api/*"]
    capi["/api/*<br/>transactions · review · cases · NoosAI<br/>AI assistant · team · settings"]
    ops["/api/ops/*<br/>businesses · users · AI · E2E"]
    conn["/connectors/*"]
    internal["/api/internal/*"]
    pub["/api/public/*<br/>pay · inquiries · status"]
    engine{{"Decision engine<br/>NoosPulse → device → NoosID<br/>→ policy → NoosAI"}}
    jobs["Background jobs<br/>webhooks every 3 s · NoosAI · anomalies<br/>monitoring · E2E every 6 h"]
    db[("PostgreSQL")]
  end

  capi --> ops
  v1 & shield & nid --> engine
  capi & ops & conn & internal & pub & engine --> db
  jobs --> db
  jobs -- "HMAC-signed webhook" --> shopsrv
```

#### 3. One payment, from the "Pay" button to the money

```mermaid
sequenceDiagram
  autonumber
  actor B as Shopper
  participant JS as noosguard.js
  participant S as Shop server (SDK)
  participant NG as NoosGuard /v1
  participant ID as NoosID (phone)
  participant R as Reviewer
  participant P as Stripe / PayPal

  B->>JS: Clicks "Pay"
  JS->>S: start (order, device)
  S->>NG: POST /v1/sessions (amount read on the server)
  NG-->>S: next = sign · noosid · deny
  alt First time on this device
    JS->>S: enroll (P-256 public key)
    S->>NG: POST /v1/devices/enroll
  end
  JS->>JS: Signs the 10 order fields with a non-extractable key
  JS->>S: decide (signature)
  S->>NG: POST /v1/sessions/:id/decide
  opt Owner must confirm
    NG->>ID: Web Push: a payment awaits approval
    ID->>NG: Sees amount + shop, approves with a passkey
  end
  NG-->>S: ALLOW · HOLD · DENY with reasons
  alt HOLD
    NG->>R: Into the review queue
    R->>NG: Release / Reject
    NG-->>S: Webhook session.released / rejected
  end
  S->>P: Charges only on ALLOW or RELEASED
  S->>NG: POST /v1/sessions/:id/payment + /v1/events
  Note over NG: Later disputes become labels that retrain NoosAI
```

#### 4. Source layout

```mermaid
flowchart TB
  subgraph REPO1["noosguard/ · the platform"]
    direction TB
    subgraph FE["src/ · React 19 + Vite"]
      fe1["Website"]
      fe2["Business dashboard"]
      fe3["Platform admin"]
      fe4["NoosID (PWA)"]
    end
    subgraph BE["server/ · Node.js 22 + Hono"]
      routes["routes/<br/>v1 · console · ops · noosid · lab<br/>assistant · connectors · pay"]
      services["services/<br/>policy · pulse · shield · noosid · noosai<br/>graph · ml · assistant · webhooks · mail"]
      lib["lib/<br/>crypto · permissions · pii · totp"]
      mig[("migrations/<br/>SQL + hash lock")]
    end
    sdk["sdk/<br/>@noosguard/node · noosguard.js"]
    woo["integrations/woocommerce"]
    e2edir["e2e/<br/>Playwright · video scripts"]
    deploy["deploy/<br/>Compose · Caddy · Worker · backups"]
  end
  REPO2["amazoo/<br/>Next.js 15 · Drizzle · Stripe · PayPal"]
  REPO3["noosforge-store/<br/>Hono + React · Stripe · PayPal"]

  FE -- "/api · /noosid/api" --> routes
  routes --> services --> lib
  services --> mig
  sdk -- "/v1" --> routes
  woo --> sdk
  REPO2 --> sdk
  REPO3 --> sdk
  e2edir -.->|"tests"| FE & REPO2 & REPO3
```

### Companion documents

| Document | Content |
|---|---|
| [System diagrams](docs/submission/NoosGuard-SoDo.pdf) · [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Architecture, payment flow, data, security |
| [HANDOFF.md](docs/HANDOFF.md) ([Tiếng Việt](docs/TAI-LIEU-KY-THUAT.md)) | Technical handoff: deployment, accounts, code map, next steps |
| [Emergency runbook](docs/VAN-HANH-KHAN-CAP.md) | Bringing the system back after a reboot or crash (Vietnamese) |
| [JUDGES.md](docs/JUDGES.md) | Notes for the jury |

### Contents
- [Demo video](#demo) · [The solutions illustrated](#the-solutions-illustrated) · [Architecture and logic diagrams](#logic-diagrams): hosting and sites, API groups, payment flow, source layout
- [Real-world problems](#real-world-problems): underground activity, related reports, how the evidence shaped our solution

1. [Try it now](#1-try-it-now)
2. [People and organisations in the solution](#2-people-and-organisations-in-the-solution)
3. [Deploying NoosGuard in a business: the process](#3-deploying-noosguard-in-a-business-the-process)
4. [Using the API - the real Merch shop code](#4-using-the-api---the-real-merch-shop-code)
5. [`/v1` API reference](#5-v1-api-reference)
6. [Day-to-day operation in a business](#6-day-to-day-operation-in-a-business)
7. [Running and deploying](#7-running-and-deploying)
8. [Source layout](#8-source-layout)
9. [Technology](#9-technology)
10. [Existing assets and open-source libraries](#10-existing-assets-and-open-source-libraries)
11. [AI tools used](#11-ai-tools-used)
12. [Security and privacy](#12-security-and-privacy)

---

## 1. Try it now

Everything below is live. Payments run in test/sandbox mode; no real money moves.

| App | URL | Jury account (shared password in the user guide) |
|---|---|---|
| Business dashboard | https://dash.noosguard.workers.dev/admin | `momotech-admin-dash`, owner of Amazoo, NoosForge Store, WP Test Shop |
| Platform admin | https://admin.noosguard.workers.dev/ops | `momotech-admin-site` |
| NoosID (phone) | https://id.noosguard.workers.dev | `momotech-admin-noosid` (“Jury sign-in” button) |
| **Amazoo**, marketplace, pays with **Stripe** | https://amazoo.noosguard.workers.dev | Shopper: `momotech-user-amazoo`; admin: `momotech-admin-amazoo`. Test card `4242 4242 4242 4242` |
| **NoosForge Merch**, small shop, pays with **PayPal** | https://merch.noosguard.workers.dev | Admin: `momotech-admin-merch`. PayPal sandbox buyer in the user guide |
| Website, SDK, docs | https://site.noosguard.workers.dev | - |

Sign in with the **user name** (no `@…`). Jury accounts are shared, so their email, password and 2FA
cannot be changed.

## 2. People and organisations in the solution

| User | NoosGuard |
|---|---|
| **Individuals (shoppers)** | Link NoosID once. From then on, important payments wait for their passkey approval on the phone, with the exact amount and shop. A fraudster with the password still cannot pay. |
| **Small sellers** | Paste 3 keys into the shop (or install the WooCommerce plugin). Every order is signed on the device and checked before charging. No risk team needed. |
| **Businesses** | Dashboard: explained transactions, review queue, Sandbox Lab attack simulations, fraud networks and maps, models, cases, fine-grained roles, AI assistant. |
| **Fintech operations teams** | Platform admin: businesses, users, AI providers and quota, analytics, system health, E2E tests, audit, a staff AI assistant. |
| **Developers** | REST API `/v1`, Node SDK, `noosguard.js`, signed webhooks, a live API explorer, sandbox values, a self-checking integration center. |

## 3. Deploying NoosGuard in a business: the process

This is exactly what the video's “Deployment” chapter shows:

```
Create the business → Add a site → Create API keys → Webhook → Try the API → Plug into the shop → Check & go live
```

| Step | Where | Result |
|---|---|---|
| Create the business | Dashboard → **Sign up** (6-digit email code), or **+ Add a business** | A new business, you are the OWNER |
| Add a site | **Finish setup** → Domain, Site name | The origin allowed to load `noosguard.js` and receive hosted-page results |
| Create keys | **Create test secret key** | `ngp_…` (public, browser) and `ngk_test_…` (secret, server; shown once, stored only as a hash) |
| Webhook | **API & webhooks** → webhook URL → **Save** → **Rotate signing secret** | `whsec_…` to verify the HMAC-SHA256 signature |
| Try it | **Developers → API explorer** → `POST /v1/sessions` → **Send request** | A real request/response (201), plus the same call as `curl` and Node to copy |
| Plug into the shop | Code (section 4), the WooCommerce plugin, or the shop's admin page (paste 3 keys) | From the next order, every payment is checked |
| Check | **Integration center → Run check**; **Transactions** | Each part checked for real (keys, server, browser, devices, origin, webhook); the first order appears with all decision layers |

**Go-live:**
1. Create a **live key** (`ngk_live_…`) and a live webhook.
2. Add the **Stripe/PayPal connector** (Settings → Payment providers) so disputes become fraud labels.
3. Pick a **protection preset** (cautious 0.6 / balanced 0.8 / relaxed 0.92) and a **fail mode** (open/closed).
4. Invite members with the right roles.
5. Switch the dashboard to **Live**.

## 4. Using the API - the real Merch shop code

The `noosforge-store/` shop (Hono + React) integrates **exactly like a seller following the
dashboard**:

- the `@noosguard/node` SDK on the server;
- `noosguard.js` in the browser;
- four bridge routes;
- one signed webhook.

Full code: `noosforge-store/server/app.ts` and `src/pages/Order.tsx`.

```
Browser (noosguard.js)  ⇄  Shop server (4 routes + SDK)  ⇄  NoosGuard /v1
      │ signs the order with a P-256 key / NoosID                │ HMAC-signed webhook
      └────────── only when ALLOW/RELEASED → Stripe / PayPal ◄───┘
```

**Step 1 - Install and initialise the SDK**
```bash
npm install https://site.noosguard.workers.dev/sdk/noosguard-node-1.3.0.tgz
```
```ts
import { NoosGuard, NoosGuardError, verifyWebhook } from '@noosguard/node';
const ng = new NoosGuard({ apiKey: process.env.NOOSGUARD_API_KEY!, baseUrl: 'https://site.noosguard.workers.dev' });
```
The merch shop also lets you paste the keys in **Admin → NoosGuard**: it test-calls NoosGuard, then
stores them encrypted (AES-256-GCM). Environment variables also work: `NOOSGUARD_API_KEY`,
`NOOSGUARD_PK`, `NOOSGUARD_WEBHOOK_SECRET`.

**Step 2 - Four bridge routes on the server**
```ts
// 1) Open a checkout session. Amount and customer come from the server-side order, never the browser.
app.post('/api/noosguard/start', async (c) => {
  const o = await loadOrder(db, body.orderId, body.token);
  const start = await ng.checkout.start(
    { orderRef: o.number, amountCents: o.total_cents, currency: 'USD', customerRef, deviceRef: body.deviceRef,
      customerEmail: o.email, merchantLabel: 'NoosForge Store' },
    { idempotencyKey: `start:${o.id}:${body.deviceRef}` },
  );
  if (start.next === 'deny') await setStatus(db, o, 'BLOCKED');   // NoosPulse or a block list refused it
  return c.json(start);                                           // next: 'sign' | 'noosid' | 'deny'
});
// 2) Bind the device key (first time on this browser)
app.post('/api/noosguard/enroll', async (c) => c.json(await ng.devices.enroll(customerRef, body.publicJwk, ua)));
// 3) The device's signature → ALLOW / HOLD / DENY
app.post('/api/noosguard/decide', async (c) => c.json(await ng.checkout.complete(body.sessionId, body.action, body.signature)));
// 4) Status (while waiting for NoosID or a reviewer)
app.post('/api/noosguard/status', async (c) => c.json(await ng.checkout.status(body.sessionId)));
```
If NoosGuard is unreachable (`NoosGuardError.unavailable`), the shop applies the chosen **fail mode**:
`open` allows, `closed` holds.

**Step 3 - Browser**
```html
<script src="https://site.noosguard.workers.dev/sdk/noosguard.js" data-key="ngp_…" async></script>
```
```ts
await window.NoosGuard.checkout({
  start:  (b) => api.post('/api/noosguard/start', { ...b, orderId, token }),
  enroll: (b) => api.post('/api/noosguard/enroll', b),
  decide: (b) => api.post('/api/noosguard/decide', b),
  status: (b) => api.post('/api/noosguard/status', b),
});
// Creates a non-extractable P-256 key and signs the exact order; shows a QR for NoosID approval when needed.
```

**Step 4 - Charge only when cleared, then report back**
```ts
if (!['APPROVED', 'RELEASED'].includes(order.status)) throw new Error('not cleared');   // before calling Stripe/PayPal
// … after a successful payment:
await ng.sessions.attachPayment(order.ng_session_id, captureId);   // later disputes become fraud labels
await ng.events.report({ outcome: 'approved', orderRef, customerRef, amountCents, checkoutEndpoint: 'paypal', signed: true });
```

**Step 5 - NoosGuard webhook**
```ts
app.post('/api/noosguard/webhook', async (c) => {
  const event = verifyWebhook(await c.req.text(), c.req.header('x-noosguard-signature'), WEBHOOK_SECRET); // HMAC-SHA256
  if (event.event === 'session.released') { /* a reviewer allowed it → continue the payment */ }
  if (event.event === 'session.rejected') { /* cancel the order, nothing is charged */ }
  return c.json({ ok: true });
});
```

**The same call with `curl`** (works from any language):
```bash
curl -X POST https://site.noosguard.workers.dev/v1/sessions \
  -H "Authorization: Bearer $NOOSGUARD_API_KEY" -H "Content-Type: application/json" -H "Idempotency-Key: $(uuidgen)" \
  -d '{"orderRef":"A-1001","amountCents":450000,"currency":"VND","customerRef":"user:42","customerEmail":"lan@example.com"}'
```

**Every outcome in test mode:**
- a `customerRef` starting with `test_allow_` is allowed;
- one starting with `test_hold_` is held for review;
- one starting with `test_deny_` is denied;
- an amount of `1337` is held.

These values do nothing in live mode.

**Other ways:**
- **WooCommerce plugin:** `integrations/woocommerce`.
- **Hosted checkout page:** `POST /v1/checkout/pages`.
- **The dashboard AI assistant:** walks you through integrating in your language, with your real keys.

## 5. `/v1` API reference

- **Auth:** `Authorization: Bearer <secret key>`.
- **Format:** JSON in, JSON out.
- **Idempotency:** writes accept an `Idempotency-Key` header.
- **Mode:** `ngk_test_…` keys are test mode, `ngk_live_…` keys are live.
- **Full reference:** API reference and explorer in Dashboard → Developers.

| Endpoint | Purpose |
|---|---|
| `POST /v1/sessions` | Open a protected session before charging |
| `POST /v1/sessions/:id/decide` | Submit the device signature (approve/deny) → decision |
| `GET /v1/sessions/:id` · `/explain` | Read the decision; each layer and the model's factors explained |
| `POST /v1/sessions/:id/merchant-decision` | Release or reject a held session from your own back office |
| `POST /v1/sessions/:id/payment` | Link the PSP's id (pi_…, capture id) so disputes reach the right session |
| `POST /v1/devices/enroll` · `/unlink` | Bind or unbind a customer's device key |
| `POST /v1/noosid/link-codes` · `GET /v1/noosid/customers/:ref` | Link NoosID for a customer; check whether linked |
| `POST /v1/checkout/pages` | A hosted, protected checkout page |
| `POST /v1/pulse/check` | Card velocity on a device before opening a session |
| `POST /v1/events` | Report the bank's answer (approved/declined) |
| `GET /v1/customers/:ref/risk` · `/v1/risk/overview` | A customer's risk history; business totals |
| `GET /v1/protection` · `/v1/policy` | Protection settings, fail mode, active policies |
| `POST /v1/shield/*` | NoosShield telemetry from the browser (public key + allowed origin) |

**Outgoing webhooks** (signed `x-noosguard-signature`): `session.held`, `session.released`,
`session.rejected`, `policy.activated`, `ping`. Signing-secret rotation, replay and test events are in
Developers → Webhooks.

## 6. Day-to-day operation in a business

- **Test / Live:** the switch at the top of the dashboard. The Sandbox Lab and test keys write to Test;
  real orders go to Live.
- **Review:**
  - **NoosAI & review** lists held orders with the risk score, the explanation and the AI's suggestion;
  - someone with `sessions.review` allows or rejects each one, and that decision becomes a training
    label.
- **Cases:** open, assign, notes with mentions, evidence, a chargeback evidence pack, resolve.
- **Protection:** the preset, hold above amount X, hold new devices; allow and block lists (customer,
  email domain, card BIN, card country).
- **Models:**
  - trained on real labels;
  - new models run in shadow;
  - a **second person** must approve before a model decides (maker-checker).
- **Sandbox Lab:** simulated attacks (card testing, skimmer, account takeover, cash-out…) showing which
  layer stops them.
- **AI assistant:**
  - ask in plain language, e.g. “Analyse the latest held payment”, “Open a case and assign it to me”;
  - every action appears as a proposal card and runs only on **Agree**;
  - limited to 20 questions per person per day.
- **Members and permissions:**
  - built-in roles: OWNER, ADMIN, ANALYST, APPROVER, VIEWER;
  - **custom roles** can be built from 20 permissions;
  - emails and cards are masked for anyone without `customers.pii`;
  - 2FA can be required for the whole business.
- **Audit log:** records every change, including actions taken by the AI.

## 7. Running and deploying

### 7a. Local development (no Docker)
```bash
npm install
npm run dev:server        # API on :8787 (embedded PGlite in .data/ unless NG_DATABASE_URL is set)
npm run dev               # Vite UI, proxies /api to :8787
```

### 7b. Production deploy (Docker Compose, as the live system runs)
Requirements: a Linux machine with Docker Engine + Compose v2 and about 6 GB RAM. Put the three repos
side by side: `noosguard/`, `amazoo/`, `noosforge-store/`.
```bash
cd noosguard/deploy
cp .env.production.example .env        # fill in values; NEVER commit this file (gitignored)
C="docker compose -p noosguard -f docker-compose.prod.yml --env-file .env"
$C build noosguard && $C build amazoo && $C build merch   # one service at a time on small machines
$C up -d
```
- **Services:**
  - `postgres` (3 databases: noosguard, amazoo, merch);
  - `noosguard` (API, console, NoosID; runs migrations at start);
  - `amazoo`, `merch`;
  - `caddy` (HTTPS and security headers).
- **Public access with no open ports** (as the live system runs): add `-f docker-compose.edge.yml`.
  This uses Cloudflare Quick Tunnels behind a Cloudflare Worker on `*.workers.dev`, with an edge
  secret between the Worker and Caddy. `deploy/edge/deploy-workers.sh` points the Workers at the
  tunnels; `deploy/edge/watchdog.sh` (cron, every 3 min) repairs them when a tunnel URL changes.
- **Updating one service:** `$C build <service> && $C up -d <service>`.
- **Backups:** `deploy/backup.sh` (nightly `pg_dump` via cron) and `deploy/restore-check.sh` (test
  restore). Roll back with `deploy/rollback.sh`.
- **Optional variables** (each feature turns itself off cleanly when missing):

| Variable | Used for |
|---|---|
| `STRIPE_SECRET_KEY`, `AMAZOO_STRIPE_SECRET_KEY` | Stripe (test mode) |
| `PAYPAL_CLIENT_ID/SECRET`, `AMAZOO_PAYPAL_*` | PayPal (sandbox) |
| `ANTHROPIC_API_KEY` + `ANTHROPIC_BASE_URL` | Claude for the AI assistant; can also be added in Admin → AI providers |
| `SMTP_URL` | Email codes and notifications |
| `NG_JUDGE_*` | Jury accounts |

Operations detail: `deploy/README.md` and `docs/HANDOFF.md`.

### 7c. Tests
```bash
npm run typecheck
npm test                                        # UI: 5 suites, 14 tests
env -u ANTHROPIC_API_KEY npm run test:server    # 33 suites, 213 tests: API, permissions, NoosID, AI, webhooks, migrations…
```
The 9 end-to-end journeys (Playwright) run against the live addresses from Admin → E2E tests and clean
up after themselves. Latest run (2026-12-02): **9/9 passed**.

## 8. Source layout

```
noosguard/                 the NoosGuard platform
  server/                  Node.js API (Hono): /v1 for shops, /api for dashboard & admin, NoosID (WebAuthn),
                           NoosAI (models, networks), AI assistant + confirmed actions, webhooks, email
  server/migrations/       PostgreSQL schema (plain SQL, hash-locked)
  src/                     React UI: website, dashboard, admin, NoosID
  sdk/node/                @noosguard/node SDK (TypeScript, no dependencies)
  integrations/woocommerce WordPress/WooCommerce plugin
  e2e/                     end-to-end tests + the video recording pipeline (promo4)
  deploy/                  Docker Compose, Caddy, Cloudflare Worker, backups, monitoring
  docs/                    HANDOFF, diagrams, guide, slides
amazoo/                    Next.js 15 marketplace example (Stripe Checkout + PayPal Orders v2)
noosforge-store/           Hono + React shop example (Stripe Checkout + PayPal JS SDK)
```

## 9. Technology

- **Backend:** Node.js 22, TypeScript, Hono, PostgreSQL 16 (PGlite in development), Zod, WebAuthn
  (SimpleWebAuthn), Web Push, Nodemailer.
- **Frontend:** React 19, React Router 7, Vite, Tailwind CSS 4, MapLibre GL, d3-force/d3-geo,
  Framer Motion.
- **AI in the product:**
  - **NoosAI**, built by the team, runs in-house and the data never leaves the platform:
    - logistic regression + gradient-boosted trees trained on human labels;
    - shadow + maker-checker;
    - anomaly detection;
    - fraud networks (union-find, risk propagation).
  - **AI assistant:** Claude (Anthropic Messages API via `@anthropic-ai/sdk`), with read-only tools on
    non-identifying data and a proposal tool that runs only when the user agrees.
- **Payments:** Stripe Checkout (test mode), PayPal Orders v2 (sandbox), signature-checked dispute
  connectors.
- **Infrastructure:** Docker Compose, Caddy, Cloudflare Workers + Tunnel, backups with restore checks,
  watchdog.

## 10. Existing assets and open-source libraries

**Open-source libraries** (MIT/ISC/BSD/Apache-2.0; full list in each repo's `package.json`):
- **NoosGuard:**
  - server: hono, @hono/node-server, pg, @electric-sql/pglite, zod, @simplewebauthn/server and
    browser, web-push, nodemailer, qrcode, @anthropic-ai/sdk;
  - UI: react, react-dom, react-router-dom, vite, tailwindcss, maplibre-gl, d3-force, d3-geo,
    topojson-client, world-atlas, framer-motion, @phosphor-icons/react;
  - tooling and tests: tsx, vitest, Testing Library, Playwright.
- **Amazoo:** next, drizzle-orm, stripe, recharts, lucide-react, class-variance-authority, clsx,
  tailwind-merge.
- **Merch:** hono, stripe, react, PayPal JS SDK (loaded from paypal.com).

**Other assets:**
- **Fonts:** Be Vietnam Pro, Chakra Petch, JetBrains Mono (SIL Open Font License), self-hosted.
- **Map:** Natural Earth via `world-atlas` (public domain), drawn with MapLibre; no external tile
  service.
- **Icons:** Phosphor Icons (MIT), Lucide (ISC).
- **NoosGuard/Noosforge logos:** designed by the team.
- **Product photos** in the two example shops: illustration only. The merch shop states it is a test
  store that sells nothing.
- **Video music and sound effects:** synthesised in code (`e2e/promo4/audio.py`), no copyrighted
  recordings.
- **Third-party services in test mode:** Stripe test mode, PayPal sandbox, Anthropic Claude (through
  the team's API gateway), Cloudflare.

## 11. AI tools used

| Tool | Role |
|---|---|
| **Antigravity** | The initial project scaffold: repository structure, UI shell and base pages |
| **Claude Code** (Anthropic, Claude Opus model) | Built the system features: API and decision engine, NoosID, NoosAI, the AI assistant with confirmed actions, Stripe/PayPal, dashboard and admin, security, tests, deployment, docs, demo video. Commits it helped with carry a `Co-Authored-By: Claude` line |
| **Codex** (OpenAI) | Review: code review, re-testing, finding bugs |
| **Paradev** | Agent and task orchestration: splitting work, running agents in parallel, tracking progress |

![How the team's AI usage was spread (statistics from Paradev)](docs/images/token-usage.png)

> During the project the team spread its token usage across several workflows, as shown above (4 November to 3 December 2026). Costs in the image are estimates at API rates from local session logs, not invoices.

> **A note on resources and hosting:** the time to shape the idea and build the project was short, so the team used a large share of its AI tool quotas to speed up development, testing and documentation. To keep costs down, the whole system runs on the team's own machine and is published through Cloudflare Workers (`*.noosguard.workers.dev`) and Cloudflare Tunnel instead of rented cloud servers. Responses may therefore be slower at times, and the addresses can drop for a few minutes when the machine restarts (the system reconnects itself within about 3 minutes). We ask the jury and readers for their understanding. If a page does not open, please try again in a few minutes, or see the [demo video](https://github.com/nhdnhut/noosguard/releases/tag/demo-video) and the source on [GitHub](https://github.com/nhdnhut/noosguard/tree/platform-v2).

Every change was reviewed by the team and tested (unit + E2E on the live addresses) before
deployment. **Claude is also part of the product:** it is the AI assistant in the dashboard and the
admin site.

## 12. Security and privacy

- API keys are stored only as hashes; secrets are encrypted with AES-256-GCM; webhooks are signed with
  HMAC and their secrets can be rotated.
- Passkeys (WebAuthn); 2FA (TOTP); fine-grained and custom roles; personal data masked by permission.
- Maker-checker for policies and models.
- CSP, CSRF protection, rate limits.
- An audit log for every action, including actions proposed by the AI.
- Shared jury accounts cannot change their email, password or 2FA.
- The AI assistant never receives customer emails, names, card numbers or IPs.

---

<p align="center"><sub>Built by <b>Noosforge</b> for <i>Imagine the Future Workspace</i> · <a href="#top">Back to top ↑</a></sub></p>
