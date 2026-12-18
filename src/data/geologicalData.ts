export type ViewMode = "2d" | "3d" | "cross";

export type StratumId =
  | "fill"
  | "softClay"
  | "sand"
  | "weatheredRock"
  | "bedrock";

export interface StratumMeta {
  id: StratumId;
  name: string;
  shortName: string;
  code: string;
  color: string;
  mapColor: string;
  strokeColor: string;
  defaultOpacity: number;
  unitWeight: number; // kN/m3
  cohesion: number; // kPa
  frictionAngle: number; // deg
  avgSptN: number;
  permeability: string;
}

export const STRATA_LIST: StratumMeta[] = [
  {
    id: "fill",
    name: "Fill (F)",
    shortName: "Fill",
    code: "F",
    color: "#b88246",
    mapColor: "#c59359",
    strokeColor: "#8c5f2f",
    defaultOpacity: 0.9,
    unitWeight: 18.2,
    cohesion: 8.5,
    frictionAngle: 24.0,
    avgSptN: 9,
    permeability: "4.2 × 10⁻⁵ m/s",
  },
  {
    id: "softClay",
    name: "Soft Clay (SC)",
    shortName: "Soft Clay",
    code: "SC",
    color: "#f2dc5c",
    mapColor: "#f5e169",
    strokeColor: "#c9b032",
    defaultOpacity: 0.92,
    unitWeight: 16.4,
    cohesion: 18.0,
    frictionAngle: 11.5,
    avgSptN: 4,
    permeability: "1.5 × 10⁻⁸ m/s",
  },
  {
    id: "sand",
    name: "Sand (S)",
    shortName: "Sand",
    code: "S",
    color: "#ece0b4",
    mapColor: "#efe4be",
    strokeColor: "#bfb082",
    defaultOpacity: 0.92,
    unitWeight: 19.3,
    cohesion: 2.0,
    frictionAngle: 32.5,
    avgSptN: 22,
    permeability: "2.8 × 10⁻⁴ m/s",
  },
  {
    id: "weatheredRock",
    name: "Weathered Rock (WR)",
    shortName: "Weathered Rock",
    code: "WR",
    color: "#6ea4de",
    mapColor: "#78aee6",
    strokeColor: "#4277b0",
    defaultOpacity: 0.94,
    unitWeight: 22.1,
    cohesion: 48.0,
    frictionAngle: 37.0,
    avgSptN: 46,
    permeability: "6.4 × 10⁻⁶ m/s",
  },
  {
    id: "bedrock",
    name: "Bedrock (BR)",
    shortName: "Bedrock",
    code: "BR",
    color: "#c5524c",
    mapColor: "#d16862",
    strokeColor: "#94332e",
    defaultOpacity: 0.96,
    unitWeight: 25.4,
    cohesion: 185.0,
    frictionAngle: 43.0,
    avgSptN: 80,
    permeability: "8.0 × 10⁻⁸ m/s",
  },
];

export const TERRAIN_COLOR = "#6f9b45";

export const STRATA_MAP: Record<StratumId, StratumMeta> = STRATA_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<StratumId, StratumMeta>
);

export interface StratigraphicLayerLog {
  stratumId: StratumId;
  label: string;
  top: number;
  bottom: number;
  thickness: number;
}

export interface BoreholeRecord {
  id: string;
  kind: "borehole";
  lat: number;
  lng: number;
  xLocal: number; // UTM Easting (m)
  yLocal: number; // UTM Northing (m)
  u: number; // normalized 0..1 along SW-NE model X
  v: number; // normalized 0..1 along NW-SE model Z
  groundElevation: number; // m
  totalDepth: number; // m
  surveyDate: string;
  dataQuality: "Good" | "Moderate" | "Verified";
  waterTableDepth: number; // m below ground
  krigingStdDev: number; // m
  onCrossSection?: boolean;
  chainageM?: number; // distance along A-A' (0..6000)
  log: StratigraphicLayerLog[];
}

export interface PileRecord {
  id: string;
  kind: "pile";
  lat: number;
  lng: number;
  xLocal: number;
  yLocal: number;
  u: number;
  v: number;
  groundElevation: number;
  totalDepth: number; // pile embedment length
  diameterMm: number;
  pileType: string;
  bearingStratum: string;
  designCapacityKN: number;
  surveyDate: string;
  dataQuality: "Good" | "Verified";
  onCrossSection?: boolean;
  chainageM?: number;
  log: StratigraphicLayerLog[];
}

