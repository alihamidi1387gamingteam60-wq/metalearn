export function initCursorRing() {
  const canvas = document.getElementById('cursorField');
  const context = canvas?.getContext('2d', { alpha: true });
  if (!canvas || !context) return;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RING_RADIUS = 10; // the ring is a 20px circle; the trail is the main effect
  let width = 0, height = 0, dpr = 1, points = [], palette = [];
  let pointerActive = false;
  let pointerX = window.innerWidth / 2, pointerY = window.innerHeight / 2;
  let ringX = pointerX, ringY = pointerY, lastFrame = 0, lastDraw = 0, raf = 0;

  // Jelly trail: a chain of blobs behind the ring, each pulled towards the one
  // in front of it by a spring with little friction. The trail lags like slime,
  // slides straight through the ring when the pointer stops and wobbles back.
  // The blobs nearest the ring are the bounciest; further back they get lazier.
  const JELLY_BLOBS = 24;
  const JELLY_MAX_GAP = 11; // px a blob may fall behind its leader, so the trail never tears
  const jelly = Array.from({ length: JELLY_BLOBS }, (_, index) => {
    const along = (index + 1) / JELLY_BLOBS; // 0 = at the ring, 1 = tail tip
    const lazy = Math.min(1, index / 4); // 0 = bouncy, 1 = thick
    return {
      x: ringX, y: ringY, vx: 0, vy: 0,
      scale: 1 - .92 * Math.pow(along, .8), // blob radius as a share of the ring radius
      stiffness: .085 + .165 * lazy, // pull towards the leader, per 60fps frame
      slip: .82 - .24 * lazy // share of its speed a blob keeps each frame
    };
  });

  function moveJelly(dt) {
    if (reducedMotion) {
      for (const blob of jelly) { blob.x = ringX; blob.y = ringY; blob.vx = blob.vy = 0; }
      return;
    }
    // Springs are tuned per 60fps frame; split longer frames so they behave the same.
    const steps = Math.max(1, Math.ceil(dt)), step = dt / steps;
    for (let count = 0; count < steps; count++) {
      let leadX = ringX, leadY = ringY;
      for (const blob of jelly) {
        const keep = Math.pow(blob.slip, step);
        blob.vx = (blob.vx + (leadX - blob.x) * blob.stiffness * step) * keep;
        blob.vy = (blob.vy + (leadY - blob.y) * blob.stiffness * step) * keep;
        blob.x += blob.vx * step;
        blob.y += blob.vy * step;
        // Keep the body in one piece however fast the pointer moves.
        const gap = Math.hypot(blob.x - leadX, blob.y - leadY);
        if (gap > JELLY_MAX_GAP) {
          blob.x = leadX + (blob.x - leadX) / gap * JELLY_MAX_GAP;
          blob.y = leadY + (blob.y - leadY) / gap * JELLY_MAX_GAP;
        }
        leadX = blob.x; leadY = blob.y;
      }
    }
  }

  /** Outlines the ring and every blob, bridged into one gooey shape, as a single path. */
  function traceJelly(radius, inset) {
    const fullCircle = Math.PI * 2;
    let fromX = ringX, fromY = ringY, fromRadius = Math.max(.5, radius - inset);
    context.beginPath();
    context.arc(fromX, fromY, fromRadius, 0, fullCircle);
    for (const blob of jelly) {
      const blobRadius = Math.max(.5, radius * blob.scale - inset);
      const dx = blob.x - fromX, dy = blob.y - fromY, distance = Math.hypot(dx, dy);
      if (distance > .5) {
        // Bridge between neighbours, wound the same way as the arcs so the fill never cancels out.
        const nx = -dy / distance, ny = dx / distance;
        context.moveTo(fromX + nx * fromRadius, fromY + ny * fromRadius);
        context.lineTo(fromX - nx * fromRadius, fromY - ny * fromRadius);
        context.lineTo(blob.x - nx * blobRadius, blob.y - ny * blobRadius);
        context.lineTo(blob.x + nx * blobRadius, blob.y + ny * blobRadius);
        context.closePath();
      }
      context.moveTo(blob.x + blobRadius, blob.y);
      context.arc(blob.x, blob.y, blobRadius, 0, fullCircle);
      fromX = blob.x; fromY = blob.y; fromRadius = blobRadius;
    }
  }

  function drawJelly(radius, head, tail) {
    const tip = jelly[jelly.length - 1];
    const reach = jelly.reduce((furthest, blob) => Math.max(furthest, Math.hypot(blob.x - ringX, blob.y - ringY)), 0);
    // Fades in as the trail stretches out of the ring; at rest only the plain ring is left.
    const stretch = Math.min(1, Math.max(0, (reach - 2) / 14));
    const strength = stretch * stretch * (3 - 2 * stretch) * (pointerActive ? 1 : .55);
    if (strength < .01) return;
    const rgba = (color, alpha) => `rgba(${color.join(',')},${alpha * strength})`;
    const rim = 1;

    context.save();
    // A glowing rim: fill the whole shape, then cut out everything but its edge.
    traceJelly(radius, 0);
    context.fillStyle = rgba(head, .5);
    context.shadowColor = rgba(head, .65);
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
    body.addColorStop(0, rgba(head, .22));
    body.addColorStop(1, rgba(tail, .2));
    context.fillStyle = Math.hypot(tip.x - ringX, tip.y - ringY) > 1 ? body : rgba(head, .22);
    context.fill();

    // A soft inner sheen so it reads as jelly rather than a flat shape.
    traceJelly(radius, radius * .38);
    context.fillStyle = rgba(head, .12);
    context.fill();
    context.restore();
  }

  function toRGB(value) {
    let hex = value.trim().replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(character => character + character).join('');
    const number = parseInt(hex.slice(0, 6), 16);
    return Number.isFinite(number) ? [(number >> 16) & 255, (number >> 8) & 255, number & 255] : [135, 197, 181];
  }
  function readPalette() {
    const styles = getComputedStyle(root);
    palette = ['--visual-accent', '--accent', '--crystal'].map(name => toRGB(styles.getPropertyValue(name)));
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(150, Math.max(55, Math.round(width * height / 10000)));
    points = Array.from({ length: count }, (_, index) => {
      const x = Math.random() * width, y = Math.random() * height;
      return { x, y, homeX: x, homeY: y, vx: 0, vy: 0, size: .65 + Math.random() * 1.15, phase: Math.random() * Math.PI * 2, color: index % 3 };
    });
  }
  function scheduleDraw() {
    if (!raf && !document.hidden && (!reducedMotion || pointerActive)) raf = requestAnimationFrame(draw);
  }
  function draw(now) {
    raf = 0;
    if (document.hidden) return;
    if (now - lastDraw < 32) { raf = requestAnimationFrame(draw); return; }
    lastDraw = now;
    const dt = lastFrame ? Math.min(2, (now - lastFrame) / 16.667) : 1;
    lastFrame = now;
    const seconds = now * .001;
    if (!pointerActive) {
      pointerX = width * (.5 + .24 * Math.sin(seconds * .23) + .06 * Math.sin(seconds * .47));
      pointerY = height * (.5 + .24 * Math.cos(seconds * .19) + .06 * Math.cos(seconds * .39));
    }
    const ease = reducedMotion ? 1 : Math.min(.2 * dt, 1);
    ringX += (pointerX - ringX) * ease;
    ringY += (pointerY - ringY) * ease;
    context.clearRect(0, 0, width, height);

    const accent = palette[1] || [135, 197, 181];
    const radius = RING_RADIUS;
    moveJelly(dt);
    drawJelly(radius, accent, palette[0] || accent); // first: its rim is cut out of an empty canvas
    context.save();
    context.globalCompositeOperation = 'lighter';
    // Soft glow hugging the ring line; its width follows the ring size.
    const spread = Math.min(26, radius * 1.2);
    const glow = context.createRadialGradient(ringX, ringY, Math.max(0, radius - spread), ringX, ringY, radius + spread);
    glow.addColorStop(0, `rgba(${accent.join(',')},0)`);
    glow.addColorStop(.42, `rgba(${accent.join(',')},${pointerActive ? '.025' : '.012'})`);
    glow.addColorStop(.62, `rgba(${accent.join(',')},${pointerActive ? '.16' : '.075'})`);
    glow.addColorStop(.78, `rgba(${accent.join(',')},${pointerActive ? '.075' : '.035'})`);
    glow.addColorStop(1, `rgba(${accent.join(',')},0)`);
    context.fillStyle = glow;
    context.fillRect(ringX - radius - spread - 2, ringY - radius - spread - 2, (radius + spread + 2) * 2, (radius + spread + 2) * 2);
    context.beginPath();
    context.arc(ringX, ringY, radius, 0, Math.PI * 2);
    context.strokeStyle = `rgba(${accent.join(',')},${pointerActive ? '.23' : '.10'})`;
    context.lineWidth = 1;
    context.shadowColor = `rgba(${accent.join(',')},.62)`;
    context.shadowBlur = pointerActive ? 19 : 10;
    context.stroke();
    context.restore();

    for (const point of points) {
      const dx = point.x - ringX, dy = point.y - ringY;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const influence = Math.max(0, 1 - distance / (radius * 1.65));
      const impulse = influence * influence * (pointerActive ? 1.05 : .32) * dt;
      point.vx += dx / distance * impulse;
      point.vy += dy / distance * impulse;
      point.vx += (point.homeX - point.x) * .009 * dt;
      point.vy += (point.homeY - point.y) * .009 * dt;
      const damping = Math.pow(.91, dt);
      point.vx *= damping; point.vy *= damping;
      point.x += point.vx * dt; point.y += point.vy * dt;
      const band = Math.exp(-Math.pow((distance - radius) / 31, 2));
      const light = Math.min(1, Math.max(band, influence * .42));
      const base = palette[point.color] || accent;
      const blend = .78 * light;
      const color = base.map((channel, index) => Math.round(channel * (1 - blend) + accent[index] * blend));
      const angle = Math.atan2(dy, dx) + Math.PI + Math.sin(seconds * 1.4 + point.phase) * .18;
      context.beginPath();
      context.ellipse(point.x, point.y, point.size * (2.2 + light * 1.5), point.size * .72, angle, 0, Math.PI * 2);
      context.fillStyle = `rgba(${color.join(',')},${.16 + light * .75})`;
      context.shadowColor = `rgba(${accent.join(',')},.8)`;
      context.shadowBlur = light > .35 ? 3 + light * 7 : 0;
      context.fill();
    }
    context.shadowBlur = 0;
    if (!reducedMotion) scheduleDraw();
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerActive = true;
    if (reducedMotion) scheduleDraw();
  }, { passive: true });
  window.addEventListener('pointerout', event => { if (!event.relatedTarget) pointerActive = false; });
  window.addEventListener('blur', () => { pointerActive = false; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else scheduleDraw();
  });
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('portfolio:themechange', readPalette);
  resize();
  readPalette();
  scheduleDraw();
}
