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
import { useI18n } from '../../i18n/I18nProvider';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill, useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { StatusBadge } from '../common/StatusBadge';
import { useAsciiFrame } from '../ascii/AsciiAnimationEngine';
import {
  AsciiBrainCortex,
  AsciiCryptoLock,
  AsciiEarthGlobe,
  AsciiGatewayBridge,
  AsciiShieldEmblem,
} from '../ascii/AsciiEmblems';
import { AsciiLiveIndicator } from '../ascii/AsciiIllustrations';
import { AsciiTrustNetwork } from '../ascii/AsciiTrustNetwork';

const NODE_ICONS: Record<string, typeof Cpu> = {
  devices: DeviceMobile,
  'enterprise-app': Buildings,
  protection: Shield,
  fraudops: Cpu,
  psp: PlugsConnected,
};

export function TrustNetworkHeroDiagram() {
  const { locale, t } = useI18n();
  const { diagram } = t.home.hero;
  const [selectedId, setSelectedId] = useState<string>(diagram.nodes[0]?.id ?? 'devices');
  const reduce = useEffectiveReducedMotion();
  const activeNode = diagram.nodes.find((n) => n.id === selectedId) ?? diagram.nodes[0];
  const frame = useAsciiFrame(5, true);
  const glyph = ['◈', '◇', '◉', '◇'][frame % 4];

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
            <span>{locale === 'vi' ? 'Mạng lưới & Trái đất ASCII' : 'ASCII Mesh & Earth'}</span>
          </span>
          <span className="cf-pill rounded-full px-3 py-1 font-mono-tabular text-[11px] font-semibold">
            ECDSA P-256 · ng-window-v1
          </span>
        </div>
      </div>

      {/* Pure Interactive Living ASCII Trust Network + 3D Rotating Earth */}
      <AsciiTrustNetwork
        nodes={diagram.nodes}
        selectedId={activeNode.id}
        onSelect={setSelectedId}
        locale={locale}
      />

      {/* Frameless Living Node Signal Bar */}
      {activeNode && (
        <div
          aria-hidden="true"
          className="mt-2.5 flex flex-wrap items-center justify-center gap-3 px-2 py-1 font-mono-tabular text-[10px]"
        >
          <AsciiLiveIndicator
            inline
            kind={
              activeNode.id === 'devices'
                ? 'p256'
                : activeNode.id === 'protection'
                  ? 'shield'
                  : activeNode.id === 'fraudops'
                    ? 'brain'
                    : activeNode.id === 'psp'
                      ? 'earth'
                      : 'zero-replace'
            }
          />
          <span className="ng-tone-glow">
            <span className="ng-ascii-glyph">{glyph}</span> {activeNode.id.toUpperCase()}
          </span>
          <span className="text-[var(--ng-text-muted)]">· {activeNode.status}</span>
        </div>
      )}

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
            className="mt-4 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4"
          >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] lg:items-center">
              <div className="min-w-0">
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
              </div>
              <div aria-hidden="true" className="ng-ascii-console min-w-0 p-2.5">
                {activeNode.id === 'devices' && (
                  <AsciiCryptoLock compact size="xs" caption="P-256 · KEY LOCK" />
                )}
                {activeNode.id === 'enterprise-app' && (
                  <AsciiGatewayBridge compact size="xs" caption="REST · BRIDGE" />
                )}
                {activeNode.id === 'protection' && (
                  <AsciiShieldEmblem compact size="xs" caption="AEGIS · SHIELD" />
                )}
                {activeNode.id === 'fraudops' && (
                  <AsciiBrainCortex compact size="xs" caption="NOOSAI · CORTEX" />
                )}
                {activeNode.id === 'psp' && (
                  <AsciiEarthGlobe compact size="xs" caption="GLOBAL · SETTLE" />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </CornerFrame>
  );
}