export interface ProposedBorehole {
  id: string;
  lat: number;
  lng: number;
  u: number;
  v: number;
  targetDepth: number;
  reason: string;
}

export type SelectedFeature = BoreholeRecord | PileRecord;

export interface GeologySample {
  terrain: number;
  fillBottom: number;
  softClayBottom: number;
  sandBottom: number;
  weatheredRockBottom: number;
  bedrockBottom: number;
  uncertaintyHalfWidth: number; // 95% CI half-width in meters
}

/**
 * Continuous 3D stratigraphic elevation field for the Da Nang Urban Pilot block.
 * u in [0, 1] corresponds to 0..6000 m along SW -> NE (A -> A').
 * v in [0, 1] corresponds to 0..3200 m across NW -> SE.
 * Elevations are in meters relative to mean sea level (+25m down to -80m).
 */
export function sampleGeologyAt(u: number, v: number): GeologySample {
  const cu = Math.max(0, Math.min(1, u));
  const cv = Math.max(0, Math.min(1, v));

  // Gentle realistic coastal/riverbank topography (+5m to +22m)
  const terrain =
    11.5 +
    5.8 * Math.sin(cu * Math.PI * 1.45 + 0.4) * Math.cos((cv - 0.5) * 1.6) +
    3.6 * Math.cos(cu * Math.PI * 3.1 - 0.5) +
    2.4 * Math.sin(cv * Math.PI * 2.2 + cu * 2.0) +
    1.8 * Math.exp(-Math.pow((cu - 0.62) / 0.16, 2)) -
    4.5 * Math.exp(-Math.pow((cu - 0.45) / 0.12, 2) - Math.pow((cv - 0.52) / 0.25, 2));

  // Fill thickness: 2.5m to 13m (thicker in central reclaimed basin around u=0.45)
  const fillThickness =
    5.2 +
    4.8 * Math.exp(-Math.pow((cu - 0.44) / 0.14, 2)) +
    2.1 * Math.sin(cu * Math.PI * 2.4 + cv * 1.8) +
    1.4 * (1 - cv);
  const fillBottom = terrain - Math.max(2.2, fillThickness);

  // Soft Clay (Alluvial Han River deposits): thick in center-west, undulating
  const softClayThickness =
    15.5 +
    6.5 * Math.sin(cu * Math.PI * 1.8 + 0.3) +
    4.2 * Math.exp(-Math.pow((cu - 0.45) / 0.16, 2)) +
    2.6 * Math.cos(cv * Math.PI * 2.0 - cu * 1.5);
  const softClayBottom = fillBottom - Math.max(6.0, softClayThickness);

  // Sand layer: coastal marine sand lens
  const sandThickness =
    11.0 +
    4.6 * Math.cos(cu * Math.PI * 2.1 - 0.7) +
    3.0 * Math.sin(cv * Math.PI * 1.7 + 0.5) +
    2.4 * Math.exp(-Math.pow((cu - 0.76) / 0.18, 2));
  const sandBottom = softClayBottom - Math.max(4.5, sandThickness);

  // Weathered Rock (granite/metamorphic saprolite)
  const weatheredThickness =
    16.5 +
    6.2 * Math.sin(cu * Math.PI * 1.6 + 1.1) -
    4.5 * Math.exp(-Math.pow((cu - 0.85) / 0.2, 2)) +
    3.2 * Math.cos(cv * Math.PI * 1.5);
  const weatheredRockBottom = Math.max(
    -71,
    sandBottom - Math.max(7.0, weatheredThickness)
  );

  // Bedrock base fixed at -80 m
  const bedrockBottom = -80.0;

  // Uncertainty higher in central-south sparse borehole pocket (around u=0.52, v=0.58)
  const distToUncertain = Math.hypot((cu - 0.52) / 0.18, (cv - 0.56) / 0.28);
  const uncertaintyHalfWidth =
    2.4 + 4.8 * Math.exp(-distToUncertain * distToUncertain * 0.9) + 1.1 * Math.sin(cu * 9);

  return {
    terrain: Number(terrain.toFixed(2)),
    fillBottom: Number(fillBottom.toFixed(2)),
    softClayBottom: Number(softClayBottom.toFixed(2)),
    sandBottom: Number(sandBottom.toFixed(2)),
    weatheredRockBottom: Number(weatheredRockBottom.toFixed(2)),
    bedrockBottom,
    uncertaintyHalfWidth: Number(Math.max(1.8, uncertaintyHalfWidth).toFixed(2)),
  };
}

