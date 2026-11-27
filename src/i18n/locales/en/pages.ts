import type { PagesMessages } from '../../../types/i18n';

export const pagesEn: PagesMessages = {
  platform: {
    meta: {
      title: 'Platform Overview — NoosGuard | Noosforge',
      description:
        'Unified four-pillar trust infrastructure: NoosID, NoosAI, NoosGuard API, and the NoosShield/NoosPulse roadmap.',
    },
    eyebrow: 'NOOSGUARD PLATFORM OVERVIEW',
    title: 'A unified trust architecture linking identity, transactions, and risk operations.',
    description:
      'Instead of stitching disconnected tools that lose context mid-incident, NoosGuard structures security evidence around one coherent transaction chain.',
    pillars: [
      {
        id: 'security',
        title: 'Enterprise Security & Architectural Boundaries',
        status: 'AVAILABLE',
        summary: 'Clean separation between device-local keys, server pricing/verification, and operational logs.',
        points: [
          'Private keys remain local; canonical signing payloads bind exact order parameters.',
          'HTTP 409 idempotency prevents silent payload tampering under reused requestId tokens.',
          'Order-level policy snapshots ensure policy toggles never retroactively mutate earlier orders.',
        ],
      },
      {
        id: 'identity',
        title: 'Identity & Device Trust (NoosID)',
        status: 'AVAILABLE',
        summary: 'Cryptographic key binding establishing the bridge from browser keys to hardware attestation.',
        points: [
          'Available in sandbox with non-extractable P-256 keys stored in IndexedDB.',
          'Single active key per account with explicit unlink before re-enrollment.',
          'Roadmap includes Android StrongBox, Play Integrity, Apple App Attest, and FIDO2/SPC.',
        ],
      },
      {
        id: 'ai',
        title: 'AI Risk Intelligence (NoosAI)',
        status: 'AVAILABLE',
        summary: '5-minute window triage into Normal, Review, or Technical with interpretable margin signals.',
        points: [
          'Calibrated Softmax model ng-window-v1 (T = 1.25) running identically on client and server.',
          'Blocks policy proposals below 5 signed orders and recomputes evidence server-side.',
          'Roadmap introduces hybrid GNN (TRACE) mule detection and PII-redacted NoosCopilot.',
        ],
      },
      {
        id: 'protection',
        title: 'Transaction Protection (NoosShield & NoosPulse)',
        status: 'AVAILABLE',
        summary: 'Sandbox payment-page integrity and pre-authorization velocity protection, running on the Amazoo reference store.',
        points: [
          'NoosShield: script inventory, authorization and tamper / CSP alerts mapped to PCI DSS 6.4.3 / 11.6.1 intent — not a certification.',
          'NoosPulse: device and BIN sliding windows that block card testing or route bursts to human review.',
          'Redis scale-out, AST/ML script analysis and bot scoring remain on the Roadmap.',
        ],
      },
    ],
  },
  solutions: {
    meta: {
      title: 'Enterprise Solutions — NoosGuard | Noosforge',
      description:
        'How Financial Institutions, Fintechs, E-commerce teams, and Security Operations adopt NoosGuard.',
    },
    eyebrow: 'ENTERPRISE SOLUTIONS',
    title: 'Targeted architectural defense for high-trust digital transactions.',
    description:
      'Adopt individual modules aligned with your biggest operational bottleneck—without replacing existing gateways or banking cores.',
    honestyNote:
      'Transparency notice: NoosGuard publishes zero fabricated customer case studies or invented ROI figures. Solutions below map directly to current and planned capabilities.',
    sectors: [
      {
        id: 'financial',
        title: 'Financial Institutions',
        challenges: [
          'SMS OTP exposure to AiTM reverse-proxy phishing and social engineering.',
          'Strict device integrity and human-accountable AI risk management expectations.',
        ],
        noosguardFit: [
          'NoosID lays the foundation for one-key-one-device binding and dynamic transaction signing.',
          'NoosAI preserves human authority, evidence snapshots, and small-sample safeguards.',
        ],
        modules: ['NoosID', 'NoosAI', 'NoosGuard API'],
        regulatoryAlignment:
          'Architecture designed with consideration for SBV Circular 77/2025/TT-NHNN and Circular 53/2026/TT-NHNN (not a regulatory certification claim).',
      },
      {
        id: 'fintech',
        title: 'Fintech & Payment Platforms',
        challenges: [
          'Distinguishing organic sale surges from card-testing bursts or upstream PSP technical faults.',
          'High analyst fatigue from opaque risk scores lacking contextual window evidence.',
        ],
        noosguardFit: [
          'ng-window-v1 separates Normal, Review, and Technical regimes with clear margin contributors.',
          'NoosPulse roadmap introduces pre-gateway BIN velocity filtering.',
        ],
        modules: ['NoosAI', 'NoosGuard API', 'NoosPulse'],
        regulatoryAlignment:
          'Designed for incremental PSP adapter webhooks with raw-body verification and audit_event tables.',
      },
      {
        id: 'ecommerce',
        title: 'E-Commerce & Digital Commerce',
        challenges: [
          'Third-party JavaScript injection stealing payment inputs directly inside browser DOMs.',
          'Automated card testing hitting fresh storefronts and escalating gateway dispute fees.',
        ],
        noosguardFit: [
          'Time-bounded 15-minute review policies allow merchant admins to intervene cleanly without disrupting valid past orders.',
          'NoosShield and NoosPulse roadmap address browser skimming and BIN loop abuse.',
        ],
        modules: ['NoosID', 'NoosShield', 'NoosPulse'],
        regulatoryAlignment:
          'NoosShield roadmap is designed with consideration for PCI DSS v4.0.1 requirements 6.4.3 and 11.6.1.',
      },
      {
        id: 'secops',
        title: 'Enterprise Security Operations (SecOps & FraudOps)',
        challenges: [
          'Disconnected logs across identity keys, order status, and risk triage.',
          'Audit gaps when explaining why restrictive transaction controls were activated.',
        ],
        noosguardFit: [
          'Admin Console structures device telemetry, policy snapshots, and 6-role RBAC boundaries.',
          'Human Centered. AI Powered keeps final accountability firmly with authorized staff.',
        ],
        modules: ['NoosAI', 'NoosID', 'NoosGuard API'],
        regulatoryAlignment:
          'Separates immutable audit_event trails from ordinary operational telemetry in the target schema.',
      },
    ],
  },
  ecosystem: {
    meta: {
      title: 'Ecosystem & Partners — NoosGuard | Noosforge',
      description:
        'Extensible partner architecture for merchants, PSPs, banks, and the Amazoo sandbox reference merchant.',
    },
    eyebrow: 'NOOSGUARD ECOSYSTEM',
    title: 'An open partner architecture uniting commerce, payments, and security.',
    description:
      'NoosGuard integrates with merchants, payment service providers, financial institutions, and technology partners without claiming to replace core payment networks.',
    partnerInquiryCta: 'Discuss Ecosystem Partnership',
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
      title: 'Contact Noosforge — NoosGuard',
      description:
        'Connect with the Noosforge engineering and architecture team regarding NoosGuard pilots and integrations.',
    },
    eyebrow: 'CONTACT NOOSFORGE',
    title: 'Architecture Discussions & Pilot Coordination',
    description:
      'Speak directly with our engineering team about device binding boundaries, explainable window modeling, or incremental enterprise integration.',
    channels: [
      {
        title: 'Enterprise Architecture',
        detail: 'architecture@noosforge.dev',
        note: 'Technical assessment of NoosID, NoosAI, and NoosGuard API boundaries.',
      },
      {
        title: 'Security Research',
        detail: 'security@noosforge.dev',
        note: 'Threat model questions, cryptography reviews, and coordinated vulnerability disclosure.',
      },
      {
        title: 'Ecosystem & Partnerships',
        detail: 'ecosystem@noosforge.dev',
        note: 'Payment service providers, banks, and technology partner collaborations.',
      },
    ],
  },
  architecture: {
    meta: {
      title: 'Technical Architecture — NoosGuard | Noosforge',
      description:
        'Cryptographic boundaries, 10-field canonical signing, order state machine, and 5-layer C4 architecture.',
    },
    eyebrow: 'TECHNICAL ARCHITECTURE',
    title: 'Transparent cryptographic boundaries and layered system design.',
    description:
      'A direct engineering overview contrasting current sandbox reference mechanisms with the production banking roadmap.',
    boundariesTitle: 'Sandbox Reference vs. Target Production Architecture',
    boundaries: [
      {
        title: 'Device Identity (NoosID)',
        current: 'ECDSA P-256 (extractable=false) stored in IndexedDB; single active public key in ng_devices.',
        target: 'Android StrongBox + Play Integrity API, iOS App Attest, FIDO2/SPC + DBSC, and RASP.',
      },
      {
        title: 'Risk Intelligence (NoosAI)',
        current: 'ng-window-v1 (3-class Softmax, T = 1.25) over 5 window features; locked below 5 signed orders.',
        target: 'XGBoost + behavioral biometrics alongside parallel GNN (TRACE) and PII-redacted NoosCopilot.',
      },
      {
        title: 'Integration & Settlement',
        current: '6-operation REST sandbox, HTTP 409 idempotency, 15-minute policy snapshots, paid_demo completion.',
        target: 'Multi-tenant RBAC, payment_attempt / provider_event / audit_event tables, raw-body PSP webhooks.',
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
        phrasingNote: 'The NoosID & RASP roadmap is designed with consideration for these technical controls.',
      },
      {
        framework: 'SBV Circular 53/2026/TT-NHNN (Effective Nov 2026)',
        scope: 'Banking AI risk management: high-risk classification, auditability, continuous monitoring, and human oversight.',
        phrasingNote: 'NoosAI’s Human-in-the-Loop approvals, snapshots, and small-sample locks directly embody human accountability.',
      },
      {
        framework: 'PCI DSS v4.0.1 (Requirements 6.4.3 & 11.6.1)',
        scope: 'Payment page script inventory, business justification, integrity verification, and unauthorized tamper alerting.',
        phrasingNote: 'The planned NoosShield module aligns with these goals—without claiming completed PCI DSS certification.',
      },
    ],
  },
  legal: {
    privacyTitle: 'Privacy & Data Minimization Policy (NoosGuard / Noosforge)',
    privacyUpdated: 'Reference Update: November 2026',
    privacySections: [
      {
        heading: '1. Device-Local Keys & Biometrics',
        body: 'Under NoosID, private signing keys and local biometric unlock material remain on the user device. Servers receive only public keys and cryptographic order signatures.',
      },
      {
        heading: '2. Data Handled by This Corporate Website',
        body: 'This portal persists interface preferences (ng_locale, ng_admin_theme, ng_reduced_motion) locally in browser storage. Enterprise inquiry submissions are validated in-browser and do not transmit data to external backends.',
      },
      {
        heading: '3. Production Privacy Safeguards',
        body: 'Target deployments enforce tenant isolation, UUID-scoped order references without owner leakage, PII masking ahead of AI assistants, and separated audit_event logs.',
      },
    ],
    termsTitle: 'Terms of Use — NoosGuard Corporate & Sandbox Showcase',
    termsUpdated: 'Reference Update: November 2026',
    termsSections: [
      {
        heading: '1. Scope of Product Descriptions',
        body: 'Product descriptions distinguish Available capabilities, In Development contracts, and Roadmap architectures transparently.',
      },
      {
        heading: '2. Not a Regulated Financial or Payment Processor',
        body: 'NoosGuard provides security and risk-intelligence software only. It does not accept deposits, issue cards, or process live financial settlement.',
      },
      {
        heading: '3. Illustrative Metrics & Synthetic Benchmarks',
        body: 'All DEMO-labeled Admin records and ng-window-v1 metrics on 600 synthetic test windows are technical demonstrations rather than commercial performance guarantees.',
      },
    ],
  },
};
