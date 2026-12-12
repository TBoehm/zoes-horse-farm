// Developer trial for STA-033a (not shipped, not part of the product path): can the procedural horse lie
// down, roll onto its back and get up again? The pose is made of the bones of the care horse only
// (`horse.bones`), set after `horse.update`, nothing of the product code is changed.
// URL: ?t=0..1 (phase of the whole movement), cam=side|front|top|three, coat, size=horse|pony,
// pose={"drop":0.5,...} (a pose by hand, instead of t), anim=1 (plays the movement).
import * as THREE from 'three';
import { createHorse } from '../src/adapters/view3d/horse/index.js';
import { ROLL_KEYS, ROLL_SECONDS, rollPose } from './roll-trial-pose.js';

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

const view = params.get('cam') || 'side';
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
};
const [from, to] = CAMS[view] ?? CAMS.side;
camera.position.set(...from);
camera.lookAt(...to);

const hand = params.get('pose') ? JSON.parse(params.get('pose')) : null;
let clock = Number(params.get('t') ?? 0) * ROLL_SECONDS;
const play = params.get('anim') === '1';

/** Puts the bones of the pose on the horse, and the whole body on the ground. */
function apply(pose) {
  const B = horse.bones;
  const set = (name, rx = 0, ry = 0, rz = 0) => {
    if (B[name]) B[name].rotation.set(rx, ry, rz);
  };
  set('root', pose.pitch, 0, pose.roll);
  B.root.position.y = 1.3 - pose.drop;
  for (const p of ['L', 'R']) {
    const f = pose.front[p];
    set(`${p}scapula`, f.scapula, 0, 0);
    set(`${p}humerus`, f.shoulder, 0, f.splay);
    set(`${p}forearm`, f.elbow, 0, 0);
    set(`${p}fcannon`, f.knee, 0, 0);
    set(`${p}fpastern`, f.fetlock, 0, 0);
    const h = pose.hind[p];
    set(`${p}femur`, h.hip, 0, h.splay);
    set(`${p}tibia`, h.stifle, 0, 0);
    set(`${p}hcannon`, h.hock, 0, 0);
    set(`${p}hpastern`, h.fetlock, 0, 0);
  }
  set('tail1', pose.tail ?? 0, 0, 0);
  set('neck1', pose.neck[0], pose.neckYaw, pose.neckRoll);
  set('neck2', pose.neck[1], 0, 0);
  set('neck3', pose.neck[2], 0, 0);
  set('head', pose.neck[3], 0, 0);
  horse.object.position.y = 0;
  horse.object.updateMatrixWorld(true);
  // the lowest vertex of the skinned body rests on the ground
  const body = horse.object.getObjectByName('horse-body');
  body.skeleton.update();
  let low = Infinity;
  const v = new THREE.Vector3();
  const count = body.geometry.attributes.position.count;
  const skinIndex = body.geometry.attributes.skinIndex;
  const skinWeight = body.geometry.attributes.skinWeight;
  const hairVertex = (i) => {
    let hair = 0;
    for (let k = 0; k < 4; k += 1) {
      if (
        /^(tail|mane|forelock)/.test(body.skeleton.bones[skinIndex.getComponent(i, k)]?.name ?? '')
      ) {
        hair += skinWeight.getComponent(i, k);
      }
    }
    return hair > 0.5;
  };
  for (let i = 0; i < count; i += 1) {
    // hair (tail, mane, forelock) lies on the grass, it does not carry the horse
    if (hairVertex(i)) continue;
    body.getVertexPosition(i, v);
    v.applyMatrix4(body.matrixWorld);
    if (v.y < low) low = v.y;
  }
  horse.object.position.y = -low;
  return low;
}

function frame() {
  const pose = hand ? rollPose(0, hand) : rollPose(clock);
  horse.update(0.016, { speed: 0, gait: 'halt' });
  apply(pose);
  renderer.render(scene, camera);
}
const info = { keys: ROLL_KEYS.map((k) => k.name), seconds: ROLL_SECONDS };
window.__roll = { info, setTime: (t) => ((clock = t * ROLL_SECONDS), frame()) };
document.title = 'roll-trial-ready';
frame();
if (play) {
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    clock = (clock + (now - last) / 1000) % ROLL_SECONDS;
    last = now;
    frame();
  });
}
