// The tips of the stable: fixed file (STA-016a) with an empty content, filled by STA-023. The
// screen asks it whether the tips were seen (fact of the flow), gives it the kept place of the
// "?" button (`mountButton`), the place for the view of the tips (`open` in the view `help`) and
// passes the effect `markHelpSeen`; `close()` ends the view `help` (the screen clears the place).
// Empty content: no "?" button, the tips count as seen, `markHelpSeen` does nothing; the view
// `help` is not reachable then.

/** @param {object} _deps flow, app, t, h, settings */
export function createStableHelp(_deps) {
  return {
    helpSeen: () => true,
    mountButton(_slot) {},
    open(_slot) {},
    close() {},
    markHelpSeen() {},
    dispose() {},
  };
}