// Coordinate frame mapping (u, v) <-> (lat, lng) across Da Nang urban corridor
// Origin A (SW): lat 16.0468, lng 108.1745 (Thanh Khê / Cẩm Lệ border)
// End A' (NE): lat 16.0772, lng 108.2358 (Hải Châu / Sông Hàn west bank near Sơn Trà)
const ORIGIN_LAT = 16.0468;
const ORIGIN_LNG = 108.1745;
const U_DLAT = 0.0304;
const U_DLNG = 0.0613;
const V_DLAT = -0.0215;
const V_DLNG = 0.0175;

export function uvToLatLng(u: number, v: number): [number, number] {
  const lat = ORIGIN_LAT + u * U_DLAT + (v - 0.5) * V_DLAT;
  const lng = ORIGIN_LNG + u * U_DLNG + (v - 0.5) * V_DLNG;
  return [Number(lat.toFixed(5)), Number(lng.toFixed(5))];
}

export function uvToLocalUTM(u: number, v: number): { x: number; y: number } {
  // Anchored so BH-014 (u=0.585, v=0.50) yields X=550,320.5m, Y=1,783,920.4m
  const x = 550320.5 + (u - 0.585) * 5820 + (v - 0.5) * 1450;
  const y = 1783920.4 + (u - 0.585) * 2890 - (v - 0.5) * 2180;
  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

function buildLogFromSample(
  sample: GeologySample,
  totalDepth: number
): StratigraphicLayerLog[] {
  // Depths relative to ground surface (0.00 down to -totalDepth)
  const g = sample.terrain;
  const dFill = Math.min(totalDepth, Math.max(1.8, g - sample.fillBottom));
  const dClay = Math.min(totalDepth, Math.max(dFill + 4.5, g - sample.softClayBottom));
  const dSand = Math.min(totalDepth, Math.max(dClay + 4.0, g - sample.sandBottom));
  const dWR = Math.min(
    totalDepth - 3.5,
    Math.max(dSand + 5.0, g - sample.weatheredRockBottom)
  );
  const dBR = totalDepth;

  const r = (n: number) => Number(n.toFixed(2));
  return [
    {
      stratumId: "fill",
      label: "Fill (F)",
      top: 0.0,
      bottom: r(-dFill),
      thickness: r(dFill),
    },
    {
      stratumId: "softClay",
      label: "Soft Clay (SC)",
      top: r(-dFill),
      bottom: r(-dClay),
      thickness: r(dClay - dFill),
    },
    {
      stratumId: "sand",
      label: "Sand (S)",
      top: r(-dClay),
      bottom: r(-dSand),
      thickness: r(dSand - dClay),
    },
    {
      stratumId: "weatheredRock",
      label: "Weathered Rock (WR)",
      top: r(-dSand),
      bottom: r(-dWR),
      thickness: r(dWR - dSand),
    },
    {
      stratumId: "bedrock",
      label: "Bedrock (BR)",
      top: r(-dWR),
      bottom: r(-dBR),
      thickness: r(dBR - dWR),
    },
  ];
}

// Exact LK-014 record matching the reference UI mockup values
const LK_014_LOG: StratigraphicLayerLog[] = [
  { stratumId: "fill", label: "Fill (F)", top: 0.0, bottom: -2.8, thickness: 2.8 },
  { stratumId: "softClay", label: "Soft Clay (SC)", top: -2.8, bottom: -16.4, thickness: 13.6 },
  { stratumId: "sand", label: "Sand (S)", top: -16.4, bottom: -23.9, thickness: 7.5 },
  { stratumId: "weatheredRock", label: "Weathered Rock (WR)", top: -23.9, bottom: -33.4, thickness: 9.5 },
  { stratumId: "bedrock", label: "Bedrock (BR)", top: -33.4, bottom: -42.5, thickness: 9.1 },
];

interface BoreholeSeed {
  id: string;
  u: number;
  v: number;
  depth: number;
  date: string;
  quality: "Good" | "Moderate" | "Verified";
  onCrossSection?: boolean;
  overrideLatLng?: [number, number];
  overrideElev?: number;
  overrideLog?: StratigraphicLayerLog[];
}

const BOREHOLE_SEEDS: BoreholeSeed[] = [
  { id: "LK-001", u: 0.44, v: 0.08, depth: 38.4, date: "2024-05-11", quality: "Good" },
  { id: "LK-002", u: 0.56, v: 0.14, depth: 41.2, date: "2024-05-14", quality: "Good" },
  { id: "LK-003", u: 0.39, v: 0.24, depth: 44.0, date: "2024-05-19", quality: "Verified" },
  { id: "LK-004", u: 0.72, v: 0.12, depth: 39.6, date: "2024-05-22", quality: "Good" },
  { id: "LK-005", u: 0.64, v: 0.20, depth: 46.5, date: "2024-05-26", quality: "Good" },
  { id: "LK-006", u: 0.84, v: 0.24, depth: 40.8, date: "2024-05-30", quality: "Good" },
  { id: "LK-007", u: 0.28, v: 0.50, depth: 49.0, date: "2024-06-02", quality: "Verified", onCrossSection: true },
  { id: "LK-008", u: 0.22, v: 0.34, depth: 37.5, date: "2024-06-04", quality: "Good" },
  { id: "LK-009", u: 0.12, v: 0.54, depth: 36.2, date: "2024-06-06", quality: "Good" },
  { id: "LK-010", u: 0.18, v: 0.68, depth: 43.0, date: "2024-06-08", quality: "Moderate" },
  { id: "LK-011", u: 0.06, v: 0.74, depth: 35.8, date: "2024-06-10", quality: "Good" },
  { id: "LK-012", u: 0.34, v: 0.42, depth: 45.2, date: "2024-06-12", quality: "Good" },
  { id: "LK-013", u: 0.42, v: 0.52, depth: 47.6, date: "2024-06-15", quality: "Good" },
  {
    id: "LK-014",
    u: 0.585,
    v: 0.50,
    depth: 42.5,
    date: "2024-06-18",
    quality: "Good",
    onCrossSection: true,
    overrideLatLng: [16.0712, 108.2296],
    overrideElev: 5.36,
    overrideLog: LK_014_LOG,
  },
  { id: "LK-015", u: 0.67, v: 0.44, depth: 44.8, date: "2024-06-20", quality: "Good" },
  { id: "LK-016", u: 0.76, v: 0.38, depth: 41.5, date: "2024-06-22", quality: "Verified" },
  { id: "LK-017", u: 0.48, v: 0.32, depth: 43.4, date: "2024-06-24", quality: "Good" },
  { id: "LK-018", u: 0.28, v: 0.26, depth: 39.0, date: "2024-06-26", quality: "Good" },
  { id: "LK-019", u: 0.88, v: 0.42, depth: 38.6, date: "2024-06-28", quality: "Good" },
  { id: "LK-020", u: 0.81, v: 0.56, depth: 40.2, date: "2024-07-01", quality: "Moderate" },
  { id: "LK-021", u: 0.70, v: 0.68, depth: 42.1, date: "2024-07-03", quality: "Good" },
  { id: "LK-022", u: 0.14, v: 0.82, depth: 37.9, date: "2024-07-06", quality: "Good" },
  { id: "LK-023", u: 0.36, v: 0.72, depth: 44.5, date: "2024-07-09", quality: "Good" },
  { id: "LK-024", u: 0.92, v: 0.30, depth: 39.2, date: "2024-07-12", quality: "Verified" },
];

export const BOREHOLES: BoreholeRecord[] = BOREHOLE_SEEDS.map((seed) => {
  const sample = sampleGeologyAt(seed.u, seed.v);
  const [lat, lng] = seed.overrideLatLng ?? uvToLatLng(seed.u, seed.v);
  const utm = uvToLocalUTM(seed.u, seed.v);
  const elev = seed.overrideElev ?? Number((sample.terrain * 0.42 + 1.2).toFixed(2));
  return {
    id: seed.id,
    kind: "borehole",
    lat,
    lng,
    xLocal: utm.x,
    yLocal: utm.y,
    u: seed.u,
    v: seed.v,
    groundElevation: elev,
    totalDepth: seed.depth,
    surveyDate: seed.date,
    dataQuality: seed.quality,
    waterTableDepth: Number((1.8 + (seed.u * 1.9 + seed.v * 0.8)).toFixed(2)),
    krigingStdDev: Number((sample.uncertaintyHalfWidth / 1.96).toFixed(2)),
    onCrossSection: seed.onCrossSection,
    chainageM: seed.onCrossSection ? Math.round(seed.u * 6000) : undefined,
    log: seed.overrideLog ?? buildLogFromSample(sample, seed.depth),
  };
});

interface PileSeed {
  id: string;
  u: number;
  v: number;
  length: number;
  diameterMm: number;
  onCrossSection?: boolean;
}

const PILE_SEEDS: PileSeed[] = [
  { id: "P-01", u: 0.24, v: 0.38, length: 28.5, diameterMm: 1000 },
  { id: "P-02", u: 0.51, v: 0.22, length: 32.0, diameterMm: 1200 },
  { id: "P-03", u: 0.445, v: 0.50, length: 34.0, diameterMm: 1200, onCrossSection: true },
  { id: "P-04", u: 0.68, v: 0.30, length: 30.5, diameterMm: 1000 },
  { id: "P-05", u: 0.31, v: 0.58, length: 29.0, diameterMm: 800 },
  { id: "P-06", u: 0.74, v: 0.26, length: 31.0, diameterMm: 1200 },
  { id: "P-07", u: 0.58, v: 0.36, length: 33.5, diameterMm: 1200 },
  { id: "P-08", u: 0.76, v: 0.50, length: 31.5, diameterMm: 1200, onCrossSection: true },
  { id: "P-09", u: 0.19, v: 0.60, length: 27.0, diameterMm: 800 },
  { id: "P-10", u: 0.83, v: 0.48, length: 29.5, diameterMm: 1000 },
  { id: "P-11", u: 0.48, v: 0.74, length: 35.0, diameterMm: 1200 },
  { id: "P-12", u: 0.60, v: 0.62, length: 36.0, diameterMm: 1500 },
];

export const CONSTRUCTION_PILES: PileRecord[] = PILE_SEEDS.map((seed, idx) => {
  const sample = sampleGeologyAt(seed.u, seed.v);
  const [lat, lng] = uvToLatLng(seed.u, seed.v);
  const utm = uvToLocalUTM(seed.u, seed.v);
  const elev = Number((sample.terrain * 0.42 + 1.1).toFixed(2));
  return {
    id: seed.id,
    kind: "pile",
    lat,
    lng,
    xLocal: utm.x,
    yLocal: utm.y,
    u: seed.u,
    v: seed.v,
    groundElevation: elev,
    totalDepth: seed.length,
    diameterMm: seed.diameterMm,
    pileType: seed.diameterMm >= 1200 ? "Bored Cast-in-Place Pile" : "Spun PHC Pile",
    bearingStratum: seed.length >= 32 ? "Weathered Rock (WR)" : "Dense Sand (S)",
    designCapacityKN: seed.diameterMm >= 1200 ? 6800 + idx * 140 : 4200 + idx * 110,
    surveyDate: "2024-07-15",
    dataQuality: "Verified",
    onCrossSection: seed.onCrossSection,
    chainageM: seed.onCrossSection ? Math.round(seed.u * 6000) : undefined,
    log: buildLogFromSample(sample, seed.length),
  };
});

export const PROPOSED_BOREHOLES: ProposedBorehole[] = [
  {
    id: "PBH-01",
    lat: uvToLatLng(0.51, 0.56)[0],
    lng: uvToLatLng(0.51, 0.56)[1],
    u: 0.51,
    v: 0.56,
    targetDepth: 48.0,
    reason: "Reduce kriging variance (>4.2m) in central Soft Clay / Sand contact",
  },
  {
    id: "PBH-02",
    lat: uvToLatLng(0.56, 0.63)[0],
    lng: uvToLatLng(0.56, 0.63)[1],
    u: 0.56,
    v: 0.63,
    targetDepth: 45.0,
    reason: "Confirm Weathered Rock depth near Pile P-12 corridor",
  },
  {
    id: "PBH-03",
    lat: uvToLatLng(0.47, 0.62)[0],
    lng: uvToLatLng(0.47, 0.62)[1],
    u: 0.47,
    v: 0.62,
    targetDepth: 46.0,
    reason: "Infill high-uncertainty pocket south of Section A–A'",
  },
];

// Project Boundary Polygon (LatLng coordinates in Da Nang urban corridor matching reference map)
export const PROJECT_BOUNDARY_COORDS: [number, number][] = [
  uvToLatLng(0.01, 0.72),
  uvToLatLng(0.06, 0.52),
  uvToLatLng(0.15, 0.34),
  uvToLatLng(0.28, 0.16),
  uvToLatLng(0.42, 0.02),
  uvToLatLng(0.57, 0.04),
  uvToLatLng(0.70, 0.08),
  uvToLatLng(0.84, 0.14),
  uvToLatLng(0.96, 0.18),
  uvToLatLng(0.99, 0.35),
  uvToLatLng(0.94, 0.54),
  uvToLatLng(0.86, 0.66),
  uvToLatLng(0.74, 0.75),
  uvToLatLng(0.58, 0.78),
  uvToLatLng(0.44, 0.80),
  uvToLatLng(0.29, 0.86),
  uvToLatLng(0.14, 0.89),
  uvToLatLng(0.03, 0.84),
];

export interface GeologicalZonePoly {
  id: string;
  stratumId: StratumId;
  name: string;
  coords: [number, number][];
}

// Surface geological zone polygons inside the project boundary (matching color zones in reference map)
export const GEOLOGICAL_ZONES: GeologicalZonePoly[] = [
  {
    id: "zone-bedrock-nw",
    stratumId: "bedrock",
    name: "Bedrock Outcrop Zone (BR)",
    coords: [
      uvToLatLng(0.32, 0.12),
      uvToLatLng(0.42, 0.02),
      uvToLatLng(0.57, 0.04),
      uvToLatLng(0.52, 0.25),
      uvToLatLng(0.42, 0.32),
      uvToLatLng(0.30, 0.24),
    ],
  },
  {
    id: "zone-fill-west",
    stratumId: "fill",
    name: "Urban Reclaimed Fill Zone (F)",
    coords: [
      uvToLatLng(0.15, 0.34),
      uvToLatLng(0.30, 0.24),
      uvToLatLng(0.42, 0.32),
      uvToLatLng(0.38, 0.52),
      uvToLatLng(0.26, 0.56),
      uvToLatLng(0.12, 0.48),
    ],
  },
  {
    id: "zone-softclay-central",
    stratumId: "softClay",
    name: "Alluvial Soft Clay Basin (SC)",
    coords: [
      uvToLatLng(0.42, 0.32),
      uvToLatLng(0.52, 0.25),
      uvToLatLng(0.70, 0.08),
      uvToLatLng(0.84, 0.14),
      uvToLatLng(0.96, 0.18),
      uvToLatLng(0.95, 0.45),
      uvToLatLng(0.76, 0.56),
      uvToLatLng(0.56, 0.66),
      uvToLatLng(0.38, 0.52),
    ],
  },
  {
    id: "zone-sand-south",
    stratumId: "sand",
    name: "Coastal Sand Terrace (S)",
    coords: [
      uvToLatLng(0.38, 0.52),
      uvToLatLng(0.56, 0.66),
      uvToLatLng(0.76, 0.56),
      uvToLatLng(0.74, 0.75),
      uvToLatLng(0.58, 0.78),
      uvToLatLng(0.44, 0.80),
      uvToLatLng(0.30, 0.72),
    ],
  },
  {
    id: "zone-weathered-sw",
    stratumId: "weatheredRock",
    name: "Weathered Rock Shelf (WR)",
    coords: [
      uvToLatLng(0.01, 0.72),
      uvToLatLng(0.06, 0.52),
      uvToLatLng(0.12, 0.48),
      uvToLatLng(0.26, 0.56),
      uvToLatLng(0.38, 0.52),
      uvToLatLng(0.30, 0.72),
      uvToLatLng(0.29, 0.86),
      uvToLatLng(0.14, 0.89),
      uvToLatLng(0.03, 0.84),
    ],
  },
  {
    id: "zone-weathered-ne",
    stratumId: "weatheredRock",
    name: "Han Riverbank Weathered Rock (WR)",
    coords: [
      uvToLatLng(0.76, 0.56),
      uvToLatLng(0.95, 0.45),
      uvToLatLng(0.94, 0.54),
      uvToLatLng(0.86, 0.66),
      uvToLatLng(0.74, 0.75),
    ],
  },
];

// Geological boundary contact lines
export const GEOLOGICAL_BOUNDARY_LINES: [number, number][][] = [
  [uvToLatLng(0.30, 0.24), uvToLatLng(0.42, 0.32), uvToLatLng(0.52, 0.25), uvToLatLng(0.57, 0.04)],
  [uvToLatLng(0.12, 0.48), uvToLatLng(0.26, 0.56), uvToLatLng(0.38, 0.52), uvToLatLng(0.56, 0.66), uvToLatLng(0.76, 0.56), uvToLatLng(0.95, 0.45)],
  [uvToLatLng(0.38, 0.52), uvToLatLng(0.30, 0.72), uvToLatLng(0.29, 0.86)],
];

// High Uncertainty dashed red ellipse in the central-south pilot area
export const HIGH_UNCERTAINTY_POLYGON: [number, number][] = Array.from(
  { length: 28 },
  (_, i) => {
    const angle = (i / 28) * Math.PI * 2;
    const u = 0.52 + 0.095 * Math.cos(angle);
    const v = 0.59 + 0.145 * Math.sin(angle);
    return uvToLatLng(u, v);
  }
);

// Cross Section Line A -> A' (v = 0.50, u = 0.04 to 0.96)
export const CROSS_SECTION_LINE: {
  id: string;
  labelStart: string;
  labelEnd: string;
  start: [number, number];
  end: [number, number];
  lengthMeters: number;
} = {
  id: "A-A'",
  labelStart: "A",
  labelEnd: "A'",
  start: uvToLatLng(0.04, 0.50),
  end: uvToLatLng(0.96, 0.50),
  lengthMeters: 6000,
};

export interface CrossSectionPoint {
  distance: number; // 0..6000m
  u: number;
  terrain: number;
  fillBottom: number;
  softClayBottom: number;
  sandBottom: number;
  weatheredRockBottom: number;
  bedrockBottom: number;
  uncertaintyHalfWidth: number;
}

export function generateCrossSectionProfile(samples = 120): CrossSectionPoint[] {
  const pts: CrossSectionPoint[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const s = sampleGeologyAt(u, 0.5);
    pts.push({
      distance: Math.round(u * 6000),
      u,
      ...s,
    });
  }
  return pts;
}

export function computeStrataVolumes(): Record<
  StratumId,
  { volumeMillionM3: number; avgThicknessM: number }
> {
  const nx = 30;
  const nv = 20;
  const cellArea = (6000 / nx) * (3200 / nv); // m^2
  const sums: Record<StratumId, number> = {
    fill: 0,
    softClay: 0,
    sand: 0,
    weatheredRock: 0,
    bedrock: 0,
  };
  let count = 0;
  for (let ix = 0; ix < nx; ix++) {
    for (let iv = 0; iv < nv; iv++) {
      const s = sampleGeologyAt((ix + 0.5) / nx, (iv + 0.5) / nv);
      sums.fill += Math.max(0, s.terrain - s.fillBottom);
      sums.softClay += Math.max(0, s.fillBottom - s.softClayBottom);
      sums.sand += Math.max(0, s.softClayBottom - s.sandBottom);
      sums.weatheredRock += Math.max(0, s.sandBottom - s.weatheredRockBottom);
      sums.bedrock += Math.max(0, s.weatheredRockBottom - s.bedrockBottom);
      count++;
    }
  }
  const result = {} as Record<
    StratumId,
    { volumeMillionM3: number; avgThicknessM: number }
  >;
  (Object.keys(sums) as StratumId[]).forEach((k) => {
    const avg = sums[k] / count;
    const volM3 = sums[k] * cellArea;
    result[k] = {
      avgThicknessM: Number(avg.toFixed(2)),
      volumeMillionM3: Number((volM3 / 1e6).toFixed(2)),
    };
  });
  return result;
}

export const DA_NANG_LANDMARKS = [
  { name: "Đà Nẵng City Center (Hải Châu)", lat: 16.0544, lng: 108.2022, zoom: 14 },
  { name: "Sông Hàn (Han River)", lat: 16.0685, lng: 108.2275, zoom: 14 },
  { name: "Sơn Trà District", lat: 16.0795, lng: 108.2455, zoom: 14 },
  { name: "Thanh Khê District", lat: 16.0585, lng: 108.1842, zoom: 14 },
];
