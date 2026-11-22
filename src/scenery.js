import * as THREE from 'three';
import { gapAt } from './track.js';

const ink = '#273143';
const steel = '#697387';
const enamel = '#b4bbc8';
const dark = '#151e30';
const ice = '#8cefff';
const lime = '#dfff58';
const coral = '#ff668d';
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

function signAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const labels = new Map();

  function panel(id, x, y, w, h, paint) {
    labels.set(id, [x + 1, y + 1, w - 2, h - 2]);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    ctx.fillStyle = '#111928';
    ctx.fillRect(0, 0, w, h);
    paint(w, h);
    ctx.restore();
  }

  function word(value, x, y, size, color, italic = false) {
    ctx.fillStyle = color;
    ctx.font =
      (italic ? 'italic ' : '') + '900 ' + size + 'px Arial, sans-serif';
    ctx.fillText(value, x, y);
  }

  function arrow(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.48, y);
    ctx.lineTo(x + w, y + h * 0.5);
    ctx.lineTo(x + w * 0.48, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + w * 0.49, y + h * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  panel('start', 0, 0, 2048, 256, (w, h) => {
    for (let i = 0; i < 19; i++) {
      ctx.fillStyle = i % 4 === 0 ? '#45616b' : '#2d424b';
      ctx.fillRect(24 + i * 25, 15, 14, 6);
    }
    ctx.fillStyle = lime;
    ctx.fillRect(25, 46, 13, 177);
    word('CIRCUIT', 65, 113, 57, '#aebec9');
    word('01 / AG', 62, 194, 81, '#e8eef0', true);
    ctx.fillStyle = '#4e5c68';
    ctx.fillRect(440, 41, 3, h - 80);
    word('CHOIR RIFT', 495, 197, 185, '#f1f6ee', true);
    arrow(w - 340, 52, 115, 153, lime);
    arrow(w - 240, 52, 115, 153, lime);
    arrow(w - 140, 52, 115, 153, lime);
  });

  for (let i = 0; i < 2; i++) {
    panel('sector' + i, i * 1024, 256, 1024, 240, () => {
      word('SECTOR', 34, 178, 128, '#e3eced', true);
      ctx.fillStyle = i ? '#dfff58' : '#74edf6';
      ctx.fillRect(677, 23, 326, 194);
      word(i ? '03' : '02', 710, 183, 160, '#17212f', true);
    });
  }

  for (let i = 0; i < 2; i++) {
    panel('sponsor' + i, i * 1024, 496, 1024, 192, () => {
      const col = i ? coral : ice;
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(32 + j * 42, 148);
        ctx.lineTo(83 + j * 42, 39);
        ctx.lineTo(115 + j * 42, 39);
        ctx.lineTo(65 + j * 42, 148);
        ctx.fill();
      }
      word(i ? 'ION WORKS' : 'VANTA', 225, 145, i ? 126 : 138, '#e9e9e5', true);
    });
  }

  for (let i = 0; i < 2; i++) {
    panel('turn' + i, i * 1024, 688, 1024, 224, (w, h) => {
      if (i === 0) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      for (let x = 40; x < w - 100; x += 195) arrow(x, 28, 162, h - 56, lime);
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, labels };
}

function basaltMaterial() {
  // Tileable mineral grain, fissures and fine strata, projected in world space.
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  function noise(x, y, repeatX, repeatY) {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const h = (a, b) => {
      let n =
        Math.imul((a % repeatX) + 173, 374761393) ^
        Math.imul((b % repeatY) + 67, 668265263);
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
    };
    return (
      (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) +
      (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
    );
  }
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / size,
      y = Math.floor(i / size) / size;
    const drift = noise(x * 6, y * 6, 6, 6),
      erosion = noise(x * 20, y * 13, 20, 13);
    const strata = Math.pow(
      0.5 +
        0.5 * Math.cos(Math.PI * 2 * (y * 23 + 1.7 * drift + erosion * 0.65)),
      5,
    );
    const fracture = Math.max(
      0,
      1 - Math.abs(noise(x * 27, y * 7, 27, 7) - 0.53) * 14,
    );
    const grain = noise(x * 116, y * 97, 116, 97);
    data.set(
      [
        255 * (0.22 + 0.32 * erosion + 0.22 * drift + 0.23 * grain),
        255 * strata,
        255 * fracture,
        255,
      ],
      i * 4,
    );
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.97,
    metalness: 0.02,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.basalt = { value: tex };
    shader.vertexShader =
      'varying vec3 formationPosition; varying vec3 formationNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nformationPosition=position; formationNormal=normal;',
      );
    shader.fragmentShader =
      'uniform sampler2D basalt; varying vec3 formationPosition; varying vec3 formationNormal;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      vec3 weights=pow(abs(normalize(formationNormal)),vec3(5.));
      weights/=max(dot(weights,vec3(1.)),.001);
      vec3 p=formationPosition*.042;
      vec3 mineral=texture2D(basalt,p.zy).rgb*weights.x+texture2D(basalt,p.xz).rgb*weights.y+texture2D(basalt,p.xy).rgb*weights.z;
      float detail=texture2D(basalt,vec2(p.x+p.z,p.y)*3.4).r;
      float relief=1.45*mineral.r+.25*detail+.11*mineral.g-.27*mineral.b;
      diffuseColor.rgb*=clamp(.14+1.08*mineral.r+.48*detail-.47*mineral.b,.22,1.55);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.45,1.18,1.14),mineral.g*.75);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
      vec3 ax=cross(dy,normal), ay=cross(normal,dx);
      float det=dot(dx,ax);
      normal=normalize(max(abs(det),.000001)*normal-sign(det)*(ax*dFdx(relief)+ay*dFdy(relief)));
    `,
        )
        .replace(
          '#include <fog_fragment>',
          `
      #ifdef USE_FOG
        float haze=1.0-exp(-.42*fogDensity*fogDensity*vFogDepth*vFogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*vec3(.72,.73,.90),haze*.70);
      #endif
    `,
        );
  };
  return material;
}

function geometryBatch() {
  return { positions: [], colors: [], uv: [] };
}

function bake(batch, material, name, parent) {
  if (batch.positions.length === 0) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(batch.positions, 3),
  );
  if (batch.colors.length)
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(batch.colors, 3),
    );
  if (batch.uv.length)
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2));
  if (material.isMeshStandardMaterial) geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  parent.add(mesh);
}

export function createScenery(scene, track) {
  const root = new THREE.Group();
  root.name = 'Choir Rift raceway structures';
  const body = geometryBatch();
  const light = geometryBatch();
  const signs = geometryBatch();
  const rock = geometryBatch();
  const { texture, labels } = signAtlas();
  const colors = new Map();
  let basis = new THREE.Matrix4();
  const world = new THREE.Vector3();

  function at(distance) {
    const f = track.frame(
      ((distance % track.length) + track.length) % track.length,
    );
    basis.makeBasis(f.right, f.up, f.tangent.clone().negate());
    basis.setPosition(f.p);
    return f;
  }

  function vertex(batch, p, tint) {
    world.copy(p).applyMatrix4(basis);
    batch.positions.push(world.x, world.y, world.z);
    if (tint) {
      if (!colors.has(tint)) colors.set(tint, new THREE.Color(tint));
      const c = colors.get(tint);
      batch.colors.push(c.r, c.g, c.b);
    }
  }

  function face(batch, a, b, c, d, color) {
    for (const p of [a, b, c, a, c, d]) vertex(batch, p, color);
  }

  function prism(points, z1, z2, color, batch = body) {
    let path = points.map(([x, y]) => new THREE.Vector2(x, y));
    if (THREE.ShapeUtils.isClockWise(path)) path = path.reverse();
    const front = path.map((p) => vector(p.x, p.y, z2));
    const back = path.map((p) => vector(p.x, p.y, z1));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(path, [])) {
      for (const p of [front[a], front[b], front[c], back[c], back[b], back[a]])
        vertex(batch, p, color);
    }
    for (let i = 0; i < path.length; i++) {
      const j = (i + 1) % path.length;
      face(batch, front[i], back[i], back[j], front[j], color);
    }
  }

  function box(x, y, z, w, h, d, color, batch = body) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      e = y + h / 2;
    const z1 = z - d / 2,
      z2 = z + d / 2;
    const p = [
      vector(a, c, z1),
      vector(b, c, z1),
      vector(b, e, z1),
      vector(a, e, z1),
      vector(a, c, z2),
      vector(b, c, z2),
      vector(b, e, z2),
      vector(a, e, z2),
    ];
    for (const [i, j, k, l] of [
      [4, 5, 6, 7],
      [3, 2, 1, 0],
      [0, 1, 5, 4],
      [7, 6, 2, 3],
      [5, 1, 2, 6],
      [0, 4, 7, 3],
    ]) {
      face(batch, p[i], p[j], p[k], p[l], color);
    }
  }

  function decal(id, x, y, z, width, height) {
    const [u, v, w, h] = labels.get(id);
    face(
      signs,
      vector(x - width / 2, y - height / 2, z),
      vector(x + width / 2, y - height / 2, z),
      vector(x + width / 2, y + height / 2, z),
      vector(x - width / 2, y + height / 2, z),
    );
    const u0 = u / 2048,
      u1 = (u + w) / 2048,
      v1 = 1 - v / 1024,
      v0 = 1 - (v + h) / 1024;
    signs.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  }

  function bracket(s, reach, width) {
    const profile = [
      [8.7, -0.78],
      [reach, -0.78],
      [reach, -1.27],
      [10.3, -2.35],
      [8.7, -2.35],
    ];
    prism(
      profile.map(([x, y]) => [s * x, y]),
      -width * 0.5,
      width * 0.5,
      ink,
    );
    for (const z of [-width * 0.42, width * 0.42]) {
      prism(
        [
          [8.7, -2.23],
          [reach - 0.22, -1.14],
          [reach - 1.75, -1.12],
          [8.7, -1.84],
        ].map(([x, y]) => [s * x, y]),
        z - 0.09,
        z + 0.09,
        steel,
      );
    }
  }

  function startGate() {
    at(60);
    for (const s of [-1, 1]) {
      const side = (points, z1, z2, color, batch) =>
        prism(
          points.map(([x, y]) => [x * s, y]),
          z1,
          z2,
          color,
          batch,
        );
      bracket(s, 15.25, 5.65);
      box(s * 13.2, -0.5, 0, 4.1, 1.6, 6.5, ink);
      box(s * 13.25, 0.28, 0, 3.25, 0.35, 5.3, steel);
      side(
        [
          [12.25, 0],
          [14.65, 0],
          [14.2, 4.25],
          [12.3, 8.25],
          [10.1, 10],
          [8.3, 9.45],
          [10.75, 6.75],
          [12.1, 3.5],
        ],
        -1.75,
        1.55,
        ink,
      );
      side(
        [
          [12.52, 0.35],
          [14.14, 0.35],
          [13.93, 3.92],
          [12.3, 7.47],
          [11.33, 7.25],
          [12.63, 3.7],
        ],
        1.56,
        1.76,
        steel,
      );
      side(
        [
          [12.48, 0.52],
          [12.76, 0.52],
          [12.88, 3.77],
          [11.44, 7.1],
          [11.17, 7.1],
          [12.58, 3.65],
        ],
        1.77,
        1.8,
        ice,
        light,
      );
      side(
        [
          [11.95, 6.49],
          [12.66, 6.9],
          [11.8, 8.67],
          [10.23, 9.83],
          [9.5, 9.41],
          [10.99, 8.12],
        ],
        1.57,
        1.9,
        enamel,
      );
      box(s * 13.37, 1.22, 1.88, 0.38, 0.52, 0.08, coral, light);
      for (let i = 0; i < 4; i++)
        box(s * (12.94 + i * 0.21), 2.08, 1.8, 0.11, 0.13, 0.04, enamel);
      box(s * 12.6, -1, 0, 1.25, 2.5, 4.3, dark);
    }
    prism(
      [
        [-11.45, 7.94],
        [-10.72, 9.65],
        [-8.26, 10.22],
        [8.26, 10.22],
        [10.72, 9.65],
        [11.45, 7.94],
        [9.7, 7.47],
        [-9.7, 7.47],
      ],
      -1.35,
      1.45,
      ink,
    );
    box(0, 9.97, 0, 17.6, 0.21, 3.12, steel);
    box(0, 9.81, 1.49, 17.72, 0.08, 0.08, lime, light);
    box(0, 7.65, 1.46, 18.15, 0.13, 0.13, ice, light);
    decal('start', 0, 8.72, 1.47, 17.9, 2.0);
    for (const s of [-1, 1]) {
      for (let n = 0; n < 3; n++)
        box(s * (9.28 + n * 0.37), 8.71, 1.47, 0.16, 0.63, 0.09, ice, light);
      box(s * 7.35, 7.38, 0.1, 3.3, 0.16, 2.0, dark);
      for (let n = 0; n < 5; n++)
        box(s * (6.2 + n * 0.55), 7.29, 0.34, 0.35, 0.13, 0.66, lime, light);
    }
  }

  function sectorGate(d, n) {
    at(d);
    const s = n ? -1 : 1;
    bracket(s, 13.95, 2.25);
    box(s * 12.67, -0.55, 0, 2.48, 0.49, 2.27, dark);
    const points = [
      [11.65, -0.45],
      [13.7, -0.45],
      [13.2, 5.68],
      [8.4, 8.92],
      [1.9, 8.92],
      [0.75, 7.72],
      [7.92, 7.59],
      [11.67, 5.08],
    ];
    prism(
      points.map(([x, y]) => [s * x, y]),
      -0.85,
      0.83,
      steel,
    );
    const panel = [
      [1.25, 7.12],
      [6.75, 7.12],
      [8.1, 8.12],
      [7.47, 9.04],
      [1.02, 9.04],
      [0.65, 8.12],
    ];
    prism(
      panel.map(([x, y]) => [s * x, y]),
      -0.88,
      0.94,
      dark,
    );
    decal('sector' + n, s * 4.05, 8.15, 0.95, 6.25, 1.48);
    box(s * 4.05, 7.22, 0.95, 5.55, 0.11, 0.09, n ? lime : ice, light);
    box(s * 12.55, 1.85, 0.9, 0.17, 3.24, 0.13, ice, light);
  }

  function billboard(d, s, id, w, h) {
    at(d);
    const x = s * (11.4 + w * 0.5);
    const y = 2.45 + h * 0.5;
    bracket(s, Math.abs(x) + w * 0.4, 1.62);
    for (const dx of [-w * 0.32, w * 0.32]) {
      box(x + dx, 0.72, 0, 0.26, 3.8, 0.38, steel);
      box(x + dx, -0.9, 0, 0.72, 0.42, 1.4, dark);
    }
    box(x, y, 0, w + 0.25, h + 0.22, 0.46, ink);
    decal(id, x, y, 0.238, w, h);
    box(
      x,
      y - h * 0.5 - 0.11,
      0.06,
      w * 0.85,
      0.055,
      0.25,
      id.startsWith('turn') ? lime : ice,
      light,
    );
  }

  function pylon(d, s, tall) {
    at(d);
    const x = s * 11.95;
    const h = tall ? 5.9 : 3.1;
    bracket(s, 12.75, 1.74);
    box(x, -0.28, 0, 1.17, 1.09, 2.1, ink);
    prism(
      [
        [x - 0.37, -0.1],
        [x + 0.38, -0.1],
        [x + 0.31, h - 1],
        [x + 0.16, h],
        [x - 0.14, h],
        [x - 0.31, h - 1],
      ],
      -0.35,
      0.35,
      steel,
    );
    box(x, h * 0.63, 0.36, 0.115, h * 0.42, 0.05, s < 0 ? coral : ice, light);
    box(x, h - 0.55, 0, 0.67, 0.16, 0.9, ink);
  }

  startGate();
  sectorGate(track.length / 3, 0);
  sectorGate((track.length * 2) / 3, 1);
  const supportCount = Math.min(150, Math.ceil(track.length / 34));
  for (let i = 0; i < supportCount; i++) {
    const d = track.length * i / supportCount;
    if (gapAt(d)) continue;
    at(d);
    box(0, -1.36, 0, 21.35, 0.71, 0.86, ink);
    for (const s of [-1, 1]) {
      prism(
        [
          [s * 1.45, -4.7],
          [s * 3.15, -4.7],
          [s * 10.3, -1.66],
          [s * 8.56, -1.66],
        ],
        -0.49,
        0.49,
        steel,
      );
      box(s * 9.03, -1.01, 0, 2.19, 0.16, 1.16, steel);
    }
    if (i % 5 === 2) {
      box(0, -9.8, -0.16, 2.5, 14.6, 2.95, dark);
      box(0, -5.27, -0.16, 3.45, 1.55, 3.68, steel);
    }
  }

  const markers = Math.min(54, Math.floor(track.length / 42));
  for (let i = 0; i < markers; i++) {
    const d = ((i + 0.51) * track.length) / markers;
    if (gapAt(d)) continue;
    pylon(d, i % 2 ? 1 : -1, i % 4 === 0);
  }
  const turns = Math.min(18, Math.floor(track.length / 125));
  let placed = 0;
  for (let i = 0; i < turns; i++) {
    const d = (track.length * (i + 0.54)) / turns;
    if (Math.abs(d - 60) < 45 || gapAt(d)) continue;
    const f = track.frame(d);
    const bend = track.frame((d + 52) % track.length).tangent.dot(f.right);
    if (Math.abs(bend) > 0.23) {
      const s = Math.sign(bend);
      billboard(d, -s, 'turn' + (s > 0 ? 1 : 0), 5.1, 1.05);
      placed++;
    } else if (i % 3 === 1) {
      billboard(d, i % 2 ? -1 : 1, 'sponsor' + (i % 2), 7.3, 1.42);
    }
  }
  if (!placed && track.length > 350) {
    const f = track.frame(track.length * 0.48);
    const s =
      track.frame(track.length * 0.53).tangent.dot(f.right) > 0 ? 1 : -1;
    billboard(track.length * 0.48, -s, 'turn' + (s > 0 ? 1 : 0), 5.1, 1.05);
  }

  const sampleCount = Math.ceil(track.length / 10);
  const centerline = Array.from({ length: sampleCount }, (_, i) =>
    track.frame((i * track.length) / sampleCount).p.clone(),
  );
  const tau = Math.PI * 2;
  const strata = [
    '#302c42',
    '#3a344b',
    '#3b374e',
    '#4c435a',
    '#474156',
    '#55465d',
    '#675267',
    '#514654',
    '#625466',
  ];

  function formation(d, side, offset, stretch, seed) {
    const f = track.frame(d);
    const right = vector(f.right.x, 0, f.right.z).normalize();
    const back = vector(right.z, 0, -right.x).negate();
    const origin = f.p.clone().addScaledVector(right, offset * side);
    // Every part of a formation follows gravity, independently of the track's banking.
    basis.makeBasis(right, vector(0, 1, 0), back);
    basis.setPosition(origin);
    let serial = seed;
    const rand = () => {
      serial = (Math.imul(serial, 1664525) + 1013904223) >>> 0;
      return serial / 4294967296;
    };
    const top = -30 * stretch;
    const tilt = rand() * tau;
    function stone(cx, cz, profile, facets, kind) {
      const phase = rand() * tau;
      const groove = Array.from({ length: facets }, () => 0.72 + 0.51 * rand());
      const jitter = Array.from({ length: facets }, () => rand() * 0.26);
      const rings = [];
      for (let j = 0; j < profile.length; j++) {
        const [y, rx, rz, dx, dz] = profile[j];
        const x = cx + dx,
          z = cz + dz;
        const location = vector(x, y, z).applyMatrix4(basis);
        const reach = Math.max(rx, rz) * 1.25;
        if (
          centerline.some(
            (q) =>
              Math.abs(location.y - q.y) < 14 + reach * 0.25 &&
              (location.x - q.x) ** 2 + (location.z - q.z) ** 2 <
                (17 + reach) ** 2,
          )
        )
          return;
        const ring = [];
        for (let k = 0; k < facets; k++) {
          const a = phase + (tau * (k + jitter[k])) / facets;
          const rough =
            groove[k] *
            (0.9 + 0.115 * rand() + 0.06 * Math.sin(j * 0.93 + a * 3));
          const relief =
            Math.min(Math.max(rx, rz) * 0.29, 4.5) *
            (0.73 * Math.sin(a * 3.0 + phase) +
              0.27 * Math.sin(9 * a + j * 0.52));
          ring.push(
            vector(
              x + rx * Math.cos(a) * rough,
              y + relief,
              z + rz * Math.sin(a) * rough,
            ),
          );
        }
        rings.push(ring);
      }
      for (let j = 0; j < rings.length - 1; j++) {
        for (let k = 0; k < facets; k++) {
          const l = (k + 1) % facets;
          const m = Math.min(
            strata.length - 1,
            Math.max(
              0,
              Math.floor(
                1.15 +
                  (2.7 * j) / rings.length +
                  0.85 * Math.cos(k * 0.83 + phase) +
                  0.48 * Math.sin(j * 1.52 + phase) +
                  2.55 * rand() +
                  (kind === 'crag' ? 0.75 : 0),
              ),
            ),
          );
          face(
            rock,
            rings[j][k],
            rings[j + 1][k],
            rings[j + 1][l],
            rings[j][l],
            strata[m],
          );
        }
      }
      return true;
    }

    // A tilted shelf, chipped into irregular basalt strata and an inverted, tapering keel.
    const keel = [
      [-64, 0.003],
      [-54, 0.15],
      [-46, 0.31],
      [-41, 0.3],
      [-38, 0.45],
      [-31, 0.53],
      [-28, 0.64],
      [-24, 0.67],
      [-20, 0.83],
      [-17, 0.81],
      [-14, 0.96],
      [-11, 0.95],
      [-9, 1.04],
      [-6, 0.98],
      [-3, 1.02],
      [0, 0.9],
      [3, 0.82],
      [4, 0.61],
      [5, 0.34],
      [5.4, 0.01],
    ];
    const baseRadius = 26 * stretch;
    const baseProfile = keel.map(([h, r]) => [
      top + h * stretch,
      r * baseRadius,
      r * baseRadius * 1.31,
      (h < 0 ? -h * 0.13 : 0) * Math.sin(tilt) * stretch,
      (h < 0 ? -h * 0.24 : 0) * Math.cos(tilt) * stretch,
    ]);
    if (!stone(0, 0, baseProfile, 24, 'shelf')) return;

    for (let n = 0; n < 3; n++) {
      const angle = tilt + (n * tau) / 3 + rand() * 0.55,
        r = baseRadius * (0.39 + 0.14 * rand()),
        drop = stretch * (30 + 28 * rand());
      const x = Math.cos(angle) * baseRadius * 0.61,
        z = Math.sin(angle) * baseRadius * 0.74;
      const root = [
        [-drop, 0.008],
        [-drop * 0.78, 0.23],
        [-drop * 0.57, 0.31],
        [-drop * 0.49, 0.56],
        [-drop * 0.3, 0.7],
        [-4, 1],
        [2, 0.29],
      ];
      stone(
        x,
        z,
        root.map(([h, w]) => [
          top - 7 + h,
          r * w,
          r * 0.73 * w,
          h * 0.08 * Math.sin(angle),
          -h * 0.11 * Math.cos(angle),
        ]),
        11,
        'shelf',
      );
    }

    // Splintered columns grow from the same shelf and overlap at their wide weathered feet.
    const peaks = [
      [-0.25, 0.08, 1.0, 0.63],
      [0.36, -0.25, 0.76, 0.49],
      [-0.4, -0.35, 0.58, 0.34],
      [0.19, 0.47, 0.5, 0.41],
      [0.68, 0.18, 0.37, 0.29],
      [-0.54, 0.29, 0.36, 0.3],
      [0.1, -0.62, 0.4, 0.28],
    ];
    for (const [x, z, height, r] of peaks) {
      const angle = tilt + 1.26 * rand(),
        heightM = height * (63 + 29 * rand()) * stretch;
      const rootR = r * baseRadius * (0.91 + 0.23 * rand()),
        bend = (0.07 + 0.19 * rand()) * heightM;
      const steps = 21;
      const profile = [];
      for (let n = 0; n <= steps; n++) {
        const t = n / steps;
        const width =
          Math.pow(1 - t, 0.66) *
          (1.2 - 0.49 * Math.sin(t * Math.PI * 0.9)) *
          (1 + 0.052 * Math.sin(n * 2.25 + angle));
        const lean = bend * t * t;
        profile.push([
          top - 4 * stretch + heightM * t,
          Math.max(0.025, width * rootR),
          Math.max(0.025, width * rootR * (0.57 + 0.12 * Math.sin(t * 3))),
          Math.sin(angle) * lean + Math.sin(t * 7 + angle) * rootR * t * 0.12,
          Math.cos(angle) * lean,
        ]);
      }
      stone(x * baseRadius, z * baseRadius, profile, 13, 'crag');
    }
  }
  const formations = [
    [0.039, -1, 87, 1.13],
    [0.095, 1, 102, 1.22],
    [0.23, -1, 84, 0.86],
    [0.34, 1, 121, 1.06],
    [0.47, -1, 93, 1.26],
    [0.58, 1, 105, 0.86],
    [0.69, -1, 95, 1.12],
    [0.78, 1, 126, 1.08],
    [0.9, -1, 85, 0.9],
  ];
  formations.forEach(([fraction, side, offset, scale], i) =>
    formation(fraction * track.length, side, offset, scale, 56113 + i * 331),
  );

  bake(
    body,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.47,
      roughness: 0.51,
    }),
    'Track facilities',
    root,
  );
  bake(
    light,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: new THREE.Color(1.65, 1.65, 1.65),
      toneMapped: false,
    }),
    'Signal strips',
    root,
  );
  bake(
    signs,
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
    'Raceway signage',
    root,
  );
  bake(rock, basaltMaterial(), 'Floating fossil crags', root);
  scene.add(root);
  return root;
}
