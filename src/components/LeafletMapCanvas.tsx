"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  Search,
  Plus,
  Minus,
  Layers as LayersIcon,
  X,
  MapPin,
} from "lucide-react";
import {
  BOREHOLES,
  CONSTRUCTION_PILES,
  CROSS_SECTION_LINE,
  DA_NANG_LANDMARKS,
  GEOLOGICAL_BOUNDARY_LINES,
  GEOLOGICAL_ZONES,
  PROJECT_BOUNDARY_COORDS,
  STRATA_MAP,
  type SelectedFeature,
} from "@/data/geologicalData";

export interface MapLayerVisibility {
  basemap: boolean;
  projectBoundary: boolean;
  boreholes: boolean;
  constructionPiles: boolean;
  geologicalZones: boolean;
  geologicalBoundaries: boolean;
  crossSectionLines: boolean;
}

type BasemapStyle = "osm" | "carto" | "satellite";

const BASEMAP_URLS: Record<
  BasemapStyle,
  { url: string; attribution: string; label: string }
> = {
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    label: "OpenStreetMap Standard",
  },
  carto: {
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
    label: "Carto Positron Light",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; OpenStreetMap contributors",
    label: "Satellite Imagery",
  },
};

const DEFAULT_CENTER: [number, number] = [16.0628, 108.2095];
const DEFAULT_ZOOM = 13;

interface LeafletMapCanvasProps {
  layers: MapLayerVisibility;
  selected: SelectedFeature;
  onSelectFeature: (feature: SelectedFeature) => void;
  onOpenCrossSection: () => void;
  resetTrigger: number;
}

