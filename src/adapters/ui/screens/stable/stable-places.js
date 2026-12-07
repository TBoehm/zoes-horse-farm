// Which fixed file fills which place of the HUD (STA-016a): the editor and the ride choice in
// their places, the tips in the place for the view `help`, and the kept place of the "?" button
// handed to `stable-help.js` once. The screen calls `show(view)` after every state of the flow.

const EDITOR = 'editor';
const RIDE_CHOICE = 'rideChoice';
const HELP = 'help';
const FILLED_VIEWS = [EDITOR, RIDE_CHOICE, HELP];

/**
 * @param {{ slots: object, files: object }} parts `slots` = the button slots of the HUD (help, strip,
 *   editor, tips), `files` = { editor, rideChoice, help }
 */
export function createPlaces({ slots, files }) {
  let shown = null;
  files.help.mountButton(slots.help);

  const open = (view) => {
    if (view === EDITOR) files.editor.open(slots.editor);
    else if (view === RIDE_CHOICE) files.rideChoice.open(slots.strip);
    else if (view === HELP) files.help.open(slots.tips);
  };
  const close = (view) => {
    if (view === EDITOR) files.editor.close();
    else if (view === RIDE_CHOICE) files.rideChoice.close();
    else if (view === HELP) {
      files.help.close();
      slots.tips.clear();
    }
  };

  return {
    /** The view whose file is open right now, or null. */
    get shown() {
      return shown;
    },
    /** Opens the file of `view` (and closes the one of the view left); other views fill nothing. */
    show(view) {
      const want = FILLED_VIEWS.includes(view) ? view : null;
      if (want === shown) return;
      if (shown !== null) close(shown);
      shown = want;
      if (want !== null) open(want);
    },
    /** Opens the file of the current view anew (the language changed). */
    reopen() {
      if (shown === null) return;
      close(shown);
      open(shown);
    },
  };
}
