import * as THREE from 'three';

const nodes = [
  [0, 18, 0],
  [0, 17, -78],
  [9, 12, -151],
  [59, -8, -240],
  [75, -16, -289],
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
// The loop advances sideways as it turns, leaving both roadways clear at its base.
const loopPoints = [];
const axis = new THREE.Vector3(0.1, 0, 1).normalize();
const forward = new THREE.Vector3(axis.z, 0, -axis.x);
const entry = new THREE.Vector3(108, -16, -293);
for (let i = 0; i <= 32; i++) {
  const u = i / 32,
    angle = Math.PI * 2 * u;
  const spacing = u * u * (3 - 2 * u);
  const p = entry
    .clone()
    .addScaledVector(forward, 50 * Math.sin(angle) + 31 * spacing)
    .addScaledVector(axis, 34 * spacing);
  p.y += 50 * (1 - Math.cos(angle));
  loopPoints.push(p.toArray());
}
const loopFirst = 5;
nodes.splice(loopFirst, 0, ...loopPoints, [179, -16, -266]);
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
function knotDistance(k) {
  const u = (k * curve.arcLengthDivisions) / nodes.length;
  const a = curve.getLengths(curve.arcLengthDivisions),
    i = Math.floor(u);
  return THREE.MathUtils.lerp(a[i], a[i + 1], u - i);
}
export const loop = {
  name: 'Halo Engine',
  start: knotDistance(loopFirst),
  crown: knotDistance(loopFirst + 16),
  end: knotDistance(loopFirst + 32),
  lane: 3.6,
};
export const jumps = [
  { name: 'Needle Cut', start: 148, end: 224, lane: -3.8, height: 9 },
  {
    name: 'Glassfall',
    start: length * 0.51,
    end: length * 0.51 + 104,
    lane: 4.5,
    height: 17,
  },
  {
    name: 'Last Light',
    start: length * 0.852,
    end: length * 0.852 + 87,
    lane: -2.5,
    height: 13,
  },
];
export const wrap = (s, n) => ((s % n) + n) % n;
export function gapAt(s) {
  const d = wrap(s, length);
  return jumps.find((j) => d >= j.start && d < j.end);
}
export function flightHeight(gap, u) {
  const arch = 4 * u * (1 - u);
  return gap.height * arch * arch;
}
export function flightSlope(gap, u) {
  return (32 * gap.height * u * (1 - u) * (1 - 2 * u)) / (gap.end - gap.start);
}
function coursePoint(distance) {
  const d = wrap(distance, length);
  const p = curve.getPointAt(d / length);
  // A matching slope at the lip and on the flight arc makes takeoff continuous.
  for (const j of jumps) {
    const ramp = 25,
      span = j.end - j.start,
      slope = (1.8 * j.height) / span;
    if (d >= j.start - ramp && d < j.start) {
      const u = (d - j.start + ramp) / ramp;
      p.y += slope * ramp * u * u * 0.5;
    } else if (d >= j.start && d <= j.end) {
      p.y +=
        slope *
        (ramp * 0.5 +
          (span / Math.PI) * Math.sin((Math.PI * (d - j.start)) / span));
    } else if (d > j.end && d <= j.end + ramp) {
      const u = (j.end + ramp - d) / ramp;
      p.y += slope * ramp * u * u * 0.5;
    }
  }
  return p;
}
const courseTangent = (d) =>
  coursePoint(d + 0.35)
    .sub(coursePoint(d - 0.35))
    .normalize();
const samples = Array.from({ length: count }, (_, i) => {
  const s = (i * length) / count,
    p = coursePoint(s),
    tangent = courseTangent(s);
  let right;
  if (s >= loop.start && s <= loop.end)
    right = axis
      .clone()
      .addScaledVector(tangent, -axis.dot(tangent))
      .normalize();
  else right = new THREE.Vector3().crossVectors(tangent, Y).normalize();
  const ahead = courseTangent(s + 5),
    before = courseTangent(s - 5);
  const bend = ahead.sub(before).dot(right) * 0.1;
  // Ease the bank over an approach and exit while retaining the local curvature
  // for lateral forces. Spline knots can change curvature much faster than roll.
  const exit = courseTangent(s + 22);
  const entry = courseTangent(s - 22);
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
export const pickupSlots = Array.from({ length: 32 }, (_, i) => {
  const s = 84 + i * pickupSpacing;
  const clear =
    !jumps.some((j) => s > j.start - 10 && s < j.end + 10) &&
    Math.abs(s - loop.crown) > 20;
  return {
    s,
    x: pickupLanes[i % pickupLanes.length],
    type: clear ? pickupTypes[i % pickupTypes.length] : 'empty',
  };
});
export const pickupSites = pickupSlots.filter((site) => site.type !== 'empty');
export function onRoad(f, x = 0, h = 0, out = new THREE.Vector3()) {
  return out.copy(f.p).addScaledVector(f.right, x).addScaledVector(f.up, h);
}
export function courseDistance(a, b) {
  return wrap(a - b + length / 2, length) - length / 2;
}
