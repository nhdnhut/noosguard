import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown } from '@phosphor-icons/react';
import { useI18n } from '../../i18n/I18nProvider';
import { CornerFrame } from '../common/CornerFrame';
import { AnimatedTabPill, useEffectiveReducedMotion } from '../common/MotionPrimitives';
import { StatusBadge } from '../common/StatusBadge';
import { AsciiProcessFlow } from '../ascii/AsciiIllustrations';
import { AsciiLivePipelineBus } from './AsciiArtPrimitives';

export function EnterpriseC4Canvas() {
  const { t } = useI18n();
  const { architecture } = t.enterprise;
  const reduce = useEffectiveReducedMotion();

  const [activeLayerId, setActiveLayerId] = useState<string>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    architecture.layers[2]?.nodes[0]?.id ?? 'c4-noosid',
  );

  const visibleLayers =
    activeLayerId === 'all'
      ? architecture.layers
      : architecture.layers.filter((layer) => layer.id === activeLayerId);

  const allNodes = architecture.layers.flatMap((l) =>
    l.nodes.map((node) => ({ ...node, layerCode: l.code, layerName: l.name })),
  );
  const selectedNode = allNodes.find((n) => n.id === selectedNodeId) ?? allNodes[0];
  const selectedLayerIdx = Math.max(
    0,
    architecture.layers.findIndex((l) =>
      activeLayerId === 'all'
        ? l.nodes.some((n) => n.id === selectedNode?.id)
        : l.id === activeLayerId,
    ),
  );

  return (
    <CornerFrame className="p-4 sm:p-6">
      {/* Top Tabs & Status Legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ng-border-subtle)] pb-4">
        <div role="tablist" aria-label={architecture.eyebrow} className="flex flex-wrap gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeLayerId === 'all'}
            onClick={() => setActiveLayerId('all')}
            className={`min-h-[38px] cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold ${
              activeLayerId === 'all' ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
            }`}
          >
            {activeLayerId === 'all' && (
              <AnimatedTabPill layoutId="ng-c4-layer-tab" className="rounded-full bg-transparent" />
            )}
            <span className="relative z-10">{architecture.allLayersTab}</span>
          </button>
          {architecture.layers.map((layer) => {
            const active = activeLayerId === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveLayerId(layer.id)}
                className={`min-h-[38px] cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold ${
                  active ? 'cf-keycap-active text-[#061826]' : 'cf-keycap'
                }`}
              >
                {active && (
                  <AnimatedTabPill
                    layoutId="ng-c4-layer-tab"
                    className="rounded-full bg-transparent"
                  />
                )}
                <span className="relative z-10">{layer.code}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] px-4 py-1.5">
          <span className="font-mono-tabular text-[11px] font-semibold text-[var(--ng-text-muted)]">
            {architecture.legendTitle}:
          </span>
          <StatusBadge variant="AVAILABLE" />
          <StatusBadge variant="IN_DEVELOPMENT" />
          <StatusBadge variant="ROADMAP" />
        </div>
      </div>

      {/* Live ASCII C4 Telemetry Bus */}
      <div className="mt-4">
        <AsciiLivePipelineBus mode="c4-five" activeStepIndex={selectedLayerIdx} />
      </div>

      {/* Canvas & Sticky Inspector Split */}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="bg-dot-grid min-w-0 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-4 sm:p-5">
          <div className="space-y-3">
            {visibleLayers.map((layer, index) => (
              <div key={layer.id}>
                <div className="cf-card p-4">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                        {layer.code}
                      </span>
                      <h3 className="font-display text-sm font-bold text-[var(--ng-text-primary)]">
                        {layer.name}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--ng-text-muted)]">{layer.description}</p>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {layer.nodes.map((node) => {
                      const isSelected = node.id === selectedNode?.id;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedNodeId(node.id)}
                          aria-pressed={isSelected}
                          className={`flex min-h-[44px] cursor-pointer flex-col items-start justify-between p-3 text-left ${
                            isSelected ? 'cf-keycap-card-active text-[#061826]' : 'cf-keycap-card'
                          }`}
                        >
                          <div className="relative z-10 flex w-full items-start justify-between gap-2">
                            <span
                              className={`text-xs font-bold ${
                                isSelected ? 'text-[#061826]' : 'text-[var(--ng-text-primary)]'
                              }`}
                            >
                              {node.name}
                            </span>
                          </div>
                          <div className="relative z-10 mt-2.5 flex w-full flex-col items-start gap-2">
                            <span
                              className={`font-mono-tabular text-[10px] leading-tight ${
                                isSelected ? 'text-[#0C2E46]' : 'text-[var(--ng-text-muted)]'
                              }`}
                            >
                              {node.role}
                            </span>
                            {isSelected ? (
                              <span className="inline-flex rounded-full border border-[#061826]/25 bg-[#061826] px-2.5 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase text-white">
                                {t.common.statuses[node.status]}
                              </span>
                            ) : (
                              <StatusBadge variant={node.status} />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {index < visibleLayers.length - 1 && (
                  <div className="flex justify-center py-1 text-[var(--ng-text-muted)]">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-surface)]">
                      <ArrowDown size={11} weight="bold" aria-hidden="true" />
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Sticky Inspector Panel */}
        <aside className="cf-card flex flex-col justify-between p-5 lg:sticky lg:top-24 lg:self-start">
          <AnimatePresence mode="wait">
            {selectedNode ? (
              <motion.div
                key={selectedNode.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--ng-border-subtle)] pb-3">
                  <span className="font-mono-tabular text-xs font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                    {selectedNode.layerCode} · {selectedNode.layerName}
                  </span>
                  <StatusBadge variant={selectedNode.status} />
                </div>
                <h4 className="mt-4 font-display text-lg font-bold text-[var(--ng-text-primary)]">
                  {selectedNode.name}
                </h4>
                <p className="mt-1 font-mono-tabular text-xs font-medium text-[var(--ng-accent-text)]">
                  {selectedNode.role}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-[var(--ng-text-secondary)]">
                  {selectedNode.description}
                </p>

                <div className="mt-5 border border-[var(--ng-border-subtle)] bg-[var(--ng-bg-inset)] p-3.5">
                  <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--ng-accent-text)]">
                    IMPLEMENTATION BOUNDARY
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ng-text-secondary)]">
                    {selectedNode.boundary}
                  </p>
                </div>

                <div className="mt-4 pt-2">
                  <AsciiProcessFlow
                    mode="c4"
                    activeStage={Math.min(3, selectedLayerIdx)}
                    size="xs"
                    caption={`L A Y E R   ·   ${selectedNode.layerCode}`}
                  />
                </div>
              </motion.div>
            ) : (
              <p className="text-sm text-[var(--ng-text-muted)]">
                {architecture.inspectorPlaceholder}
              </p>
            )}
          </AnimatePresence>

          <p className="mt-6 border-t border-[var(--ng-border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ng-text-muted)]">
            {architecture.targetBoundaryNotice}
          </p>
        </aside>
      </div>
    </CornerFrame>
  );
}
