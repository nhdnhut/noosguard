import type { ProductsMessages } from '../../../types/i18n';

export const productsEn: ProductsMessages = {
  hubMeta: {
    title: 'Product Ecosystem — NoosGuard | Noosforge',
    description:
      'Explore all five NoosGuard modules—NoosID, NoosAI, NoosGuard API, NoosShield, and NoosPulse—with transparent implementation statuses.',
  },
  hub: {
    eyebrow: 'NOOSGUARD PRODUCT ECOSYSTEM',
    title: 'Modular security capabilities designed around one shared trust context.',
    description:
      'Every product module handles a concrete operational layer—transparently labeled as Available, In Development, or Roadmap.',
    filterAll: 'All Products',
    statusLegendTitle: 'Mandatory Status Classification',
    architectureMapTitle: 'Inter-Product Architecture Map',
    architectureMapDesc:
      'Modules feed verifiable evidence across one unified transaction pipeline instead of disconnected silos.',
    viewDetails: 'Technical Overview',
    capabilitiesHeading: 'Core Capabilities & Modules',
    boundariesHeading: 'Technical Boundaries & Current Scope',
    audienceHeading: 'Intended Audiences',
    backToEcosystem: 'Back to Product Ecosystem',
    requestImplementation: 'Discuss Enterprise Integration',
    inspectInAdmin: 'Inspect in Admin Console',
  },
  detailWidgets: {
    noosid: {
      modeToggleLabel: 'Select NoosID perspective',
      individualTab: 'For Individuals',
      enterpriseTab: 'For Enterprises',
      individualTitle: 'How NoosID protects individual users on linked devices',
      individualSteps: [
        'Initial device enrollment creates a non-extractable ECDSA P-256 keypair inside local secure browser storage.',
        'Users inspect merchant identity, order ID, and exact amount before signing approve or deny actions.',
        'Mismatched secondary devices cannot forge signatures; old keys can be explicitly revoked before switching devices.',
      ],
      enterpriseTitle: 'How enterprises integrate NoosID into authorization flows',
      enterpriseSteps: [
        'Store a single active public key per account in ng_devices (or enterprise directory mapping).',
        'Verify canonical SHA-256/ECDSA order signatures across both approve and deny paths.',
        'Follow the roadmap toward Android StrongBox, Apple App Attest, and FIDO2/SPC without falling back to SMS OTP.',
      ],
      canonicalTitle: '10-Field Canonical Signing Payload',
      canonicalNote: 'Enforces strict field ordering so ECDSA SHA-256 signatures prevent client-side parameter tampering.',
      canonicalFields: [
        '1. Version (v1)',
        '2. Merchant Name',
        '3. Order ID',
        '4. Product SKU',
        '5. Quantity',
        '6. Amount (Server-computed)',
        '7. Currency (VND)',
        '8. Nonce',
        '9. Expiry (5 minutes)',
        '10. Decision (approve | deny)',
      ],
    },
    noosai: {
      benchmarkTitle: 'ng-window-v1 Synthetic Benchmark (Held-Out Test Split)',
      benchmarkDisclaimer:
        'Mandatory disclosure: Metrics below were measured on 600 held-out synthetic windows across 180 leak-free incident groups. They do not represent live banking fraud catch rates or guaranteed financial savings.',
      metricsLabels: {
        accuracy: 'Overall Accuracy',
        baseline: 'Majority Class Baseline',
        macroF1: '3-Class Macro-F1',
        precision: 'Review Precision',
        recall: 'Review Recall (112/141)',
        missedBreakdown: '29 Missed Review Windows',
      },
    },
    api: {
      contractTitle: 'Sandbox API Contract Specification (/api/sandbox)',
      contractNote:
        'Reference contract for the 6 server-orchestrated operations; this corporate frontend neither exposes production credentials nor fakes API key generation.',
      operations: [
        {
          op: 'create',
          purpose: 'Creates orders with authoritative SKU pricing, immutable policy snapshot, and HTTP 409 idempotency check.',
          status: 'IN_DEVELOPMENT',
        },
        {
          op: 'enroll',
          purpose: 'Registers the active ECDSA P-256 public key for the authenticated sandbox session.',
          status: 'AVAILABLE',
        },
        {
          op: 'decide',
          purpose: 'Verifies SHA-256/ECDSA signatures over canonical payloads for approve/deny within the 5-minute TTL.',
          status: 'AVAILABLE',
        },
        {
          op: 'unlink',
          purpose: 'Revokes the currently enrolled public key prior to associating a new device key.',
          status: 'AVAILABLE',
        },
        {
          op: 'policy',
          purpose: 'Submits analyst proposals (server-recomputed) and allows admins to approve or revoke 15-minute policies.',
          status: 'AVAILABLE',
        },
        {
          op: 'merchantDecision',
          purpose: 'Allows merchant administrators to release or decline orders held under an active review policy.',
          status: 'IN_DEVELOPMENT',
        },
      ],
    },
    shieldPulse: {
      roadmapTitle: 'Target Expansion Architecture on Roadmap',
      roadmapNotice:
        'This module is currently classified as ROADMAP. Specifications below describe planned defensive layers; live sensors or velocity filters are not yet deployed.',
      layersTitle: 'Three Planned Defensive Layers',
    },
  },
};
