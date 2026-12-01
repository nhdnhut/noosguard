import { useEffect, useRef, useState } from 'react';
import { geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry, LineString, Point } from 'geojson';
import type { Topology } from 'topojson-specification';
// MapLibre 6: ESM build with a separate worker file (no eval/blob workers, CSP-safe).
import * as maplibregl from 'maplibre-gl';
import type { MapLayerMouseEvent } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import world from 'world-atlas/countries-50m.json';
import { NUMERIC_TO_ALPHA2 } from './isoCountries';

/* The transaction map drawn with MapLibre (WebGL): a real globe or flat map
   you can drag and zoom. The basemap is Natural Earth country shapes shipped
   with the app — no tile server, nothing loaded from elsewhere — so it opens
   the same every time. Layers, all from real sessions:
     · countries shaded by volume
     · city clusters sized by volume, coloured by the strongest decision
     · dashed arcs: shopper here, card issued there
     · matching lines: places tied by the same card or account */

maplibregl.setWorkerUrl(workerUrl);

export interface Counts {
  sessions: number;
  allow: number;
  hold: number;
  deny: number;
}
export interface GeoPoint extends Counts {
  country: string;
  city: string | null;
  lat: number;
  lon: number;
}
export interface GeoArc extends Counts {
  from: string;
  to: string;
}
export interface GeoLink {
  from_country: string;
  from_city: string;
  to_country: string;
  to_city: string;
  kind: string;
  shared: number;
  sessions: number;
  deny: number;
  hold: number;
}
export interface GeoData {
  countries: Array<Counts & { country: string }>;
  points: GeoPoint[];
  arcs: GeoArc[];
  links: GeoLink[];
}

const C = {
  ocean: '#08101f',
  land: '#16213a',
  landEdge: '#26365a',
  accent: '#3b82f6',
  allow: '#22c55e',
  review: '#f59e0b',
  deny: '#ef4444',
  link: '#60a5fa',
};
const tone = (c: Counts) => (c.deny ? C.deny : c.hold ? C.review : C.allow);

const topo = world as unknown as Topology;
const LAND = feature(topo, topo.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
const CENTROID = new Map<string, [number, number]>();
for (const f of LAND.features) {
  const a2 = NUMERIC_TO_ALPHA2[String(f.id).padStart(3, '0')];
  if (!a2 || !f.geometry) continue;
  // Rough centre: mean of the outer ring of the largest polygon.
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
  const ring = polys.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
  if (ring?.length) CENTROID.set(a2, [ring.reduce((s, c) => s + c[0], 0) / ring.length, ring.reduce((s, c) => s + c[1], 0) / ring.length]);
}

/** A great-circle path as a line, unwrapped so it never jumps across the map. */
function arc(a: [number, number], b: [number, number], lift = 0): LineString {
  const f = geoInterpolate(a, b);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 64; i++) {
    const [x, y] = f(i / 64);
    pts.push([x, y + lift * Math.sin((Math.PI * i) / 64)]);
  }
  for (let i = 1; i < pts.length; i++) {
    while (pts[i][0] - pts[i - 1][0] > 180) pts[i][0] -= 360;
    while (pts[i][0] - pts[i - 1][0] < -180) pts[i][0] += 360;
  }
  return { type: 'LineString', coordinates: pts };
}

