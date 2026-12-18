"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown } from "lucide-react";
import {
  CONSTRUCTION_PILES,
  STRATA_LIST,
  type PileRecord,
  type StratumId,
} from "@/data/geologicalData";
import type { Model3DLayerConfig } from "./ThreeGeologicalCanvas";
import InspectorPanel from "./InspectorPanel";

const ThreeGeologicalCanvas = dynamic(() => import("./ThreeGeologicalCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#e3ebf5] text-slate-500 text-sm">
      Initializing Three.js WebGL Geological Block...
    </div>
  ),
});

interface Model3DViewProps {
  selectedPile: PileRecord;
  onSelectPile: (pile: PileRecord) => void;
  explodedView: boolean;
  onToggleExplodedView: () => void;
  resetTrigger: number;
}

export default function Model3DView({
  selectedPile,
  onSelectPile,
  explodedView,
  onToggleExplodedView,
  resetTrigger,
}: Model3DViewProps) {
  const [terrainExpanded, setTerrainExpanded] = useState(true);
  const [verticalExaggeration, setVerticalExaggeration] = useState(4.2);

  const [config, setConfig] = useState<Model3DLayerConfig>({
    terrain: { visible: true, opacity: 1.0 },
    strata: {
      fill: { visible: true, opacity: 1.0 },
      softClay: { visible: true, opacity: 1.0 },
      sand: { visible: true, opacity: 1.0 },
      weatheredRock: { visible: true, opacity: 1.0 },
      bedrock: { visible: true, opacity: 1.0 },
    },
    constructionPiles: true,
  });

  const toggleStratum = (id: StratumId) => {
    setConfig((prev) => ({
      ...prev,
      strata: {
        ...prev.strata,
        [id]: { ...prev.strata[id], visible: !prev.strata[id].visible },
      },
    }));
  };

  const setStratumOpacity = (id: StratumId, opacity: number) => {
    setConfig((prev) => ({
      ...prev,
      strata: {
        ...prev.strata,
        [id]: { ...prev.strata[id], opacity },
      },
    }));
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Left Sidebar: Only essential controls for the 3D Model */}
      <aside className="flex h-full w-[236px] shrink-0 flex-col border-r border-[#d5dde8] bg-white shadow-[1px_0_4px_rgba(15,23,42,0.04)] z-20">
        <div className="border-b border-[#e2e8f0] bg-[#fafbfd] px-3.5 py-2.5">
          <h2 className="text-[13px] font-bold text-[#1e293b]">
            Geological Model
          </h2>
        </div>

        <div className="geo-scroll flex-1 overflow-y-auto px-3 py-3 space-y-3.5">
          {/* Terrain section */}
          <section className="pb-2.5 border-b border-[#edf2f7]">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setTerrainExpanded((v) => !v)}
                className="flex items-center gap-1 text-[12px] font-semibold text-[#1e293b] cursor-pointer"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-500 transition-transform ${
                    terrainExpanded ? "" : "-rotate-90"
                  }`}
                />
                <span>Terrain</span>
              </button>
              <ToggleSwitch
                checked={config.terrain.visible}
                onChange={() =>
                  setConfig((p) => ({
                    ...p,
                    terrain: { ...p.terrain, visible: !p.terrain.visible },
                  }))
                }
              />
            </div>

            {terrainExpanded && (
              <div className="mt-2.5 flex items-center gap-2 pl-1">
                <span className="text-[11px] text-[#64748b] w-[46px] shrink-0">
                  Opacity
                </span>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={config.terrain.opacity}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      terrain: {
                        ...p.terrain,
                        opacity: parseFloat(e.target.value),
                      },
                    }))
                  }
                  className="geo-slider flex-1 min-w-0"
                />
                <span className="text-[11px] font-medium text-[#334155] tabular-nums w-7 text-right">
                  {config.terrain.opacity.toFixed(2)}
                </span>
              </div>
            )}
          </section>

          {/* Stratigraphy section */}
          <section className="pb-2.5 border-b border-[#edf2f7]">
            <div className="mb-2 text-[11.5px] font-bold text-[#1e293b]">
              Stratigraphy
            </div>
            <div className="space-y-2">
              {STRATA_LIST.map((s) => {
                const st = config.strata[s.id];
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-1.5"
                  >
                    <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.visible}
                        onChange={() => toggleStratum(s.id)}
                        className="h-3.5 w-3.5 shrink-0 rounded accent-[#1d64e8] cursor-pointer"
                      />
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-[2px] border border-black/15"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="text-[11.5px] text-[#1e293b] truncate">
                        {s.name}
                      </span>
                    </label>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={st.opacity}
                        onChange={(e) =>
                          setStratumOpacity(s.id, parseFloat(e.target.value))
                        }
                        title={`${s.name} opacity: ${Math.round(
                          st.opacity * 100
                        )}%`}
                        className="geo-slider w-[38px]"
                      />
                      <ToggleSwitch
                        checked={st.visible}
                        onChange={() => toggleStratum(s.id)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Piles Only (3D Data) */}
          <section className="pb-2.5 border-b border-[#edf2f7]">
            <div className="mb-2 text-[11.5px] font-bold text-[#1e293b]">
              Data
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.constructionPiles}
                  onChange={() =>
                    setConfig((p) => ({
                      ...p,
                      constructionPiles: !p.constructionPiles,
                    }))
                  }
                  className="h-3.5 w-3.5 shrink-0 rounded accent-[#1d64e8] cursor-pointer"
                />
                <span className="text-[11.5px] text-[#1e293b] truncate">
                  Construction Piles ({CONSTRUCTION_PILES.length})
                </span>
              </label>
              <ToggleSwitch
                checked={config.constructionPiles}
                onChange={() =>
                  setConfig((p) => ({
                    ...p,
                    constructionPiles: !p.constructionPiles,
                  }))
                }
              />
            </div>
          </section>

          {/* Vertical Exaggeration Control (directly relevant to 3D block) */}
          <section>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11.5px] font-bold text-[#1e293b]">
                Vertical Scale (Z)
              </span>
              <span className="text-[11.5px] font-semibold text-[#1d64e8] tabular-nums">
                {verticalExaggeration.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={1.5}
              max={7.0}
              step={0.05}
              value={verticalExaggeration}
              onChange={(e) =>
                setVerticalExaggeration(parseFloat(e.target.value))
              }
              className="geo-slider w-full"
            />
          </section>
        </div>
      </aside>

      {/* Center: REAL Rugged Three.js WebGL 3D Model (Piles Only) */}
      <main className="relative flex-1 min-w-0 h-full">
        <ThreeGeologicalCanvas
          config={config}
          explodedView={explodedView}
          onToggleExplodedView={onToggleExplodedView}
          selectedPile={selectedPile}
          onSelectPile={onSelectPile}
          resetTrigger={resetTrigger}
          verticalExaggeration={verticalExaggeration}
        />
      </main>

      {/* Right: Concise Pile Inspector Panel */}
      <InspectorPanel mode="3d" selected={selectedPile} />
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-[16px] w-[28px] shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? "bg-[#2563eb]" : "bg-[#cbd5e1]"
      }`}
    >
      <span
        className={`inline-block h-[12px] w-[12px] rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[14px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}
