import * as THREE from 'three';

const pearl = '#f4ece2';
const ceramic = '#d7d6ce';
const silver = '#9faab3';
const graphite = '#293145';
const rubber = '#131723';
const steel = '#515d70';
const glass = '#17293f';
const reactor = '#40efff';

const finishId = new Map([
  [rubber, 1],
  [graphite, 2],
  [steel, 3],
  [silver, 3],
  [glass, 4],
  ['#335064', 4],
  ['#486275', 4],
  ['#334960', 4],
  ['#293e50', 4],
]);
const paints = new Map();

function liveryAtlas(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  const width = kind === 'tank' ? 1.1 : kind === 'speeder' ? 0.8 : 1;
  const number = kind === 'tank' ? '83' : kind === 'speeder' ? '31' : '07';
  const maker = kind === 'tank' ? 'ATLAS' : kind === 'speeder' ? 'NYX' : 'VEX';
  const dark = '#202633',
    bright = '#f4f0df',
    pale = 'rgba(248,248,238,.77)';
  c.setTransform(
    canvas.width / 4.5,
    0,
    0,
    canvas.height / 5.2,
    canvas.width / 2,
    (canvas.height * 2.85) / 5.2,
  );
  c.scale(width, 1);
  function path(points) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const p of points.slice(1)) c.lineTo(...p);
  }
  function fill(points, color) {
    path(points);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function line(points, color, w) {
    path(points);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function seam(points) {
    line(
      points.map(([x, z]) => [x + 0.006, z + 0.008]),
      'rgba(251,247,223,.67)',
      0.017,
    );
    line(points, 'rgba(28,34,44,.84)', 0.014);
  }
  function word(value, x, z, size, color) {
    c.save();
    c.translate(x, z);
    c.scale(size / 96, size / 96);
    c.fillStyle = color;
    c.font = 'italic 900 96px Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText(value, 0, 0);
    c.restore();
  }
  function rivet(x, z) {
    c.fillStyle = '#7d8389';
    c.beginPath();
    c.arc(x, z, 0.014, 0, Math.PI * 2);
    c.fill();
    line(
      [
        [x - 0.008, z + 0.007],
        [x + 0.007, z - 0.006],
      ],
      dark,
      0.006,
    );
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    seam([
      [0.115, -2.32],
      [0.21, -1.88],
      [0.26, -1.82],
      [0.31, -1.38],
    ]);
    seam([
      [0.355, -0.83],
      [0.46, -0.4],
      [0.48, 0.18],
      [0.43, 0.58],
      [0.51, 0.76],
      [0.47, 1.22],
      [0.34, 1.37],
      [0.29, 1.73],
    ]);
    seam([
      [0.52, 0.56],
      [0.32, 0.75],
      [0.25, 0.77],
    ]);
    seam([
      [0.06, 1.69],
      [0.22, 1.69],
      [0.34, 1.54],
    ]);
    seam([
      [0.86, -1.6],
      [0.94, -1.21],
      [0.98, -0.9],
      [1.1, -0.73],
    ]);
    seam([
      [1.09, -0.77],
      [1.3, -0.8],
      [1.41, -0.62],
      [1.55, 0.09],
      [1.57, 0.32],
    ]);
    seam([
      [0.93, -0.06],
      [1.055, 0.1],
      [1.075, 0.44],
      [1.13, 0.55],
    ]);
    seam([
      [1.02, 0.62],
      [1.17, 0.71],
      [1.53, 0.71],
      [1.67, 0.85],
    ]);
    seam([
      [0.98, 1.14],
      [1.07, 1.29],
      [1.56, 1.29],
      [1.68, 1.16],
    ]);
    seam([
      [1.02, 1.43],
      [1.16, 1.35],
      [1.51, 1.35],
      [1.58, 1.43],
      [1.58, 1.78],
      [1.48, 1.87],
      [1.11, 1.87],
    ]);
    fill(
      [
        [1.04, -1.58],
        [1.12, -1.45],
        [1.4, -0.58],
        [1.39, -0.33],
        [1.3, -0.44],
      ],
      dark,
    );
    fill(
      [
        [1.12, -1.55],
        [1.15, -1.46],
        [1.43, -0.57],
        [1.43, -0.48],
      ],
      bright,
    );
    fill(
      [
        [0.97, -0.79],
        [1.02, -0.7],
        [1.15, -0.32],
        [1.12, -0.38],
      ],
      dark,
    );
    fill(
      [
        [0.9, 0.79],
        [1.05, 0.81],
        [1.67, 1.11],
        [1.61, 1.18],
        [1.49, 1.17],
      ],
      bright,
    );
    fill(
      [
        [0.9, 0.76],
        [1.02, 0.77],
        [1.66, 1.065],
        [1.67, 1.095],
      ],
      dark,
    );
    for (let i = 0; i < 5; i++) {
      const z = 1.67 + i * 0.038;
      line(
        [
          [1.53, z],
          [1.57, z - 0.014],
        ],
        '#e3ad37',
        0.017,
      );
      rivet(1.07 + i * 0.115, 1.26);
    }
    [
      [1.04, -0.65],
      [1.4, -0.55],
      [1.52, 0.16],
      [1.1, 0.13],
      [1.13, 0.57],
      [1.53, 0.6],
      [1.13, 1.48],
      [1.52, 1.49],
      [0.39, 0.77],
      [0.32, 1.53],
      [0.21, 1.73],
    ].forEach(([x, z]) => rivet(x, z));
    for (let i = 0; i < 4; i++)
      line(
        [
          [1.15 + i * 0.046, -0.59],
          [1.185 + i * 0.046, -0.51],
        ],
        dark,
        0.014,
      );
    line(
      [
        [0.16, 1.39],
        [0.19, 1.45],
        [0.12, 1.45],
        [0.16, 1.39],
      ],
      '#d4931b',
      0.015,
    );
    c.restore();
    word(number, side * 1.29, 0.44, 0.31, dark);
    word(maker + '  //  AG', side * 1.29, 0.55, 0.059, dark);
    word('EXH.  ' + (side === 1 ? '02' : '01'), side * 1.33, 1.97, 0.054, pale);
    word('CAUTION', side * 1.33, 1.23, 0.048, bright);
  }
  fill(
    [
      [-0.21, 1.48],
      [0.04, 1.48],
      [0.13, 1.55],
      [-0.12, 1.55],
    ],
    dark,
  );
  fill(
    [
      [0.075, 1.48],
      [0.15, 1.48],
      [0.21, 1.53],
      [0.145, 1.53],
    ],
    dark,
  );
  word(maker + '.' + number, 0, 1.655, 0.079, dark);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// When a following pilot flies through the chase camera, dissolve nearby hull
// fragments before they can cover the racing line. Farther bodywork stays solid.
export const cameraCoverage = 'smoothstep(2.9, 6.6, 1. / gl_FragCoord.w)';
const nearCameraHull = `
  if (gl_FragCoord.w > 1. / 6.6) {
    float threshold = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715))));
    if (${cameraCoverage} <= threshold) discard;
  }`;

function paintFor(kind) {
  if (paints.has(kind)) return paints.get(kind);
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.37,
    metalness: 0.32,
    envMapIntensity: 1.3,
  });
  let atlas;
  paint.onBeforeCompile = (shader) => {
    atlas ??= liveryAtlas(kind);
    shader.uniforms.hullAtlas = { value: atlas };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float finish; attribute vec3 rest;
        varying vec3 hullPos, hullN; varying float surfaceFinish;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        hullPos=rest; hullN=normal; surfaceFinish=finish;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <clipping_planes_fragment>',
        nearCameraHull + '\n#include <clipping_planes_fragment>',
      )
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D hullAtlas;
        varying vec3 hullPos,hullN; varying float surfaceFinish;
        float cellNoise(vec3 p){
          p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec4 decal=texture2D(hullAtlas,vec2(.5+hullPos.x/4.5,(hullPos.z+2.85)/5.2));
        float glazing=step(3.5,surfaceFinish);
        float topMask=smoothstep(.18,.58,hullN.y)*(1.-glazing);
        diffuseColor.rgb=mix(diffuseColor.rgb,decal.rgb,decal.a*topMask);
        vec3 grainPos=hullPos*178.;
        float grain=(cellNoise(floor(grainPos))-.5)*(1.-smoothstep(.3,2.4,length(fwidth(grainPos))));
        float rolloff=sin(hullPos.z*17.+sin(hullPos.x*13.))*sin(hullPos.x*9.+hullPos.y*4.);
        diffuseColor.rgb*=1.+(grain*.085+rolloff*.018)*(1.-glazing);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.38,.56,.69),glazing);
        float coat=surfaceFinish<.5?.32:surfaceFinish<1.5?.70:surfaceFinish<2.5?.40:surfaceFinish<3.5?.31:.12;
        float metal=surfaceFinish<.5?.22:surfaceFinish<1.5?.12:surfaceFinish<2.5?.52:surfaceFinish<3.5?.79:.58;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=clamp(coat+grain*.12+rolloff*.025,.07,.86);',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor=metal;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.8);
        outgoingLight+=vec3(.08,.19,.27)*grazing*glazing;
        #include <opaque_fragment>`,
      );
  };
  paints.set(kind, paint);
  return paint;
}
const lights = new THREE.MeshBasicMaterial({
  vertexColors: true,
  toneMapped: false,
});
lights.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',
    nearCameraHull + '\n#include <clipping_planes_fragment>',
  );
};
const colors = new Map();
function rgb(color) {
  if (!colors.has(color)) colors.set(color, new THREE.Color(color));
  return colors.get(color);
}

