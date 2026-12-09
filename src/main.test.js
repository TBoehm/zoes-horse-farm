// @vitest-environment jsdom
// The composition root without WebGL (rule 7): jsdom has no canvas context, so the real start
// shows only the notice and builds no app.
import { describe, expect, it, vi } from 'vitest';

describe('start without WebGL (rule 7)', () => {
  it('shows only the "no 3D" notice and no menu', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    HTMLCanvasElement.prototype.getContext = () => null; // no WebGL, no "not implemented" noise
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await import('./main.js');
    const root = document.getElementById('app');
    expect(root.querySelector('[data-notice="no3d"]')).not.toBeNull();
    expect(root.querySelector('[data-notice="error"]')).toBeNull();
    expect(root.querySelector('[data-screen]')).toBeNull();
    expect(root.children).toHaveLength(1);
  });
});
