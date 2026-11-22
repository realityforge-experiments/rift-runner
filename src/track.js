import * as THREE from 'three';

const nodes = [
  [0, 18, 0],
  [0, 17, -78],
  [9, 12, -151],
  [59, -8, -240],
  [138, -23, -285],
  [220, 0, -271],
  [286, 30, -337],
  [280, 48, -443],
  [202, 55, -512],
  [121, 38, -530],
  [24, -2, -502],
  [-73, -27, -572],
  [-187, -22, -625],
  [-298, 14, -551],
  [-340, 38, -424],
  [-300, 27, -311],
  [-208, 5, -270],
  [-162, -13, -174],
  [-232, 0, -64],
  [-219, 38, 51],
  [-150, 61, 137],
  [-65, 50, 135],
  [-10, 20, 66],
];
const curve = new THREE.CatmullRomCurve3(
  nodes.map((p) => new THREE.Vector3(...p)),
  true,
  'catmullrom',
  0.48,
);
curve.arcLengthDivisions = 6000;
const length = curve.getLength(),
  count = 2400,
  Y = new THREE.Vector3(0, 1, 0);
export const wrap = (s, n) => ((s % n) + n) % n;
const samples = Array.from({ length: count }, (_, i) => {
  const t = i / count,
    p = curve.getPointAt(t),
    tangent = curve.getTangentAt(t);
  const right = new THREE.Vector3().crossVectors(tangent, Y).normalize();
  const ahead = curve.getTangentAt(wrap(t + 5 / length, 1)),
    before = curve.getTangentAt(wrap(t - 5 / length, 1));
  const bend = ahead.sub(before).dot(right) * 0.1;
  // Ease the bank over an approach and exit while retaining the local curvature
  // for lateral forces. Spline knots can change curvature much faster than roll.
  const exit = curve.getTangentAt(wrap(t + 22 / length, 1));
  const entry = curve.getTangentAt(wrap(t - 22 / length, 1));
  const bank = THREE.MathUtils.clamp(
    exit.sub(entry).dot(right) * (20 / 44),
    -0.48,
    0.48,
  );
  right.applyAxisAngle(tangent, bank);
  const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
  return { p, tangent, right, up, bend, bank };
});
export function newFrame() {
  return {
    p: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bend: 0,
    bank: 0,
  };
}
function frame(s, out = newFrame()) {
  const u = (wrap(s, length) * count) / length,
    i = Math.floor(u),
    f = u - i;
  const a = samples[i % count],
    b = samples[(i + 1) % count];
  out.p.lerpVectors(a.p, b.p, f);
  out.tangent.lerpVectors(a.tangent, b.tangent, f).normalize();
  out.right.lerpVectors(a.right, b.right, f).normalize();
  out.up.lerpVectors(a.up, b.up, f).normalize();
  out.bend = THREE.MathUtils.lerp(a.bend, b.bend, f);
  out.bank = THREE.MathUtils.lerp(a.bank, b.bank, f);
  return out;
}
export const track = { length, frame };
export const pickupSpacing = (length - 40) / 32;
const pickupLanes = [-3.3, 3.8, 0, -5, 3.2, 0, 5, -2.5];
const pickupTypes = [
  'pad',
  'weapon',
  'pad',
  'shield',
  'pad',
  'weapon',
  'shield',
  'pad',
];
export const pickupSites = Array.from({ length: 32 }, (_, i) => ({
  s: 84 + i * pickupSpacing,
  x: pickupLanes[i % pickupLanes.length],
  type: pickupTypes[i % pickupTypes.length],
}));
export function onRoad(f, x = 0, h = 0, out = new THREE.Vector3()) {
  return out.copy(f.p).addScaledVector(f.right, x).addScaledVector(f.up, h);
}
export function courseDistance(a, b) {
  return wrap(a - b + length / 2, length) - length / 2;
}