// All bodywork shares one draw call, including glass, brushed metal and livery.
class Surface {
  positions = [];
  normals = [];
  colors = [];
  finishes = [];

  face(vertices, color, outward, shading) {
    const [a, b, c] = vertices;
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ac = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const normal = ab.cross(ac).normalize();
    if (
      outward &&
      normal.x * outward[0] + normal.y * outward[1] + normal.z * outward[2] < 0
    ) {
      normal.negate();
      vertices = [...vertices].reverse();
    }
    const tint = rgb(color);
    for (let j = 1; j < vertices.length - 1; j++) {
      this.positions.push(...vertices[0], ...vertices[j], ...vertices[j + 1]);
      for (const k of [0, j, j + 1]) {
        const n = shading
          ? normal.clone().lerp(shading[k], 0.65).normalize()
          : normal;
        this.normals.push(n.x, n.y, n.z);
        this.finishes.push(finishId.get(color) ?? 0);
        this.colors.push(tint.r, tint.g, tint.b);
      }
    }
  }

  mesh(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(this.normals, 3),
    );
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(this.colors, 3),
    );
    geometry.setAttribute(
      'finish',
      new THREE.Float32BufferAttribute(this.finishes, 1),
    );
    geometry.setAttribute(
      'rest',
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.computeBoundingSphere();
    return new THREE.Mesh(geometry, material);
  }
}

