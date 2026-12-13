// Developer page for STA-033c (not shipped, not part of the product path): the lying pose of the product
// (src/adapters/view3d/horse/lying-pose.js) on the stable horse, at a time of the movement.
// URL: ?t=seconds (time in the movement), cam=side|front|top|three, coat, size=horse|pony, side=1|-1, rounds=1..3,
// rest=seconds on the breast bone, anim=1 (plays the movement).
import * as THREE from 'three';
import { createHorse } from '../src/adapters/view3d/horse/index.js';
import { createLying, lyingSeconds, stepLying } from '../src/adapters/view3d/horse/lying-pose.js';

const params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc3e6);
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 100);
scene.add(new THREE.HemisphereLight(0xdfefff, 0x8a6f4a, 1.4));
const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
sun.position.set(4, 8, 5);
scene.add(sun);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x6f9a45, roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const grid = new THREE.GridHelper(40, 40, 0x3c5a24, 0x58803a);
grid.position.y = 0.01;
scene.add(grid);

const horse = createHorse({
  coat: params.get('coat') || 'bay',
  marking: 'star',
  quality: 'medium',
  size: params.get('size') || 'horse',
  rider: false,
  tack: false,
  care: true,
  castShadow: false,
});
scene.add(horse.object);

const CAMS = {
  side: [
    [6.5, 1.0, -0.7],
    [0, 0.6, -0.7],
  ],
  front: [
    [0.5, 1.6, 6],
    [0, 0.6, -0.7],
  ],
  top: [
    [0.01, 7, -0.7],
    [0, 0, -0.7],
  ],
  three: [
    [4.5, 2.8, 3.5],
    [0, 0.6, -0.7],
  ],
  rear: [
    [-3.5, 1.8, -6],
    [0, 0.5, -0.5],
  ],
};
const [from, to] = CAMS[params.get('cam') || 'side'] ?? CAMS.side;
camera.position.set(...from);
camera.lookAt(...to);

const lying = createLying({
  side: Number(params.get('side') ?? 1),
  rounds: Number(params.get('rounds') ?? 1),
  restS: Number(params.get('rest') ?? 1),
});
const clock = Number(params.get('t') ?? 0);

/** Plays the movement from its start to `seconds` in small steps (the springs and the legs need that). */
function seek(seconds) {
  const again = createLying({
    side: Number(params.get('side') ?? 1),
    rounds: Number(params.get('rounds') ?? 1),
    restS: Number(params.get('rest') ?? 1),
  });
  Object.assign(lying, again);
  for (let t = 0; t < seconds; t += 1 / 60) {
    horse.setLying(stepLying(lying, 1 / 60));
    horse.update(1 / 60, { gait: 'halt', speed: 0, turnRate: 0, y: 0 });
  }
}

function frame() {
  renderer.render(scene, camera);
}
window.__lying = {
  seconds: lyingSeconds(lying),
  setTime: (t) => {
    seek(t);
    frame();
  },
};
seek(clock);
document.title = 'roll-trial-ready';
frame();
if (params.get('anim') === '1') {
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const f = stepLying(lying, dt);
    horse.setLying(f);
    horse.update(dt, { gait: 'halt', speed: 0, turnRate: 0, y: 0 });
    if (!f) Object.assign(lying, createLying({ side: 1, rounds: 1, restS: 1 }));
    frame();
  });
}
