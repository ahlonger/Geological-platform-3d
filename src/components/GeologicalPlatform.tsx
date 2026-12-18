"use client";

import React, { useState, useCallback } from "react";
import {
  BOREHOLES,
  CONSTRUCTION_PILES,
  type PileRecord,
  type SelectedFeature,
  type ViewMode,
} from "@/data/geologicalData";
import TopNavBar from "./TopNavBar";
import Map2DView from "./Map2DView";
import Model3DView from "./Model3DView";
import CrossSectionView from "./CrossSectionView";

const DEFAULT_2D_FEATURE: SelectedFeature =
  BOREHOLES.find((b) => b.id === "LK-014") ?? BOREHOLES[0];

const DEFAULT_3D_PILE: PileRecord =
  CONSTRUCTION_PILES.find((p) => p.id === "P-03") ?? CONSTRUCTION_PILES[0];

export default function GeologicalPlatform() {
  // Default view on entry: 2D Map
  const [activeView, setActiveView] = useState<ViewMode>("2d");
  const [selected2D, setSelected2D] =
    useState<SelectedFeature>(DEFAULT_2D_FEATURE);
  const [selected3DPile, setSelected3DPile] =
    useState<PileRecord>(DEFAULT_3D_PILE);
  const [explodedView, setExplodedView] = useState(false);
  const [showConfidenceEnvelope, setShowConfidenceEnvelope] = useState(true);
  const [resetTrigger, setResetTrigger] = useState(0);

  const handleSelect2D = useCallback((feat: SelectedFeature) => {
    setSelected2D(feat);
    if (feat.kind === "pile") {
      setSelected3DPile(feat);
    }
  }, []);

  const handleSelect3DPile = useCallback((pile: PileRecord) => {
    setSelected3DPile(pile);
    setSelected2D(pile);
  }, []);

  const handleResetView = useCallback(() => {
    setResetTrigger((n) => n + 1);
  }, []);

  const handleToggleExplodedView = useCallback(() => {
    if (activeView !== "3d") {
      setActiveView("3d");
      setExplodedView(true);
    } else {
      setExplodedView((v) => !v);
    }
  }, [activeView]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#eef2f7]">
      <TopNavBar
        activeView={activeView}
        onChangeView={setActiveView}
        onResetView={handleResetView}
        explodedView={explodedView}
        onToggleExplodedView={handleToggleExplodedView}
      />

      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {activeView === "2d" && (
          <Map2DView
            selected={selected2D}
            onSelectFeature={handleSelect2D}
            onOpenCrossSection={() => setActiveView("cross")}
            resetTrigger={resetTrigger}
          />
        )}

        {activeView === "3d" && (
          <Model3DView
            selectedPile={selected3DPile}
            onSelectPile={handleSelect3DPile}
            explodedView={explodedView}
            onToggleExplodedView={() => setExplodedView((v) => !v)}
            resetTrigger={resetTrigger}
          />
        )}

        {activeView === "cross" && (
          <CrossSectionView
            selected={selected2D}
            onSelectFeature={handleSelect2D}
            showConfidenceBand={showConfidenceEnvelope}
            onToggleConfidenceBand={() => setShowConfidenceEnvelope((v) => !v)}
            resetTrigger={resetTrigger}
          />
        )}
      </div>
    </div>
  );
}
