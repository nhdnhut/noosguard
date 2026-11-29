import type { Queryable } from '../db';

/* The transaction network of one business, built from its own sessions in a
   time window (nothing new is tracked).

   Nodes: customers, devices (enrolled device keys) and cards (BIN + last 4).
   Edges: a customer used that device or card in a session.
   Email domains and cities are attributes, not links: shared webmail would
   otherwise join everyone into one cluster.

   NoosAI reads it with plain, explainable numbers:
   - clusters (connected components, union-find);
   - rings: clusters where 3+ customers share one device or one card;
   - risk: share of the cluster's sessions labelled fraud or denied, plus a
     personalised PageRank seeded on fraud-labelled customers, so risk flows
     to whoever shares devices or cards with them (and fades with distance). */

export type NodeKind = 'customer' | 'device' | 'card';
export interface GNode {
  id: string;
  kind: NodeKind;
  label: string;
  sessions: number;
  deny: number;
  hold: number;
  fraud: number;
  amount: number;
  countries: string[];
  rank: number;
  cluster: number;
}
export interface GEdge {
  source: string;
  target: string;
  sessions: number;
}
export interface Cluster {
  id: number;
  nodes: number;
  customers: number;
  devices: number;
  cards: number;
  sessions: number;
  deny: number;
  hold: number;
  fraud: number;
  amount: number;
  countries: string[];
  maxCustomersOnDevice: number;
  maxCustomersOnCard: number;
  ring: boolean;
  risk: number;
  firstSeen: string;
  lastSeen: string;
  analysis: { level: 'high' | 'medium' | 'low'; facts: string[]; actions: string[] };
}