const section = [
  [-1, 0.03],
  [-0.81, -0.45],
  [-0.52, -0.58],
  [0.52, -0.58],
  [0.81, -0.45],
  [1, 0.03],
  [0.87, 0.5],
  [0.54, 0.88],
  [-0.54, 0.88],
  [-0.87, 0.5],
];

// Each station is [z, center x, center y, half-width, height].
function hull(surface, stations, panels) {
  const rings = stations.map(([z, x, y, w, h]) =>
    section.map(([sx, sy]) => [x + w * sx, y + h * sy, z]),
  );
  const normals = rings.map((ring, i) =>
    ring.map((_, j) => {
      const before = ring[(j + section.length - 1) % section.length],
        after = ring[(j + 1) % section.length];
      const next = rings[Math.min(rings.length - 1, i + 1)][j],
        last = rings[Math.max(0, i - 1)][j];
      return new THREE.Vector3()
        .fromArray(after)
        .sub(new THREE.Vector3().fromArray(before))
        .cross(
          new THREE.Vector3()
            .fromArray(next)
            .sub(new THREE.Vector3().fromArray(last)),
        )
        .normalize();
    }),
  );
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < section.length; j++) {
      const k = (j + 1) % section.length;
      const color = typeof panels === 'function' ? panels(i, j) : panels;
      surface.face(
        [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]],
        color,
        null,
        [normals[i][j], normals[i][k], normals[i + 1][k], normals[i + 1][j]],
      );
    }
  }
  surface.face([...rings[0]].reverse(), graphite);
  surface.face(rings[rings.length - 1], steel);
}

function plate(surface, points, thickness, color, edge = graphite) {
  const lower = points.map(([x, y, z]) => [x, y - thickness, z]);
  const midX = points.reduce((n, p) => n + p[0], 0) / points.length;
  const midZ = points.reduce((n, p) => n + p[2], 0) / points.length;
  surface.face(points, color, [0, 1, 0]);
  surface.face(lower, edge, [0, -1, 0]);
  for (let i = 0; i < points.length; i++) {
    const k = (i + 1) % points.length;
    surface.face([points[i], points[k], lower[k], lower[i]], edge, [
      (points[i][0] + points[k][0]) / 2 - midX,
      0,
      (points[i][2] + points[k][2]) / 2 - midZ,
    ]);
  }
}

function strip(surface, points, color) {
  surface.face(points, color, [0, 1, 0]);
}

