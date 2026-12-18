"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Layers } from "lucide-react";
import {
  CONSTRUCTION_PILES,
  STRATA_LIST,
  STRATA_MAP,
  TERRAIN_COLOR,
  sampleGeologyAt,
  uvToLocalUTM,
  type PileRecord,
  type StratumId,
} from "@/data/geologicalData";

export interface Model3DLayerConfig {
  terrain: { visible: boolean; opacity: number };
  strata: Record<StratumId, { visible: boolean; opacity: number }>;
  constructionPiles: boolean;
}

interface ThreeGeologicalCanvasProps {
  config: Model3DLayerConfig;
  explodedView: boolean;
  onToggleExplodedView: () => void;
  selectedPile: PileRecord;
  onSelectPile: (pile: PileRecord) => void;
  resetTrigger: number;
  verticalExaggeration: number;
}

const BLOCK_W = 12.6;
const BLOCK_D = 6.2;
// Balanced high-detail rugged grid (fast GPU upload & 60fps zoom while keeping sharp craggy relief)
const NX = 84;
const NZ = 48;
const BASE_EXAGGERATION = 4.2;
const BASE_Y_SCALE = 0.0108 * BASE_EXAGGERATION;
const DEFAULT_LABELED_PILES = new Set(["P-01", "P-03", "P-08", "P-12"]);

// --- Deterministic 2D Value Noise & Multi-Octave Ridged fBM ---
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.08;
    amp *= 0.52;
  }
  return value;
}

function ridgedFbm2D(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.55;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq) * 2 - 1;
    const ridge = 1.0 - Math.abs(n);
    value += amp * ridge * ridge;
    freq *= 2.12;
    amp *= 0.5;
  }
  return value;
}

function isInsideFootprint(u: number, v: number): boolean {
  if (u < 0.01 || u > 0.99 || v < 0.02 || v > 0.98) return false;
  const backEdge =
    0.1 +
    0.07 * Math.sin(u * 8.5 + 0.4) +
    0.04 * fbm2D(u * 14, 1.3, 3) +
    (u < 0.12 ? (0.12 - u) * 0.9 : 0);

  const notch =
    u > 0.43 && u < 0.93
      ? 0.2 * Math.exp(-Math.pow((u - 0.62) / 0.22, 2))
      : 0;
  const frontEdge =
    0.92 -
    notch +
    0.055 * Math.cos(u * 11.0 - 0.8) +
    0.045 * fbm2D(u * 16, 4.7, 3) -
    (u > 0.88 ? (u - 0.88) * 1.4 : 0);

  return v >= backEdge && v <= frontEdge;
}

function createRockBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * 18;
        const ny = (y / size) * 18;
        const grain =
          0.52 * ridgedFbm2D(nx, ny, 4) +
          0.33 * (fbm2D(nx * 2.4, ny * 2.4, 3) * 0.5 + 0.5) +
          0.15 * hash2(x * 1.3, y * 1.7);
        const val = Math.max(0, Math.min(255, Math.floor(grain * 255)));
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  return tex;
}

function sampleRuggedGeology(u: number, v: number) {
  const base = sampleGeologyAt(u, v);

  const ridgeMain = ridgedFbm2D(u * 8.5 + 1.2, v * 5.2 + 0.7, 5);
  const microCrag = fbm2D(u * 26.0, v * 17.0, 4);

  const leftOutcrop =
    u < 0.16 && v > 0.35
      ? 24.0 *
        Math.exp(
          -Math.pow((u - 0.06) / 0.055, 2) - Math.pow((v - 0.65) / 0.22, 2)
        ) *
        (0.55 + 0.6 * ridgeMain)
      : 0;
  const rightRidge =
    u > 0.72 && v < 0.45
      ? 11.0 * Math.exp(-Math.pow((u - 0.85) / 0.11, 2)) * ridgeMain
      : 0;

  const terrain =
    base.terrain +
    (ridgeMain - 0.52) * 14.5 +
    microCrag * 4.8 +
    leftOutcrop +
    rightRidge;

  const terrainTop = terrain + 2.4;
  const terrainBot = terrain - 0.5;

  const fold1 = fbm2D(u * 9.5 + 3.1, v * 5.5 + 2.4, 4) * 7.2;
  const fold2 = fbm2D(u * 11.0 + 7.2, v * 6.0 + 1.1, 4) * 7.8;
  const fold3 = fbm2D(u * 8.5 + 11.4, v * 5.0 + 5.8, 4) * 8.2;
  const fold4 = fbm2D(u * 7.5 + 2.1, v * 4.8 + 9.2, 4) * 9.0;

  const leftWRUp =
    u < 0.18 ? 48.0 * Math.exp(-Math.pow(u / 0.088, 2)) : 0;

  const rawFillBot = Math.min(terrainBot - 1.4, base.fillBottom + fold1 * 0.75);
  const rawClayBot = Math.min(rawFillBot - 2.4, base.softClayBottom + fold2);
  const rawSandBot = Math.min(rawClayBot - 2.4, base.sandBottom + fold3);

  const weatheredRockTop = Math.min(terrainBot, rawSandBot + leftWRUp);
  const sandBottom = weatheredRockTop;
  const softClayBottom = Math.max(sandBottom, Math.min(terrainBot, rawClayBot));
  const fillBottom = Math.max(softClayBottom, Math.min(terrainBot, rawFillBot));

  const weatheredRockBottom = Math.min(
    weatheredRockTop - 3.5,
    base.weatheredRockBottom + fold4
  );
  const bedrockBottom = -82.0 + fbm2D(u * 10.0, v * 6.0, 3) * 6.5;

  return {
    terrain,
    terrainTop,
    terrainBot,
    fillBottom,
    softClayBottom,
    sandBottom,
    weatheredRockTop,
    weatheredRockBottom,
    bedrockBottom,
  };
}

