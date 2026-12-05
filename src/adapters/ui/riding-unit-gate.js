// Tells the riding unit which screen is shown: the unit begins on the riding screen and ends in the
// main menu or the stable (the rules live in application/riding-unit.js). Same pattern as the
// music gate: one listener on the app's `screen` event.

/**
 * @param {{ on(event: string, fn: (payload: { name: string|null }) => void): () => void }} app
 * @param {{ onScreen(name: string|null): void }} ridingUnit
 * @returns {() => void} removes the listener
 */
export function installRidingUnitGate(app, ridingUnit) {
  return app.on('screen', ({ name }) => ridingUnit.onScreen(name));
}
