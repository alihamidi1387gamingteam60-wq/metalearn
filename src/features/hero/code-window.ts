import type { Cleanup } from '@/lib/events';
import { CODE_SAMPLES } from './code-samples';

const TOKEN_PATTERN = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\/.*$|\b(?:export|async|function|const|return|if|throw|new|await|true|false)\b|\b\d+\b)/g;

function tokenClass(token: string): string {
  if (token.startsWith('//')) return 'token-comment';
  if (/^["']/.test(token)) return 'token-string';
  if (/^\d/.test(token)) return 'token-number';
  return 'token-keyword';
}

function appendHighlightedLine(target: HTMLElement, line: string): void {
  TOKEN_PATTERN.lastIndex = 0;
  let lastIndex = 0;
  let match = TOKEN_PATTERN.exec(line);
  while (match !== null) {
    if (match.index > lastIndex) {
      target.append(line.slice(lastIndex, match.index));
    }
    const span = document.createElement('span');
    span.className = tokenClass(match[0]);
    span.textContent = match[0];
    target.append(span);
    lastIndex = match.index + match[0].length;
    match = TOKEN_PATTERN.exec(line);
  }
  if (lastIndex < line.length) {
    target.append(line.slice(lastIndex));
  }
}

export function initCodeWindow(): Cleanup {
  const codeText = document.getElementById('codeText');
  const panel = document.getElementById('codePanel');
  if (!codeText || !panel || CODE_SAMPLES.length === 0) return () => {};

  const controller = new AbortController();
  const { signal } = controller;

  let sampleIndex = 0;
  let charPosition = 0;
  let deleting = false;
  let typingTimer = 0;
  let pointerFrame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let panelRect: DOMRect | null = null;

  // Keep completed rows intact: typing only changes the final line. This avoids
  // rebuilding and re-highlighting the entire snippet on every keystroke.
  let paintedLines: string[] = [];
  function paintCode(value: string): void {
    if (!codeText) return;
    const lines = value.split('\n');
    let changed = 0;
    while (changed < lines.length && changed < paintedLines.length && lines[changed] === paintedLines[changed]) changed++;

    // The caret belongs to the last row, which may have changed even when its
    // text did not (for example, typing or deleting a newline).
    changed = Math.min(changed, Math.max(0, lines.length - 1), Math.max(0, paintedLines.length - 1));
    while (codeText.children.length > changed) codeText.lastElementChild?.remove();

    const fragment = document.createDocumentFragment();
    for (let index = changed; index < lines.length; index++) {
      const row = document.createElement('span');
      row.className = 'code-line';
      const lineNumber = document.createElement('span');
      lineNumber.className = 'code-line-number';
      lineNumber.setAttribute('aria-hidden', 'true');
      lineNumber.textContent = String(index + 1).padStart(2, '0');
      const lineText = document.createElement('span');
      lineText.className = 'code-line-text';
      appendHighlightedLine(lineText, lines[index]);
      if (index === lines.length - 1) {
        const caret = document.createElement('span');
        caret.className = 'code-caret';
        caret.setAttribute('aria-hidden', 'true');
        lineText.append(caret);
      }
      row.append(lineNumber, lineText);
      fragment.append(row);
    }
    codeText.append(fragment);
    paintedLines = lines;
  }

  function typeCode(): void {
    const target = CODE_SAMPLES[sampleIndex];
    if (!deleting && charPosition < target.length) {
      charPosition++;
      paintCode(target.slice(0, charPosition));
      typingTimer = window.setTimeout(typeCode, 40);
    } else if (!deleting) {
      deleting = true;
      typingTimer = window.setTimeout(typeCode, 1650);
    } else if (charPosition > 0) {
      charPosition = Math.max(0, charPosition - 2);
      paintCode(target.slice(0, charPosition));
      typingTimer = window.setTimeout(typeCode, 20);
    } else {
      deleting = false;
      sampleIndex = (sampleIndex + 1) % CODE_SAMPLES.length;
      typingTimer = window.setTimeout(typeCode, 350);
    }
  }

  function paintPointer(): void {
    pointerFrame = 0;
    if (!panelRect || !panel) return;
    const x = (pointerX - panelRect.left) / panelRect.width;
    const y = (pointerY - panelRect.top) / panelRect.height;
    panel.style.setProperty('--mouse-x', `${x * 100}%`);
    panel.style.setProperty('--mouse-y', `${y * 100}%`);
    panel.style.transform = `perspective(1100px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * -7}deg) translateZ(-34px) scale(.965)`;
  }

  // Timers and DOM updates are unnecessary while the panel or tab is hidden.
  let onScreen = true;
  const syncTyping = (): void => {
    window.clearTimeout(typingTimer);
    typingTimer = 0;
    if (onScreen && !document.hidden) typeCode();
  };
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    onScreen = entries[entries.length - 1]?.isIntersecting ?? false;
    syncTyping();
  }) : null;
  observer?.observe(panel);
  document.addEventListener('visibilitychange', syncTyping, { signal });
  typeCode();
  panel.addEventListener('pointerenter', (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    panelRect = panel.getBoundingClientRect();
    panel.classList.add('is-hovered');
  }, { signal });
  panel.addEventListener('pointermove', (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    if (!panelRect) panelRect = panel.getBoundingClientRect();
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!pointerFrame) pointerFrame = requestAnimationFrame(paintPointer);
  }, { signal });
  panel.addEventListener('pointerleave', () => {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    panelRect = null;
    panel.classList.remove('is-hovered');
    panel.style.transform = '';
    panel.style.setProperty('--mouse-x', '50%');
    panel.style.setProperty('--mouse-y', '45%');
  }, { signal });
  window.addEventListener('resize', () => {
    if (panel.matches(':hover')) panelRect = panel.getBoundingClientRect();
  }, { passive: true, signal });

  return () => {
    controller.abort();
    observer?.disconnect();
    window.clearTimeout(typingTimer);
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    typingTimer = 0;
    pointerFrame = 0;
  };
}