function dorsalFin(surface, side, x, y, z, size, accent) {
  const profile = [
    [x, y, z - 0.7 * size],
    [x + 0.06 * size, y + 0.2 * size, z - 0.28 * size],
    [x + 0.2 * size, y + 0.71 * size, z + 0.57 * size],
    [x + 0.17 * size, y + 0.55 * size, z + 0.78 * size],
    [x + 0.02 * size, y + 0.04 * size, z + 0.5 * size],
  ];
  const sides = [-0.042, 0.042].map((offset) =>
    profile.map(([px, py, pz]) => [side * (px + offset), py, pz]),
  );
  surface.face(sides[0], graphite, [-side, 0, 0]);
  surface.face(sides[1], accent, [side, 0, 0]);
  for (let f = 0; f < 2; f++) {
    const end = sides[f],
      direction = f === 0 ? -side : side;
    const interp = (a, b, t) => [
      THREE.MathUtils.lerp(a[0], b[0], t) + direction * 0.002,
      THREE.MathUtils.lerp(a[1], b[1], t),
      THREE.MathUtils.lerp(a[2], b[2], t),
    ];
    for (const [start, stop] of [
      [0.49, 0.59],
      [0.65, 0.69],
    ]) {
      surface.face(
        [
          interp(end[1], end[2], start),
          interp(end[1], end[2], stop),
          interp(end[4], end[3], stop - 0.11),
          interp(end[4], end[3], start - 0.11),
        ],
        ceramic,
        [direction, 0, 0],
      );
    }
  }
  for (let i = 0; i < profile.length; i++) {
    const k = (i + 1) % profile.length;
    surface.face(
      [sides[0][i], sides[1][i], sides[1][k], sides[0][k]],
      i === 1 ? pearl : steel,
      [0, i === 4 ? -1 : 1, i >= 2 ? 1 : -1],
    );
  }
}

function tailDiffuser(shell, lit, z, y, scale) {
  const p = (x, h, d) => [x * scale, y + h * scale, z + d];
  const back = [
    p(-0.26, 0.11, 0.014),
    p(0.26, 0.11, 0.014),
    p(0.25, -0.07, 0.014),
    p(0.14, -0.14, 0.014),
    p(-0.14, -0.14, 0.014),
    p(-0.25, -0.07, 0.014),
  ];
  shell.face(back, rubber, [0, 0, 1]);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.082;
    shell.face(
      [
        p(x - 0.011, 0.037, 0.018),
        p(x + 0.017, 0.037, 0.028),
        p(x + 0.018, -0.095, 0.027),
        p(x - 0.01, -0.081, 0.018),
      ],
      steel,
      [0, 0, 1],
    );
  }
  for (const side of [-1, 1]) {
    lit.face(
      [
        p(side * 0.2, 0.086, 0.018),
        p(side * 0.05, 0.086, 0.018),
        p(side * 0.068, 0.062, 0.02),
        p(side * 0.206, 0.062, 0.02),
      ],
      '#ff555a',
      [0, 0, 1],
    );
  }
}

function socket(surface, luminous, x, y, z, w, h, flameColor) {
  const count = 18,
    turn = Math.PI * 2;
  const point = (a, r, d) => [
    x + w * r * Math.cos(a),
    y + h * r * Math.sin(a),
    z + d,
  ];
  const ring = (r, d) =>
    Array.from({ length: count }, (_, j) =>
      point(((j + 0.5) * turn) / count, r, d),
    );
  const profile = [
    [-0.33, 0.85],
    [-0.24, 1.0],
    [-0.2, 1.08],
    [-0.145, 1.08],
    [-0.12, 0.96],
    [-0.082, 1.02],
    [-0.02, 1.0],
    [0.016, 0.95],
    [0.018, 0.78],
    [-0.07, 0.7],
    [-0.115, 0.7],
  ];
  const rings = profile.map(([d, r]) => ring(r, d));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < count; j++) {
      const k = (j + 1) % count;
      const mat = [
        graphite,
        steel,
        j % 3 ? steel : silver,
        graphite,
        rubber,
        steel,
        silver,
        graphite,
        steel,
        rubber,
      ][i];
      surface.face(
        [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]],
        mat,
      );
    }
  }
  surface.face(rings.at(-1), rubber, [0, 0, 1]);
  // Segmented induction coils, swept impeller vanes and recessed plasma core.
  for (let j = 0; j < count; j++) {
    const a = (j * turn) / count,
      b = ((j + 1) * turn) / count;
    luminous.face(
      [
        point(a + 0.024, 0.91, 0.019),
        point(b - 0.035, 0.91, 0.019),
        point(b - 0.035, 0.872, 0.02),
        point(a + 0.024, 0.872, 0.02),
      ],
      flameColor,
      [0, 0, 1],
    );
    const p = [
      point(a, 0.33, -0.05),
      point(a + 0.19, 0.68, -0.077),
      point(b + 0.21, 0.65, -0.091),
      point(b - 0.09, 0.32, -0.045),
    ];
    surface.face(p, j % 2 ? steel : silver, [0, 0, 1]);
    luminous.face(
      [
        point(a + 0.17, 0.6, -0.076),
        point(a + 0.22, 0.68, -0.073),
        point(a + 0.28, 0.66, -0.076),
      ],
      flameColor,
      [0, 0, 1],
    );
  }
  const hub = ring(0.335, -0.04),
    tip = ring(0.248, 0.005),
    core = ring(0.155, 0.016);
  for (let j = 0; j < count; j++) {
    const k = (j + 1) % count;
    surface.face(
      [hub[j], hub[k], tip[k], tip[j]],
      j % 3 ? graphite : silver,
      [0, 0, 1],
    );
    luminous.face([tip[j], tip[k], core[k], core[j]], flameColor, [0, 0, 1]);
  }
  luminous.face(core, '#d1ffff', [0, 0, 1]);
}

