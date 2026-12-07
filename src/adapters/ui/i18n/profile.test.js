import { describe, expect, it } from 'vitest';
import profile from './profile.js';

describe('reset question (STA-022a)', () => {
  it('german text names the consequences and that the other horses move out', () => {
    const text = profile.de['reset.question'];
    expect(text).toContain('anderen Pferde ziehen aus');
    for (const word of ['Parcours', 'Sterne', 'Auszeichnungen']) expect(text).toContain(word);
  });

  it('english text names the consequences and that the other horses move out', () => {
    const text = profile.en['reset.question'];
    expect(text).toContain('other horses move out');
    for (const word of ['courses', 'stars', 'badges']) expect(text.toLowerCase()).toContain(word);
  });
});
