import { useEffect, useMemo, useRef, useState } from 'react';
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import { api } from '../../../console/api';
import { useConsole, useTenantPath } from '../../../console/ConsoleAuth';
import { usePoll } from '../../../console/usePoll';
import { Btn, Callout, ErrorNote, fill, fmtMoney, LoadState, PageHeader, Panel, Pill, Select, Table, Td, useAction } from '../../../console/ui';
import { ROUTES } from '../../../config/brand';
import { useDocumentMeta } from '../../../hooks/useDocumentMeta';
import { useI18n } from '../../../i18n/I18nProvider';

/* The transaction network: customers linked by the devices and cards they
   share. NoosAI reads each cluster with plain numbers (shared device/card,
   fraud labels, declines, countries) and suggests actions a person takes. */

interface GNode extends SimulationNodeDatum {
  id: string;
  kind: 'customer' | 'device' | 'card';
  label: string;
  sessions: number;
  deny: number;
  fraud: number;
  rank: number;
  cluster: number;
}
interface GEdge extends SimulationLinkDatum<GNode> {
  source: string | GNode;
  target: string | GNode;
  sessions: number;
}
interface Cluster {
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
  analysis: { level: 'high' | 'medium' | 'low'; facts: string[]; actions: string[] };
}
interface Payload {
  sessions: number;
  totals: { clusters: number; rings: number; highRisk: number };
  clusters: Cluster[];
  nodes: GNode[];
  edges: GEdge[];
}

const KIND_COLOR = { customer: 'var(--ng-accent)', device: 'var(--ng-ai, #7c5cff)', card: 'var(--ng-review)' } as const;

