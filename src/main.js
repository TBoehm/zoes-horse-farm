// Entry point and composition root: checks, save game, language, app frame, wiring of all parts.
// No rules here: ports (store, clock, rng) are created and handed to the layers.
import './adapters/ui/styles/main.css';
import './adapters/ui/styles/ride.css';
import './adapters/ui/styles/profile.css';
import './adapters/ui/styles/courses.css';
import './adapters/ui/styles/help.css';
import './adapters/ui/styles/stable.css';
import { detectLang, getLang, setLang } from './adapters/ui/i18n.js';
import { createStore, requestPersistentStorage } from './adapters/storage/local-store.js';
import { hasWebGL } from './adapters/platform/webgl.js';
import { createInputMode, detectDevice } from './adapters/platform/input-mode.js';
import {
  gpuBudgetOverride,
  installTestHooks,
  testHooksRequested,
} from './adapters/platform/test-hooks.js';
import { systemClock } from './adapters/platform/clock.js';
import { registerSW } from 'virtual:pwa-register';
import { SAFE_SCREEN, installAppUpdate } from './adapters/platform/app-update.js';
import { installPageLifecycle } from './adapters/platform/page-lifecycle.js';
import { getTabId } from './adapters/platform/tab-id.js';
import { levelAfterContextLoss } from './adapters/view3d/quality.js';
import {
  createErrorLog,
  debugRequested,
  installErrorCapture,
} from './adapters/platform/debug-info.js';
import { registerAllStrings } from './adapters/ui/i18n/index.js';
import { createApp } from './adapters/ui/app.js';
import { createMainMenuScreen, registerMenuEntry } from './adapters/ui/menu.js';
import { createSettingsScreen } from './adapters/ui/settings-screen.js';
import {
  installRotateNotice,
  renderErrorNotice,
  renderNo3dNotice,
  showSaveNotice,
} from './adapters/ui/notices.js';
import './application/settings-schema.js';
import { createSettingsService } from './application/settings-service.js';
import { createCrashGuard } from './application/crash-guard.js';
import './adapters/ui/settings-sections.js';
import { createRideScreen } from './adapters/ui/screens/ride-screen.js';
import { registerProfile } from './adapters/ui/screens/profile/register.js';
import { registerControlsHelp } from './adapters/ui/screens/controls-help.js';
import { registerCourses } from './adapters/ui/screens/courses/register.js';
import { registerStable } from './adapters/ui/screens/stable/register.js';
import { nextStartScreen } from './application/start-flow.js';
import { syncMoveIns } from './application/stable-service.js';
import { registerAudio } from './adapters/ui/audio-wiring.js';
import { createRideOrigin } from './application/ride-origin.js';
import { createRidingUnit } from './application/riding-unit.js';
import { installRidingUnitGate } from './adapters/ui/riding-unit-gate.js';

function boot(appUpdate) {
  // `?debug`: collect errors from the very start for the debug box of the ride
  let debugService = null;
  if (debugRequested()) {
    debugService = { errorLog: createErrorLog() };
    installErrorCapture(debugService.errorLog);
  }
  const root = document.getElementById('app');
  registerAllStrings();

  const store = createStore({ env: { defaultLang: detectLang(navigator.languages) } });
  setLang(store.get('settings').lang);
  document.documentElement.lang = getLang();

  // Rule 7: without 3D only a notice is shown instead of the whole app
  if (!hasWebGL()) {
    appUpdate.onScreen(SAFE_SCREEN); // no game that could be interrupted
    renderNo3dNotice(root);
    return;
  }

  store.flush();
  // notes the move-in conditions an existing save already meets (silent, stable concept R26)
  syncMoveIns(store);
  requestPersistentStorage();

  const inputMode = createInputMode({ device: detectDevice(window), target: window });
  document.documentElement.classList.toggle('touch-mode', inputMode.touch);
  inputMode.onChange((touch) => document.documentElement.classList.toggle('touch-mode', touch));

  // The only writer of the settings section: screens and the engine call this service
  const settings = createSettingsService(store);

  // Unclean exit during the 3D picture (rule 4, e.g. the browser closed the overloaded tab): the
  // previous run counts like a lost WebGL context. Checked before the first screen so that the
  // engine starts with the corrected level; a page that is hidden or closing is never a crash.
  const crashGuard = createCrashGuard({
    store,
    settings,
    clock: systemClock,
    decide: levelAfterContextLoss,
    tabId: getTabId(),
  });
  const previousRun = crashGuard.checkPreviousRun();
  // "Automatic" selected anew: levels that crashed on this device may be tried again
  settings.onAutoSelected(() => crashGuard.clearBlockedLevels());
  installPageLifecycle(crashGuard);

  const app = createApp({ root, store, settings, inputMode, clock: systemClock });
  app.services.crashGuard = crashGuard;
  // The riding unit (needs of the ridden horse) follows the screens of the app
  app.services.ridingUnit = createRidingUnit({ store });
  installRidingUnitGate(app, app.services.ridingUnit);
  app.services.rideOrigin = createRideOrigin(); // where "Back" of the course selection leads (rule 28)
  app.on('screen', ({ name }) => app.services.rideOrigin.onScreen(name));
  app.on('screen', ({ name }) => appUpdate.onScreen(name));
  app.services.appUpdate = appUpdate; // state for the browser test hooks
  app.services.startupCrash = previousRun; // the debug box names it as the reason of the level
  if (debugService) app.services.debug = debugService;
  app.register('menu', createMainMenuScreen);
  app.register('settings', createSettingsScreen);
  // The ride use case gets its random source here (the application layer never calls Math.random)
  app.register('ride', (ctx, params) => createRideScreen(ctx, params, { rng: Math.random }));
  registerProfile(app);
  registerStable(app, { rng: Math.random });
  registerCourses(app);
  registerControlsHelp(app);
  registerAudio(app);
  registerMenuEntry({
    id: 'free',
    order: 20,
    labelKey: 'menu.free',
    onSelect: ({ app }) => app.go('ride', { mode: 'free' }),
  });
  registerMenuEntry({
    id: 'settings',
    order: 50,
    labelKey: 'menu.settings',
    onSelect: ({ app }) => app.go('settings'),
  });

  installRotateNotice({
    layer: app.layers.overlay,
    inputMode,
    onBlockedChange: (blocked) => app.emit('rotateBlocked', blocked),
  });

  if (store.shouldShowSaveNotice()) showSaveNotice(app.layers.overlay);
  store.onSaveFailed(() => {
    if (store.shouldShowSaveNotice()) showSaveNotice(app.layers.overlay);
  });

  // Read-only helpers for browser tests; only with `?testhooks` in the URL. Installed before the
  // first screen so that everything they configure is there when the screens start.
  if (testHooksRequested()) {
    installTestHooks({ app, store, inputMode });
    app.services.gpuBudgetOverrideMB = gpuBudgetOverride(); // forces a small budget in tests
  }
  app.go(nextStartScreen(store));
}

// Rule 5: always the newest version; a waiting one is switched to at the main menu. Created before
// anything that can fail, so that even a broken start gets the fixed version.
const appUpdate = installAppUpdate({ register: registerSW });

try {
  boot(appUpdate);
} catch (err) {
  // Unexpected start error: child-friendly notice instead of an empty page (purpose of rule 7)
  console.error(err);
  registerAllStrings(); // idempotent; the error may have happened before the texts were known
  renderErrorNotice(document.getElementById('app'));
  appUpdate.onScreen(SAFE_SCREEN); // the notice interrupts nothing: a fixed version may take over
}
