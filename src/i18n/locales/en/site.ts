export const siteEn = {
  meta: {
    title: 'NoosGuard: protect every card payment',
    description:
      'NoosGuard checks every card payment in your shop: it stops stolen cards, card-testing bots and account takeover, explains each decision, and lets customers approve with a passkey.',
  },
  hero: {
    lines: ['Every payment', 'checked', 'and explained'],
    sub: 'NoosGuard sits between your checkout and your bank. Every card payment passes four checks with a stated reason, and large ones are approved by the customer with a passkey.',
    primary: 'Create a free account',
    secondary: 'See the Amazoo demo',
    boundary: 'A complementary layer. NoosGuard is not a payment gateway or a bank.',
  },
  specimen: {
    title: 'Decision specimen',
    synthetic: 'Simulated data from the Sandbox Lab',
    layer: 'Layer',
    reason: 'Reason',
    verdicts: { ALLOW: 'Allow', HOLD: 'Hold', DENY: 'Deny' },
    cases: [
      { who: 'Regular customer · own phone', card: 'NAPAS 970436••4412', amount: '1,250,000 ₫', verdict: 'ALLOW', layer: 'Bound device', reason: 'Valid P-256 signature · device known 214 days' },
      { who: 'Reported card · unknown device', card: 'VISA 422751••0938', amount: '6,900,000 ₫', verdict: 'DENY', layer: 'NoosPulse', reason: 'Card blocked after the bank reported it stolen' },
      { who: 'Odd login · large order', card: 'NAPAS 970405••1621', amount: '14,200,000 ₫', verdict: 'HOLD', layer: 'NoosID', reason: 'Owner linked NoosID → passkey approval required' },
      { who: 'Card-testing bot · try 7', card: 'MC 535210••7781', amount: '19,000 ₫', verdict: 'DENY', layer: 'NoosPulse', reason: '7 different cards from one device in 10 minutes' },
      { who: 'New customer · new device', card: 'NAPAS 970418••2290', amount: '3,400,000 ₫', verdict: 'HOLD', layer: 'NoosAI', reason: 'Risk 0.86 ≥ 0.80 · device 0 days, card first seen' },
    ],
  },
  facts: [
    { figure: '4', label: 'automatic checks on every payment' },
    { figure: 'P-256', label: 'device signatures, no SMS' },
    { figure: '2', label: 'people approve any AI model change' },
    { figure: '0 ₫', label: 'to try it in Test mode' },
  ],
  pipeline: {
    title: 'What a payment passes through',
    sub: 'Four automatic checks, then people. Whichever layer stops a payment, the dashboard names it with the reason.',
    human: 'People',
    steps: [
      { name: 'NoosPulse', ask: 'Is someone testing cards?', stops: 'Bots trying many cards, blocked cards, bursts on one BIN.' },
      { name: 'Device binding', ask: 'Is this the customer’s phone?', stops: 'A leaked account used from another device.' },
      { name: 'NoosID', ask: 'Did the customer agree?', stops: 'Large orders when the owner has passkey approval on.' },
      { name: 'NoosAI', ask: 'Does this look like fraud?', stops: 'High-risk patterns: held for a person, never auto-denied.' },
      { name: 'Review', ask: 'Your team decides', stops: 'Held orders wait for release or reject; a webhook tells your shop.' },
    ],
  },
  sellers: {
    title: 'For small sellers, three steps',
    sub: 'Works with your own website, Haravan, Sapo or social selling. Start in Test mode: no contract, no real card data.',
    steps: [
      { title: 'Where you sell', body: 'Enter your domain, or skip it if you have no website yet.' },
      { title: 'Connect', body: 'Paste one snippet into your checkout, or do it later.' },
      { title: 'Try it now', body: 'Run a real stolen-card payment in Test mode and watch NoosGuard stop it.' },
    ],
    cta: 'Start in 2 minutes',
  },
  ai: {
    title: 'AI explains, people decide',
    sub: 'NoosAI scores each payment and shows which features pushed the score up. The model can only hold; a new model goes live only when one person proposes it and another approves.',
    sample: 'Example explanation · simulated data',
    score: 'Risk score',
    features: [
      { name: 'New device (0 days)', value: 0.31 },
      { name: 'Card seen for the first time', value: 0.22 },
      { name: 'Amount high for this customer', value: 0.17 },
      { name: '3 cards on device / 10 min', value: 0.12 },
      { name: 'Customer has no NoosID link', value: 0.04 },
    ],
    outcome: 'Outcome: held for review (threshold 0.80)',
  },
  developers: {
    title: 'One API call from your server',
    sub: 'REST, separate test and live keys, idempotency, HMAC-signed webhooks. The browser SDK signs orders with a device key.',
    copy: 'Copy',
    copied: 'Copied',
    docs: 'Read the API docs',
  },
  modules: {
    title: 'Five modules, honest status',
  },
  statusPage: {
    title: 'NoosGuard status',
    subtitle: 'Live checks of every public address, every 10 minutes from our server. Numbers come only from those checks.',
    up: 'Operational',
    down: 'Disruption',
    noData: 'No data yet',
    uptime: '{p} uptime · 24 h',
    uptime7: '{p} · 7 days',
    latency: '{ms} ms avg',
    updated: 'Updated {when}',
    note: 'NoosGuard runs on a single machine during the demo period; outages here are real.',
  },
  close: {
    title: 'Protect your shop today',
    sub: 'Free Test account. When you are ready, switch to Live with your own keys.',
    primary: 'Create a free account',
    secondary: 'Sign in',
  },
};

export type SiteMessages = typeof siteEn;
