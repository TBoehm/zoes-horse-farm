// Music and ambience per screen (rules 34, 35, 51), with an optional start delay for the melody:
// the results screen waits a moment so that the melody does not clash with the finish signal.
// A screen that asks for an ambience never plays the menu melody, even if it also asks for music.

/**
 * @param {(wanted: boolean) => void} setWanted switches the menu melody on or off
 * @param {(kind: string | null) => void} [setAmbience] sets the wanted ambience (`null` = none)
 * @returns {{ onScreen(screen: { music?: boolean, musicDelayMs?: number, ambience?: string | null }): void }}
 */
export function createMusicGate(setWanted, setAmbience = () => {}) {
  let timer = null;
  let wanted = false;
  const apply = (value) => {
    wanted = value;
    setWanted(value);
  };
  return {
    onScreen({ music, musicDelayMs = 0, ambience }) {
      clearTimeout(timer);
      timer = null;
      const kind = typeof ambience === 'string' && ambience !== '' ? ambience : null;
      const melody = Boolean(music) && !kind;
      if (!melody) apply(false);
      setAmbience(kind);
      if (!melody) return;
      if (musicDelayMs > 0 && !wanted) {
        timer = setTimeout(() => {
          timer = null;
          apply(true);
        }, musicDelayMs);
      } else {
        apply(true);
      }
    },
  };
}