export default function LeafletMapCanvas({
  layers,
  selected,
  onSelectFeature,
  onOpenCrossSection,
  resetTrigger,
}: LeafletMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const groupsRef = useRef<{
    zones: L.LayerGroup;
    boundaries: L.LayerGroup;
    projectBoundary: L.LayerGroup;
    crossSection: L.LayerGroup;
    boreholes: L.LayerGroup;
    piles: L.LayerGroup;
  } | null>(null);

  const [basemapStyle, setBasemapStyle] = useState<BasemapStyle>("osm");
  const [basemapMenuOpen, setBasemapMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    L.control
      .scale({
        position: "bottomleft",
        metric: true,
        imperial: false,
        maxWidth: 185,
      })
      .addTo(map);

    const tile = L.tileLayer(BASEMAP_URLS.osm.url, {
      attribution: BASEMAP_URLS.osm.attribution,
      maxZoom: 19,
    }).addTo(map);
    tileLayerRef.current = tile;

    const groups = {
      zones: L.layerGroup().addTo(map),
      boundaries: L.layerGroup().addTo(map),
      projectBoundary: L.layerGroup().addTo(map),
      crossSection: L.layerGroup().addTo(map),
      piles: L.layerGroup().addTo(map),
      boreholes: L.layerGroup().addTo(map),
    };
    groupsRef.current = groups;

    // 1. Geological Zones
    GEOLOGICAL_ZONES.forEach((zone) => {
      const meta = STRATA_MAP[zone.stratumId];
      L.polygon(zone.coords, {
        fillColor: meta.mapColor,
        fillOpacity: 0.56,
        color: meta.strokeColor,
        weight: 0.8,
        opacity: 0.45,
      })
        .bindTooltip(
          `<div style="font-size:11.5px;font-weight:600">${zone.name}</div>`,
          { sticky: true, direction: "top" }
        )
        .addTo(groups.zones);
    });

    // 2. Geological Boundaries
    GEOLOGICAL_BOUNDARY_LINES.forEach((line) => {
      L.polyline(line, {
        color: "#475569",
        weight: 1.4,
        opacity: 0.72,
        dashArray: "4, 3",
      }).addTo(groups.boundaries);
    });

    // 3. Project Boundary
    L.polygon(PROJECT_BOUNDARY_COORDS, {
      color: "#223b8f",
      weight: 2.2,
      opacity: 0.95,
      fill: false,
    }).addTo(groups.projectBoundary);

    // 4. Cross Section Line A - A'
    const csLine = L.polyline(
      [CROSS_SECTION_LINE.start, CROSS_SECTION_LINE.end],
      {
        color: "#111827",
        weight: 2.4,
        opacity: 0.92,
      }
    ).addTo(groups.crossSection);

    csLine.bindTooltip(
      `<div style="font-size:11.5px;font-weight:600">Cross Section A – A' (6,000 m)</div><div style="font-size:10.5px;color:#2563eb">Click to open profile view</div>`,
      { sticky: true }
    );
    csLine.on("click", () => onOpenCrossSection());

    const badgeA = L.divIcon({
      className: "",
      html: `<div class="geo-section-badge">A</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    const badgeAPrime = L.divIcon({
      className: "",
      html: `<div class="geo-section-badge">A'</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    L.marker(CROSS_SECTION_LINE.start, { icon: badgeA })
      .on("click", () => onOpenCrossSection())
      .addTo(groups.crossSection);
    L.marker(CROSS_SECTION_LINE.end, { icon: badgeAPrime })
      .on("click", () => onOpenCrossSection())
      .addTo(groups.crossSection);

    mapRef.current = map;

    const bounds = L.latLngBounds(PROJECT_BOUNDARY_COORDS);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });

    return () => {
      map.remove();
      mapRef.current = null;
      groupsRef.current = null;
      tileLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render LK boreholes and construction piles when selection updates
  useEffect(() => {
    const groups = groupsRef.current;
    if (!groups) return;

    groups.boreholes.clearLayers();
    groups.piles.clearLayers();

    BOREHOLES.forEach((lk) => {
      const isSelected =
        selected.kind === "borehole" && selected.id === lk.id;
      const icon = L.divIcon({
        className: "",
        html: `<div class="geo-bh-marker ${isSelected ? "is-selected" : ""}">
          <span class="geo-bh-dot"></span>
          <span class="geo-bh-label">${lk.id}</span>
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([lk.lat, lk.lng], {
        icon,
        zIndexOffset: isSelected ? 900 : 300,
      });

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectFeature(lk);
      });

      marker.addTo(groups.boreholes);
    });

    CONSTRUCTION_PILES.forEach((pile) => {
      const isSelected = selected.kind === "pile" && selected.id === pile.id;
      const icon = L.divIcon({
        className: "",
        html: `<div class="geo-pile-marker ${isSelected ? "is-selected" : ""}">
          <svg width="13" height="12" viewBox="0 0 14 13" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,0.4))">
            <polygon points="7,1 13,12 1,12" fill="#dc2626" stroke="#ffffff" stroke-width="1.6"/>
          </svg>
          <span class="geo-pile-label">${pile.id}</span>
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([pile.lat, pile.lng], {
        icon,
        zIndexOffset: isSelected ? 950 : 400,
      });

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectFeature(pile);
      });

      marker.addTo(groups.piles);
    });
  }, [selected, onSelectFeature]);

  // Sync basemap tiles & style
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (layers.basemap) {
      const cfg = BASEMAP_URLS[basemapStyle];
      const tl = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: 19,
      });
      tl.addTo(map);
      tl.bringToBack();
      tileLayerRef.current = tl;
    }
  }, [layers.basemap, basemapStyle]);

  // Sync layer visibility toggles
  useEffect(() => {
    const map = mapRef.current;
    const groups = groupsRef.current;
    if (!map || !groups) return;

    const toggle = (group: L.LayerGroup, visible: boolean) => {
      if (visible && !map.hasLayer(group)) map.addLayer(group);
      if (!visible && map.hasLayer(group)) map.removeLayer(group);
    };

    toggle(groups.projectBoundary, layers.projectBoundary);
    toggle(groups.boreholes, layers.boreholes);
    toggle(groups.piles, layers.constructionPiles);
    toggle(groups.zones, layers.geologicalZones);
    toggle(groups.boundaries, layers.geologicalBoundaries);
    toggle(groups.crossSection, layers.crossSectionLines);
  }, [layers]);

  // Handle Reset View trigger
  useEffect(() => {
    if (resetTrigger === 0 || !mapRef.current) return;
    const bounds = L.latLngBounds(PROJECT_BOUNDARY_COORDS);
    mapRef.current.flyToBounds(bounds, {
      padding: [36, 36],
      maxZoom: 13,
      duration: 0.7,
    });
  }, [resetTrigger]);

  // Search filtering across LK boreholes, Piles, and Da Nang Landmarks
  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const lkMatches = BOREHOLES.filter((b) =>
      b.id.toLowerCase().includes(q)
    ).map((b) => ({
      id: b.id,
      title: `LK ${b.id}`,
      subtitle: `${b.lat.toFixed(4)}° N, ${b.lng.toFixed(4)}° E • Depth ${b.totalDepth}m`,
      lat: b.lat,
      lng: b.lng,
      zoom: 15,
      feature: b as SelectedFeature,
    }));
    const pileMatches = CONSTRUCTION_PILES.filter((p) =>
      p.id.toLowerCase().includes(q)
    ).map((p) => ({
      id: p.id,
      title: `Pile ${p.id}`,
      subtitle: `${p.pileType} • ${p.totalDepth}m`,
      lat: p.lat,
      lng: p.lng,
      zoom: 15,
      feature: p as SelectedFeature,
    }));
    const landmarkMatches = DA_NANG_LANDMARKS.filter((l) =>
      l.name.toLowerCase().includes(q)
    ).map((l) => ({
      id: l.name,
      title: l.name,
      subtitle: "Da Nang Location",
      lat: l.lat,
      lng: l.lng,
      zoom: l.zoom,
      feature: null as SelectedFeature | null,
    }));
    return [...lkMatches, ...pileMatches, ...landmarkMatches].slice(0, 8);
  }, [searchQuery]);

  const handleSelectSearch = (item: (typeof searchResults)[number]) => {
    if (item.feature) {
      onSelectFeature(item.feature);
    }
    mapRef.current?.flyTo([item.lat, item.lng], item.zoom, { duration: 0.65 });
    setSearchOpen(false);
    setSearchQuery(item.title);
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-Left Floating Search Bar */}
      <div className="absolute left-3.5 top-3 z-[600] w-[268px]">
        <div className="relative flex items-center rounded-[7px] border border-[#cbd5e1] bg-white/95 shadow-[0_2px_8px_rgba(15,23,42,0.12)] backdrop-blur-sm">
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Search LK, Pile or location..."
            className="w-full rounded-[7px] bg-transparent py-2 pl-3 pr-14 text-[12.5px] text-[#1e293b] placeholder-[#94a3b8] focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSearchOpen(false);
              }}
              className="absolute right-8 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <Search className="pointer-events-none absolute right-2.5 h-4 w-4 text-[#64748b]" />
        </div>

        {searchOpen && searchResults.length > 0 && (
          <div className="mt-1 max-h-[260px] overflow-y-auto rounded-[7px] border border-[#cbd5e1] bg-white py-1 shadow-lg">
            {searchResults.map((item) => (
              <button
                key={item.id}
                onClick={() => handleSelectSearch(item)}
                className="flex w-full items-start gap-2 px-3 py-1.5 text-left hover:bg-[#eff6ff] cursor-pointer"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d64e8]" />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[#1e293b] truncate">
                    {item.title}
                  </div>
                  <div className="text-[10.5px] text-[#64748b] truncate">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-Right Floating Zoom & Basemap Controls */}
      <div className="absolute right-3.5 top-3 z-[600] flex flex-col gap-2">
        <div className="flex flex-col overflow-hidden rounded-[7px] border border-[#cbd5e1] bg-white/95 shadow-[0_2px_8px_rgba(15,23,42,0.12)]">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="flex h-8 w-8 items-center justify-center text-[#334155] hover:bg-slate-100 active:bg-slate-200 transition-colors cursor-pointer"
            title="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <div className="h-[1px] bg-[#e2e8f0]" />
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="flex h-8 w-8 items-center justify-center text-[#334155] hover:bg-slate-100 active:bg-slate-200 transition-colors cursor-pointer"
            title="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <div className="relative">
          <button
            onClick={() => setBasemapMenuOpen((v) => !v)}
            className={`flex h-8 w-8 items-center justify-center rounded-[7px] border shadow-[0_2px_8px_rgba(15,23,42,0.12)] transition-colors cursor-pointer ${
              basemapMenuOpen
                ? "border-blue-500 bg-blue-50 text-blue-600"
                : "border-[#cbd5e1] bg-white/95 text-[#334155] hover:bg-slate-100"
            }`}
            title="Switch basemap tiles"
          >
            <LayersIcon className="h-4 w-4" />
          </button>

          {basemapMenuOpen && (
            <div className="absolute right-10 top-0 w-[190px] rounded-[7px] border border-[#cbd5e1] bg-white p-1.5 shadow-lg">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Basemap Tiles
              </div>
              {(Object.keys(BASEMAP_URLS) as BasemapStyle[]).map((style) => (
                <button
                  key={style}
                  onClick={() => {
                    setBasemapStyle(style);
                    setBasemapMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[11.5px] cursor-pointer ${
                    basemapStyle === style
                      ? "bg-blue-50 font-semibold text-blue-700"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span>{BASEMAP_URLS[style].label}</span>
                  {basemapStyle === style && (
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
