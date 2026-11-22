import * as THREE from 'three';
import { flightHeight } from './track.js';

const graphite = new THREE.Color('#292d43');
const titanium = new THREE.Color('#77819a');
const ceramic = new THREE.Color('#b8bad2');
const plum = new THREE.Color('#594e73');
const brass = new THREE.Color('#bd9671');
const violet = new THREE.Color(1.26, 0.19, 2.7);
const lilac = new THREE.Color(1.4, 0.69, 2.75);
const gold = new THREE.Color(2.75, 1.31, 0.32);
const trace = new THREE.Color(0.61, 0.24, 1.15);

function point(frame, x, y, forward = 0) {
  return frame.p
    .clone()
    .addScaledVector(frame.right, x)
    .addScaledVector(frame.up, y)
    .addScaledVector(frame.tangent, forward);
}

function center(points) {
  const c = new THREE.Vector3();
  for (const p of points) c.add(p);
  return c.multiplyScalar(1 / points.length);
}

// A closed cross-section swept through space. The orientation test also handles
// the mirrored right-hand fixtures and the inverted portion of the loop.
function sweep(batch, rings, color) {
  const previousCenter = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const outward = new THREE.Vector3();
  function triangle(a, b, c) {
    for (const p of [a, b, c]) {
      batch.vertices.push(p.x, p.y, p.z);
      batch.colors.push(color.r, color.g, color.b);
    }
  }
  let previous = rings[0];
  previousCenter.copy(center(previous));
  for (const current of rings.slice(1)) {
    const nextCenter = center(current);
    for (let j = 0; j < previous.length; j++) {
      const k = (j + 1) % previous.length;
      const a = previous[j],
        b = previous[k],
        c = current[k],
        d = current[j];
      normal.crossVectors(edge.subVectors(b, a), outward.subVectors(d, a));
      outward.copy(a).add(b).sub(previousCenter).sub(previousCenter);
      if (normal.dot(outward) >= 0) {
        triangle(a, b, c);
        triangle(a, c, d);
      } else {
        triangle(a, d, c);
        triangle(a, c, b);
      }
    }
    previous = current;
    previousCenter.copy(nextCenter);
  }
  for (const [i, neighbor] of [
    [0, 1],
    [rings.length - 1, rings.length - 2],
  ]) {
    const ring = rings[i];
    const cap = center(ring);
    outward.subVectors(cap, center(rings[neighbor]));
    normal.crossVectors(
      edge.subVectors(ring[0], cap),
      previousCenter.subVectors(ring[1], cap),
    );
    for (let j = 0; j < ring.length; j++) {
      const k = (j + 1) % ring.length;
      if (normal.dot(outward) >= 0) triangle(cap, ring[j], ring[k]);
      else triangle(cap, ring[k], ring[j]);
    }
  }
}

const batch = () => ({ vertices: [], colors: [] });

function surface(parent, batch, material, name) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(batch.vertices, 3),
  );
  geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(batch.colors, 3),
  );
  if (material.isMeshStandardMaterial) geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  parent.add(mesh);
}

function rectangle(x, y, w, h) {
  return [
    [x - w / 2, y - h / 2],
    [x + w / 2, y - h / 2],
    [x + w / 2, y + h / 2],
    [x - w / 2, y + h / 2],
  ];
}

// Sweep a cross-section in the local road frame, including any twist and bank.
function rail(batch, track, start, end, profile, color, spacing = 3) {
  const samples = Math.max(1, Math.ceil((end - start) / spacing));
  const rings = [];
  for (let i = 0; i <= samples; i++) {
    const f = track.frame(start + ((end - start) * i) / samples);
    rings.push(profile.map(([x, y]) => point(f, x, y)));
  }
  sweep(batch, rings, color);
}

function housing(batch, frame, profile, back, front, color) {
  sweep(
    batch,
    [back, front].map((z) => profile.map(([x, y]) => point(frame, x, y, z))),
    color,
  );
}

// The angle runs clockwise from the twelve o'clock index when seen on approach.
function hoopArc(
  batch,
  frame,
  lane,
  height,
  from,
  to,
  inner,
  outer,
  depth,
  forward,
  color,
) {
  const rings = [];
  const samples = Math.max(2, Math.ceil((to - from) / 5));
  for (let i = 0; i <= samples; i++) {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / samples);
    const inset = Math.min((outer - inner) * 0.2, depth * 0.2);
    const shell = [
      [inner, -depth / 2 + inset],
      [inner + inset, -depth / 2],
      [outer - inset, -depth / 2],
      [outer, -depth / 2 + inset],
      [outer, depth / 2 - inset],
      [outer - inset, depth / 2],
      [inner + inset, depth / 2],
      [inner, depth / 2 - inset],
    ];
    rings.push(
      shell.map(([r, z]) =>
        point(
          frame,
          lane + Math.sin(a) * r,
          height + Math.cos(a) * r,
          forward + z,
        ),
      ),
    );
  }
  sweep(batch, rings, color);
}

