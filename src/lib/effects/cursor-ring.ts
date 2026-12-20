import { onThemeChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

type RGB = readonly [number, number, number];

interface JellyBlob {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  stiffness: number;
  slip: number;
}

interface FieldPoint {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: number;
}

export function initCursorRing(): Cleanup {
  const canvasEl = document.getElementById('cursorField');
  const canvas = canvasEl instanceof HTMLCanvasElement ? canvasEl : null;
  const context = canvas?.getContext('2d', { alpha: true }) ?? null;
  if (!canvas || !context) return () => {};

  const root = document.documentElement;
  const controller = new AbortController();
  const { signal } = controller;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RING_RADIUS = 10; // the ring is a 20px circle; the trail is the main effect

  let width = 0;
  let height = 0;
  let dpr = 1;
  let points: FieldPoint[] = [];
  let palette: RGB[] = [];
  let pointerActive = false;
  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight / 2;
  let ringX = pointerX;
  let ringY = pointerY;
  let lastFrame = 0;
  let lastDraw = 0;
  let raf = 0;

  // Jelly trail: a chain of blobs behind the ring, each pulled towards the one
  // in front of it by a spring with little friction. The trail lags like slime,
  // slides straight through the ring when the pointer stops and wobbles back.
  // The blobs nearest the ring are the bounciest; further back they get lazier.
  const JELLY_BLOBS = 24;
  const JELLY_MAX_GAP = 11; // px a blob may fall behind its leader, so the trail never tears
  const jelly: JellyBlob[] = Array.from({ length: JELLY_BLOBS }, (_, index) => {
    const along = (index + 1) / JELLY_BLOBS; // 0 = at the ring, 1 = tail tip
    const lazy = Math.min(1, index / 4); // 0 = bouncy, 1 = thick
    return {
      x: ringX,
      y: ringY,
      vx: 0,
      vy: 0,
      scale: 1 - 0.92 * Math.pow(along, 0.8), // blob radius as a share of the ring radius
      stiffness: 0.085 + 0.165 * lazy, // pull towards the leader, per 60fps frame
      slip: 0.82 - 0.24 * lazy // share of its speed a blob keeps each frame
    };
  });

  function moveJelly(dt: number): void {
    if (reducedMotion) {
      for (const blob of jelly) {
        blob.x = ringX;
        blob.y = ringY;
        blob.vx = 0;
        blob.vy = 0;
      }
      return;
    }
    // Springs are tuned per 60fps frame; split longer frames so they behave the same.
    const steps = Math.max(1, Math.ceil(dt));
    const step = dt / steps;
    for (let count = 0; count < steps; count++) {
      let leadX = ringX;
      let leadY = ringY;
      for (const blob of jelly) {
        const keep = Math.pow(blob.slip, step);
        blob.vx = (blob.vx + (leadX - blob.x) * blob.stiffness * step) * keep;
        blob.vy = (blob.vy + (leadY - blob.y) * blob.stiffness * step) * keep;
        blob.x += blob.vx * step;
        blob.y += blob.vy * step;
        // Keep the body in one piece however fast the pointer moves.
        const gap = Math.hypot(blob.x - leadX, blob.y - leadY);
        if (gap > JELLY_MAX_GAP) {
          blob.x = leadX + ((blob.x - leadX) / gap) * JELLY_MAX_GAP;
          blob.y = leadY + ((blob.y - leadY) / gap) * JELLY_MAX_GAP;
        }
        leadX = blob.x;
        leadY = blob.y;
      }
    }
  }

  /** Outlines the ring and every blob, bridged into one gooey shape, as a single path. */
  function traceJelly(radius: number, inset: number): void {
    if (!context) return;
    const fullCircle = Math.PI * 2;
    let fromX = ringX;
    let fromY = ringY;
    let fromRadius = Math.max(0.5, radius - inset);
    context.beginPath();
    context.arc(fromX, fromY, fromRadius, 0, fullCircle);
    for (const blob of jelly) {
      const blobRadius = Math.max(0.5, radius * blob.scale - inset);
      const dx = blob.x - fromX;
      const dy = blob.y - fromY;
      const distance = Math.hypot(dx, dy);
      if (distance > 0.5) {
        // Bridge between neighbours, wound the same way as the arcs so the fill never cancels out.
        const nx = -dy / distance;
        const ny = dx / distance;
        context.moveTo(fromX + nx * fromRadius, fromY + ny * fromRadius);
        context.lineTo(fromX - nx * fromRadius, fromY - ny * fromRadius);
        context.lineTo(blob.x - nx * blobRadius, blob.y - ny * blobRadius);
        context.lineTo(blob.x + nx * blobRadius, blob.y + ny * blobRadius);
        context.closePath();
      }
      context.moveTo(blob.x + blobRadius, blob.y);
      context.arc(blob.x, blob.y, blobRadius, 0, fullCircle);
      fromX = blob.x;
      fromY = blob.y;
      fromRadius = blobRadius;
    }
  }

  function drawJelly(radius: number, head: RGB, tail: RGB): void {
    if (!context) return;
    const tip = jelly[jelly.length - 1];
    let reach = 0;
    for (const blob of jelly) {
      const distance = Math.hypot(blob.x - ringX, blob.y - ringY);
      if (distance > reach) reach = distance;
    }
    // Fades in as the trail stretches out of the ring; at rest only the plain ring is left.
    const stretch = Math.min(1, Math.max(0, (reach - 2) / 14));
    const strength = stretch * stretch * (3 - 2 * stretch) * (pointerActive ? 1 : 0.55);
    if (strength < 0.01) return;
    const rgba = (color: RGB, alpha: number): string => `rgba(${color[0]},${color[1]},${color[2]},${alpha * strength})`;
    const rim = 1;

    context.save();
    // A glowing rim: fill the whole shape, then cut out everything but its edge.
    traceJelly(radius, 0);
    context.fillStyle = rgba(head, 0.5);
    context.shadowColor = rgba(head, 0.65);
    context.shadowBlur = 9;
    context.fill();
    context.shadowBlur = 0;
    context.globalCompositeOperation = 'destination-out';
    traceJelly(radius, rim);
    context.fillStyle = '#000';
    context.fill();

    // The translucent body, tinted from the ring towards the tail tip.
    context.globalCompositeOperation = 'lighter';
    const body = context.createLinearGradient(ringX, ringY, tip.x, tip.y);
    body.addColorStop(0, rgba(head, 0.22));
    body.addColorStop(1, rgba(tail, 0.2));
    context.fillStyle = Math.hypot(tip.x - ringX, tip.y - ringY) > 1 ? body : rgba(head, 0.22);
    context.fill();

    // A soft inner sheen so it reads as jelly rather than a flat shape.
    traceJelly(radius, radius * 0.38);
    context.fillStyle = rgba(head, 0.12);
    context.fill();
    context.restore();
  }

  function toRGB(value: string): RGB {
    let hex = value.trim().replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(character => character + character).join('');
    const parsed = Number.parseInt(hex.slice(0, 6), 16);
    return Number.isFinite(parsed) ? [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255] : [135, 197, 181];
  }

  function readPalette(): void {
    const styles = getComputedStyle(root);
    palette = ['--visual-accent', '--accent', '--crystal'].map(name => toRGB(styles.getPropertyValue(name)));
  }

  function resize(): void {
    if (!canvas || !context) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(150, Math.max(55, Math.round((width * height) / 10000)));
    points = Array.from({ length: count }, (_, index) => {
      const x = Math.random() * width;
      const y = Math.random() * height;
      return { x, y, homeX: x, homeY: y, vx: 0, vy: 0, size: 0.65 + Math.random() * 1.15, phase: Math.random() * Math.PI * 2, color: index % 3 };
    });
  }

  function scheduleDraw(): void {
    if (!raf && !document.hidden && (!reducedMotion || pointerActive)) raf = requestAnimationFrame(draw);
  }

  function draw(now: number): void {
    raf = 0;
    if (document.hidden || !context) return;
    if (now - lastDraw < 32) {
      raf = requestAnimationFrame(draw);
      return;
    }
    lastDraw = now;
    const dt = lastFrame ? Math.min(2, (now - lastFrame) / 16.667) : 1;
    lastFrame = now;
    const seconds = now * 0.001;
    if (!pointerActive) {
      pointerX = width * (0.5 + 0.24 * Math.sin(seconds * 0.23) + 0.06 * Math.sin(seconds * 0.47));
      pointerY = height * (0.5 + 0.24 * Math.cos(seconds * 0.19) + 0.06 * Math.cos(seconds * 0.39));
    }
    const ease = reducedMotion ? 1 : Math.min(0.2 * dt, 1);
    ringX += (pointerX - ringX) * ease;
    ringY += (pointerY - ringY) * ease;
    context.clearRect(0, 0, width, height);

    const accent = palette[1] ?? [135, 197, 181];
    const radius = RING_RADIUS;
    moveJelly(dt);
    drawJelly(radius, accent, palette[0] ?? accent); // first: its rim is cut out of an empty canvas
    context.save();
    context.globalCompositeOperation = 'lighter';
    // Soft glow hugging the ring line; its width follows the ring size.
    const spread = Math.min(26, radius * 1.2);
    const glow = context.createRadialGradient(ringX, ringY, Math.max(0, radius - spread), ringX, ringY, radius + spread);
    glow.addColorStop(0, `rgba(${accent[0]},${accent[1]},${accent[2]},0)`);
    glow.addColorStop(0.42, `rgba(${accent[0]},${accent[1]},${accent[2]},${pointerActive ? '.025' : '.012'})`);
    glow.addColorStop(0.62, `rgba(${accent[0]},${accent[1]},${accent[2]},${pointerActive ? '.16' : '.075'})`);
    glow.addColorStop(0.78, `rgba(${accent[0]},${accent[1]},${accent[2]},${pointerActive ? '.075' : '.035'})`);
    glow.addColorStop(1, `rgba(${accent[0]},${accent[1]},${accent[2]},0)`);
    context.fillStyle = glow;
    context.fillRect(ringX - radius - spread - 2, ringY - radius - spread - 2, (radius + spread + 2) * 2, (radius + spread + 2) * 2);
    context.beginPath();
    context.arc(ringX, ringY, radius, 0, Math.PI * 2);
    context.strokeStyle = `rgba(${accent[0]},${accent[1]},${accent[2]},${pointerActive ? '.23' : '.10'})`;
    context.lineWidth = 1;
    context.shadowColor = `rgba(${accent[0]},${accent[1]},${accent[2]},.62)`;
    context.shadowBlur = pointerActive ? 19 : 10;
    context.stroke();
    context.restore();

    for (const point of points) {
      const dx = point.x - ringX;
      const dy = point.y - ringY;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const influence = Math.max(0, 1 - distance / (radius * 1.65));
      const impulse = influence * influence * (pointerActive ? 1.05 : 0.32) * dt;
      point.vx += (dx / distance) * impulse;
      point.vy += (dy / distance) * impulse;
      point.vx += (point.homeX - point.x) * 0.009 * dt;
      point.vy += (point.homeY - point.y) * 0.009 * dt;
      const damping = Math.pow(0.91, dt);
      point.vx *= damping;
      point.vy *= damping;
      point.x += point.vx * dt;
      point.y += point.vy * dt;
      const band = Math.exp(-Math.pow((distance - radius) / 31, 2));
      const light = Math.min(1, Math.max(band, influence * 0.42));
      const base = palette[point.color] ?? accent;
      const blend = 0.78 * light;
      const r = Math.round(base[0] * (1 - blend) + accent[0] * blend);
      const g = Math.round(base[1] * (1 - blend) + accent[1] * blend);
      const b = Math.round(base[2] * (1 - blend) + accent[2] * blend);
      const angle = Math.atan2(dy, dx) + Math.PI + Math.sin(seconds * 1.4 + point.phase) * 0.18;
      context.beginPath();
      context.ellipse(point.x, point.y, point.size * (2.2 + light * 1.5), point.size * 0.72, angle, 0, Math.PI * 2);
      context.fillStyle = `rgba(${r},${g},${b},${0.16 + light * 0.75})`;
      context.shadowColor = `rgba(${accent[0]},${accent[1]},${accent[2]},.8)`;
      context.shadowBlur = light > 0.35 ? 3 + light * 7 : 0;
      context.fill();
    }
    context.shadowBlur = 0;
    if (!reducedMotion) scheduleDraw();
  }

  window.addEventListener('pointermove', (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerActive = true;
    if (reducedMotion) scheduleDraw();
  }, { passive: true, signal });
  window.addEventListener('pointerout', (event: PointerEvent) => {
    if (!event.relatedTarget) pointerActive = false;
  }, { signal });
  window.addEventListener('blur', () => { pointerActive = false; }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      scheduleDraw();
    }
  }, { signal });
  window.addEventListener('resize', resize, { passive: true, signal });
  onThemeChange(readPalette, signal);

  resize();
  readPalette();
  scheduleDraw();

  return () => {
    controller.abort();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
}
