import { onThemeChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

type Vec3 = readonly [number, number, number];
type RGB = readonly [number, number, number];

interface GlobeNode {
  x: number;
  y: number;
  z: number;
  seed: number;
  jelly: number;
  jellyVelocity: number;
  pullX: number;
  pullY: number;
  pullVX: number;
  pullVY: number;
}

interface ProjectedSlot {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  influence: number;
}

interface WaveSource {
  dx: number;
  dy: number;
  dz: number;
  cosRadius: number;
  bandWidth: number;
}

const TAU = Math.PI * 2;
const FACE_INDEXES: readonly Vec3[] = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
];
const PHI = (1 + Math.sqrt(5)) / 2;
const RAW_VERTICES: readonly Vec3[] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]
];

function normalize(vector: Vec3): Vec3 {
  const length = Math.hypot(vector[0], vector[1], vector[2]) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

const clamp = (value: number, min: number, max: number): number => (value < min ? min : value > max ? max : value);

function parseColor(value: string, fallback: RGB): RGB {
  let hex = value.trim().replace('#', '');
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  const parsed = Number.parseInt(hex.slice(0, 6), 16);
  return Number.isFinite(parsed) ? [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255] : fallback;
}

export function initGlobeMesh(): Cleanup {
  const canvasEl = document.getElementById('aboutGlobe');
  const canvas = canvasEl instanceof HTMLCanvasElement ? canvasEl : null;
  const host = canvas?.parentElement ?? null;
  const context = canvas?.getContext('2d', { alpha: true }) ?? null;
  if (!canvas || !host || !context) return () => {};

  const root = document.documentElement;
  const controller = new AbortController();
  const { signal } = controller;

  const pointCount = 300;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const points: GlobeNode[] = Array.from({ length: pointCount }, (_, index) => {
    const y = 1 - (2 * (index + 0.5)) / pointCount;
    const radius = Math.sqrt(1 - y * y);
    const theta = goldenAngle * index;
    return { x: Math.cos(theta) * radius, y, z: Math.sin(theta) * radius, seed: Math.random() * TAU, jelly: 0, jellyVelocity: 0, pullX: 0, pullY: 0, pullVX: 0, pullVY: 0 };
  });
  const vertices: GlobeNode[] = RAW_VERTICES.map((vertex, index) => {
    const [x, y, z] = normalize(vertex);
    return { x, y, z, seed: index * 1.7, jelly: 0, jellyVelocity: 0, pullX: 0, pullY: 0, pullVX: 0, pullVY: 0 };
  });
  const edgeSet = new Set<string>();
  FACE_INDEXES.forEach(face => face.forEach((vertex, index) => {
    const next = face[(index + 1) % 3];
    edgeSet.add(`${Math.min(vertex, next)}:${Math.max(vertex, next)}`);
  }));
  const edges: readonly (readonly [number, number])[] = [...edgeSet].map(edge => {
    const [from, to] = edge.split(':').map(Number);
    return [from, to] as const;
  });
  const colorSources: readonly Vec3[] = [
    normalize([0.2, 0.8, 0.55]),
    normalize([-0.75, 0.12, 0.65]),
    normalize([0.75, -0.55, 0.35])
  ];

  // Pre-allocated projection slots to avoid creating ~455 objects per frame.
  const vertexProjected: ProjectedSlot[] = vertices.map(() => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, influence: 0 }));
  const waveSources: WaveSource[] = colorSources.map(() => ({ dx: 0, dy: 0, dz: 0, cosRadius: 0, bandWidth: 0.025 }));
  const pointSlot: ProjectedSlot = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, influence: 0 };

  let width = 0;
  let height = 0;
  let centerX = 0;
  let centerY = 0;
  let sphereRadius = 0;
  let dpr = 1;
  let rotationX = -0.24;
  let rotationY = 0.18;
  let drag = false;
  let lastPointer: { x: number; y: number } | null = null;
  let hover = false;
  let visible = false;
  let raf = 0;
  let lastFrame = 0;
  let resizeRaf = 0;
  let angularVelocityX = 0;
  let angularVelocityY = 0;
  let dotColor: RGB = [135, 197, 181];
  let netColor: RGB = [76, 129, 120];
  let waveColor: RGB = [194, 233, 203];
  let edgeShadowColor = 'rgba(135,197,181,.55)';
  let glowGradient: CanvasGradient | null = null;
  let pointerX = 0;
  let pointerY = 0;

  function rebuildGlow(): void {
    if (!context || width <= 0 || height <= 0) {
      glowGradient = null;
      return;
    }
    const glow = context.createRadialGradient(centerX, centerY, 5, centerX, centerY, Math.min(width, height) * 0.49);
    glow.addColorStop(0, `rgba(${dotColor[0]},${dotColor[1]},${dotColor[2]},.11)`);
    glow.addColorStop(0.55, `rgba(${netColor[0]},${netColor[1]},${netColor[2]},.035)`);
    glow.addColorStop(1, `rgba(${netColor[0]},${netColor[1]},${netColor[2]},0)`);
    glowGradient = glow;
  }

  function readColors(): void {
    const styles = getComputedStyle(root);
    dotColor = parseColor(styles.getPropertyValue('--accent'), [0, 238, 255]);
    netColor = parseColor(styles.getPropertyValue('--visual-accent'), [54, 123, 255]);
    waveColor = parseColor(styles.getPropertyValue('--crystal'), [157, 235, 255]);
    edgeShadowColor = `rgba(${dotColor[0]},${dotColor[1]},${dotColor[2]},.55)`;
    rebuildGlow();
  }

  function resize(): void {
    if (!canvas || !context) return;
    // The canvas is larger than its wrapper (the wrapper is the sphere alone, the canvas adds room for the glow).
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    centerX = width * 0.5;
    centerY = height * 0.5;
    sphereRadius = Math.min(width, height) * 0.335;
    dpr = Math.min(window.devicePixelRatio || 1, 1.1);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    rebuildGlow();
  }

  function scheduleResize(): void {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); });
  }

  /** Computes rotated unit position once using the frame's cached sin/cos, then deforms & projects into `out`. */
  function deformInto(
    point: GlobeNode,
    time: number,
    dt: number,
    cy: number,
    sy: number,
    cx: number,
    sx: number,
    out: ProjectedSlot
  ): void {
    // Rotate unit vector once per node (instead of recomputing sin/cos and rotating twice).
    const ux = point.x * cy + point.z * sy;
    const z1 = -point.x * sy + point.z * cy;
    const uy = point.y * cx - z1 * sx;
    const uz = point.y * sx + z1 * cx;

    const oldScale = 1 + point.jelly;
    const baseRz = uz * oldScale;
    const basePerspective = 3.6 / (3.6 - baseRz);
    const baseX = centerX + ux * oldScale * sphereRadius * basePerspective;
    const baseY = centerY + uy * oldScale * sphereRadius * basePerspective;

    const dx = hover ? pointerX - baseX : 0;
    const dy = hover ? pointerY - baseY : 0;
    const distSq = dx * dx + dy * dy;
    const influence = hover ? Math.exp(-distSq / (72 * 72)) : 0;
    const pulse = 0.14 + 0.1 * Math.sin(time * 10 + point.seed);
    const targetJelly = influence * pulse;
    point.jellyVelocity += ((targetJelly - point.jelly) * 48 - point.jellyVelocity * 12) * dt;
    point.jelly = clamp(point.jelly + point.jellyVelocity * dt, -0.04, 0.3);

    const pullStrength = 2.6 * influence;
    point.pullVX += ((dx * pullStrength - point.pullX) * 56 - point.pullVX * 15) * dt;
    point.pullVY += ((dy * pullStrength - point.pullY) * 56 - point.pullVY * 15) * dt;
    point.pullX += point.pullVX * dt;
    point.pullY += point.pullVY * dt;

    const scale = 1 + point.jelly;
    const rz = uz * scale;
    const perspective = 3.6 / (3.6 - rz);
    out.rx = ux;
    out.ry = uy;
    out.rz = uz;
    out.z = rz;
    out.x = centerX + ux * scale * sphereRadius * perspective + point.pullX;
    out.y = centerY + uy * scale * sphereRadius * perspective + point.pullY;
    out.influence = influence;
  }

  function draw(now: number): void {
    raf = 0;
    if (!visible || !context || width <= 0 || height <= 0) return;
    if (lastFrame && now - lastFrame < 50) { raf = requestAnimationFrame(draw); return; }
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0.033;
    lastFrame = now;
    if (!drag) {
      rotationY += (0.085 + angularVelocityY) * dt;
      rotationX += angularVelocityX * dt;
      const damp = Math.pow(0.9, dt * 60);
      angularVelocityY *= damp;
      angularVelocityX *= damp;
    }

    const cy = Math.cos(rotationY);
    const sy = Math.sin(rotationY);
    const cx = Math.cos(rotationX);
    const sx = Math.sin(rotationX);
    const time = now * 0.001;

    context.clearRect(0, 0, width, height);
    if (glowGradient) {
      context.fillStyle = glowGradient;
      context.fillRect(0, 0, width, height);
    }

    for (let i = 0; i < vertices.length; i++) {
      deformInto(vertices[i], time, dt, cy, sy, cx, sx, vertexProjected[i]);
    }

    context.save();
    context.globalCompositeOperation = 'lighter';
    let shadowActive = false;
    context.shadowColor = edgeShadowColor;
    for (let index = 0; index < edges.length; index++) {
      const a = vertexProjected[edges[index][0]];
      const b = vertexProjected[edges[index][1]];
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      const localLight = hover ? Math.exp(-((midX - pointerX) * (midX - pointerX) + (midY - pointerY) * (midY - pointerY)) / (48 * 48)) : 0;
      const facing = clamp((a.z + b.z + 2) * 0.25, 0, 1);
      const t = localLight * 0.62;
      const invT = 1 - t;
      const r = Math.round(netColor[0] * invT + dotColor[0] * t);
      const g = Math.round(netColor[1] * invT + dotColor[1] * t);
      const bl = Math.round(netColor[2] * invT + dotColor[2] * t);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.strokeStyle = `rgba(${r},${g},${bl},${0.09 + facing * 0.19 + localLight * 0.4})`;
      context.lineWidth = 0.65 + localLight * 0.8;
      if (localLight > 0.25) {
        context.shadowBlur = 3 + localLight * 5;
        shadowActive = true;
      } else if (shadowActive) {
        context.shadowBlur = 0;
        shadowActive = false;
      }
      context.stroke();
      const travel = (time * 0.22 + index * 0.137) % 1;
      const glint = Math.max(0, Math.sin(time * 2 + index)) ** 12 * 0.5 + localLight * 0.8;
      if (glint > 0.08) {
        context.beginPath();
        context.arc(a.x + (b.x - a.x) * travel, a.y + (b.y - a.y) * travel, 1 + glint, 0, TAU);
        context.fillStyle = `rgba(${waveColor[0]},${waveColor[1]},${waveColor[2]},${glint})`;
        context.fill();
      }
    }
    if (shadowActive) {
      context.shadowBlur = 0;
      shadowActive = false;
    }

    for (let index = 0; index < colorSources.length; index++) {
      const source = colorSources[index];
      const phase = time * 0.34 + index * 2.1;
      const sx0 = source[0] + 0.22 * Math.sin(phase);
      const sy0 = source[1] + 0.2 * Math.cos(phase * 0.83);
      const sz0 = source[2];
      const len = Math.hypot(sx0, sy0, sz0) || 1;
      const nx = sx0 / len;
      const ny = sy0 / len;
      const nz = sz0 / len;
      const rx = nx * cy + nz * sy;
      const rz1 = -nx * sy + nz * cy;
      const radius = (phase * 0.62) % 3.25;
      const ws = waveSources[index];
      ws.dx = rx;
      ws.dy = ny * cx - rz1 * sx;
      ws.dz = ny * sx + rz1 * cx;
      ws.cosRadius = Math.cos(radius);
      ws.bandWidth = Math.max(0.025, Math.sin(radius) * 0.12);
    }

    const dotR = dotColor[0];
    const dotG = dotColor[1];
    const dotB = dotColor[2];
    const waveR = waveColor[0];
    const waveG = waveColor[1];
    const waveB = waveColor[2];
    const invHoverRadiusSq = 1 / (32 * 32);

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      deformInto(point, time, dt, cy, sy, cx, sx, pointSlot);
      const front = (pointSlot.z + 1) * 0.5;
      let wave = 0;
      for (let j = 0; j < waveSources.length; j++) {
        const source = waveSources[j];
        const dot = clamp(pointSlot.rx * source.dx + pointSlot.ry * source.dy + pointSlot.rz * source.dz, -1, 1);
        const normalizedArc = (dot - source.cosRadius) / source.bandWidth;
        const candidate = Math.exp(-(normalizedArc * normalizedArc));
        if (candidate > wave) wave = candidate;
      }
      const hoverLight = hover
        ? Math.min(1, Math.exp(-((pointSlot.x - pointerX) * (pointSlot.x - pointerX) + (pointSlot.y - pointerY) * (pointSlot.y - pointerY)) * invHoverRadiusSq) + pointSlot.influence * 0.7)
        : 0;
      const sinShimmer = Math.sin(time * 2.4 + point.seed);
      const shimmer = sinShimmer > 0 ? sinShimmer ** 14 * 0.6 : 0;
      const light = Math.min(1, wave * 0.92 + hoverLight * 0.95 + shimmer * 0.5);
      const mix = Math.min(0.92, light * 0.78);
      const invMix = 1 - mix;
      const r = Math.round(dotR * invMix + waveR * mix);
      const g = Math.round(dotG * invMix + waveG * mix);
      const b = Math.round(dotB * invMix + waveB * mix);
      const alpha = 0.14 + front * 0.28 + light * 0.58;
      const size = 0.75 + front * 1.05 + light * 1.5;
      context.beginPath();
      context.arc(pointSlot.x, pointSlot.y, size, 0, TAU);
      context.fillStyle = `rgba(${r},${g},${b},${alpha})`;
      if (light > 0.38) {
        context.shadowColor = `rgba(${dotR},${dotG},${dotB},${light * 0.9})`;
        context.shadowBlur = 4 + light * 9;
        shadowActive = true;
      } else if (shadowActive) {
        context.shadowBlur = 0;
        shadowActive = false;
      }
      context.fill();
    }
    context.restore();

    raf = requestAnimationFrame(draw);
  }

  function start(): void {
    if (visible && !raf) raf = requestAnimationFrame(draw);
  }

  function canvasPoint(event: PointerEvent): void {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    pointerX = event.clientX - rect.left;
    pointerY = event.clientY - rect.top;
  }

  canvas.addEventListener('pointerenter', (event: PointerEvent) => { hover = true; canvasPoint(event); start(); }, { signal });
  canvas.addEventListener('pointermove', (event: PointerEvent) => {
    canvasPoint(event);
    if (drag && lastPointer) {
      const dx = event.clientX - lastPointer.x;
      const dy = event.clientY - lastPointer.y;
      rotationY += dx * 0.008;
      rotationX = clamp(rotationX + dy * 0.006, -1.1, 1.1);
      angularVelocityY = dx * 0.0008;
      angularVelocityX = dy * 0.0006;
    }
    lastPointer = { x: event.clientX, y: event.clientY };
    start();
  }, { signal });
  canvas.addEventListener('pointerdown', (event: PointerEvent) => {
    drag = true;
    hover = true;
    canvasPoint(event);
    lastPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture?.(event.pointerId);
    start();
  }, { signal });
  const release = (): void => {
    drag = false;
    lastPointer = null;
    if (!canvas.matches(':hover')) hover = false;
  };
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener('pointerleave', () => { if (!drag) hover = false; }, { signal });
  window.addEventListener('resize', scheduleResize, { passive: true, signal });
  onThemeChange(readColors, signal);

  const observer = new IntersectionObserver(entries => {
    visible = Boolean(entries[0]?.isIntersecting) && !document.hidden;
    if (visible) start();
    else { cancelAnimationFrame(raf); raf = 0; lastFrame = 0; }
  }, { threshold: 0.05 });
  observer.observe(host);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      visible = false;
      cancelAnimationFrame(raf);
      raf = 0;
      lastFrame = 0;
    } else {
      const rect = host.getBoundingClientRect();
      visible = rect.bottom > 0 && rect.top < window.innerHeight;
      if (visible) start();
    }
  }, { signal });

  const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(scheduleResize) : null;
  resizeObserver?.observe(host);

  resize();
  readColors();

  return () => {
    controller.abort();
    observer.disconnect();
    resizeObserver?.disconnect();
    if (raf) cancelAnimationFrame(raf);
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    raf = 0;
    resizeRaf = 0;
  };
}