function launchFixture(metal, lamp, track, s, side, launching) {
  const f = track.frame(s);
  const direction = launching ? 1 : -1;
  const arm = (profile) => profile.map(([x, y]) => [side * x, y]);
  // The cut ends of the rails terminate in a flared, cantilevered induction fork.
  housing(
    metal,
    f,
    arm([
      [9.18, -1.56],
      [10.13, -0.64],
      [13.16, -0.38],
      [13.44, -0.69],
      [12.89, -1.15],
      [9.75, -2.12],
    ]),
    -1.0,
    1.0,
    graphite,
  );
  housing(
    metal,
    f,
    arm([
      [10.18, -0.61],
      [13.08, -0.37],
      [13.19, -0.04],
      [10.48, -0.18],
    ]),
    -0.83,
    0.83,
    titanium,
  );
  housing(
    metal,
    f,
    arm([
      [11.1, -0.2],
      [12.6, -0.13],
      [13.0, 1.7],
      [12.92, 2.65],
      [12.52, 2.28],
      [12.03, 0.72],
    ]),
    -0.55,
    0.55,
    plum,
  );
  housing(
    metal,
    f,
    arm([
      [12.42, 0.55],
      [12.8, 0.76],
      [13.0, 1.7],
      [12.92, 2.65],
      [12.62, 2.3],
    ]),
    -0.57,
    0.57,
    ceramic,
  );
  housing(
    lamp,
    f,
    arm([
      [12.24, 0.64],
      [12.41, 0.64],
      [12.83, 2.16],
      [12.68, 2.1],
    ]),
    -0.59,
    0.59,
    violet,
  );
  const rim = arm(rectangle(10.41, -0.18, 0.34, 0.28));
  const distance = launching ? 12.5 : 5.5;
  for (let i = 0; i < (launching ? 5 : 3); i++) {
    const at = s - direction * (2.2 + (i / (launching ? 5 : 3)) * distance);
    rail(lamp, track, at - 0.53, at + 0.53, rim, i === 0 ? gold : lilac);
  }
}

function jumpHardware(parent, materials, track, jump) {
  const metal = batch(),
    lamp = batch();
  const mid = (jump.start + jump.end) / 2;
  const frame = track.frame(mid);
  const y = jump.height + 0.93;
  const arc = (target, a, b, r0, r1, depth, z, color) =>
    hoopArc(target, frame, jump.lane, y, a, b, r0, r1, depth, z, color);

  // Five independent field shoes leave the plunge beneath the aperture visible.
  for (const [a, b] of [
    [-141, -96],
    [-91, -43],
    [-36, 36],
    [43, 91],
    [96, 141],
  ]) {
    arc(metal, a, b, 3.64, 4.06, 0.63, 0, graphite);
    arc(metal, a + 1, b - 1, 3.84, 4.08, 0.095, -0.332, titanium);
    arc(lamp, a + 0.7, b - 0.7, 3.56, 3.7, 0.15, -0.27, lilac);
    arc(lamp, a + 3, b - 3, 3.67, 3.83, 0.1, -0.342, violet);
    for (const t of [a + 3, b - 3])
      arc(lamp, t - 0.72, t + 0.72, 3.91, 4.05, 0.07, -0.39, gold);
  }
  for (const s of [-1, 1]) {
    const outer = s < 0 ? [-129, -52] : [52, 129];
    arc(lamp, outer[0], outer[1], 4.28, 4.315, 0.055, 0.1, trace);
    for (const t of [55, 86, 118]) {
      arc(metal, s * t - 1.9, s * t + 1.9, 4.03, 4.39, 0.25, 0.1, brass);
    }
    // Survey marks outside the aperture point in towards the scoring line.
    const wedge = [
      [4.18, -0.02],
      [4.72, -0.35],
      [4.64, 0],
      [4.72, 0.35],
    ].map(([x, h]) => [jump.lane + s * x, y + h]);
    housing(lamp, frame, wedge, -0.19, 0.11, gold);
    launchFixture(metal, lamp, track, jump.start - 1.2, s, true);
    launchFixture(metal, lamp, track, jump.end + 1.2, s, false);
  }
  arc(lamp, -15, 15, 4.22, 4.26, 0.085, -0.1, gold);

  // The paired lights trace the sides of the ballistic corridor through the gap.
  for (const t of [0.14, 0.28, 0.72, 0.86]) {
    const f = track.frame(jump.start + (jump.end - jump.start) * t);
    const h = flightHeight(jump, t) - 0.64;
    const x = 3.85 + Math.abs(t - 0.5) * 2.1;
    for (const side of [-1, 1]) {
      const offset = jump.lane + side * x;
      housing(
        lamp,
        f,
        [
          [offset - 0.21, h],
          [offset, h + 0.15],
          [offset + 0.21, h],
          [offset, h - 0.15],
        ],
        -0.54,
        0.54,
        trace,
      );
    }
  }
  surface(parent, metal, materials.alloy, jump.name + ' field shoes');
  surface(parent, lamp, materials.signal, jump.name + ' flight path');
}