function Graph({ nodes, edges, focus, onPick }: { nodes: GNode[]; edges: GEdge[]; focus: number | null; onPick: (cluster: number) => void }) {
  const W = 900;
  const H = 520;
  const [, setTick] = useState(0);
  const sim = useRef<ReturnType<typeof forceSimulation<GNode>> | null>(null);
  const data = useMemo(() => {
    const ns = nodes.map((n) => ({ ...n }));
    const es = edges.map((e) => ({ ...e, source: typeof e.source === 'string' ? e.source : e.source.id, target: typeof e.target === 'string' ? e.target : e.target.id }));
    return { ns, es };
  }, [nodes, edges]);
  useEffect(() => {
    sim.current?.stop();
    // Clusters stay compact (short links), repel only nearby nodes, and a gentle
    // pull toward the middle keeps loose groups from drifting to the edges.
    // The view then zooms to fit whatever shape the graph takes.
    // Each cluster gets its own spot on a sunflower spiral (largest in the
    // middle), so clusters read as separate shapes instead of one hairball.
    const size = new Map<number, number>();
    for (const n of data.ns) size.set(n.cluster, (size.get(n.cluster) ?? 0) + 1);
    const order = [...size.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    const spot = new Map<number, [number, number]>();
    let acc = 0;
    order.forEach((c, i) => {
      acc += Math.sqrt(size.get(c)!);
      const r = i === 0 ? 0 : 9 * Math.sqrt(acc);
      spot.set(c, [W / 2 + r * Math.cos(i * 2.39996), H / 2 + r * Math.sin(i * 2.39996) * 0.62]);
    });
    for (const n of data.ns) {
      const [sx, sy] = spot.get(n.cluster)!;
      n.x ??= sx + (Math.random() - 0.5) * 10;
      n.y ??= sy + (Math.random() - 0.5) * 10;
    }
    const s = forceSimulation<GNode>(data.ns)
      .force('link', forceLink<GNode, GEdge>(data.es).id((d) => d.id).distance(20).strength(0.9))
      .force('charge', forceManyBody().strength(-10).distanceMax(40))
      .force('x', forceX<GNode>((d) => spot.get(d.cluster)![0]).strength(0.12))
      .force('y', forceY<GNode>((d) => spot.get(d.cluster)![1]).strength(0.12))
      .force('collide', forceCollide<GNode>((d) => (d.kind === 'customer' ? 6 : 3.5)))
      .alphaDecay(0.045)
      .on('tick', () => setTick((t) => t + 1));
    // Settle most of the layout before the first paint (no explosion animation).
    s.tick(120);
    sim.current = s;
    return () => {
      s.stop();
    };
  }, [data]);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (reduce) sim.current?.tick(200);
  }, [reduce, data]);
  // Fit the view to the graph, keeping the frame's aspect ratio.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of data.ns) {
    if (n.x == null || n.y == null) continue;
    x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y);
  }
  let vb = `0 0 ${W} ${H}`;
  if (Number.isFinite(x0)) {
    const pad = 14;
    let w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w / h > W / H) h = (w * H) / W; else w = (h * W) / H;
    w = Math.max(w, W * 0.45); h = Math.max(h, H * 0.45);
    vb = `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
  }
  return (
    <svg viewBox={vb} className="h-auto w-full bg-[var(--ng-admin-elevated)]" role="img" aria-label="Transaction network" style={{ aspectRatio: `${W} / ${H}` }}>
      {data.es.map((e, i) => {
        const s = e.source as unknown as GNode;
        const t = e.target as unknown as GNode;
        if (s.x == null || t.x == null) return null;
        const dim = focus != null && s.cluster !== focus;
        return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="var(--ng-admin-text-muted)" strokeOpacity={dim ? 0.1 : 0.45} strokeWidth={Math.min(2, 0.5 + e.sessions * 0.2)} />;
      })}
      {data.ns.map((n) => {
        if (n.x == null) return null;
        const dim = focus != null && n.cluster !== focus;
        const r = n.kind === 'customer' ? 3.5 + Math.min(5, n.sessions * 0.6) : 2.6;
        return (
          <g key={n.id} transform={`translate(${n.x},${n.y})`} opacity={dim ? 0.2 : 1} onClick={() => onPick(n.cluster)} className="cursor-pointer">
            {n.kind === 'customer' ? (
              <circle r={r} fill={KIND_COLOR.customer} stroke={n.fraud ? 'var(--ng-deny)' : 'var(--ng-admin-card)'} strokeWidth={n.fraud ? 2 : 1} />
            ) : n.kind === 'device' ? (
              <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={KIND_COLOR.device} stroke="var(--ng-admin-card)" strokeWidth={0.6} />
            ) : (
              <path d={`M0 ${-r - 1} L${r + 1} 0 L0 ${r + 1} L${-r - 1} 0 Z`} fill={KIND_COLOR.card} stroke="var(--ng-admin-card)" strokeWidth={0.6} />
            )}
            <title>{`${n.label} · ${n.sessions} sessions${n.fraud ? ` · ${n.fraud} fraud` : ''}${n.deny ? ` · ${n.deny} denied` : ''}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

/** How many clusters the graph shows by default: the riskiest and largest. */
const TOP = 40;

function GraphView({ data, everything, focus, onPick }: { data: Payload; everything: boolean; focus: number | null; onPick: (cluster: number) => void }) {
  const shown = useMemo(() => {
    if (everything || data.clusters.length <= TOP) return { nodes: data.nodes, edges: data.edges };
    const keep = new Set(
      [...data.clusters].sort((a, b) => b.risk - a.risk || b.nodes - a.nodes).slice(0, TOP).map((c) => c.id),
    );
    if (focus != null) keep.add(focus);
    const nodes = data.nodes.filter((n) => keep.has(n.cluster));
    const ids = new Set(nodes.map((n) => n.id));
    const end = (v: GEdge['source']) => (typeof v === 'string' ? v : (v as GNode).id);
    return { nodes, edges: data.edges.filter((e) => ids.has(end(e.source)) && ids.has(end(e.target))) };
  }, [data, everything, focus]);
  return <Graph nodes={shown.nodes} edges={shown.edges} focus={focus} onPick={onPick} />;
}