class UnionFind {
  parent = new Map<string, string>();
  find(x: string): string {
    let p = this.parent.get(x) ?? x;
    if (p !== x) {
      p = this.find(p);
      this.parent.set(x, p);
    }
    return p;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

/** Personalised PageRank on an undirected graph, restarting at the seeds. */
export function personalisedRank(nodes: string[], edges: Array<[string, string, number]>, seeds: Set<string>, alpha = 0.25, iterations = 30) {
  const nbr = new Map<string, Array<[string, number]>>();
  for (const n of nodes) nbr.set(n, []);
  for (const [a, b, w] of edges) {
    nbr.get(a)!.push([b, w]);
    nbr.get(b)!.push([a, w]);
  }
  const restart = new Map<string, number>();
  for (const s of seeds) restart.set(s, 1 / seeds.size);
  let r = new Map<string, number>(nodes.map((n) => [n, restart.get(n) ?? 0]));
  if (!seeds.size) return r;
  for (let i = 0; i < iterations; i++) {
    const next = new Map<string, number>(nodes.map((n) => [n, alpha * (restart.get(n) ?? 0)]));
    for (const [n, list] of nbr) {
      const total = list.reduce((s, [, w]) => s + w, 0);
      if (!total) {
        next.set(n, (next.get(n) ?? 0) + (1 - alpha) * (r.get(n) ?? 0) * (restart.get(n) ?? 0));
        continue;
      }
      for (const [m, w] of list) next.set(m, (next.get(m) ?? 0) + (1 - alpha) * (r.get(n) ?? 0) * (w / total));
    }
    r = next;
  }
  return r;
}

export async function buildGraph(q: Queryable, s: { id: string; livemode: boolean }, days: number, opts: { includeLab?: boolean } = {}) {
  const rows = await q.query<{
    customer_ref: string;
    device_id: string | null;
    card: string | null;
    card_brand: string | null;
    verdict: string | null;
    review_status: string | null;
    amount_cents: number;
    currency: string;
    geo_country: string | null;
    fraud: boolean;
    created_at: string;
  }>(
    `SELECT s.customer_ref, s.device_id, CASE WHEN s.card_bin IS NOT NULL THEN s.card_bin || '••' || s.card_last4 END AS card, s.card_brand,
       s.verdict, s.review_status, s.amount_cents, s.currency, s.geo_country, s.created_at,
       EXISTS (SELECT 1 FROM ai_labels l WHERE l.session_id=s.id AND l.label='fraud') AS fraud
     FROM tx_sessions s
     WHERE s.tenant_id=$1 AND s.livemode=$2 AND s.created_at > NOW() - make_interval(days => $3)
       ${opts.includeLab === false ? `AND s.order_ref NOT LIKE 'LAB-%'` : ''}
     ORDER BY s.created_at DESC LIMIT 20000`,
    [s.id, s.livemode, days],
  );
  const nodes = new Map<string, GNode>();
  const edges = new Map<string, GEdge>();
  const uf = new UnionFind();
  const seen = new Map<number, { first: string; last: string }>();
  const node = (id: string, kind: NodeKind, label: string) => {
    let n = nodes.get(id);
    if (!n) {
      n = { id, kind, label, sessions: 0, deny: 0, hold: 0, fraud: 0, amount: 0, countries: [], rank: 0, cluster: 0 };
      nodes.set(id, n);
    }
    return n;
  };
  const touch = (n: GNode, r: (typeof rows)[number]) => {
    n.sessions++;
    if (r.verdict === 'DENY' || r.review_status === 'REJECTED') n.deny++;
    if (r.verdict === 'HOLD' && r.review_status === 'PENDING') n.hold++;
    if (r.fraud) n.fraud++;
    n.amount += Number(r.amount_cents);
    if (r.geo_country && !n.countries.includes(r.geo_country)) n.countries.push(r.geo_country);
  };
  const link = (a: string, b: string) => {
    const k = a < b ? `${a}|${b}` : `${b}|${a}`;
    const e = edges.get(k) ?? { source: a, target: b, sessions: 0 };
    e.sessions++;
    edges.set(k, e);
    uf.union(a, b);
  };
  for (const r of rows) {
    const c = node(`c:${r.customer_ref}`, 'customer', r.customer_ref);
    touch(c, r);
    uf.find(c.id);
    if (r.device_id) {
      const d = node(`d:${r.device_id}`, 'device', `device ${r.device_id.slice(0, 8)}`);
      touch(d, r);
      link(c.id, d.id);
    }
    if (r.card) {
      const k = node(`k:${r.card}`, 'card', `${r.card_brand ?? 'card'} ${r.card}`);
      touch(k, r);
      link(c.id, k.id);
    }
  }
  // Clusters
  const roots = new Map<string, number>();
  for (const n of nodes.values()) {
    const root = uf.find(n.id);
    if (!roots.has(root)) roots.set(root, roots.size + 1);
    n.cluster = roots.get(root)!;
  }
  for (const r of rows) {
    const cl = nodes.get(`c:${r.customer_ref}`)!.cluster;
    const w = seen.get(cl);
    if (!w) seen.set(cl, { first: r.created_at, last: r.created_at });
    else {
      if (r.created_at < w.first) w.first = r.created_at;
      if (r.created_at > w.last) w.last = r.created_at;
    }
  }
  // Risk flowing from fraud-labelled customers
  const seeds = new Set([...nodes.values()].filter((n) => n.kind === 'customer' && n.fraud > 0).map((n) => n.id));
  const rank = personalisedRank([...nodes.keys()], [...edges.values()].map((e) => [e.source, e.target, e.sessions]), seeds);
  const maxRank = Math.max(1e-9, ...rank.values());
  for (const n of nodes.values()) n.rank = Math.round(((rank.get(n.id) ?? 0) / maxRank) * 1000) / 1000;

  const customersOn = new Map<string, number>();
  for (const e of edges.values()) {
    const other = e.source.startsWith('c:') ? e.target : e.source;
    customersOn.set(other, (customersOn.get(other) ?? 0) + 1);
  }
  const clusters = new Map<number, Cluster>();
  for (const n of nodes.values()) {
    let c = clusters.get(n.cluster);
    if (!c) {
      c = {
        id: n.cluster, nodes: 0, customers: 0, devices: 0, cards: 0, sessions: 0, deny: 0, hold: 0, fraud: 0, amount: 0, countries: [],
        maxCustomersOnDevice: 0, maxCustomersOnCard: 0, ring: false, risk: 0, firstSeen: seen.get(n.cluster)?.first ?? '', lastSeen: seen.get(n.cluster)?.last ?? '',
        analysis: { level: 'low', facts: [], actions: [] },
      };
      clusters.set(n.cluster, c);
    }
    c.nodes++;
    if (n.kind === 'customer') {
      c.customers++;
      c.sessions += n.sessions;
      c.deny += n.deny;
      c.hold += n.hold;
      c.fraud += n.fraud;
      c.amount += n.amount;
      for (const k of n.countries) if (!c.countries.includes(k)) c.countries.push(k);
    } else if (n.kind === 'device') {
      c.devices++;
      c.maxCustomersOnDevice = Math.max(c.maxCustomersOnDevice, customersOn.get(n.id) ?? 0);
    } else {
      c.cards++;
      c.maxCustomersOnCard = Math.max(c.maxCustomersOnCard, customersOn.get(n.id) ?? 0);
    }
  }
  for (const c of clusters.values()) {
    c.ring = c.maxCustomersOnDevice >= 3 || c.maxCustomersOnCard >= 3;
    const badShare = c.sessions ? (c.fraud + c.deny) / c.sessions : 0;
    c.risk = Math.round(Math.min(1, badShare * 0.7 + (c.ring ? 0.2 : 0) + (c.fraud ? 0.1 : 0)) * 1000) / 1000;
    c.analysis = analyse(c);
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()], clusters: [...clusters.values()].sort((a, b) => b.risk - a.risk || b.customers - a.customers), sessions: rows.length };
}

/** A short, factual reading of one cluster: what makes it risky and what can be done. */
export function analyse(c: Cluster): Cluster['analysis'] {
  const facts: string[] = [];
  const actions: string[] = [];
  if (c.maxCustomersOnDevice >= 3) facts.push(`device_shared:${c.maxCustomersOnDevice}`);
  if (c.maxCustomersOnCard >= 3) facts.push(`card_shared:${c.maxCustomersOnCard}`);
  if (c.fraud) facts.push(`fraud_labels:${c.fraud}`);
  if (c.deny) facts.push(`denied:${c.deny}/${c.sessions}`);
  if (c.hold) facts.push(`held:${c.hold}`);
  if (c.countries.length > 1) facts.push(`countries:${c.countries.join(',')}`);
  if (c.cards >= 5 && c.customers <= 2) facts.push(`many_cards:${c.cards}`);
  const level = c.risk >= 0.5 || (c.ring && c.fraud > 0) ? 'high' : c.risk >= 0.2 || c.ring ? 'medium' : 'low';
  if (level !== 'low') {
    actions.push('open_case');
    if (c.customers > 0) actions.push('block_customers');
  }
  if (c.hold) actions.push('review_holds');
  return { level, facts, actions };
}
