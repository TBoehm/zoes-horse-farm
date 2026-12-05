// Remembers, in memory only, whether the ride path was entered from the stable (rule 28), so that
// "Back" in the course selection can lead to the stable instead of the main menu.

/**
 * @returns {{
 *   leftStable(): void,
 *   onScreen(name: string|null): void,
 *   courseSelectBack(): { screen: 'stable', params: { entry: 'courseBack' } } | { screen: 'menu' },
 * }}
 */
export function createRideOrigin() {
  let fromStable = false;
  return {
    /** Called right before the stable is left through the ride choice. */
    leftStable() {
      fromStable = true;
    },
    /** The marker is cleared only when the menu or the stable is shown. */
    onScreen(name) {
      if (name === 'menu' || name === 'stable') fromStable = false;
    },
    /** Asks only; does not change the marker. */
    courseSelectBack() {
      return fromStable
        ? { screen: 'stable', params: { entry: 'courseBack' } }
        : { screen: 'menu' };
    },
  };
}