export default function AdminNetworkPage() {
  const { t, locale } = useI18n();
  const x = t.console.network;
  const tp = useTenantPath();
  const { allowed } = useConsole();
  const [days, setDays] = useState('30');
  const [rings, setRings] = useState(false);
  const [lab, setLab] = useState(true);
  const [focus, setFocus] = useState<number | null>(null);
  const [view, setView] = useState<'graph' | 'table'>('graph');
  const [everything, setEverything] = useState(false);
  const act = useAction();
  const [done, setDone] = useState<string | null>(null);
  const data = usePoll<Payload>(tp(`/network?days=${days}&min=2${rings ? '&rings=1' : ''}${lab ? '' : '&lab=0'}`), 60_000);
  useDocumentMeta({ title: `${x.title} | NoosGuard`, description: x.subtitle, canonicalPath: ROUTES.adminNetwork });
  const selected = data.data?.clusters.find((c) => c.id === focus) ?? null;
  const customersOf = (id: number) => (data.data?.nodes ?? []).filter((n) => n.cluster === id && n.kind === 'customer').map((n) => n.label);
  const fact = (f: string) => {
    const [k, v] = f.split(':');
    return fill((x.facts as Record<string, string>)[k] ?? f, { v: v ?? '' });
  };
  const levelTone = { high: 'bad', medium: 'warn', low: 'neutral' } as const;

  return (
    <div className="space-y-5">
      <PageHeader title={x.title} subtitle={x.subtitle} />
      <Panel>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Select label={x.window} value={days} onChange={(v) => { setDays(v); setFocus(null); }} options={['1', '7', '30', '90'].map((d) => ({ value: d, label: fill(x.days, { n: d }) }))} />
          </div>
          <label className="inline-flex min-h-[36px] items-center gap-2 text-xs"><input type="checkbox" checked={rings} onChange={(e) => setRings(e.target.checked)} /> {x.onlyRings}</label>
          <label className="inline-flex min-h-[36px] items-center gap-2 text-xs" title={x.labHint}><input type="checkbox" checked={lab} onChange={(e) => setLab(e.target.checked)} /> {x.includeLab}</label>
          <div role="tablist" className="ml-auto inline-flex border border-[var(--ng-admin-border)] text-xs">
            {(['graph', 'table'] as const).map((v) => (
              <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={`px-3 py-1.5 font-semibold ${view === v ? 'bg-[var(--ng-admin-text)] text-[var(--ng-admin-card)]' : ''}`}>
                {x.views[v]}
              </button>
            ))}
          </div>
        </div>
        {data.data && (
          <p className="mt-3 text-xs text-[var(--ng-admin-text-muted)]">
            {fill(x.summary, { sessions: data.data.sessions, clusters: data.data.totals.clusters, rings: data.data.totals.rings, high: data.data.totals.highRisk })}
          </p>
        )}
      </Panel>

      {!data.data ? (
        <LoadState loading={data.loading} error={data.error} onRetry={data.reload} />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Panel title={view === 'graph' ? x.views.graph : x.views.table}>
            {data.data.clusters.length === 0 ? (
              <p className="text-xs text-[var(--ng-admin-text-muted)]">{x.empty}</p>
            ) : view === 'graph' ? (
              <>
                <GraphView data={data.data} everything={everything} focus={focus} onPick={setFocus} />
                {data.data.clusters.length > TOP && (
                  <button type="button" className="mt-2 text-xs font-semibold text-[var(--ng-accent-text)] hover:underline" onClick={() => setEverything(!everything)}>
                    {everything ? fill(x.showTop, { n: TOP }) : fill(x.showAll, { n: data.data.clusters.length })}
                  </button>
                )}
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--ng-admin-text-muted)]">
                  <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: KIND_COLOR.customer }} />{x.legend.customer}</span>
                  <span><span className="mr-1 inline-block h-2.5 w-2.5" style={{ background: KIND_COLOR.device }} />{x.legend.device}</span>
                  <span><span className="mr-1 inline-block h-2.5 w-2.5 rotate-45" style={{ background: KIND_COLOR.card }} />{x.legend.card}</span>
                  <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--ng-deny)]" />{x.legend.fraud}</span>
                  <span>{x.legend.click}</span>
                </p>
              </>
            ) : (
              <Table head={[x.cols.cluster, x.cols.level, x.cols.customers, x.cols.shared, x.cols.sessions, x.cols.bad, x.cols.amount]}>
                {data.data.clusters.map((c) => (
                  <tr key={c.id} className={`cursor-pointer ${focus === c.id ? 'bg-[var(--ng-admin-hover)]' : ''}`} onClick={() => setFocus(c.id)}>
                    <Td mono>#{c.id}{c.ring ? ` · ${x.ring}` : ''}</Td>
                    <Td><Pill tone={levelTone[c.analysis.level]}>{x.levels[c.analysis.level]}</Pill></Td>
                    <Td mono>{c.customers}</Td>
                    <Td mono>{Math.max(c.maxCustomersOnDevice, c.maxCustomersOnCard)}</Td>
                    <Td mono>{c.sessions}</Td>
                    <Td mono>{c.fraud + c.deny}</Td>
                    <Td mono>{fmtMoney(c.amount, 'USD', locale)}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>

          <aside className="space-y-5">
            <Panel title={x.analysis}>
              {!selected ? (
                <div className="space-y-2">
                  <p className="text-xs text-[var(--ng-admin-text-muted)]">{x.pick}</p>
                  <ul className="divide-y divide-[var(--ng-admin-border)] text-xs">
                    {data.data.clusters.filter((c) => c.analysis.level !== 'low').slice(0, 8).map((c) => (
                      <li key={c.id}>
                        <button type="button" className="flex w-full items-center justify-between gap-2 py-2 text-left hover:underline" onClick={() => setFocus(c.id)}>
                          <span>#{c.id} · {fill(x.clusterLine, { c: c.customers, d: c.devices, k: c.cards })}</span>
                          <Pill tone={levelTone[c.analysis.level]}>{x.levels[c.analysis.level]}</Pill>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">#{selected.id} · {fill(x.clusterLine, { c: selected.customers, d: selected.devices, k: selected.cards })}</span>
                    <Pill tone={levelTone[selected.analysis.level]}>{x.levels[selected.analysis.level]}</Pill>
                  </div>
                  <p className="text-xs text-[var(--ng-admin-text-muted)]">{fill(x.source, { n: selected.sessions, risk: selected.risk })}</p>
                  {selected.analysis.facts.length ? (
                    <ul className="list-disc space-y-1 pl-5 text-xs">
                      {selected.analysis.facts.map((f) => <li key={f}>{fact(f)}</li>)}
                    </ul>
                  ) : (
                    <p className="text-xs">{x.nothing}</p>
                  )}
                  {done && <Callout tone="ok">{done}</Callout>}
                  <ErrorNote error={act.error} />
                  <div className="flex flex-wrap gap-2">
                    {selected.analysis.actions.includes('open_case') && allowed('cases') && (
                      <Btn title={x.openCaseHint} busy={act.busy === 'case'} onClick={() => void act.run('case', async () => {
                        await api.post(tp('/network/actions'), { action: 'open_case', customers: customersOf(selected.id).slice(0, 50), note: selected.analysis.facts.map(fact).join('; ') });
                        setDone(x.caseOpened);
                      })}>{x.openCase}</Btn>
                    )}
                    {selected.analysis.actions.includes('block_customers') && allowed('lists.manage') && (
                      <Btn variant="danger" title={x.blockHint} busy={act.busy === 'block'} onClick={() => void act.run('block', async () => {
                        if (!window.confirm(fill(x.blockConfirm, { n: selected.customers }))) return;
                        const r = await api.post<{ blocked: number }>(tp('/network/actions'), { action: 'block_customers', customers: customersOf(selected.id).slice(0, 50), note: `Network cluster #${selected.id}` });
                        setDone(fill(x.blocked, { n: r.blocked }));
                      })}>{x.block}</Btn>
                    )}
                    <Btn onClick={() => { setFocus(null); setDone(null); }}>{x.close}</Btn>
                  </div>
                  <p className="text-[11px] text-[var(--ng-admin-text-muted)]">{x.humanNote}</p>
                </div>
              )}
            </Panel>
            <Panel title={x.howTitle}>
              <p className="text-xs leading-relaxed text-[var(--ng-admin-text-secondary)]">{x.how}</p>
            </Panel>
          </aside>
        </div>
      )}
    </div>
  );
}