function layersData(d: GeoData) {
  const byCountry = new Map(d.countries.map((c) => [c.country, c]));
  const maxC = Math.max(1, ...d.countries.map((c) => c.sessions));
  const countries: FeatureCollection = {
    type: 'FeatureCollection',
    features: LAND.features.map((f) => {
      const a2 = NUMERIC_TO_ALPHA2[String(f.id).padStart(3, '0')];
      const c = a2 ? byCountry.get(a2) : undefined;
      return { ...f, properties: { a2: a2 ?? '', k: c ? 0.18 + 0.55 * Math.sqrt(c.sessions / maxC) : 0 } };
    }),
  };
  const maxP = Math.max(1, ...d.points.map((p) => p.sessions));
  const points: FeatureCollection<Point> = {
    type: 'FeatureCollection',
    features: d.points.map((p, i) => ({
      type: 'Feature',
      id: i,
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      properties: { i, r: 2.4 + 6.5 * Math.sqrt(p.sessions / maxP), color: tone(p), deny: p.deny },
    })),
  };
  const place = new Map(d.points.map((p) => [`${p.country}|${p.city ?? ''}`, [p.lon, p.lat] as [number, number]]));
  const firstIn = (country: string) => d.points.find((p) => p.country === country);
  const arcs: Feature<LineString>[] = [];
  d.arcs.forEach((a, i) => {
    const fp = firstIn(a.from);
    const s = fp ? ([fp.lon, fp.lat] as [number, number]) : CENTROID.get(a.from);
    const e = CENTROID.get(a.to);
    if (s && e) arcs.push({ type: 'Feature', geometry: arc(s, e), properties: { i, color: a.deny ? C.deny : C.review, w: 0.7 + 1.1 * Math.min(1, a.sessions / 20) } });
  });
  const maxL = Math.max(1, ...d.links.map((l) => l.shared));
  const links: Feature<LineString>[] = [];
  d.links.forEach((l, i) => {
    const s = place.get(`${l.from_country}|${l.from_city}`) ?? CENTROID.get(l.from_country);
    const e = place.get(`${l.to_country}|${l.to_city}`) ?? CENTROID.get(l.to_country);
    if (s && e) links.push({ type: 'Feature', geometry: arc(s, e), properties: { i, color: l.deny ? C.deny : l.hold ? C.review : C.link, w: 0.6 + 1.4 * Math.sqrt(l.shared / maxL) } });
  });
  return { countries, points, arcs: { type: 'FeatureCollection' as const, features: arcs }, links: { type: 'FeatureCollection' as const, features: links } };
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function GeoMap({
  data,
  projection,
  focus,
  label,
  onHover,
  onPick,
}: {
  data: GeoData;
  projection: 'globe' | 'mercator';
  /** Changes to this value fly the camera there. */
  focus: { lon: number; lat: number; zoom: number; key: number } | null;
  label: string;
  onHover: (text: { kind: 'point' | 'arc' | 'link'; i: number } | null) => void;
  onPick: (p: GeoPoint) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const spinStop = useRef<() => void>(() => undefined);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef({ data, onHover, onPick });
  latest.current = { data, onHover, onPick };

  useEffect(() => {
    if (!box.current) return;
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({
        container: box.current,
        attributionControl: false,
        canvasContextAttributes: { antialias: true },
        renderWorldCopies: false,
        center: [106, 16],
        zoom: 1.6,
        minZoom: 0.6,
        maxZoom: 7,
        style: {
          version: 8,
          projection: { type: projection },
          sources: {},
          layers: [{ id: 'ocean', type: 'background', paint: { 'background-color': C.ocean } }],
          sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.4, 7, 0] },
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    map.current = m;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.on('error', () => undefined);
    m.on('load', () => {
      const d = layersData(latest.current.data);
      m.addSource('countries', { type: 'geojson', data: d.countries });
      m.addSource('arcs', { type: 'geojson', data: d.arcs });
      m.addSource('links', { type: 'geojson', data: d.links });
      m.addSource('points', { type: 'geojson', data: d.points });
      m.addLayer({ id: 'land', type: 'fill', source: 'countries', paint: { 'fill-color': C.land } });
      m.addLayer({ id: 'land-heat', type: 'fill', source: 'countries', filter: ['>', ['get', 'k'], 0], paint: { 'fill-color': C.accent, 'fill-opacity': ['get', 'k'] } });
      m.addLayer({ id: 'land-edge', type: 'line', source: 'countries', paint: { 'line-color': C.landEdge, 'line-width': 0.45 } });
      m.addLayer({ id: 'links', type: 'line', source: 'links', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'w'], 'line-opacity': 0.6, 'line-blur': 0.4 } });
      m.addLayer({ id: 'arcs', type: 'line', source: 'arcs', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'w'], 'line-opacity': 0.7, 'line-blur': 0.3, 'line-dasharray': [2, 3] } });
      m.addLayer({ id: 'glow', type: 'circle', source: 'points', paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['*', ['interpolate', ['linear'], ['zoom'], 1, ['*', ['get', 'r'], 0.8], 4, ['*', ['get', 'r'], 1.25], 7, ['*', ['get', 'r'], 1.8]], 2.4], 'circle-opacity': 0.14, 'circle-blur': 1 } });
      m.addLayer({ id: 'pulse', type: 'circle', source: 'points', filter: ['>', ['get', 'deny'], 0], paint: { 'circle-color': 'transparent', 'circle-stroke-color': C.deny, 'circle-stroke-width': 1, 'circle-radius': ['get', 'r'], 'circle-stroke-opacity': 0.7 } });
      m.addLayer({ id: 'dots', type: 'circle', source: 'points', paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['*', ['get', 'r'], 0.8], 4, ['*', ['get', 'r'], 1.25], 7, ['*', ['get', 'r'], 1.8]], 'circle-opacity': 0.95, 'circle-stroke-color': 'rgba(255,255,255,0.55)', 'circle-stroke-width': 0.8, 'circle-blur': 0.05 } });
      const hover = (kind: 'point' | 'arc' | 'link', layer: string) => {
        m.on('mousemove', layer, (e: MapLayerMouseEvent) => {
          m.getCanvas().style.cursor = kind === 'point' ? 'pointer' : 'default';
          const i = e.features?.[0]?.properties?.i;
          if (typeof i === 'number') latest.current.onHover({ kind, i });
        });
        m.on('mouseleave', layer, () => {
          m.getCanvas().style.cursor = '';
          latest.current.onHover(null);
        });
      };
      hover('link', 'links');
      hover('arc', 'arcs');
      hover('point', 'dots');
      m.on('click', 'dots', (e: MapLayerMouseEvent) => {
        const i = e.features?.[0]?.properties?.i;
        const p = typeof i === 'number' ? latest.current.data.points[i] : undefined;
        if (p) latest.current.onPick(p);
      });
      setReady(true);
    });
    // The globe turns slowly until someone touches the map, then stays put.
    let touched = false;
    for (const ev of ['mousedown', 'wheel', 'touchstart', 'dragstart'] as const) m.on(ev, () => (touched = true));
    spinStop.current = () => (touched = true);
    // Deny clusters pulse; arcs flow.
    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame++;
      if (m.getLayer('pulse')) {
        const t = (frame % 120) / 120;
        const ease = 1 - (1 - t) ** 3;
        m.setPaintProperty('pulse', 'circle-stroke-opacity', 0.75 * (1 - t));
        m.setPaintProperty('pulse', 'circle-radius', ['+', ['get', 'r'], 1 + 9 * ease]);
      }
      if (m.getLayer('arcs') && frame % 3 === 0) {
        // Dashes drift along the arc (16 phases of a 2-on/3-off pattern).
        const ph = ((frame / 3) % 16) / 16 * 5;
        const on = 2;
        // One dash of length `on` starting at `ph` in a period of 5, wrapping round.
        const dash = ph + on <= 5 ? [0, ph, on, 5 - ph - on] : [ph + on - 5, 5 - on, 5 - ph, 0];
        m.setPaintProperty('arcs', 'line-dasharray', dash.map((v) => Math.max(0, v)) as never);
      }
      if (!touched && m.getProjection()?.type === 'globe' && !m.isMoving()) {
        const c = m.getCenter();
        m.jumpTo({ center: [c.lng + 0.06, c.lat] });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      m.remove();
      map.current = null;
    };
    // The map is created once; data and camera changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const d = layersData(data);
    (m.getSource('countries') as maplibregl.GeoJSONSource).setData(d.countries);
    (m.getSource('arcs') as maplibregl.GeoJSONSource).setData(d.arcs);
    (m.getSource('links') as maplibregl.GeoJSONSource).setData(d.links);
    (m.getSource('points') as maplibregl.GeoJSONSource).setData(d.points);
  }, [data, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    m.setProjection({ type: projection });
  }, [projection, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !focus) return;
    spinStop.current();
    m.flyTo({ center: [focus.lon, focus.lat], zoom: focus.zoom, speed: 0.9, essential: true });
  }, [focus, ready]);

  if (failed) return null;
  return (
    <div className="relative">
      <div ref={box} role="img" aria-label={label} className="h-[520px] w-full" style={{ background: C.ocean }} />
      {!ready && <div className="absolute inset-0 animate-pulse" style={{ background: C.ocean }} aria-hidden="true" />}
    </div>
  );
}
