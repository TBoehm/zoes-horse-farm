import { describe, expect, it, vi } from 'vitest';
import { hasWebGL } from './webgl.js';

const docWith = (getContext) => ({ createElement: () => ({ getContext }) });

describe('hasWebGL (rule 7)', () => {
  it('is false when neither webgl2 nor webgl gives a context', () => {
    const getContext = vi.fn(() => null);
    expect(hasWebGL(docWith(getContext))).toBe(false);
    expect(getContext).toHaveBeenCalledWith('webgl2');
    expect(getContext).toHaveBeenCalledWith('webgl');
  });

  it('is false when asking for a context throws', () => {
    expect(
      hasWebGL(
        docWith(() => {
          throw new Error('blocked');
        }),
      ),
    ).toBe(false);
  });

  it('is true with a context, and gives the test context back to the browser', () => {
    const loseContext = vi.fn();
    const gl = { getExtension: () => ({ loseContext }) };
    expect(hasWebGL(docWith((type) => (type === 'webgl2' ? gl : null)))).toBe(true);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('falls back to webgl when webgl2 is missing', () => {
    const gl = { getExtension: () => null };
    expect(hasWebGL(docWith((type) => (type === 'webgl' ? gl : null)))).toBe(true);
  });
});