function buildHull(kind, accent, flameColor) {
  const shell = new Surface(),
    lit = new Surface();
  const tank = kind === 'tank',
    light = kind === 'speeder';
  const width = tank ? 1.1 : light ? 0.8 : 1;
  const nacelle = tank ? 1.09 : light ? 0.79 : 1;
  const mid = tank ? 1.16 : light ? 0.71 : 1;
  const nose = tank ? -2.37 : -2.77;
  const topSkin = (i, j) => {
    if (j < 5) return j === 1 || j === 3 ? steel : rubber;
    if (j === 7) return i === 0 ? accent : pearl;
    if (j === 5 || j === 9) return i === 1 ? accent : silver;
    return i % 3 === 0 ? ceramic : pearl;
  };
  hull(
    shell,
    [
      [nose, 0, -0.07, (tank ? 0.32 : 0.05) * mid, 0.11],
      [-1.78, 0, -0.03, 0.3 * mid, 0.22],
      [-0.83, 0, 0.015, 0.48 * mid, 0.34],
      [-0.13, 0, 0.04, 0.59 * mid, 0.44],
      [0.76, 0, 0.02, 0.61 * mid, 0.41],
      [1.35, 0, -0.01, 0.52 * mid, 0.35],
      [1.87, 0, -0.06, 0.3 * mid, 0.27],
    ],
    topSkin,
  );
  // Dorsal intake behind a blue-black multi-faceted canopy.
  hull(
    shell,
    [
      [-1.08, 0, 0.22, 0.12 * mid, 0.12],
      [-0.6, 0, 0.27, 0.29 * mid, 0.3],
      [-0.05, 0, 0.34, 0.38 * mid, 0.37],
      [0.43, 0, 0.34, 0.35 * mid, 0.34],
      [0.68, 0, 0.29, 0.29 * mid, 0.21],
      [0.83, 0, 0.29, 0.25 * mid, 0.12],
    ],
    (i, j) => {
      if (i >= 3) return j === 7 ? accent : i === 3 ? ceramic : graphite;
      if (j === 7) return ['#335064', '#486275', '#334960'][i];
      if (j === 6 || j === 8) return j === 8 ? '#293e50' : glass;
      return rubber;
    },
  );
  strip(
    shell,
    [
      [-0.053, 0.039, nose + 0.09],
      [0.053, 0.039, nose + 0.09],
      [0.105 * mid, 0.265, -1.21],
      [-0.105 * mid, 0.265, -1.21],
    ],
    accent,
  );
  for (let i = 0; i < 5; i++) {
    const z = 0.83 + i * 0.12,
      y = 0.38 - i * 0.013;
    plate(
      shell,
      [
        [-0.22 * mid, y, z],
        [0.22 * mid, y, z],
        [0.18 * mid, y + 0.019, z + 0.064],
        [-0.18 * mid, y + 0.019, z + 0.064],
      ],
      0.034,
      steel,
      rubber,
    );
  }
  if (light) {
    // A naked spine and knife-like central rudder separate the dart silhouette.
    dorsalFin(shell, 1, -0.03, 0.3, 1.1, 1.18, accent);
    hull(
      shell,
      [
        [1.48, 0, -0.04, 0.25, 0.23],
        [1.87, 0, -0.045, 0.21, 0.2],
        [2.13, 0, -0.045, 0.1, 0.13],
      ],
      steel,
    );
  }
  if (tank) {
    hull(
      shell,
      [
        [0.88, 0, 0.25, 0.37, 0.2],
        [1.17, 0, 0.32, 0.49, 0.35],
        [1.73, 0, 0.24, 0.46, 0.33],
        [2.14, 0, 0.12, 0.28, 0.26],
      ],
      (i, j) => (j === 7 ? ceramic : j > 4 && i === 0 ? accent : graphite),
    );
    for (let i = 0; i < 4; i++) {
      const z = 1.27 + i * 0.11,
        y = 0.64 - (z - 1.17) * 0.18;
      plate(
        shell,
        [
          [-0.22, y, z],
          [0.22, y, z],
          [0.2, y + 0.014, z + 0.055],
          [-0.2, y + 0.014, z + 0.055],
        ],
        0.042,
        steel,
        rubber,
      );
    }
  }
  if (tank) tailDiffuser(shell, lit, 2.14, 0.11, 0.8);
  else if (light) tailDiffuser(shell, lit, 2.13, -0.05, 0.35);
  else tailDiffuser(shell, lit, 1.87, -0.06, 1);
  const exhausts = [];
  for (const side of [-1, 1]) {
    const symmetric = (arr) => arr.map(([x, y, z]) => [side * x, y, z]);
    plate(
      shell,
      symmetric([
        [0.32 * mid, -0.018, -1.13],
        [0.64 * width, -0.035, -0.83],
        [1.56 * width, 0.0, 0.38],
        [1.59 * width, 0.005, 1.45],
        [0.38 * mid, 0.0, 1.07],
      ]),
      0.17,
      steel,
      rubber,
    );
    plate(
      shell,
      symmetric([
        [0.43 * mid, 0.086, -0.58],
        [0.6 * width, 0.076, -0.51],
        [1.47 * width, 0.095, 0.54],
        [1.44 * width, 0.1, 0.91],
        [0.54 * mid, 0.107, 0.43],
      ]),
      0.075,
      accent,
      rubber,
    );
    const p0 = tank ? -2.65 : light ? -2.35 : -1.9;
    const endX = 1.33 * width;
    const endZ = light ? 1.98 : tank ? 2.27 : 2.18;
    const stations = [
      [p0, 0.87, -0.065, tank ? 0.2 : 0.045, 0.16],
      [p0 + 0.51, 0.98, -0.035, 0.21, 0.27],
      [-0.77, 1.1, 0.0, 0.34, 0.36],
      [-0.01, 1.2, 0.04, 0.43, 0.46],
      [0.73, 1.3, 0.07, 0.47, 0.48],
      [1.37, 1.32, 0.03, 0.42, 0.43],
      [endZ - 0.18, 1.33, -0.045, 0.35, 0.36],
    ].map(([z, x, y, w, h]) => [
      z,
      x * side * width,
      y,
      w * nacelle,
      h * (tank ? 1.16 : light ? 0.88 : 1),
    ]);
    hull(shell, stations, (i, j) => {
      if (j === 2 || j === 0 || j === 4) return rubber;
      if (j === 1 || j === 3) return steel;
      if (j === 5 || j === 9) return i >= 4 ? graphite : accent;
      if (i === 0 || i === 4) return accent;
      if (i === 5) return j === 7 ? graphite : steel;
      if (j === 7) return i === 1 ? ceramic : pearl;
      return j === (side === 1 ? 6 : 8) ? ceramic : pearl;
    });
    const crown = (y, h) =>
      y + 0.88 * h * (tank ? 1.16 : light ? 0.88 : 1) + 0.008;
    // Applied panels follow the sill camber rather than floating over it.
    const topY = crown(0.07, 0.48);
    plate(
      shell,
      symmetric([
        [1.12 * width, topY, 0.24],
        [1.42 * width, topY, 0.24],
        [1.48 * width, topY, 0.62],
        [1.17 * width, topY, 0.62],
      ]),
      0.035,
      pearl,
      ceramic,
    );
    strip(
      shell,
      symmetric([
        [1.08 * width, crown(0.04, 0.46), -0.02],
        [1.22 * width, crown(0.04, 0.46), -0.02],
        [1.3 * width, crown(0.07, 0.48), 0.21],
        [1.15 * width, crown(0.07, 0.48), 0.21],
      ]),
      accent,
    );
    const railX = (tank ? 1.72 : light ? 1.35 : 1.62) * width;
    plate(
      shell,
      symmetric([
        [railX - 0.1, 0.06, -0.28],
        [railX + 0.05, 0.09, 0.03],
        [(light ? 1.77 : 1.93) * width, 0.11, 1.45],
        [1.82 * width, 0.08, 1.86],
        [1.53 * width, 0.06, 1.12],
      ]),
      0.11,
      ceramic,
      graphite,
    );
    dorsalFin(
      shell,
      side,
      railX - 0.04,
      0.095,
      tank ? 1.13 : 1.05,
      tank ? 0.72 : light ? 1.12 : 0.93,
      accent,
    );
    if (tank) {
      // Independent blunt ramming shoulders wrap around the leading sponsons.
      hull(
        shell,
        [
          [-2.68, side * 1.01, 0.0, 0.23, 0.23],
          [-2.38, side * 1.09, 0.04, 0.31, 0.35],
          [-1.66, side * 1.18, 0.08, 0.32, 0.4],
          [-1.19, side * 1.25, 0.08, 0.25, 0.34],
        ],
        (i, j) =>
          j < 5 ? rubber : i === 1 ? ceramic : i === 0 ? steel : accent,
      );
      for (let i = 0; i < 3; i++) {
        const z = -2.16 + i * 0.13,
          y = 0.37 + i * 0.018;
        strip(
          shell,
          symmetric([
            [1.04, y, z],
            [1.24, y, z],
            [1.29, y + 0.005, z + 0.06],
            [1.09, y + 0.005, z + 0.06],
          ]),
          graphite,
        );
      }
    }
    for (let j = 0; j < 3; j++) {
      const z = 1.44 + j * 0.106,
        y = crown(0.03, 0.43) - (z - 1.37) * 0.23;
      plate(
        shell,
        symmetric([
          [endX - 0.16 * nacelle, y, z],
          [endX + 0.16 * nacelle, y, z],
          [endX + 0.13 * nacelle, y + 0.016, z + 0.055],
          [endX - 0.14 * nacelle, y + 0.016, z + 0.055],
        ]),
        0.023,
        steel,
        rubber,
      );
    }
    const wy = tank ? 0.31 : light ? 0.2 : 0.25,
      wx = 0.34 * nacelle;
    socket(shell, lit, side * endX, -0.045, endZ, wx, wy, flameColor);
    exhausts.push([side * endX, -0.045, endZ + 0.017, wx, wy]);
    strip(
      lit,
      symmetric([
        [1.57 * width, 0.195, 0.11],
        [1.59 * width, 0.195, 0.13],
        [1.67 * width, 0.205, 0.47],
        [1.65 * width, 0.205, 0.44],
      ]),
      flameColor,
    );
  }
  const body = shell.mesh(paintFor(kind)),
    lamps = lit.mesh(lights);
  const bounds = new THREE.Box3()
    .setFromObject(body)
    .union(new THREE.Box3().setFromObject(lamps));
  const lengthScale = 5.5 / (bounds.max.z - bounds.min.z);
  body.geometry.scale(1, 1, lengthScale);
  lamps.geometry.scale(1, 1, lengthScale);
  for (const nozzle of exhausts) nozzle[2] *= lengthScale;
  return { shell: body, lamps, exhausts };
}

