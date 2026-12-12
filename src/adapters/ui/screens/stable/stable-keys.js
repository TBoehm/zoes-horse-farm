// Pure helper of the stable screen: the flow event a key press becomes (no DOM). The screen
// decides whether keys are heard at all (screen shown, no veil, no lost picture) and passes what
// it read from the event target.

/**
 * The flow event for a key, or `null`. `typing`: the target is a text field (arrows and Enter then
 * belong to the field); `onButton`: the target is a button (Enter then presses the button, a second
 * event would fire it twice); `repeat`: the key is held down (never acts again); `orbit`: the groom
 * selection is open, the arrows then turn the view round the horse (STA-031).
 */
export function stableKeyEvent(
  key,
  { repeat = false, typing = false, onButton = false, orbit = false } = {},
) {
  if (repeat) return null;
  if (key === 'Escape') return { type: 'back' };
  if (typing) return null;
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    const dir = key === 'ArrowLeft' ? -1 : 1;
    return { type: orbit ? 'orbit' : 'arrow', dir };
  }
  if (key === 'Enter' && !onButton) return { type: 'enter' };
  return null;
}
