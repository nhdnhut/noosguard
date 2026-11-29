import type { HomeMessages } from '../../../types/i18n';

export const homeEn: HomeMessages = {
  deployment: {
    stagesTitle: 'Five steps from first call to live traffic',
    stages: [
      {
        step: '01',
        title: 'Create the business',
        description: 'Sign up in the dashboard; test keys are issued at once and Sandbox Lab can fill the dashboard with simulated traffic.',
        requirements: 'An email address and the shop’s website address.',
        outputs: 'Test publishable and secret keys, the setup checklist.',
        modules: ['NoosGuard API'],
      },
      {
        step: '02',
        title: 'Connect the checkout',
        description: 'Your server opens a session before charging; the browser tag signs the order. Or send shoppers to the hosted page.',
        requirements: 'Node SDK, the WooCommerce plugin, or plain HTTPS from any language.',
        outputs: 'Signed sessions with ALLOW / HOLD / DENY in the integration log.',
        modules: ['NoosGuard API', 'NoosID'],
      },
      {
        step: '03',
        title: 'Connect your payment provider',
        description: 'Add the Stripe or PayPal connector so disputes and refunds come back as labels and cases.',
        requirements: 'A webhook secret from your payment provider.',
        outputs: 'Payment ids attached to sessions; disputes open cases automatically.',
        modules: ['NoosGuard API', 'NoosAI'],
      },
      {
        step: '04',
        title: 'Check it end to end',
        description: 'Run the integration check, try sandbox values for fixed outcomes, and replay webhooks from the inspector.',
        requirements: 'Your webhook endpoint answering with 2xx.',
        outputs: 'A green setup checklist in test mode.',
        modules: ['NoosGuard API', 'NoosShield', 'NoosPulse'],
      },
      {
        step: '05',
        title: 'Go live',
        description: 'Switch to live keys; the go-live checklist confirms live webhook, connector and first live payment. Then train the first model on your labels.',
        requirements: 'Live keys in your server’s secrets, never in the browser.',
        outputs: 'Live protection, reviews by your team, a model of your own.',
        modules: ['NoosID', 'NoosAI', 'NoosShield', 'NoosPulse'],
      },
    ],
  },
  ecosystem: {
    amazooCard: {
      name: 'Amazoo',
      badge: 'Reference merchant · live on Stripe',
      role: 'Large-merchant example',
      description:
        'Amazoo is a full store connected to NoosGuard the way a large merchant would be: a team with custom roles (finance, fraud operations, developer, support), Stripe Checkout behind a NoosGuard check, refunds and reconciliation in its admin, and Stripe disputes that become NoosGuard cases.',
      scopeBoundary: 'Amazoo charges in Stripe test mode, so no real card is ever charged there.',
    },
    taxonomyTitle: 'Who connects to NoosGuard',
    taxonomy: [
      {
        type: 'Large merchants',
        description: 'Custom roles, separate test and live keys, connectors, cases and reconciliation.',
        readiness: 'Live: Amazoo',
      },
      {
        type: 'Small shops',
        description: 'A WooCommerce plugin or the hosted page, with defaults that work out of the box.',
        readiness: 'Live: VYNTA merch store, WooCommerce',
      },
      {
        type: 'Payment providers',
        description: 'Stripe and PayPal webhooks verified on the raw body; disputes and refunds become labels.',
        readiness: 'Live: Stripe, PayPal',
      },
      {
        type: 'Shoppers',
        description: 'The NoosID app with passkeys to approve their own payments, from any shop that uses NoosGuard.',
        readiness: 'Live: NoosID',
      },
    ],
  },
  securityPrinciples: {
    principles: [
      { title: 'Cryptographic identity', detail: 'Non-extractable device keys and passkeys instead of copyable identifiers or SMS codes.' },
      { title: 'Sign the exact transaction', detail: 'Signatures cover business, order, amount, currency, customer, nonce, expiry and decision.' },
      { title: 'Data minimisation', detail: 'Private keys never leave the device; people without the PII permission see masked customers.' },
      { title: 'Least privilege', detail: 'A catalog of permissions, custom roles per business, and a permission check on every route, tested as a matrix.' },
      { title: 'Explainable risk', detail: 'Every score shows the factors behind it; every analysis says what it was computed from.' },
      { title: 'People decide', detail: 'Holds are released by a person; models and policies need two people; NoosAI only suggests blocks.' },
      { title: 'Auditability', detail: 'Every change in the dashboard and in platform administration is written to an audit log you can export.' },
      { title: 'Test and live apart', detail: 'Separate keys, data, models and webhooks for test and live; secrets stay on servers.' },
      { title: 'Account security', detail: 'Two-step sign-in with TOTP, single-use codes, session lists and sign-out of any session.' },
    ],
  },
};
