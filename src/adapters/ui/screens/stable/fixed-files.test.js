import { describe, expect, it, vi } from 'vitest';
import { createStableHelp } from './stable-help.js';

const slot = { el: {}, add: vi.fn(), clear: vi.fn() };

describe('stable help (empty content)', () => {
  it('counts the tips as seen and has no "?" button', () => {
    const help = createStableHelp({});
    expect(help.helpSeen()).toBe(true);
    help.mountButton(slot);
    help.open(slot);
    help.close();
    help.markHelpSeen();
    help.dispose();
    expect(slot.add).not.toHaveBeenCalled();
    expect(help.helpSeen()).toBe(true);
  });
});