function loopHardware(parent, materials, track, loop) {
  const metal = batch(),
    lamp = batch();
  const span = loop.end - loop.start;
  const stations = Math.max(12, Math.round(span / 14));
  for (const side of [-1, 1]) {
    const mirror = (profile) => profile.map(([x, y]) => [x * side, y]);
    rail(
      metal,
      track,
      loop.start,
      loop.end,
      mirror([
        [12.52, -2.45],
        [12.73, -1.92],
        [13.22, -1.8],
        [13.68, -2.13],
        [13.68, -2.76],
        [13.34, -3.08],
        [12.8, -2.97],
      ]),
      graphite,
    );
    rail(
      metal,
      track,
      loop.start,
      loop.end,
      mirror([
        [13.55, -5.05],
        [14.0, -4.83],
        [14.52, -5.14],
        [14.5, -5.61],
        [14.01, -5.9],
        [13.55, -5.6],
      ]),
      titanium,
    );
    rail(
      lamp,
      track,
      loop.start,
      loop.end,
      mirror(rectangle(14.03, -5.9, 0.48, 0.11)),
      violet,
    );
    rail(
      lamp,
      track,
      loop.start,
      loop.end,
      mirror(rectangle(14.53, -5.4, 0.08, 0.22)),
      lilac,
    );
    for (let i = 0; i < stations; i++) {
      const u = (i + 0.5) / stations;
      const at = loop.start + span * u;
      const f = track.frame(at);
      const mount = mirror([
        [9.2, -1.24],
        [9.6, -0.72],
        [11.2, -0.95],
        [13.56, -2.0],
        [13.5, -2.79],
        [12.65, -2.94],
        [11.1, -1.9],
        [9.46, -1.8],
      ]);
      housing(metal, f, mount, -0.63, 0.63, graphite);
      const foot = mirror([
        [9.85, -1],
        [12.72, -2.24],
        [13.2, -2.19],
        [13.26, -1.96],
        [10.02, -0.81],
      ]);
      housing(metal, f, foot, -0.67, 0.67, ceramic);
      // Swept external braces connect the paired arcs without crossing the deck.
      const brace = [
        [13.11, -2.69, -0.35],
        [13.11, -2.69, 0.35],
        [13.5, -2.76, 0.35],
        [13.5, -2.76, -0.35],
      ];
      const lower = brace.map(([x, h, z]) =>
        point(f, side * (x + 0.67), h - 2.64, z + 2.25),
      );
      sweep(
        metal,
        [brace.map(([x, h, z]) => point(f, x * side, h, z)), lower],
        i % 3 === 0 ? ceramic : titanium,
      );
      if (i % 3 === 0) {
        const cartridge = mirror([
          [13.3, -4.96],
          [13.99, -4.53],
          [14.72, -4.86],
          [14.91, -5.57],
          [14.2, -6.09],
          [13.43, -5.88],
        ]);
        housing(metal, f, cartridge, -1.05, 1.05, plum);
        for (const z of [-0.66, 0, 0.66]) {
          housing(
            lamp,
            f,
            mirror([
              [14.73, -4.96],
              [14.85, -5.03],
              [15.02, -5.56],
              [14.91, -5.64],
            ]),
            z - 0.1,
            z + 0.1,
            gold,
          );
        }
      }
      // Cooling vanes form a distinctive crown on the outside of the apex.
      if (u > 0.38 && u < 0.62) {
        const height = 2.1 + 2.7 * Math.sin(((u - 0.38) / 0.24) * Math.PI);
        const base = mirror(rectangle(14.02, -5.66, 0.77, 0.58));
        const first = base.map(([x, h]) => point(f, x, h, -0.45));
        const second = base.map(([x, h]) => point(f, x, h, 1.65));
        const tip = [first[0], first[1], second[1], second[0]];
        const end = [
          [-0.18, -0.28],
          [0.18, -0.28],
          [0.18, 0.28],
          [-0.18, 0.28],
        ].map(([x, z]) => point(f, side * (14.3 + x), -5.9 - height, 2.2 + z));
        sweep(metal, [tip, end], plum);
        housing(
          lamp,
          f,
          mirror(rectangle(14.3, -5.9 - height, 0.37, 0.12)),
          1.87,
          2.53,
          gold,
        );
      }
    }
  }
  surface(parent, metal, materials.alloy, 'Orbital reactor frame');
  surface(parent, lamp, materials.signal, 'Orbital reactor field');
}

export function createStuntGates(scene, track, jumps, loop) {
  const root = new THREE.Group();
  root.name = 'Magnetic stunt infrastructure';
  const materials = {
    alloy: new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.61,
      roughness: 0.44,
    }),
    signal: new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    }),
  };
  for (const jump of jumps) jumpHardware(root, materials, track, jump);
  loopHardware(root, materials, track, loop);
  scene.add(root);
  return root;
}