function buildRuggedMaskedSolid(
  mask: boolean[][],
  topGrid: number[][],
  botGrid: number[][],
  baseHex: string,
  mode: "terrain" | "stratum"
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];

  const baseColor = new THREE.Color(baseHex);
  const darkShade = baseColor.clone().multiplyScalar(0.76);
  const lightShade = baseColor.clone().lerp(new THREE.Color("#ffffff"), 0.16);
  const c0 = new THREE.Color();
  const c1 = new THREE.Color();
  const c2 = new THREE.Color();

  const worldX: number[] = [];
  const worldZ: number[] = [];
  for (let ix = 0; ix <= NX; ix++) worldX[ix] = (ix / NX - 0.5) * BLOCK_W;
  for (let iz = 0; iz <= NZ; iz++) worldZ[iz] = (iz / NZ - 0.5) * BLOCK_D;

  const THICK_EPS = 0.008;

  const isCellPresent = (ix: number, iz: number) => {
    if (ix < 0 || ix >= NX || iz < 0 || iz >= NZ || !mask[ix][iz]) return false;
    const maxThick = Math.max(
      topGrid[ix][iz] - botGrid[ix][iz],
      topGrid[ix + 1][iz] - botGrid[ix + 1][iz],
      topGrid[ix][iz + 1] - botGrid[ix][iz + 1],
      topGrid[ix + 1][iz + 1] - botGrid[ix + 1][iz + 1]
    );
    return maxThick > THICK_EPS;
  };

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    au: number,
    av: number,
    ca: THREE.Color,
    bx: number,
    by: number,
    bz: number,
    bu: number,
    bv: number,
    cb: THREE.Color,
    cx: number,
    cy: number,
    cz: number,
    cu: number,
    cv: number,
    cc: THREE.Color
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  const getTerrainColor = (
    u: number,
    v: number,
    yVal: number,
    out: THREE.Color
  ) => {
    const n = fbm2D(u * 22.0, v * 15.0, 3);
    const elev = Math.max(0, Math.min(1, (yVal + 0.15) / 1.35));
    out.set("#5c360e");
    out.lerp(
      new THREE.Color("#915b19"),
      Math.max(0, Math.min(1, elev * 0.85 + n * 0.25))
    );
    if (elev > 0.62) {
      out.lerp(new THREE.Color("#b47a27"), (elev - 0.62) * 1.15);
    }
    if (n < -0.18) {
      out.lerp(new THREE.Color("#3e2409"), Math.min(0.6, (-0.18 - n) * 1.8));
    }
    if (u > 0.82 && elev > 0.66) {
      out.lerp(new THREE.Color("#7b8f28"), 0.45);
    }
    return out;
  };

  const getStratumColor = (
    u: number,
    v: number,
    yVal: number,
    isWall: boolean,
    out: THREE.Color
  ) => {
    out.copy(baseColor);
    const grain = fbm2D(u * 28.0 + yVal * 4.5, v * 20.0 - yVal * 3.2, 3);
    if (isWall) {
      const streak = Math.sin(u * 130.0 + v * 90.0) * 0.06;
      const delta = grain * 0.22 + streak;
      if (delta >= 0) {
        out.lerp(lightShade, Math.min(0.45, delta * 1.6));
      } else {
        out.lerp(darkShade, Math.min(0.55, -delta * 2.0));
      }
    } else {
      out.lerp(grain > 0 ? lightShade : darkShade, Math.abs(grain) * 0.28);
    }
    return out;
  };

  const pushWallQuad = (
    x0: number,
    z0: number,
    u0: number,
    v0: number,
    t0: number,
    b0: number,
    x1: number,
    z1: number,
    u1: number,
    v1: number,
    t1: number,
    b1: number
  ) => {
    if (t0 - b0 <= THICK_EPS && t1 - b1 <= THICK_EPS) return;

    const colT0 =
      mode === "terrain"
        ? getTerrainColor(u0, v0, t0, c0.clone())
        : getStratumColor(u0, v0, t0, true, c0.clone());
    const colT1 =
      mode === "terrain"
        ? getTerrainColor(u1, v1, t1, c1.clone())
        : getStratumColor(u1, v1, t1, true, c1.clone());
    const colB0 = colT0.clone().multiplyScalar(0.88);
    const colB1 = colT1.clone().multiplyScalar(0.88);

    pushTri(x0, t0, z0, u0, t0, colT0, x0, b0, z0, u0, b0, colB0, x1, t1, z1, u1, t1, colT1);
    pushTri(x1, t1, z1, u1, t1, colT1, x0, b0, z0, u0, b0, colB0, x1, b1, z1, u1, b1, colB1);
  };

  for (let ix = 0; ix < NX; ix++) {
    const u0 = ix / NX;
    const u1 = (ix + 1) / NX;
    const x0 = worldX[ix];
    const x1 = worldX[ix + 1];

    for (let iz = 0; iz < NZ; iz++) {
      if (!isCellPresent(ix, iz)) continue;
      const v0 = iz / NZ;
      const v1 = (iz + 1) / NZ;
      const z0 = worldZ[iz];
      const z1 = worldZ[iz + 1];

      const t00 = topGrid[ix][iz];
      const t10 = topGrid[ix + 1][iz];
      const t01 = topGrid[ix][iz + 1];
      const t11 = topGrid[ix + 1][iz + 1];

      const b00 = Math.min(t00, botGrid[ix][iz]);
      const b10 = Math.min(t10, botGrid[ix + 1][iz]);
      const b01 = Math.min(t01, botGrid[ix][iz + 1]);
      const b11 = Math.min(t11, botGrid[ix + 1][iz + 1]);

      const ct00 =
        mode === "terrain"
          ? getTerrainColor(u0, v0, t00, c0.clone())
          : getStratumColor(u0, v0, t00, false, c0.clone());
      const ct10 =
        mode === "terrain"
          ? getTerrainColor(u1, v0, t10, c1.clone())
          : getStratumColor(u1, v0, t10, false, c1.clone());
      const ct01 =
        mode === "terrain"
          ? getTerrainColor(u0, v1, t01, c2.clone())
          : getStratumColor(u0, v1, t01, false, c2.clone());
      const ct11 =
        mode === "terrain"
          ? getTerrainColor(u1, v1, t11, new THREE.Color())
          : getStratumColor(u1, v1, t11, false, new THREE.Color());

      pushTri(x0, t00, z0, u0, v0, ct00, x0, t01, z1, u0, v1, ct01, x1, t10, z0, u1, v0, ct10);
      pushTri(x1, t10, z0, u1, v0, ct10, x0, t01, z1, u0, v1, ct01, x1, t11, z1, u1, v1, ct11);

      pushTri(x0, b00, z0, u0, v0, darkShade, x1, b10, z0, u1, v0, darkShade, x0, b01, z1, u0, v1, darkShade);
      pushTri(x1, b10, z0, u1, v0, darkShade, x1, b11, z1, u1, v1, darkShade, x0, b01, z1, u0, v1, darkShade);

      if (iz + 1 >= NZ || !mask[ix][iz + 1]) {
        pushWallQuad(x0, z1, u0, v1, t01, b01, x1, z1, u1, v1, t11, b11);
      }
      if (iz - 1 < 0 || !mask[ix][iz - 1]) {
        pushWallQuad(x1, z0, u1, v0, t10, b10, x0, z0, u0, v0, t00, b00);
      }
      if (ix + 1 >= NX || !mask[ix + 1][iz]) {
        pushWallQuad(x1, z1, u1, v1, t11, b11, x1, z0, u1, v0, t10, b10);
      }
      if (ix - 1 < 0 || !mask[ix - 1][iz]) {
        pushWallQuad(x0, z0, u0, v0, t00, b00, x0, z1, u0, v1, t01, b01);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}

export default function ThreeGeologicalCanvas({
  config,
  explodedView,
  onToggleExplodedView,
  selectedPile,
  onSelectPile,
  resetTrigger,
  verticalExaggeration,
}: ThreeGeologicalCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Direct DOM refs so 60fps zoom/orbit/hover causes ZERO React re-renders!
  const coordPillRef = useRef<HTMLDivElement | null>(null);
  const tagElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const gizmoLineXRef = useRef<SVGLineElement | null>(null);
  const gizmoLineYRef = useRef<SVGLineElement | null>(null);
  const gizmoLineZRef = useRef<SVGLineElement | null>(null);
  const gizmoTextXRef = useRef<SVGTextElement | null>(null);
  const gizmoTextYRef = useRef<SVGTextElement | null>(null);
  const gizmoTextZRef = useRef<SVGTextElement | null>(null);

  const explodedRef = useRef(explodedView);
  explodedRef.current = explodedView;

  const configRef = useRef(config);
  configRef.current = config;

  const selectedRef = useRef(selectedPile);
  selectedRef.current = selectedPile;

  const onSelectRef = useRef(onSelectPile);
  onSelectRef.current = onSelectPile;

  const verticalScaleRatioRef = useRef(verticalExaggeration / BASE_EXAGGERATION);
  verticalScaleRatioRef.current = verticalExaggeration / BASE_EXAGGERATION;
  const currentScaleRatioRef = useRef(verticalExaggeration / BASE_EXAGGERATION);

  const sceneRefs = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    targetDistanceRef: { value: number };
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 200);
    camera.position.set(8.8, 7.6, 13.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    // Cap pixel ratio to 1.5 for crisp visuals + fast fill-rate when zoomed in close
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    // No per-frame shadow map pass (directional raking light + flatShading + vertex crevices already give crisp depth at 2x FPS!)
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.78;
    controls.panSpeed = 0.8;
    // Use custom silky exponential inertia wheel zoom instead of discrete OrbitControls wheel jumps
    controls.enableZoom = false;
    controls.target.set(0, -1.15, 0);
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();

    const MIN_DIST = 5.5;
    const MAX_DIST = 34.0;
    const targetDistanceRef = {
      value: camera.position.distanceTo(controls.target),
    };
    let isZooming = false;
    let isPointerDragging = false;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Normalize trackpad vs mouse wheel delta smoothly
      const delta =
        e.deltaMode === 1
          ? e.deltaY * 18
          : e.deltaMode === 2
          ? e.deltaY * 120
          : e.deltaY;
      const factor = Math.exp(Math.max(-140, Math.min(140, delta)) * 0.00125);
      targetDistanceRef.value = Math.max(
        MIN_DIST,
        Math.min(MAX_DIST, targetDistanceRef.value * factor)
      );
      isZooming = true;
    };
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const hemiLight = new THREE.HemisphereLight(0xf6faff, 0x6b7c93, 0.88);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
    sunLight.position.set(16, 17, 9);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xc2dcff, 0.62);
    rimLight.position.set(-14, 9, -11);
    scene.add(rimLight);

    const bumpTex = createRockBumpTexture();

    // Precompute footprint mask & strictly non-overlapping elevation surfaces
    const mask: boolean[][] = [];
    for (let ix = 0; ix < NX; ix++) {
      mask[ix] = [];
      for (let iz = 0; iz < NZ; iz++) {
        mask[ix][iz] = isInsideFootprint((ix + 0.5) / NX, (iz + 0.5) / NZ);
      }
    }

    const gTerrainTop: number[][] = [];
    const gTerrainBot: number[][] = [];
    const gFillBot: number[][] = [];
    const gClayBot: number[][] = [];
    const gSandBot: number[][] = [];
    const gWRBot: number[][] = [];
    const gBedrockBot: number[][] = [];

    for (let ix = 0; ix <= NX; ix++) {
      const u = ix / NX;
      gTerrainTop[ix] = [];
      gTerrainBot[ix] = [];
      gFillBot[ix] = [];
      gClayBot[ix] = [];
      gSandBot[ix] = [];
      gWRBot[ix] = [];
      gBedrockBot[ix] = [];

      for (let iz = 0; iz <= NZ; iz++) {
        const v = iz / NZ;
        const s = sampleRuggedGeology(u, v);
        gTerrainTop[ix][iz] = s.terrainTop * BASE_Y_SCALE;
        gTerrainBot[ix][iz] = s.terrainBot * BASE_Y_SCALE;
        gFillBot[ix][iz] = s.fillBottom * BASE_Y_SCALE;
        gClayBot[ix][iz] = s.softClayBottom * BASE_Y_SCALE;
        gSandBot[ix][iz] = s.sandBottom * BASE_Y_SCALE;
        gWRBot[ix][iz] = s.weatheredRockBottom * BASE_Y_SCALE;
        gBedrockBot[ix][iz] = s.bedrockBottom * BASE_Y_SCALE;
      }
    }

    const rootGroup = new THREE.Group();
    rootGroup.scale.y = currentScaleRatioRef.current;
    scene.add(rootGroup);

    // 1. Rugged 3D Stratigraphic Solids (opaque by default -> full GPU Early-Z culling!)
    const strataMeshes: Partial<Record<StratumId, THREE.Mesh>> = {};
    const stratumGrids: {
      id: StratumId;
      top: number[][];
      bot: number[][];
    }[] = [
      { id: "fill", top: gTerrainBot, bot: gFillBot },
      { id: "softClay", top: gFillBot, bot: gClayBot },
      { id: "sand", top: gClayBot, bot: gSandBot },
      { id: "weatheredRock", top: gSandBot, bot: gWRBot },
      { id: "bedrock", top: gWRBot, bot: gBedrockBot },
    ];

    stratumGrids.forEach((sg) => {
      const meta = STRATA_MAP[sg.id];
      const geom = buildRuggedMaskedSolid(
        mask,
        sg.top,
        sg.bot,
        meta.color,
        "stratum"
      );
      const initOpacity = configRef.current.strata[sg.id].opacity;
      const isTranslucent = initOpacity < 0.99;
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        bumpMap: bumpTex,
        bumpScale: 0.09,
        roughness: 0.88,
        metalness: 0.02,
        transparent: isTranslucent,
        opacity: initOpacity,
        depthWrite: !isTranslucent || initOpacity > 0.85,
      });
      const mesh = new THREE.Mesh(geom, mat);
      rootGroup.add(mesh);
      strataMeshes[sg.id] = mesh;
    });

    // 2. Craggy Rough Terrain Crust Mesh
    const terrainGeom = buildRuggedMaskedSolid(
      mask,
      gTerrainTop,
      gTerrainBot,
      TERRAIN_COLOR,
      "terrain"
    );
    const initTerrainOp = configRef.current.terrain.opacity;
    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      bumpMap: bumpTex,
      bumpScale: 0.16,
      roughness: 0.94,
      metalness: 0.01,
      transparent: initTerrainOp < 0.99,
      opacity: initTerrainOp,
      depthWrite: initTerrainOp >= 0.99 || initTerrainOp > 0.85,
    });
    const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
    rootGroup.add(terrainMesh);

    // Lightweight invisible proxy box for ultra-fast <0.05ms hover coordinate raycasting (instead of 100k triangles!)
    const hoverProxyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(BLOCK_W, 4.4, BLOCK_D),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hoverProxyMesh.position.y = -1.4;
    rootGroup.add(hoverProxyMesh);

    // 3. ONLY Construction Piles in 3D (precompute cached ring positions so animate() does 0 fBM math!)
    const pileGroup = new THREE.Group();
    const pickableObjects: THREE.Object3D[] = [];
    const anchorPositions: {
      id: string;
      localPos: THREE.Vector3;
      ringPos: THREE.Vector3;
      showByDefault: boolean;
    }[] = [];
    const pileRingMap = new Map<string, THREE.Vector3>();

    CONSTRUCTION_PILES.forEach((pile) => {
      const x = (pile.u - 0.5) * BLOCK_W;
      const z = (pile.v - 0.5) * BLOCK_D;
      const s = sampleRuggedGeology(pile.u, pile.v);
      const topElev = s.terrain + 2.8;
      const pGroup = new THREE.Group();
      pGroup.position.set(x, 0, z);

      const headH = 0.85;
      const headGeom = new THREE.CylinderGeometry(0.09, 0.09, headH, 14);
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xdc382c,
        roughness: 0.35,
        metalness: 0.2,
      });
      const head = new THREE.Mesh(headGeom, headMat);
      head.position.y = topElev * BASE_Y_SCALE + headH * 0.45;
      head.userData = { pile };
      pGroup.add(head);
      pickableObjects.push(head);

      const rimGeom = new THREE.CylinderGeometry(0.115, 0.115, 0.1, 14);
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.3,
        metalness: 0.35,
      });
      const rim = new THREE.Mesh(rimGeom, rimMat);
      rim.position.y = topElev * BASE_Y_SCALE + headH * 0.9;
      rim.userData = { pile };
      pGroup.add(rim);
      pickableObjects.push(rim);

      pile.log.forEach((seg) => {
        const segTopY = (topElev + seg.top) * BASE_Y_SCALE;
        const segBotY = (topElev + seg.bottom) * BASE_Y_SCALE;
        const h = Math.max(0.06, segTopY - segBotY);
        const segGeom = new THREE.CylinderGeometry(0.082, 0.082, h, 12);
        const segMat = new THREE.MeshStandardMaterial({
          color: STRATA_MAP[seg.stratumId].color,
          emissive: STRATA_MAP[seg.stratumId].color,
          emissiveIntensity: 0.18,
          roughness: 0.4,
        });
        const segMesh = new THREE.Mesh(segGeom, segMat);
        segMesh.position.y = (segTopY + segBotY) * 0.5;
        segMesh.userData = { pile };
        pGroup.add(segMesh);
        pickableObjects.push(segMesh);
      });

      pileGroup.add(pGroup);
      const ringPos = new THREE.Vector3(x, (s.terrain + 3.0) * BASE_Y_SCALE, z);
      pileRingMap.set(pile.id, ringPos);
      anchorPositions.push({
        id: pile.id,
        localPos: new THREE.Vector3(x, topElev * BASE_Y_SCALE + headH + 0.32, z),
        ringPos,
        showByDefault: DEFAULT_LABELED_PILES.has(pile.id),
      });
    });
    rootGroup.add(pileGroup);

    const ringGeom = new THREE.RingGeometry(0.18, 0.29, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x1d64e8,
      side: THREE.DoubleSide,
    });
    const selectionRing = new THREE.Mesh(ringGeom, ringMat);
    selectionRing.rotation.x = -Math.PI / 2;
    rootGroup.add(selectionRing);

    sceneRefs.current = { camera, controls, targetDistanceRef };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      isPointerDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      isPointerDragging = false;
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableObjects, false);
      if (hits.length > 0) {
        const pile = hits[0].object.userData.pile as PileRecord | undefined;
        if (pile) onSelectRef.current(pile);
      }
    };

    let lastHoverUpdate = 0;
    const onPointerMove = (e: PointerEvent) => {
      // Skip hover coordinate raycast during dragging or active wheel zooming for silky FPS
      if (isPointerDragging || isZooming) return;
      const now = performance.now();
      if (now - lastHoverUpdate < 80) return;
      lastHoverUpdate = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(hoverProxyMesh, false);
      if (hits.length > 0 && coordPillRef.current) {
        const pt = hits[0].point;
        const u = Math.max(0, Math.min(1, pt.x / BLOCK_W + 0.5));
        const v = Math.max(0, Math.min(1, pt.z / BLOCK_D + 0.5));
        const utm = uvToLocalUTM(u, v);
        const liveYScale = BASE_Y_SCALE * currentScaleRatioRef.current;
        const zVal = Number((pt.y / Math.max(0.001, liveYScale)).toFixed(2));
        coordPillRef.current.textContent = `X: ${Math.round(utm.x).toLocaleString(
          "en-US"
        )} m    Y: ${Math.round(utm.y).toLocaleString(
          "en-US"
        )} m    Z: ${zVal.toFixed(2)} m`;
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointermove", onPointerMove);

    let viewportW = width;
    let viewportH = height;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      viewportW = Math.max(100, entry.contentRect.width);
      viewportH = Math.max(100, entry.contentRect.height);
      camera.aspect = viewportW / viewportH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewportW, viewportH);
    });
    resizeObserver.observe(container);

    let explodeFactor = explodedRef.current ? 1 : 0;
    const strataOrder: StratumId[] = [
      "fill",
      "softClay",
      "sand",
      "weatheredRock",
      "bedrock",
    ];
    let frameId = 0;

    const projVec = new THREE.Vector3();
    const camOffset = new THREE.Vector3();
    const invQuat = new THREE.Quaternion();
    const vx = new THREE.Vector3();
    const vy = new THREE.Vector3();
    const vz = new THREE.Vector3();

    const syncMaterialOpacity = (
      mat: THREE.MeshStandardMaterial,
      opacity: number
    ) => {
      const needTrans = opacity < 0.99;
      if (mat.transparent !== needTrans) {
        mat.transparent = needTrans;
        mat.needsUpdate = true;
      }
      mat.opacity = opacity;
      mat.depthWrite = !needTrans || opacity > 0.85;
    };

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();

      // Butter-smooth exponential damped wheel zoom along camera-target ray
      camOffset.subVectors(camera.position, controls.target);
      const currDist = camOffset.length();
      const diffDist = targetDistanceRef.value - currDist;
      if (Math.abs(diffDist) > 0.003) {
        const nextDist = currDist + diffDist * 0.16;
        camOffset.setLength(nextDist);
        camera.position.copy(controls.target).add(camOffset);
      } else {
        isZooming = false;
      }

      // Smooth GPU-only vertical exaggeration scaling
      const scaleDiff =
        verticalScaleRatioRef.current - currentScaleRatioRef.current;
      if (Math.abs(scaleDiff) > 0.0005) {
        currentScaleRatioRef.current += scaleDiff * 0.18;
        rootGroup.scale.y = currentScaleRatioRef.current;
      }

      const targetExplode = explodedRef.current ? 1 : 0;
      const expDiff = targetExplode - explodeFactor;
      if (Math.abs(expDiff) > 0.0005) {
        explodeFactor += expDiff * 0.12;
      } else {
        explodeFactor = targetExplode;
      }

      const cfg = configRef.current;

      terrainMesh.visible = cfg.terrain.visible;
      syncMaterialOpacity(terrainMat, cfg.terrain.opacity);
      terrainMesh.position.y = explodeFactor * 2.15;

      strataOrder.forEach((id, idx) => {
        const mesh = strataMeshes[id];
        if (!mesh) return;
        const sCfg = cfg.strata[id];
        mesh.visible = sCfg.visible;
        syncMaterialOpacity(
          mesh.material as THREE.MeshStandardMaterial,
          sCfg.opacity
        );
        mesh.position.y = (2 - idx) * 0.72 * explodeFactor;
      });

      pileGroup.visible = cfg.constructionPiles;

      const sel = selectedRef.current;
      const cachedRing = pileRingMap.get(sel.id);
      if (cachedRing) {
        selectionRing.position.set(
          cachedRing.x,
          cachedRing.y + explodeFactor * 2.15,
          cachedRing.z
        );
      }
      selectionRing.visible = cfg.constructionPiles;

      renderer.render(scene, camera);

      // Direct DOM transform updates (0 React re-renders per frame -> 60fps silky smooth!)
      for (let i = 0; i < anchorPositions.length; i++) {
        const a = anchorPositions[i];
        const el = tagElsRef.current[a.id];
        if (!el) continue;

        const isSel = sel.id === a.id;
        const shouldShow = cfg.constructionPiles && (a.showByDefault || isSel);
        if (!shouldShow) {
          el.style.display = "none";
          continue;
        }

        projVec.copy(a.localPos);
        projVec.y =
          (projVec.y + explodeFactor * 0.85) * currentScaleRatioRef.current;
        projVec.project(camera);

        if (projVec.z < 1 && projVec.z > -1) {
          const sx = (projVec.x * 0.5 + 0.5) * viewportW;
          const sy = (-projVec.y * 0.5 + 0.5) * viewportH;
          el.style.display = "block";
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(
            1
          )}px, 0) translate(-50%, -100%)`;
        } else {
          el.style.display = "none";
        }
      }

      // Direct SVG attribute updates for orientation gizmo (0 React re-renders!)
      invQuat.copy(camera.quaternion).invert();
      vx.set(1, 0, 0).applyQuaternion(invQuat);
      vy.set(0, 1, 0).applyQuaternion(invQuat);
      vz.set(0, 0, 1).applyQuaternion(invQuat);

      const x2x = (vx.x * 20).toFixed(1);
      const x2y = (-vx.y * 20).toFixed(1);
      const y2x = (vy.x * 20).toFixed(1);
      const y2y = (-vy.y * 20).toFixed(1);
      const z2x = (vz.x * 20).toFixed(1);
      const z2y = (-vz.y * 20).toFixed(1);

      gizmoLineXRef.current?.setAttribute("x2", x2x);
      gizmoLineXRef.current?.setAttribute("y2", x2y);
      gizmoTextXRef.current?.setAttribute("x", (vx.x * 26.4).toFixed(1));
      gizmoTextXRef.current?.setAttribute("y", (-vx.y * 26.4 + 3).toFixed(1));

      gizmoLineYRef.current?.setAttribute("x2", y2x);
      gizmoLineYRef.current?.setAttribute("y2", y2y);
      gizmoTextYRef.current?.setAttribute("x", (vy.x * 26.4).toFixed(1));
      gizmoTextYRef.current?.setAttribute("y", (-vy.y * 26.4 + 3).toFixed(1));

      gizmoLineZRef.current?.setAttribute("x2", z2x);
      gizmoLineZRef.current?.setAttribute("y2", z2y);
      gizmoTextZRef.current?.setAttribute("x", (vz.x * 26.4).toFixed(1));
      gizmoTextZRef.current?.setAttribute("y", (-vz.y * 26.4 + 3).toFixed(1));
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      bumpTex.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  useEffect(() => {
    if (resetTrigger === 0 || !sceneRefs.current) return;
    const { camera, controls, targetDistanceRef } = sceneRefs.current;
    camera.position.set(8.8, 7.6, 13.8);
    controls.target.set(0, -1.15, 0);
    controls.update();
    targetDistanceRef.value = camera.position.distanceTo(controls.target);
  }, [resetTrigger]);

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        background:
          "radial-gradient(circle at 52% 40%, #f1f5fb 0%, #dfe7f2 72%, #d4dfee 100%)",
      }}
    >
      {/* Real Three.js WebGL Mount */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* GPU-accelerated Projected 3D Pile Callouts (updated via direct DOM refs, 0 React re-renders) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {CONSTRUCTION_PILES.map((pile) => {
          const isSelected = selectedPile.id === pile.id;
          return (
            <button
              key={pile.id}
              ref={(el) => {
                tagElsRef.current[pile.id] = el;
              }}
              onClick={() => onSelectPile(pile)}
              style={{ display: "none", willChange: "transform" }}
              className={`pointer-events-auto absolute left-0 top-0 rounded-[5px] px-2.5 py-0.5 text-[12px] font-bold shadow-md transition-colors cursor-pointer ${
                isSelected
                  ? "bg-[#1d64e8] text-white ring-2 ring-white/85"
                  : "bg-white/95 text-[#1e293b] border border-slate-300 hover:bg-blue-50"
              }`}
            >
              {pile.id}
              <span
                className={`absolute left-1/2 top-full -translate-x-1/2 h-0 w-0 border-x-[5px] border-x-transparent border-t-[5px] ${
                  isSelected ? "border-t-[#1d64e8]" : "border-t-white"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Top-Right Synced 3D Orientation Axes Gizmo (direct SVG ref updates) */}
      <div className="pointer-events-none absolute right-4 top-3.5 flex items-center justify-center">
        <svg width="68" height="68" viewBox="-34 -34 68 68">
          <line
            ref={gizmoLineZRef}
            x1="0"
            y1="0"
            x2="-16"
            y2="10"
            stroke="#2563eb"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <text
            ref={gizmoTextZRef}
            x="-21"
            y="16"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill="#1d4ed8"
          >
            Z
          </text>
          <line
            ref={gizmoLineYRef}
            x1="0"
            y1="0"
            x2="0"
            y2="-20"
            stroke="#16a34a"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <text
            ref={gizmoTextYRef}
            x="0"
            y="-23"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill="#15803d"
          >
            Y
          </text>
          <line
            ref={gizmoLineXRef}
            x1="0"
            y1="0"
            x2="18"
            y2="4"
            stroke="#dc2626"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <text
            ref={gizmoTextXRef}
            x="24"
            y="8"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="700"
            fill="#b91c1c"
          >
            X
          </text>
          <circle cx="0" cy="0" r="2.6" fill="#334155" />
        </svg>
      </div>

      {/* Bottom-Left Compact Stratigraphy Legend + Coordinate Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3.5 flex flex-col gap-2">
        <div className="w-fit rounded-[6px] border border-white/70 bg-white/80 px-2.5 py-2 backdrop-blur-sm shadow-sm text-[11px] text-[#1e293b] space-y-1">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-3.5 rounded-[2px] border border-black/15"
              style={{ backgroundColor: TERRAIN_COLOR }}
            />
            <span className="font-medium">Terrain</span>
          </div>
          {STRATA_LIST.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span
                className="h-2.5 w-3.5 rounded-[2px] border border-black/15"
                style={{ backgroundColor: s.color }}
              />
              <span className="font-medium">{s.name}</span>
            </div>
          ))}
        </div>

        <div
          ref={coordPillRef}
          className="rounded-[5px] border border-[#cbd5e1] bg-white/92 px-2.5 py-1 text-[11px] font-medium text-[#334155] shadow-sm tabular-nums backdrop-blur-sm whitespace-pre"
        >
          X: 550,320 m    Y: 1,783,920 m    Z: -12.42 m
        </div>
      </div>

      {/* Bottom-Right Floating Exploded View Button */}
      <div className="absolute bottom-3 right-3.5">
        <button
          onClick={onToggleExplodedView}
          className={`flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[12px] font-semibold shadow-sm transition-all cursor-pointer ${
            explodedView
              ? "border-[#1d64e8] bg-[#1d64e8] text-white shadow-blue-500/25"
              : "border-[#cbd5e1] bg-white/95 text-[#1e293b] hover:bg-slate-50"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Exploded View</span>
        </button>
      </div>
    </div>
  );
}
