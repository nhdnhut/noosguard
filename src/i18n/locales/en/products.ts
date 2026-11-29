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
      'Every module below runs in production today and is visible in the dashboard.',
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
        'Linking a device creates a non-extractable ECDSA P-256 key in the browser.',
        'The shopper sees the shop, order and exact amount before approving or denying.',
        'Another device without the key cannot sign; unlinking revokes the old key before a new one is added.',
      ],
      enterpriseTitle: 'How enterprises integrate NoosID into authorization flows',
      enterpriseSteps: [
        'Store each customer’s active public key; NoosGuard keeps one per customer and revokes it on unlink.',
        'Verify the canonical ECDSA P-256 signature on both approve and deny, with the amount your server sent.',
        'Offer the NoosID app with passkeys for customers who want to approve on their phone; recovery never falls back to SMS OTP.',
      ],
      canonicalTitle: 'The 10 signed fields',
      canonicalNote: 'The fields are signed in this exact order, so changing any of them in the browser breaks the signature.',
      canonicalFields: [
        '1. v (ng1)',
        '2. tenant (business)',
        '3. session',
        '4. order',
        '5. amount (from the shop’s server)',
        '6. currency',
        '7. customer',
        '8. nonce',
        '9. expires (ISO time)',
        '10. action (approve | deny)',
      ],
    },
    noosai: {
      pipelineNote: 'Every payment passes the same steps, in this order. Each business sees these steps with its own real counts on “How NoosAI decides” in the dashboard. Models train only on that business’s labels; promotion to champion needs two people.',
    },
    api: {
      contractTitle: 'The /v1 API',
      contractNote: 'Every endpoint below is live and covered by a contract test. Secret keys (sk) stay on your server; publishable keys (pk) are safe in the browser. Try them with a short-lived test key in Developers → API explorer.',
      colEndpoint: 'Endpoint',
      colPurpose: 'What it does',
      colKey: 'Key',
    },
    shieldPulse: {
      roadmapTitle: 'What runs today',
      roadmapNotice: 'Both run in production for every connected business. Alerts and blocks appear in the dashboard under Shield & Pulse, and you set the limits yourself.',
      layersTitle: 'Layers',
    },
  },
};
