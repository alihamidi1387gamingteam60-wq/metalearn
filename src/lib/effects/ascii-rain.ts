import { onThemeChange } from '@/lib/events';
import type { Cleanup } from '@/lib/events';

interface RainSettings {
  glyphSize: number;
  trail: number;
  density: number;
  speed: number;
  angle: number;
  shuffle: boolean;
  head: string;
  tail: string;
}

interface RainStream {
  x: number;
  y: number;
  speed: number;
  length: number;
  characters: string[];
  nextShuffle: number;
}

/**
 * ASCII rain on a canvas fixed behind the whole page, so it keeps falling down
 * to the last section. It draws only the viewport (never the full page height),
 * at up to 20 frames per second, and pauses while scrolling or the tab is in the background.
 * Once the opening header has been scrolled past, the canvas is marked `data-dimmed`.
 */
export function initAsciiRain(): Cleanup {
  const canvasEl = document.getElementById('asciiRain');
  const canvas = canvasEl instanceof HTMLCanvasElement ? canvasEl : null;
  const header = document.getElementById('home');
  const context = canvas?.getContext('2d', { alpha: true }) ?? null;
  if (!canvas || !context) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const glyphs = 'ｱｲｳｴｵｶｷｸ0123456789ABCDEFｸｿﾝ';
  const settings: RainSettings = { glyphSize: 22, trail: 14, density: 28, speed: 5, angle: 0, shuffle: true, head: '#9DEBFF', tail: '#367BFF' };
  const streamLength = settings.trail + 1;
  const radians = (settings.angle * Math.PI) / 180;
  const directionX = Math.sin(radians);
  const directionY = Math.cos(radians);
  const stepX = directionX * settings.glyphSize;
  const stepY = directionY * settings.glyphSize;
  const fontSpec = `${settings.glyphSize}px monospace`;

  // Precompute tail opacity curve once instead of calling Math.pow per glyph per frame.
  const tailAlphas = new Float64Array(streamLength);
  for (let index = 1; index < streamLength; index++) {
    tailAlphas[index] = Math.pow(1 - index / streamLength, 1.35) * 0.76;
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let streams: RainStream[] = [];
  let lastFrame = 0;
  let lastDraw = 0;
  let visible = !document.hidden;
  let running = false;
  let startPending = false;
  let resizeFrame = 0;
  let raf = 0;
  let idleHandle = 0;
  let startTimer = 0;
  let disposed = false;
  let suppressed = Boolean(document.querySelector('.full-screen-error'));
  let scrolling = false;
  let scrollTimer = 0;

  const randomGlyph = (): string => glyphs[Math.floor(Math.random() * glyphs.length)];

  function readPalette(): void {
    const styles = getComputedStyle(document.documentElement);
    settings.head = styles.getPropertyValue('--crystal').trim() || '#9DEBFF';
    settings.tail = styles.getPropertyValue('--visual-accent').trim() || '#367BFF';
  }

  function applyTextState(): void {
    if (!context) return;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = fontSpec;
  }

  function reset(): void {
    if (!canvas || !context) return;
    const nextWidth = document.documentElement.clientWidth;
    const nextHeight = window.innerHeight;
    const sameWidth = nextWidth === width;
    width = nextWidth;
    height = nextHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    applyTextState();
    // Only the height changed (a phone's address bar sliding away): keep the streams as they are.
    if (sameWidth && streams.length > 0) return;
    const columnCount = Math.max(8, Math.round((width / settings.glyphSize) * settings.density / 100));
    const spacing = width / columnCount;
    streams = Array.from({ length: columnCount }, (_, index) => ({
      x: index * spacing + Math.random() * spacing,
      y: Math.random() * (height + streamLength * settings.glyphSize) - streamLength * settings.glyphSize,
      speed: settings.glyphSize * (2.6 + settings.speed * 0.45) * (0.65 + Math.random() * 0.7),
      length: streamLength,
      characters: Array.from({ length: streamLength }, randomGlyph),
      nextShuffle: 0
    }));
    start();
  }

  function start(): void {
    if (disposed || running || startPending || !visible || scrolling || suppressed) return;
    startPending = true;
    const begin = (): void => {
      idleHandle = 0;
      startTimer = 0;
      startPending = false;
      if (disposed || !visible || scrolling || suppressed) return;
      running = true;
      lastFrame = 0;
      lastDraw = 0;
      raf = requestAnimationFrame(draw);
    };
    const scheduleIdle: Window['requestIdleCallback'] | undefined = window.requestIdleCallback;
    if (scheduleIdle) {
      idleHandle = scheduleIdle.call(window, begin, { timeout: 450 });
    } else {
      startTimer = window.setTimeout(begin, 120);
    }
  }

  function draw(now: number): void {
    raf = 0;
    if (disposed || !visible || scrolling || suppressed || !context) {
      running = false;
      return;
    }
    if (now - lastDraw < 50) {
      raf = requestAnimationFrame(draw);
      return;
    }
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.06) : 0.033;
    lastFrame = now;
    lastDraw = now;
    const glyphSize = settings.glyphSize;
    const trailPx = settings.trail * glyphSize;
    const minBound = -glyphSize;
    const maxX = width + glyphSize;
    const maxY = height + glyphSize;

    context.clearRect(0, 0, width, height);

    // Pass 1: advance streams and draw all unblurred tail glyphs with a single fillStyle/shadowBlur state.
    context.fillStyle = settings.tail;
    context.shadowBlur = 0;
    for (let s = 0; s < streams.length; s++) {
      const stream = streams[s];
      stream.x += directionX * stream.speed * delta;
      stream.y += directionY * stream.speed * delta;
      if (settings.shuffle && now >= stream.nextShuffle) {
        const changes = Math.max(1, Math.round(stream.length * 0.18));
        for (let index = 0; index < changes; index++) {
          stream.characters[Math.floor(Math.random() * stream.length)] = randomGlyph();
        }
        stream.nextShuffle = now + 90 + Math.random() * 180;
      }
      for (let index = stream.length - 1; index >= 1; index--) {
        const x = stream.x - stepX * index;
        const y = stream.y - stepY * index;
        if (x < minBound || x > maxX || y < minBound || y > maxY) continue;
        context.globalAlpha = tailAlphas[index];
        context.fillText(stream.characters[index], x, y);
      }
    }

    // Pass 2: draw all glowing head glyphs in one batched shadow state, then recycle exited streams.
    context.globalAlpha = 0.98;
    context.fillStyle = settings.head;
    context.shadowColor = settings.head;
    context.shadowBlur = 0;
    for (let s = 0; s < streams.length; s++) {
      const stream = streams[s];
      if (stream.x >= minBound && stream.x <= maxX && stream.y >= minBound && stream.y <= maxY) {
        context.fillText(stream.characters[0], stream.x, stream.y);
      }
      // A stream starts again as soon as its tail has left, a little above the top: the rain never thins out.
      if (stream.y - trailPx * directionY > maxY || stream.x < -trailPx || stream.x > width + trailPx) {
        stream.x = Math.random() * width;
        stream.y = -Math.random() * height * 0.3 - glyphSize;
        stream.speed = glyphSize * (2.6 + settings.speed * 0.45) * (0.65 + Math.random() * 0.7);
      }
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
    raf = requestAnimationFrame(draw);
  }

  const scheduleReset = (): void => {
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; reset(); });
  };
  window.addEventListener('resize', scheduleReset, { passive: true, signal });
  // Leave the most recent frame in place while the browser is busy scrolling.
  window.addEventListener('scroll', () => {
    scrolling = true;
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => { scrolling = false; start(); }, 180);
  }, { passive: true, signal });

  // Dimmed once the header has left all but the top third of the window (the sections' text takes over).
  const headerObserver = header
    ? new IntersectionObserver(entries => {
      canvas.dataset.dimmed = String(!entries[entries.length - 1]?.isIntersecting);
    }, { rootMargin: '-33% 0px 0px 0px' })
    : null;
  if (header && headerObserver) headerObserver.observe(header);

  document.addEventListener('visibilitychange', () => {
    visible = !document.hidden;
    if (visible) start();
    else {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  }, { signal });
  document.addEventListener('error-screen-change', event => {
    suppressed = (event as CustomEvent<boolean>).detail;
    if (suppressed) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else start();
  }, { signal });
  onThemeChange(readPalette, signal);

  readPalette();
  reset();

  return () => {
    disposed = true;
    visible = false;
    running = false;
    controller.abort();
    headerObserver?.disconnect();
    if (raf) cancelAnimationFrame(raf);
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    const cancelIdle: Window['cancelIdleCallback'] | undefined = window.cancelIdleCallback;
    if (idleHandle && cancelIdle) cancelIdle.call(window, idleHandle);
    if (startTimer) window.clearTimeout(startTimer);
    window.clearTimeout(scrollTimer);
    raf = 0;
    resizeFrame = 0;
    idleHandle = 0;
    startTimer = 0;
  };
}
