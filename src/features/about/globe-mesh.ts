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

interface RotatedPoint {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  rotated: RotatedPoint;
}

interface DeformedPoint {
  projected: ProjectedPoint;
  influence: number;
}

interface WaveSource {
  direction: RotatedPoint;
  cosRadius: number;
  bandWidth: number;
}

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

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

function parseColor(value: string, fallback: RGB): RGB {
  let hex = value.trim().replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(char => char + char).join('');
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

  const pointCount = 440;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const points: GlobeNode[] = Array.from({ length: pointCount }, (_, index) => {
    const y = 1 - (2 * (index + 0.5)) / pointCount;
    const radius = Math.sqrt(1 - y * y);
    const theta = goldenAngle * index;
    return { x: Math.cos(theta) * radius, y, z: Math.sin(theta) * radius, seed: Math.random() * Math.PI * 2, jelly: 0, jellyVelocity: 0, pullX: 0, pullY: 0, pullVX: 0, pullVY: 0 };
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

  let width = 0;
  let height = 0;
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
  let pointer = { x: 0, y: 0 };

  function readColors(): void {
    const styles = getComputedStyle(root);
    dotColor = parseColor(styles.getPropertyValue('--accent'), [0, 238, 255]);
    netColor = parseColor(styles.getPropertyValue('--visual-accent'), [54, 123, 255]);
    waveColor = parseColor(styles.getPropertyValue('--crystal'), [157, 235, 255]);
  }

  function resize(): void {
    if (!canvas || !context) return;
    // The canvas is larger than its wrapper (the wrapper is the sphere alone, the canvas adds room for the glow).
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.1);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function scheduleResize(): void {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); });
  }

  function rotate(point: { x: number; y: number; z: number }, scale = 1): RotatedPoint {
    const cy = Math.cos(rotationY);
    const sy = Math.sin(rotationY);
    const cx = Math.cos(rotationX);
    const sx = Math.sin(rotationX);
    const x = point.x * scale * cy + point.z * scale * sy;
    const z1 = -point.x * scale * sy + point.z * scale * cy;
    return { x, y: point.y * scale * cx - z1 * sx, z: point.y * scale * sx + z1 * cx };
  }

  function project(point: { x: number; y: number; z: number }, scale = 1): ProjectedPoint {
    const rotated = rotate(point, scale);
    const radius = Math.min(width, height) * 0.335;
    const perspective = 3.6 / (3.6 - rotated.z);
    return { x: width / 2 + rotated.x * radius * perspective, y: height / 2 + rotated.y * radius * perspective, z: rotated.z, rotated };
  }

  function deform(point: GlobeNode, time: number, dt: number): DeformedPoint {
    const base = project(point, 1 + point.jelly);
    const dx = hover ? pointer.x - base.x : 0;
    const dy = hover ? pointer.y - base.y : 0;
    const distance = hover ? Math.hypot(dx, dy) : Number.POSITIVE_INFINITY;
    const influence = hover ? Math.exp(-Math.pow(distance / 72, 2)) : 0;
    const pulse = 0.14 + 0.1 * Math.sin(time * 10 + point.seed);
    const targetJelly = influence * pulse;
    point.jellyVelocity += ((targetJelly - point.jelly) * 48 - point.jellyVelocity * 12) * dt;
    point.jelly += point.jellyVelocity * dt;
    point.jelly = clamp(point.jelly, -0.04, 0.3);

    const pullStrength = 2.6 * influence;
    const targetX = dx * pullStrength;
    const targetY = dy * pullStrength;
    point.pullVX += ((targetX - point.pullX) * 56 - point.pullVX * 15) * dt;
    point.pullVY += ((targetY - point.pullY) * 56 - point.pullVY * 15) * dt;
    point.pullX += point.pullVX * dt;
    point.pullY += point.pullVY * dt;
    const projected = project(point, 1 + point.jelly);
    projected.x += point.pullX;
    projected.y += point.pullY;
    return { projected, influence };
  }

  function draw(now: number): void {
    raf = 0;
    if (!visible || !context || width <= 0 || height <= 0) return;
    if (lastFrame && now - lastFrame < 40) { raf = requestAnimationFrame(draw); return; }
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0.033;
    lastFrame = now;
    if (!drag) {
      rotationY += (0.085 + angularVelocityY) * dt;
      rotationX += angularVelocityX * dt;
      angularVelocityY *= Math.pow(0.9, dt * 60);
      angularVelocityX *= Math.pow(0.9, dt * 60);
    }
    const time = now * 0.001;
    context.clearRect(0, 0, width, height);
    const centerX = width / 2;
    const centerY = height / 2;
    const glow = context.createRadialGradient(centerX, centerY, 5, centerX, centerY, Math.min(width, height) * 0.49);
    glow.addColorStop(0, `rgba(${dotColor.join(',')},.11)`);
    glow.addColorStop(0.55, `rgba(${netColor.join(',')},.035)`);
    glow.addColorStop(1, `rgba(${netColor.join(',')},0)`);
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    const projectedVertices = vertices.map(vertex => deform(vertex, time, dt).projected);
    context.save();
    context.globalCompositeOperation = 'lighter';
    edges.forEach(([from, to], index) => {
      const a = projectedVertices[from];
      const b = projectedVertices[to];
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;
      const distance = hover ? Math.hypot(midX - pointer.x, midY - pointer.y) : 1000;
      const localLight = hover ? Math.exp(-Math.pow(distance / 48, 2)) : 0;
      const facing = clamp((a.z + b.z + 2) * 0.25, 0, 1);
      const color = netColor.map((channel, channelIndex) => Math.round(channel * (1 - localLight * 0.62) + dotColor[channelIndex] * localLight * 0.62));
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.strokeStyle = `rgba(${color.join(',')},${0.09 + facing * 0.19 + localLight * 0.4})`;
      context.lineWidth = 0.65 + localLight * 0.8;
      context.shadowColor = `rgba(${dotColor.join(',')},.55)`;
      context.shadowBlur = localLight > 0.25 ? 3 + localLight * 5 : 0;
      context.stroke();
      const travel = (time * 0.22 + index * 0.137) % 1;
      const glint = Math.max(0, Math.sin(time * 2 + index)) ** 12 * 0.5 + localLight * 0.8;
      if (glint > 0.08) {
        context.beginPath();
        context.arc(a.x + (b.x - a.x) * travel, a.y + (b.y - a.y) * travel, 1 + glint, 0, Math.PI * 2);
        context.fillStyle = `rgba(${waveColor.join(',')},${glint})`;
        context.fill();
      }
    });
    context.shadowBlur = 0;

    const waveSources: WaveSource[] = colorSources.map((source, index) => {
      const phase = time * 0.34 + index * 2.1;
      const dynamic = normalize([source[0] + 0.22 * Math.sin(phase), source[1] + 0.2 * Math.cos(phase * 0.83), source[2]]);
      const radius = (phase * 0.62) % 3.25;
      return { direction: rotate({ x: dynamic[0], y: dynamic[1], z: dynamic[2] }), cosRadius: Math.cos(radius), bandWidth: Math.max(0.025, Math.sin(radius) * 0.12) };
    });
    points.forEach(point => {
      const { projected: p, influence: jellyInfluence } = deform(point, time, dt);
      const front = (p.z + 1) * 0.5;
      let wave = 0;
      for (const source of waveSources) {
        const scale = 1 + point.jelly;
        const dot = clamp((p.rotated.x * source.direction.x + p.rotated.y * source.direction.y + p.rotated.z * source.direction.z) / scale, -1, 1);
        const normalizedArc = (dot - source.cosRadius) / source.bandWidth;
        wave = Math.max(wave, Math.exp(-(normalizedArc * normalizedArc)));
      }
      const distance = hover ? Math.hypot(p.x - pointer.x, p.y - pointer.y) : 1000;
      const hoverLight = hover ? Math.min(1, Math.exp(-Math.pow(distance / 32, 2)) + jellyInfluence * 0.7) : 0;
      const shimmer = Math.pow(Math.max(0, Math.sin(time * 2.4 + point.seed)), 14) * 0.6;
      const light = Math.min(1, wave * 0.92 + hoverLight * 0.95 + shimmer * 0.5);
      const mix = Math.min(0.92, light * 0.78);
      const color = dotColor.map((channel, channelIndex) => Math.round(channel * (1 - mix) + waveColor[channelIndex] * mix));
      const alpha = 0.14 + front * 0.28 + light * 0.58;
      const size = 0.75 + front * 1.05 + light * 1.5;
      context.beginPath();
      context.arc(p.x, p.y, size, 0, Math.PI * 2);
      context.fillStyle = `rgba(${color.join(',')},${alpha})`;
      context.shadowColor = `rgba(${dotColor.join(',')},${light * 0.9})`;
      context.shadowBlur = light > 0.38 ? 4 + light * 9 : 0;
      context.fill();
    });
    context.restore();

    raf = requestAnimationFrame(draw);
  }

  function start(): void {
    if (visible && !raf) raf = requestAnimationFrame(draw);
  }

  function canvasPoint(event: PointerEvent): void {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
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
