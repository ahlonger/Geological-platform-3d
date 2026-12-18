"use client";

import React, { useMemo, useRef, useState, useEffect } from "react";
import * as d3 from "d3";
import { Download, Camera, Maximize2, Minimize2 } from "lucide-react";
import {
  BOREHOLES,
  CONSTRUCTION_PILES,
  STRATA_LIST,
  STRATA_MAP,
  TERRAIN_COLOR,
  generateCrossSectionProfile,
  type CrossSectionPoint,
  type SelectedFeature,
  type StratumId,
} from "@/data/geologicalData";

interface CrossSectionViewProps {
  selected: SelectedFeature;
  onSelectFeature: (f: SelectedFeature) => void;
  showConfidenceBand: boolean;
  onToggleConfidenceBand: () => void;
  resetTrigger: number;
}

export default function CrossSectionView({
  selected,
  onSelectFeature,
  showConfidenceBand,
  onToggleConfidenceBand,
  resetTrigger,
}: CrossSectionViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [size, setSize] = useState({ width: 1080, height: 470 });
  const [showPredictedBoundary, setShowPredictedBoundary] = useState(true);
  const [highlightedStratum, setHighlightedStratum] =
    useState<StratumId | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    pt: CrossSectionPoint;
    elev: number;
    stratumName: string;
    stratumColor: string;
    px: number;
    py: number;
  } | null>(null);

  const profile = useMemo(() => generateCrossSectionProfile(150), []);

  // Features located along Cross Section A - A'
  const sectionBoreholes = useMemo(
    () => BOREHOLES.filter((b) => b.onCrossSection),
    []
  );
  const sectionPiles = useMemo(
    () => CONSTRUCTION_PILES.filter((p) => p.onCrossSection),
    []
  );

  // Responsive SVG sizing via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 200 && rect.height > 180) {
        setSize({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset highlighted state on Reset View
  useEffect(() => {
    if (resetTrigger > 0) {
      setHighlightedStratum(null);
      setShowPredictedBoundary(true);
    }
  }, [resetTrigger]);

  // Listen to fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const margin = { top: 48, right: 34, bottom: 56, left: 68 };
  const innerW = Math.max(200, size.width - margin.left - margin.right);
  const innerH = Math.max(160, size.height - margin.top - margin.bottom);

  const xScale = useMemo(
    () => d3.scaleLinear().domain([0, 6000]).range([0, innerW]),
    [innerW]
  );

  const yScale = useMemo(
    () => d3.scaleLinear().domain([-80, 40]).range([innerH, 0]),
    [innerH]
  );

  // D3 path generators for each stratigraphic layer and boundaries
  const paths = useMemo(() => {
    const makeArea = (
      y0Fn: (d: CrossSectionPoint) => number,
      y1Fn: (d: CrossSectionPoint) => number
    ) =>
      d3
        .area<CrossSectionPoint>()
        .x((d) => xScale(d.distance))
        .y0((d) => yScale(y0Fn(d)))
        .y1((d) => yScale(y1Fn(d)))
        .curve(d3.curveMonotoneX)(profile) ?? "";

    const makeLine = (yFn: (d: CrossSectionPoint) => number) =>
      d3
        .line<CrossSectionPoint>()
        .x((d) => xScale(d.distance))
        .y((d) => yScale(yFn(d)))
        .curve(d3.curveMonotoneX)(profile) ?? "";

    return {
      fill: makeArea((d) => d.fillBottom, (d) => d.terrain),
      softClay: makeArea((d) => d.softClayBottom, (d) => d.fillBottom),
      sand: makeArea((d) => d.sandBottom, (d) => d.softClayBottom),
      weatheredRock: makeArea((d) => d.weatheredRockBottom, (d) => d.sandBottom),
      bedrock: makeArea((d) => d.bedrockBottom, (d) => d.weatheredRockBottom),
      terrainLine: makeLine((d) => d.terrain),
      fillContact: makeLine((d) => d.fillBottom),
      clayContact: makeLine((d) => d.softClayBottom),
      sandContact: makeLine((d) => d.sandBottom),
      wrContact: makeLine((d) => d.weatheredRockBottom),
      // 95% confidence bands around key interpolated subsurface contacts
      ciClay: makeArea(
        (d) => d.softClayBottom - d.uncertaintyHalfWidth,
        (d) => d.softClayBottom + d.uncertaintyHalfWidth
      ),
      ciSand: makeArea(
        (d) => d.sandBottom - d.uncertaintyHalfWidth * 0.9,
        (d) => d.sandBottom + d.uncertaintyHalfWidth * 0.9
      ),
      ciWR: makeArea(
        (d) => d.weatheredRockBottom - d.uncertaintyHalfWidth * 1.05,
        (d) => d.weatheredRockBottom + d.uncertaintyHalfWidth * 1.05
      ),
    };
  }, [profile, xScale, yScale]);

  const xTicks = [0, 1000, 2000, 3000, 4000, 5000, 6000];
  const yTicks = [-80, -60, -40, -20, 0, 20, 40];

  const handleMouseMove = (e: React.MouseEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = Math.max(0, Math.min(innerW, e.clientX - rect.left));
    const my = Math.max(0, Math.min(innerH, e.clientY - rect.top));
    const dist = xScale.invert(mx);
    const elev = yScale.invert(my);

    // Find closest sampled point
    const idx = Math.min(
      profile.length - 1,
      Math.max(0, Math.round((dist / 6000) * (profile.length - 1)))
    );
    const pt = profile[idx];

    let stratumName = "Above Ground (Air)";
    let stratumColor = "#94a3b8";
    if (elev <= pt.terrain && elev > pt.fillBottom) {
      stratumName = STRATA_MAP.fill.name;
      stratumColor = STRATA_MAP.fill.color;
    } else if (elev <= pt.fillBottom && elev > pt.softClayBottom) {
      stratumName = STRATA_MAP.softClay.name;
      stratumColor = STRATA_MAP.softClay.color;
    } else if (elev <= pt.softClayBottom && elev > pt.sandBottom) {
      stratumName = STRATA_MAP.sand.name;
      stratumColor = STRATA_MAP.sand.color;
    } else if (elev <= pt.sandBottom && elev > pt.weatheredRockBottom) {
      stratumName = STRATA_MAP.weatheredRock.name;
      stratumColor = STRATA_MAP.weatheredRock.color;
    } else if (elev <= pt.weatheredRockBottom) {
      stratumName = STRATA_MAP.bedrock.name;
      stratumColor = STRATA_MAP.bedrock.color;
    }

    setHoverInfo({
      pt,
      elev,
      stratumName,
      stratumColor,
      px: mx,
      py: my,
    });
  };

  // Export profile CSV
  const handleExportCSV = () => {
    const header =
      "Distance_m,Terrain_m,FillBottom_m,SoftClayBottom_m,SandBottom_m,WeatheredRockBottom_m,BedrockBottom_m,Confidence95_HalfWidth_m";
    const rows = profile.map(
      (p) =>
        `${p.distance},${p.terrain},${p.fillBottom},${p.softClayBottom},${p.sandBottom},${p.weatheredRockBottom},${p.bedrockBottom},${p.uncertaintyHalfWidth}`
    );
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cross-section-A-A-prime.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Export high-res PNG screenshot of the SVG chart
  const handleExportPNG = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgStr], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = size.width * scale;
      canvas.height = size.height * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = "cross-section-A-A-prime.png";
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleToggleFullscreen = () => {
    const el = containerRef.current?.parentElement;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const getLayerOpacity = (id: StratumId) => {
    if (!highlightedStratum) return 0.96;
    return highlightedStratum === id ? 1.0 : 0.25;
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#f1f5f9] p-3 overflow-hidden">
      <div className="flex h-full w-full flex-col rounded-[8px] border border-[#d5dde8] bg-white shadow-sm overflow-hidden">
        {/* Header Row matching reference bottom-right */}
        <div className="flex items-center justify-between border-b border-[#edf2f7] px-5 py-3">
          <div className="flex items-center gap-3">
            <h1 className="text-[19px] font-bold tracking-[-0.015em] text-[#1e293b]">
              Cross Section A – A&apos;
            </h1>
            <span className="hidden sm:inline-flex items-center rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
              SW → NE • 6,000 m • Vertical Exaggeration ~15×
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleExportCSV}
              className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#d5dde8] bg-white text-[#475569] hover:bg-slate-50 hover:text-[#1e293b] transition-colors cursor-pointer"
              title="Download cross section CSV data"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              onClick={handleExportPNG}
              className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#d5dde8] bg-white text-[#475569] hover:bg-slate-50 hover:text-[#1e293b] transition-colors cursor-pointer"
              title="Export PNG snapshot"
            >
              <Camera className="h-4 w-4" />
            </button>
            <button
              onClick={handleToggleFullscreen}
              className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[#d5dde8] bg-white text-[#475569] hover:bg-slate-50 hover:text-[#1e293b] transition-colors cursor-pointer"
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Main Interactive D3 Cross Section Plot Area */}
        <div ref={containerRef} className="relative flex-1 min-h-0 w-full">
          <svg
            ref={svgRef}
            width={size.width}
            height={size.height}
            className="block select-none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <clipPath id="cs-plot-clip">
                <rect x={0} y={0} width={innerW} height={innerH} />
              </clipPath>
            </defs>

            <g transform={`translate(${margin.left}, ${margin.top})`}>
              {/* Subtle horizontal elevation gridlines */}
              {yTicks.map((t) => (
                <line
                  key={`gy-${t}`}
                  x1={0}
                  x2={innerW}
                  y1={yScale(t)}
                  y2={yScale(t)}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
              ))}

              {/* Endpoint labels A and A' */}
              <text
                x={2}
                y={-12}
                fontSize={14}
                fontWeight={700}
                fill="#1e293b"
              >
                A
              </text>
              <text
                x={innerW - 2}
                y={-12}
                textAnchor="end"
                fontSize={14}
                fontWeight={700}
                fill="#1e293b"
              >
                A&apos;
              </text>

              {/* Clipped Geological Strata & Overlays */}
              <g clipPath="url(#cs-plot-clip)">
                {/* Strata Filled Polygons */}
                <path
                  d={paths.fill}
                  fill={STRATA_MAP.fill.color}
                  fillOpacity={getLayerOpacity("fill")}
                />
                <path
                  d={paths.softClay}
                  fill={STRATA_MAP.softClay.color}
                  fillOpacity={getLayerOpacity("softClay")}
                />
                <path
                  d={paths.sand}
                  fill={STRATA_MAP.sand.color}
                  fillOpacity={getLayerOpacity("sand")}
                />
                <path
                  d={paths.weatheredRock}
                  fill={STRATA_MAP.weatheredRock.color}
                  fillOpacity={getLayerOpacity("weatheredRock")}
                />
                <path
                  d={paths.bedrock}
                  fill={STRATA_MAP.bedrock.color}
                  fillOpacity={getLayerOpacity("bedrock")}
                />

                {/* 95% Confidence Bands around predicted contacts */}
                {showConfidenceBand && (
                  <g>
                    <path
                      d={paths.ciClay}
                      fill="#ffffff"
                      fillOpacity={0.28}
                      stroke="#64748b"
                      strokeOpacity={0.45}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <path
                      d={paths.ciSand}
                      fill="#ffffff"
                      fillOpacity={0.22}
                      stroke="#64748b"
                      strokeOpacity={0.4}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <path
                      d={paths.ciWR}
                      fill="#ffffff"
                      fillOpacity={0.18}
                      stroke="#475569"
                      strokeOpacity={0.4}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  </g>
                )}

                {/* Predicted Boundary Dashed Lines */}
                {showPredictedBoundary && (
                  <g
                    fill="none"
                    stroke="#334155"
                    strokeWidth={1.15}
                    strokeDasharray="4 3"
                    strokeOpacity={0.78}
                  >
                    <path d={paths.fillContact} />
                    <path d={paths.clayContact} />
                    <path d={paths.sandContact} />
                    <path d={paths.wrContact} />
                  </g>
                )}

                {/* Top Terrain Green Profile Curve */}
                <path
                  d={paths.terrainLine}
                  fill="none"
                  stroke={TERRAIN_COLOR}
                  strokeWidth={2.6}
                />

                {/* Projected Boreholes along A-A' (BH-007, BH-014) */}
                {sectionBoreholes.map((bh) => {
                  const dist = bh.chainageM ?? bh.u * 6000;
                  const bx = xScale(dist);
                  const idx = Math.min(
                    profile.length - 1,
                    Math.max(0, Math.round(bh.u * (profile.length - 1)))
                  );
                  const groundY = profile[idx].terrain;
                  const topPx = yScale(groundY + 7);
                  const botPx = yScale(groundY - bh.totalDepth);
                  const isSel =
                    selected.kind === "borehole" && selected.id === bh.id;
                  const colW = 10;

                  return (
                    <g
                      key={bh.id}
                      onClick={() => onSelectFeature(bh)}
                      className="cursor-pointer"
                    >
                      {/* Borehole white casing background */}
                      <rect
                        x={bx - colW / 2}
                        y={topPx}
                        width={colW}
                        height={Math.max(10, botPx - topPx)}
                        fill="#ffffff"
                        stroke={isSel ? "#1d64e8" : "#1e293b"}
                        strokeWidth={isSel ? 2 : 1.2}
                        rx={1}
                      />
                      {/* Internal colored lithology log segments */}
                      {bh.log.map((seg) => {
                        const sy0 = yScale(groundY + seg.top);
                        const sy1 = yScale(groundY + seg.bottom);
                        return (
                          <rect
                            key={seg.stratumId}
                            x={bx - colW / 2 + 1.2}
                            y={sy0}
                            width={colW - 2.4}
                            height={Math.max(1, sy1 - sy0)}
                            fill={STRATA_MAP[seg.stratumId].color}
                          />
                        );
                      })}
                      {/* Borehole label box */}
                      <g transform={`translate(${bx}, ${topPx - 8})`}>
                        <rect
                          x={-26}
                          y={-15}
                          width={52}
                          height={17}
                          rx={3}
                          fill={isSel ? "#1d64e8" : "#ffffff"}
                          stroke={isSel ? "#1551c2" : "#cbd5e1"}
                          strokeWidth={1}
                        />
                        <text
                          y={-3}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={700}
                          fill={isSel ? "#ffffff" : "#1e293b"}
                        >
                          {bh.id}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Projected Construction Piles along A-A' (P-03, P-08) */}
                {sectionPiles.map((pile) => {
                  const dist = pile.chainageM ?? pile.u * 6000;
                  const px = xScale(dist);
                  const idx = Math.min(
                    profile.length - 1,
                    Math.max(0, Math.round(pile.u * (profile.length - 1)))
                  );
                  const groundY = profile[idx].terrain;
                  const topPx = yScale(groundY + 6);
                  const botPx = yScale(groundY - pile.totalDepth);
                  const isSel =
                    selected.kind === "pile" && selected.id === pile.id;
                  const colW = 8;

                  return (
                    <g
                      key={pile.id}
                      onClick={() => onSelectFeature(pile)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={px - colW / 2}
                        y={topPx}
                        width={colW}
                        height={Math.max(10, botPx - topPx)}
                        fill="#e05246"
                        stroke={isSel ? "#1d64e8" : "#7f1d1d"}
                        strokeWidth={isSel ? 2 : 1.1}
                        rx={1}
                      />
                      {/* Pile label */}
                      <g transform={`translate(${px}, ${topPx - 8})`}>
                        <rect
                          x={-20}
                          y={-15}
                          width={40}
                          height={17}
                          rx={3}
                          fill={isSel ? "#dc2626" : "#ffffff"}
                          stroke={isSel ? "#b91c1c" : "#cbd5e1"}
                          strokeWidth={1}
                        />
                        <text
                          y={-3}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={700}
                          fill={isSel ? "#ffffff" : "#1e293b"}
                        >
                          {pile.id}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* Hover vertical probe crosshair */}
                {hoverInfo && (
                  <g className="pointer-events-none">
                    <line
                      x1={hoverInfo.px}
                      x2={hoverInfo.px}
                      y1={0}
                      y2={innerH}
                      stroke="#1d64e8"
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={hoverInfo.px}
                      cy={hoverInfo.py}
                      r={4}
                      fill={hoverInfo.stratumColor}
                      stroke="#1e293b"
                      strokeWidth={1.5}
                    />
                  </g>
                )}
              </g>

              {/* Axes Lines */}
              <line
                x1={0}
                x2={0}
                y1={0}
                y2={innerH}
                stroke="#334155"
                strokeWidth={1.3}
              />
              <line
                x1={0}
                x2={innerW}
                y1={innerH}
                y2={innerH}
                stroke="#334155"
                strokeWidth={1.3}
              />

              {/* Y-Axis Ticks & Labels */}
              {yTicks.map((t) => (
                <g key={`yt-${t}`} transform={`translate(0, ${yScale(t)})`}>
                  <line x1={-5} x2={0} stroke="#334155" strokeWidth={1.2} />
                  <text
                    x={-10}
                    y={4}
                    textAnchor="end"
                    fontSize={11.5}
                    fill="#334155"
                  >
                    {t}
                  </text>
                </g>
              ))}

              {/* X-Axis Ticks & Labels */}
              {xTicks.map((t) => (
                <g
                  key={`xt-${t}`}
                  transform={`translate(${xScale(t)}, ${innerH})`}
                >
                  <line y1={0} y2={5} stroke="#334155" strokeWidth={1.2} />
                  <text
                    y={20}
                    textAnchor="middle"
                    fontSize={11.5}
                    fill="#334155"
                  >
                    {t.toLocaleString("en-US")}
                  </text>
                </g>
              ))}

              {/* Axis Titles */}
              <text
                transform={`translate(-48, ${innerH / 2}) rotate(-90)`}
                textAnchor="middle"
                fontSize={13}
                fontWeight={600}
                fill="#1e293b"
              >
                Elevation (m)
              </text>
              <text
                x={innerW / 2}
                y={innerH + 42}
                textAnchor="middle"
                fontSize={13}
                fontWeight={600}
                fill="#1e293b"
              >
                Distance (m)
              </text>

              {/* Transparent Interaction Capture Overlay */}
              <rect
                x={0}
                y={0}
                width={innerW}
                height={innerH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setHoverInfo(null)}
              />
            </g>
          </svg>

          {/* Floating Interactive Hover Readout Tooltip */}
          {hoverInfo && (
            <div
              className="pointer-events-none absolute z-30 rounded-[6px] border border-[#cbd5e1] bg-white/95 px-3 py-2 shadow-md backdrop-blur-sm text-[11.5px] text-[#1e293b]"
              style={{
                left: Math.min(
                  size.width - 210,
                  Math.max(12, margin.left + hoverInfo.px + 14)
                ),
                top: Math.max(12, margin.top + hoverInfo.py - 36),
              }}
            >
              <div className="flex items-center gap-1.5 font-bold mb-1">
                <span
                  className="h-2.5 w-2.5 rounded-[2px] border border-black/15"
                  style={{ backgroundColor: hoverInfo.stratumColor }}
                />
                <span>{hoverInfo.stratumName}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-[#475569]">
                <span>Distance:</span>
                <span className="font-semibold text-[#1e293b] text-right">
                  {hoverInfo.pt.distance.toLocaleString("en-US")} m
                </span>
                <span>Elevation:</span>
                <span className="font-semibold text-[#1e293b] text-right">
                  {hoverInfo.elev.toFixed(1)} m
                </span>
                <span>Ground Surf:</span>
                <span className="font-semibold text-[#1e293b] text-right">
                  +{hoverInfo.pt.terrain.toFixed(1)} m
                </span>
                <span>95% CI (±):</span>
                <span className="font-semibold text-[#1e293b] text-right">
                  ±{hoverInfo.pt.uncertaintyHalfWidth.toFixed(1)} m
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Legend Row matching reference screenshot */}
        <div className="border-t border-[#edf2f7] bg-[#fafbfd] px-5 py-3 flex flex-col items-center gap-2 text-[12px] text-[#1e293b]">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
            <span className="flex items-center gap-1.5 font-medium">
              <span
                className="h-3 w-4 rounded-[2px]"
                style={{ backgroundColor: TERRAIN_COLOR }}
              />
              Terrain
            </span>
            {STRATA_LIST.map((s) => {
              const active = highlightedStratum === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() =>
                    setHighlightedStratum((prev) =>
                      prev === s.id ? null : s.id
                    )
                  }
                  className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-blue-50 ring-1 ring-blue-400"
                      : "hover:bg-slate-100"
                  }`}
                  title="Click to highlight this stratum"
                >
                  <span
                    className="h-3 w-4 rounded-[2px] border border-black/15"
                    style={{ backgroundColor: s.color }}
                  />
                  <span>{s.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[11.5px] text-[#475569]">
            <button
              onClick={() => setShowPredictedBoundary((v) => !v)}
              className={`flex items-center gap-2 rounded px-2 py-0.5 cursor-pointer transition-opacity ${
                showPredictedBoundary ? "opacity-100" : "opacity-45"
              }`}
            >
              <span className="w-5 border-t-[1.8px] border-dashed border-[#334155]" />
              <span>Predicted boundary</span>
            </button>

            <button
              onClick={onToggleConfidenceBand}
              className={`flex items-center gap-2 rounded px-2 py-0.5 cursor-pointer transition-opacity ${
                showConfidenceBand ? "opacity-100" : "opacity-45"
              }`}
            >
              <span className="h-3.5 w-5 rounded-[2px] border border-dashed border-[#64748b] bg-slate-200/70" />
              <span>95% Confidence band</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
