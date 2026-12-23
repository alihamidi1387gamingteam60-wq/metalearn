import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Toast } from '../src/components/ui/toast/ToastItem';

test('shared toast renders distinct semantic notification kinds and a dismiss control', () => {
  for (const kind of ['error', 'success', 'info'] as const) {
    const html = renderToStaticMarkup(<Toast kind={kind} message="Example" onDismiss={() => {}} />);
    assert.match(html, new RegExp(`toast--${kind}`));
    assert.match(html, new RegExp(`role="${kind === 'error' ? 'alert' : 'status'}"`));
    assert.match(html, /Example/);
    assert.match(html, /<button[^>]*type="button"/);
  }
});