function exhaustPlumes(nozzles, tint) {
  const vertices = [],
    uvs = [],
    origins = [],
    layers = [];
  const vertex = (p, axial, angle, layer, nozzle) => {
    vertices.push(...p);
    uvs.push(axial, angle);
    origins.push(...nozzle.slice(0, 3));
    layers.push(layer);
  };
  for (const nozzle of nozzles) {
    for (const layer of [0, 1]) {
      const count = 12;
      const rings = [
        [0, 0.73],
        [0.18, 0.88],
        [0.53, 0.5],
        [1, 0.014],
      ];
      for (let i = 0; i < rings.length - 1; i++) {
        for (let j = 0; j < count; j++) {
          for (const [row, k] of [
            [i, j],
            [i, j + 1],
            [i + 1, j + 1],
            [i, j],
            [i + 1, j + 1],
            [i + 1, j],
          ]) {
            const [axial, radius] = rings[row],
              a = (k / count) * Math.PI * 2;
            const s = layer === 0 ? 1 : 0.55;
            vertex(
              [
                Math.cos(a) * radius * nozzle[3] * s,
                Math.sin(a) * radius * nozzle[4] * s,
                axial,
              ],
              axial,
              k / count,
              layer,
              nozzle,
            );
          }
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('origin', new THREE.Float32BufferAttribute(origins, 3));
  geometry.setAttribute('layer', new THREE.Float32BufferAttribute(layers, 1));
  geometry.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, 0, nozzles[0][2] + 1),
    3.25,
  );
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uThrust: { value: 0 },
      uDrift: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
    },
    vertexShader: `
      uniform float uTime, uThrust, uDrift;
      attribute vec3 origin;
      attribute float layer;
      varying vec2 vUv;
      varying float vLayer;
      void main(){
        vUv=uv; vLayer=layer;
        float ripple=sin(uv.x*15.-uTime*47.+origin.x*3.)*.025*uv.x;
        vec3 p=position;
        p.xy*=1.+ripple;
        p.z*= (.15+uThrust*.92)*(1.-layer*.32)*(1.+.035*sin(uTime*39.+origin.x));
        p.x-=uDrift*uv.x*uv.x*.35;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(origin+p,1.);
      }`,
    fragmentShader: `
      uniform float uTime,uThrust;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vLayer;
      void main(){
        float fade=pow(max(0.,1.-vUv.x),1.25);
        float ripple=.73+.27*sin(vUv.x*28.-uTime*44.+vUv.y*6.283);
        vec3 color=mix(uTint,vec3(.79,.99,1.),vLayer*.78);
        gl_FragColor=vec4(color,${cameraCoverage}*fade*ripple*(.055+smoothstep(.54,1.9,uThrust)*.52)*(.54+vLayer*.74));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geometry, material);
}

function jetHalos(nozzles, tint) {
  const vertices = [],
    centers = [];
  for (const [x, y, z, rx] of nozzles) {
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      vertices.push(dx, dy, rx);
      centers.push(x, y, z + 0.04);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setAttribute('origin', new THREE.Float32BufferAttribute(centers, 3));
  g.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, 0, nozzles[0][2]),
    3.25,
  );
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(tint) },
      uThrust: { value: 0 },
    },
    vertexShader: `
      attribute vec3 origin; uniform float uThrust; varying vec2 vUv;
      void main(){
        vUv=position.xy;
        vec4 center=modelViewMatrix*vec4(origin,1.);
        vec2 radius=position.z*vec2(2.5,1.55)*(.83+.21*uThrust);
        center.xy+=vUv*radius*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 vUv; uniform vec3 uTint;
      void main(){
        float radial=max(0.,1.-length(vUv));
        gl_FragColor=vec4(uTint,${cameraCoverage}*pow(radial,2.6)*.27);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  return new THREE.Mesh(g, m);
}

const shieldGeometry = new THREE.SphereGeometry(1, 20, 12);
function shieldBubble(kind) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vNormal,vEye; varying vec2 vUv;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        vNormal=normalize(normalMatrix*normal); vEye=-view.xyz; vUv=uv;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float uPower,uTime; varying vec3 vNormal,vEye; varying vec2 vUv;
      void main(){
        float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vEye))),2.3);
        float wave=pow(max(0.,sin(vUv.y*36.-uTime*6.)),14.);
        gl_FragColor=vec4(.18,.85,1.,${cameraCoverage}*uPower*(.41*rim+.09*wave));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(shieldGeometry, material);
  mesh.scale.set(
    kind === 'tank' ? 2.64 : kind === 'speeder' ? 1.95 : 2.42,
    kind === 'speeder' ? 1.56 : 1.28,
    3.6,
  );
  mesh.position.z = kind === 'tank' ? -0.2 : -0.33;
  mesh.visible = false;
  return mesh;
}

