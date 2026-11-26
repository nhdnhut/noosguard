import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Buildings,
  Cpu,
  DeviceMobile,
  GlobeHemisphereEast,
  LockKey,
  PlugsConnected,
  Shield,
} from '@phosphor-icons/react';
import { usePreferences } from '../../hooks/usePreferences';
import { useI18n } from '../../i18n/I18nProvider';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill, useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { StatusBadge } from '../common/StatusBadge';
import { AsciiEarthBackdrop } from './AsciiEarthBackdrop';

const NODE_COORDS: Record<string, { x: number; y: number }> = {
  devices: { x: 108, y: 74 },
  'enterprise-app': { x: 452, y: 74 },
  protection: { x: 102, y: 242 },
  fraudops: { x: 458, y: 242 },
  psp: { x: 280, y: 304 },
};

const NODE_ICONS: Record<string, typeof Cpu> = {
  devices: DeviceMobile,
  'enterprise-app': Buildings,
  protection: Shield,
  fraudops: Cpu,
  psp: PlugsConnected,
};

export function TrustNetworkHeroDiagram() {
  const { locale, t } = useI18n();
  const { adminTheme } = usePreferences();
  const { diagram } = t.home.hero;
  const [selectedId, setSelectedId] = useState<string>(diagram.nodes[0]?.id ?? 'devices');
  const reduce = useEffectiveReducedMotion();

  const isLight = adminTheme === 'light';
  const activeNode = diagram.nodes.find((n) => n.id === selectedId) ?? diagram.nodes[0];

  const accentPrimary = isLight ? '#0284C7' : '#38BDF8';
  const accentSoft = isLight ? '#0EA5E9' : '#7DD3FC';
  const edgeMuted = isLight ? '#B6CEE5' : '#24364E';
  const cardBg = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(13, 22, 36, 0.92)';
  const cardSelectedBg = isLight ? 'rgba(224, 242, 254, 0.98)' : 'rgba(14, 48, 78, 0.95)';
  const cardStrokeDefault = isLight ? '#93B8DC' : '#2B4260';
  const cardText = isLight ? '#0F172A' : '#F8FAFC';
  const cardSubtext = isLight ? '#475569' : '#94A3B8';

  return (
    <CornerFrame className="p-5 sm:p-7">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ng-border-subtle)] pb-3.5">
        <div>
          <h3 className="font-display text-sm font-bold text-[var(--ng-text-primary)]">
            {diagram.title}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--ng-text-muted)]">{diagram.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="cf-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold">
            <GlobeHemisphereEast size={13} weight="bold" aria-hidden="true" />
            <span>{locale === 'vi' ? 'Trái đất ASCII trực tiếp' : 'Live ASCII Earth'}</span>
          </span>
          <span className="cf-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold">
            ECDSA P-256 · ng-window-v1
          </span>
        </div>
      </div>

      {/* 3D Rotating ASCII Earth Backdrop + Interactive Trust Network Overlay */}
      <div className="bg-dot-grid relative overflow-hidden rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3">
        <AsciiEarthBackdrop />

        <svg
          viewBox="0 0 560 344"
          className="relative z-10 h-auto w-full"
          role="img"
          aria-label={diagram.title}
        >
          {/* Subtle Orbital Ring */}
          <g transform="translate(280, 155)" opacity="0.7">
            <circle
              r="142"
              fill="none"
              stroke={accentPrimary}
              strokeOpacity="0.28"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
          </g>

          {/* Connecting Telemetry Streams */}
          {diagram.nodes.map((node) => {
            const pos = NODE_COORDS[node.id];
            if (!pos) return null;
            const isSelected = node.id === activeNode.id;
            const isRoadmap = node.status === 'ROADMAP';
            return (
              <g key={`edge-${node.id}`}>
                <line
                  x1={280}
                  y1={155}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={isSelected ? accentPrimary : edgeMuted}
                  strokeWidth={isSelected ? 2 : 1.2}
                />
                {!reduce && (
                  <line
                    x1={pos.x}
                    y1={pos.y}
                    x2={280}
                    y2={155}
                    stroke={isSelected ? accentSoft : accentPrimary}
                    strokeOpacity={isSelected ? 0.96 : 0.56}
                    strokeWidth={isSelected ? 2.4 : 1.5}
                    strokeLinecap="round"
                    className={isRoadmap ? undefined : 'ng-flow-stream'}
                    strokeDasharray={isRoadmap ? '3 8' : undefined}
                  />
                )}
              </g>
            );
          })}

          {/* Central Hexagon Trust Hub with Sky-Blue Brand Mark */}
          <g transform="translate(280, 155)">
            <circle
              r="58"
              fill="none"
              stroke={accentPrimary}
              strokeOpacity="0.38"
              strokeWidth="1.2"
              className="ng-pulse-subtle"
            />
            <polygon
              points="0,-46 42,-23 42,23 0,46 -42,23 -42,-23"
              fill={isLight ? '#FFFFFF' : '#0B1320'}
              stroke={accentPrimary}
              strokeWidth="2.1"
            />
            <image
              href={isLight ? '/noos-mark-sky-deep.png' : '/noos-mark-sky.png'}
              x="-17"
              y="-33"
              width="34"
              height="28"
            />
            <text
              x="0"
              y="10"
              textAnchor="middle"
              fill={cardText}
              fontSize="11"
              fontWeight="700"
              fontFamily="Inter, sans-serif"
            >
              NoosGuard
            </text>
            <text
              x="0"
              y="24"
              textAnchor="middle"
              fill={accentPrimary}
              fontSize="8.2"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              TRUST LAYER
            </text>
          </g>

          {/* Interactive Perimeter Nodes */}
          {diagram.nodes.map((node) => {
            const pos = NODE_COORDS[node.id];
            if (!pos) return null;
            const isSelected = node.id === activeNode.id;
            const dotColor =
              node.status === 'AVAILABLE'
                ? '#10B981'
                : node.status === 'IN_DEVELOPMENT'
                  ? '#3B82F6'
                  : accentPrimary;

            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
              >
                <rect
                  x="-102"
                  y="-26"
                  width="204"
                  height="52"
                  rx="12"
                  fill={isSelected ? cardSelectedBg : cardBg}
                  stroke={isSelected ? accentPrimary : cardStrokeDefault}
                  strokeWidth={isSelected ? 1.8 : 1.1}
                />
                <circle cx="-86" cy="-6" r="4" fill={dotColor} />
                <text
                  x="-76"
                  y="-3"
                  fill={cardText}
                  fontSize="9.8"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {node.label}
                </text>
                <text
                  x="-86"
                  y="13"
                  fill={cardSubtext}
                  fontSize="8.2"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.role}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Cloudflare Rounded Pill Node Selector */}
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={diagram.hint}>
        {diagram.nodes.map((node) => {
          const Icon = NODE_ICONS[node.id] ?? LockKey;
          const active = node.id === activeNode.id;
          return (
            <button
              key={node.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(node.id)}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
                active ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
              }`}
            >
              {active && (
                <AnimatedTabPill
                  layoutId="ng-hero-node-pill"
                  className="rounded-full bg-transparent"
                />
              )}
              <Icon
                size={14}
                className={`relative z-10 ${
                  active ? 'text-[#061826]' : 'text-[var(--ng-accent-text)]'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10">{node.label}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Node Technical Inspector */}
      <AnimatePresence mode="wait">
        {activeNode && (
          <motion.div
            key={activeNode.id}
            role="tabpanel"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="mt-4 rounded-xl border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                  {activeNode.role}
                </p>
                <h4 className="font-display text-sm font-bold text-[var(--ng-text-primary)]">
                  {activeNode.label}
                </h4>
              </div>
              <StatusBadge variant={activeNode.status} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ng-text-secondary)]">
              {activeNode.summary}
            </p>
            <p className="mt-2.5 border-t border-[var(--ng-border-subtle)] pt-2 text-[11px] leading-relaxed text-[var(--ng-text-muted)]">
              {activeNode.boundary}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </CornerFrame>
  );
}
