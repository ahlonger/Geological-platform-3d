"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Map as MapIcon } from "lucide-react";
import {
  BOREHOLES,
  CONSTRUCTION_PILES,
  STRATA_LIST,
  type SelectedFeature,
} from "@/data/geologicalData";
import type { MapLayerVisibility } from "./LeafletMapCanvas";
import InspectorPanel from "./InspectorPanel";

const LeafletMapCanvas = dynamic(() => import("./LeafletMapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#e5ecf4] text-slate-500 text-sm">
      Loading OpenStreetMap &amp; Geological Layers...
    </div>
  ),
});

interface Map2DViewProps {
  selected: SelectedFeature;
  onSelectFeature: (feature: SelectedFeature) => void;
  onOpenCrossSection: () => void;
  resetTrigger: number;
}

export default function Map2DView({
  selected,
  onSelectFeature,
  onOpenCrossSection,
  resetTrigger,
}: Map2DViewProps) {
  const [layers, setLayers] = useState<MapLayerVisibility>({
    basemap: true,
    projectBoundary: true,
    boreholes: true,
    constructionPiles: true,
    geologicalZones: true,
    geologicalBoundaries: true,
    crossSectionLines: true,
  });

  const toggleLayer = (key: keyof MapLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Left Sidebar: Only drawing-relevant layers */}
      <aside className="flex h-full w-[224px] shrink-0 flex-col border-r border-[#d5dde8] bg-white shadow-[1px_0_4px_rgba(15,23,42,0.04)] z-20">
        <div className="flex border-b border-[#e2e8f0] bg-[#fafbfd] px-3.5">
          <div className="relative py-2.5 text-[12.5px] font-semibold text-[#1d64e8]">
            Layers
            <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-[#1d64e8]" />
          </div>
        </div>

        <div className="geo-scroll flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {/* BASEMAP */}
          <section>
            <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#475569]">
              BASEMAP
            </div>
            <LayerRow
              checked={layers.basemap}
              onChange={() => toggleLayer("basemap")}
              label="OpenStreetMap"
              icon={<MapIcon className="h-3.5 w-3.5 text-emerald-600" />}
            />
          </section>

          {/* PROJECT DATA (Drawing Layers) */}
          <section className="pt-2.5 border-t border-[#eef2f6]">
            <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#475569]">
              PROJECT DATA
            </div>
            <div className="space-y-1.5">
              <LayerRow
                checked={layers.projectBoundary}
                onChange={() => toggleLayer("projectBoundary")}
                label="Project Boundary"
                icon={
                  <span className="h-3 w-3 rounded-[2px] border-[1.8px] border-[#223b8f] bg-blue-50/40" />
                }
              />
              <LayerRow
                checked={layers.boreholes}
                onChange={() => toggleLayer("boreholes")}
                label={`LK (${BOREHOLES.length})`}
                icon={
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1d64e8]" />
                }
              />
              <LayerRow
                checked={layers.constructionPiles}
                onChange={() => toggleLayer("constructionPiles")}
                label={`Construction Piles (${CONSTRUCTION_PILES.length})`}
                icon={
                  <svg width="11" height="10" viewBox="0 0 12 11">
                    <polygon points="6,1 11.2,10.2 0.8,10.2" fill="#dc2626" />
                  </svg>
                }
              />
              <LayerRow
                checked={layers.geologicalZones}
                onChange={() => toggleLayer("geologicalZones")}
                label="Geological Zones"
                icon={
                  <span className="h-3 w-3 rounded-[2px] border border-[#c9b032] bg-[#f5e169]" />
                }
              />
              <LayerRow
                checked={layers.geologicalBoundaries}
                onChange={() => toggleLayer("geologicalBoundaries")}
                label="Geological Boundaries"
                icon={<span className="h-[2px] w-3 bg-[#334155]" />}
              />
              <LayerRow
                checked={layers.crossSectionLines}
                onChange={() => toggleLayer("crossSectionLines")}
                label="Cross Section Lines"
                icon={
                  <span className="h-[2px] w-3 bg-[#111827] relative after:content-[''] after:absolute after:-top-[2px] after:left-0 after:w-1 after:h-1 after:rounded-full after:bg-[#111827]" />
                }
              />
            </div>
          </section>

          {/* Legend - Geological Zones */}
          <section className="rounded-[6px] border border-[#dfe6ef] bg-[#f8fafc] p-2.5">
            <div className="mb-2 text-[11px] font-bold text-[#1e293b]">
              Legend – Geological Zones
            </div>
            <div className="space-y-1.5 text-[11.5px] text-[#334155]">
              {STRATA_LIST.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <span
                    className="h-3 w-4 rounded-[2px] border border-black/15 shrink-0"
                    style={{ backgroundColor: s.mapColor }}
                  />
                  <span>{s.name}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </aside>

      {/* Center: REAL Interactive Leaflet 2D Map */}
      <main className="relative flex-1 min-w-0 h-full bg-[#e5ecf4]">
        <LeafletMapCanvas
          layers={layers}
          selected={selected}
          onSelectFeature={onSelectFeature}
          onOpenCrossSection={onOpenCrossSection}
          resetTrigger={resetTrigger}
        />
      </main>

      {/* Right: Concise Demo Inspector Panel */}
      <InspectorPanel mode="2d" selected={selected} />
    </div>
  );
}

function LayerRow({
  checked,
  onChange,
  label,
  icon,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-[#f1f5f9] cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-[#1d64e8] cursor-pointer"
      />
      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
        {icon}
      </span>
      <span className="text-[12px] text-[#1e293b] truncate">{label}</span>
    </label>
  );
}