const templates = new Map();

export function createCraft(
  kind = 'interceptor',
  { accent, rival = false } = {},
) {
  const livery = new THREE.Color(
    accent ??
      (kind === 'speeder'
        ? '#ff882d'
        : kind === 'tank'
          ? '#b2db52'
          : '#ed3f42'),
  );
  const key = kind + ':' + livery.getHexString() + ':' + rival;
  const flameColor = rival
    ? livery.clone().lerp(new THREE.Color('#76edff'), 0.64)
    : new THREE.Color(reactor);
  if (!templates.has(key))
    templates.set(
      key,
      buildHull(kind, '#' + livery.getHexString(), flameColor),
    );
  const { shell, lamps, exhausts } = templates.get(key);
  const group = new THREE.Group();
  const jets = exhaustPlumes(exhausts, flameColor);
  const glow = jetHalos(exhausts, flameColor);
  const shield = shieldBubble(kind);
  group.name = 'craft-' + kind;
  group.add(shell.clone(), lamps.clone(), jets, glow, shield);
  group.userData.engine = {
    exhausts,
    jets: jets.material.uniforms,
    glow: glow.material.uniforms,
    shield,
  };
  return group;
}

export function updateCraft(
  group,
  { time = 0, thrust = 0, drift = 0, shield = 0 } = {},
) {
  const engine = group.userData.engine;
  engine.jets.uTime.value = time;
  engine.jets.uThrust.value = thrust;
  engine.jets.uDrift.value = drift;
  engine.glow.uThrust.value = thrust;
  engine.shield.visible = shield > 0.005;
  if (engine.shield.visible) {
    engine.shield.material.uniforms.uPower.value = Math.min(shield, 1);
    engine.shield.material.uniforms.uTime.value = time;
  }
}
