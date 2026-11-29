import type { PagesMessages } from '../../../types/i18n';

export const pagesEn: PagesMessages = {
  platform: {
    meta: {
      title: 'Platform — NoosGuard | Noosforge',
      description: 'NoosID, NoosAI, the NoosGuard API, NoosShield and NoosPulse on one transaction chain.',
    },
    eyebrow: 'THE PLATFORM',
    title: 'Identity, payments and risk on one chain of evidence.',
    description: 'Every payment carries the same record from the device signature to the model score, the review and the dispute, so nobody has to stitch logs together mid-incident.',
    pillars: [
      {
        id: 'security',
        title: 'Security boundaries',
        status: 'AVAILABLE',
        summary: 'Keys on the device, amounts on the server, decisions in an audit log.',
        points: [
          'Private keys never leave the device; signatures bind the exact order.',
          'Idempotency stops a replayed request from changing a payment.',
          'A permission check on every route, tested as a matrix in CI.',
        ],
      },
      {
        id: 'identity',
        title: 'Identity and device trust (NoosID)',
        status: 'AVAILABLE',
        summary: 'Non-extractable device keys and passkeys instead of SMS codes.',
        points: [
          'ECDSA P-256 keys (extractable=false) sign each payment.',
          'The NoosID app approves with passkeys and push notifications.',
          'Single-use recovery codes, never SMS OTP.',
        ],
      },
      {
        id: 'ai',
        title: 'Risk intelligence (NoosAI)',
        status: 'AVAILABLE',
        summary: 'A model per business, explained per payment, trained on its own labels.',
        points: [
          'Gradient-boosted trees or logistic models with the factors behind every score.',
          'Shadow scoring, drift monitoring and two-person promotion.',
          'A transaction network that finds rings of shared devices and cards.',
        ],
      },
      {
        id: 'protection',
        title: 'Payment protection (NoosShield & NoosPulse)',
        status: 'AVAILABLE',
        summary: 'The payment page and the card form, watched before authorisation.',
        points: [
          'NoosShield: script inventory, tamper alerts and CSP reports (PCI DSS 6.4.3 / 11.6.1 intent, not a certification).',
          'NoosPulse: device and BIN windows that block card testing or ask for confirmation.',
          'Approved playbooks can act on blocks; Sandbox Lab simulates attacks.',
        ],
      },
    ],
  },
  solutions: {
    meta: {
      title: 'Solutions — NoosGuard | Noosforge',
      description: 'How banks, payment platforms, shops and security teams use NoosGuard.',
    },
    eyebrow: 'SOLUTIONS',
    title: 'Start with the problem that costs you most.',
    description: 'Each module works on its own and next to your existing gateway; add the others when you need them.',
    honestyNote: 'No invented case studies or ROI figures: every capability below runs today, and the reference shops (Amazoo, the VYNTA merch store, a WooCommerce shop) are ours.',
    sectors: [
      {
        id: 'financial',
        title: 'Banks and wallets',
        challenges: [
          'SMS OTP is phished through reverse proxies and social engineering.',
          'Regulators expect device integrity and human accountability for AI.',
        ],
        noosguardFit: [
          'NoosID binds one key to one device and signs each transaction; passkeys replace SMS.',
          'NoosAI keeps people in charge: holds, two-person promotion, an exportable audit log.',
        ],
        modules: [
          'NoosID',
          'NoosAI',
          'NoosGuard API',
        ],
        regulatoryAlignment: 'Designed with SBV Circulars 77/2025 and 53/2026 in mind; not a regulatory approval.',
      },
      {
        id: 'fintech',
        title: 'Payment platforms',
        challenges: [
          'Telling a sale surge from card testing or a provider outage.',
          'Analysts tired of scores with no reasons.',
        ],
        noosguardFit: [
          'NoosPulse blocks card testing by device and BIN before authorisation.',
          'NoosAI shows the factors behind every score and the network around each customer.',
        ],
        modules: [
          'NoosAI',
          'NoosGuard API',
          'NoosPulse',
        ],
        regulatoryAlignment: 'Stripe and PayPal webhooks are verified on the raw body; disputes become labels and cases.',
      },
      {
        id: 'ecommerce',
        title: 'Online shops',
        challenges: [
          'Injected JavaScript stealing card numbers in the browser.',
          'Card testing on new shops and the dispute fees that follow.',
        ],
        noosguardFit: [
          'NoosShield inventories payment-page scripts and alerts on changes.',
          'Held orders wait for your team; a WooCommerce plugin and a hosted page for small shops.',
        ],
        modules: [
          'NoosID',
          'NoosShield',
          'NoosPulse',
        ],
        regulatoryAlignment: 'NoosShield follows the intent of PCI DSS v4.0.1 6.4.3 and 11.6.1; it is not a certification.',
      },
      {
        id: 'secops',
        title: 'Security and fraud teams',
        challenges: [
          'Device keys, order status and risk spread over different tools.',
          'No record of why a control was switched on.',
        ],
        noosguardFit: [
          'One dashboard with cases, evidence packs, the network and an audit log.',
          'Custom roles, PII masking and two-step sign-in for every team member.',
        ],
        modules: [
          'NoosAI',
          'NoosID',
          'NoosGuard API',
        ],
        regulatoryAlignment: 'Every change is in an audit log you can filter and export as CSV.',
      },
    ],
  },
  ecosystem: {
    meta: {
      title: 'Ecosystem — NoosGuard | Noosforge',
      description: 'Who connects to NoosGuard: large merchants, small shops, payment providers and shoppers.',
    },
    eyebrow: 'ECOSYSTEM',
    title: 'Shops, payment providers and shoppers on the same trust layer.',
    description: 'NoosGuard works next to the payment networks; it never replaces them.',
    partnerInquiryCta: 'Talk to the team',
  },
  about: {
    meta: {
      title: 'About Noosforge & NoosGuard',
      description:
        'Learn about the Noosforge parent laboratory, the NoosGuard platform, and our Human Centered. AI Powered philosophy.',
    },
    eyebrow: 'COMPANY & PHILOSOPHY',
    title: 'Noosforge builds the laboratory. NoosGuard engineers digital trust.',
    description:
      'We build transaction security software around a clear premise: cryptographic assurance and explainable AI work best when human operators retain full clarity and final authority.',
    hierarchyTitle: 'Organizational & Brand Structure',
    hierarchy: [
      {
        name: 'Noosforge',
        role: 'Parent Technology Laboratory & Product Ecosystem',
        description:
          'Leads applied cryptography research, explainable AI model experimentation, and engineering architecture.',
      },
      {
        name: 'NoosGuard',
        role: 'Flagship Security & Transaction-Risk Intelligence Platform',
        description:
          'Central platform uniting device identity, risk triage, and enterprise integration controls.',
      },
      {
        name: 'Product Modules',
        role: 'NoosID · NoosAI · NoosGuard API · NoosShield · NoosPulse',
        description:
          'Specialized components operating on unified context and released transparently across readiness phases.',
      },
    ],
    philosophyTitle: 'Human Centered. AI Powered.',
    philosophyBody:
      'Technology should never obscure accountability behind opaque automation. NoosAI surfaces evidence, separates technical noise from suspicious anomalies, and locks ungrounded proposals—so authorized humans make confident, auditable decisions.',
  },
  contact: {
    meta: {
      title: 'Contact — NoosGuard',
      description: 'Reach the NoosGuard team about integrations, pilots and security.',
    },
    eyebrow: 'CONTACT',
    title: 'Talk to the NoosGuard team',
    description: 'Use the form below; it reaches the team directly and you get a reference number at once.',
    channels: [
      {
        title: 'Integrations and pilots',
        detail: 'The form below',
        note: 'Describe your checkout and payment provider; we reply by email.',
      },
      {
        title: 'Security reports',
        detail: 'The form below, “Security”',
        note: 'Tell us what you found and how to reproduce it; please do not test against other people’s accounts.',
      },
      {
        title: 'Service status',
        detail: '/status',
        note: 'Live checks of every public address, every five minutes.',
      },
    ],
  },
  architecture: {
    meta: {
      title: 'Technical Architecture — NoosGuard | Noosforge',
      description:
        'Cryptographic signing, per-business models and the layers of NoosGuard, with their limits.',
    },
    eyebrow: 'TECHNICAL ARCHITECTURE',
    title: 'Clear cryptographic boundaries and a layered system.',
    description:
      'How NoosGuard is built: what each layer does today and the limits it has.',
    boundariesTitle: 'Each layer: how it works and its limits',
    todayLabel: 'How it works',
    limitLabel: 'Limit',
    boundaries: [
      {
        title: 'Device identity (NoosID)',
        current: 'ECDSA P-256 keys (extractable=false) in the browser sign the canonical transaction; passkeys (WebAuthn) in the NoosID app approve linked customers.',
        target: 'A browser key is bound to the browser profile, not a hardware chip; clearing browser data means linking again.',
      },
      {
        title: 'Risk intelligence (NoosAI)',
        current: 'Per-business gradient-boosted trees or logistic models on session features, explained per payment; shadow, two-person promotion, drift monitoring, transaction network.',
        target: 'A business with no labels yet is decided by rules and signatures until there is enough data to train.',
      },
      {
        title: 'Integration & settlement',
        current: '/v1 API with test and live keys, signed webhooks with rotation, Stripe and PayPal connectors on the raw body, hosted pages, audit log for every change.',
        target: 'NoosGuard never moves money; your payment provider charges the card and settles.',
      },
    ],
  },
  security: {
    meta: {
      title: 'Security & Trust Principles — NoosGuard',
      description:
        'Nine architectural principles and transparent regulatory alignment philosophy for financial and commerce platforms.',
    },
    eyebrow: 'SECURITY & GOVERNANCE',
    title: 'Clear security boundaries without inflated compliance claims.',
    description:
      'We state plainly what is implemented today, how the architecture aligns with emerging standards, and what awaits independent assessment.',
    alignmentTitle: 'Reference Frameworks Guiding Architecture Design',
    alignments: [
      {
        framework: 'SBV Circular 77/2025/TT-NHNN (Effective March 2026)',
        scope: 'Online banking runtime integrity: root/jailbreak/debugger/ADB/hook protections and ISO 30107 L2 PAD.',
        phrasingNote: 'NoosID uses device keys and passkeys with these controls in mind; native mobile attestation is not part of NoosGuard.',
      },
      {
        framework: 'SBV Circular 53/2026/TT-NHNN (Effective Nov 2026)',
        scope: 'Banking AI risk management: high-risk classification, auditability, continuous monitoring, and human oversight.',
        phrasingNote: 'NoosAI keeps human oversight, monitoring and audit trails: holds, two-person promotion, drift checks, exportable logs.',
      },
      {
        framework: 'PCI DSS v4.0.1 (Requirements 6.4.3 & 11.6.1)',
        scope: 'Payment page script inventory, business justification, integrity verification, and unauthorized tamper alerting.',
        phrasingNote: 'NoosShield inventories payment-page scripts and alerts on change, in line with these requirements, without claiming PCI DSS certification.',
      },
    ],
  },
  legal: {
    privacyTitle: 'Privacy & Data Minimization Policy (NoosGuard / Noosforge)',
    privacyUpdated: 'Reference Update: November 2026',
    privacySections: [
      {
        heading: '1. Keys stay on the device',
        body: 'Private signing keys and biometric unlock never leave the shopper’s device. NoosGuard receives public keys and signatures only.',
      },
      {
        heading: '2. What NoosGuard stores',
        body: 'For each payment: the business, order reference, amount, customer reference, device key fingerprint, card BIN and last four digits, shopper country and city from the network edge, and the decision. Card numbers are never sent to NoosGuard.',
      },
      {
        heading: '3. Who can see it',
        body: 'Only the business that sent the payment, limited by role; people without the PII permission see masked customers. Platform staff access is logged. Inquiries from this site are read by the NoosGuard team only.',
      },
    ],
    termsTitle: 'Terms of use — NoosGuard',
    termsUpdated: 'Reference Update: November 2026',
    termsSections: [
      {
        heading: '1. What NoosGuard is',
        body: 'NoosGuard is security and risk software. It does not hold money, issue cards or settle payments; your payment provider does.',
      },
      {
        heading: '2. Your decisions',
        body: 'NoosGuard suggests and enforces the rules you set; you remain responsible for releasing, refunding or blocking payments.',
      },
      {
        heading: '3. Test and live',
        body: 'Test mode uses simulated data and Sandbox Lab traffic; numbers in test mode are not results from real shoppers.',
      },
    ],
  },
};
