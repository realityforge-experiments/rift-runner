import * as T from 'three';
import {
  track,
  onRoad,
  newFrame,
  courseDistance,
  flightSlope,
} from './track.js';
import { createCraft, updateCraft, cameraCoverage } from './craft.js';
import { damp } from './race.js';
const matrix = new T.Matrix4(),
  neg = new T.Vector3(),
  tmp = new T.Vector3(),
  f = newFrame();
const wakeVertices = [
  [0, -1],
  [0, 1],
  [1, -1],
  [1, -1],
  [0, 1],
  [1, 1],
];
function orient(obj, frame) {
  matrix.makeBasis(frame.right, frame.up, neg.copy(frame.tangent).negate());
  obj.quaternion.setFromRotationMatrix(matrix);
}
function decalMaterial(frag, uniforms = {}) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:
      'varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: frag,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
}
const decalPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const shadowMat = decalMaterial(
  `varying vec2 uv0;void main(){vec2 uv=(uv0-.5)*2.;float sh=1.-smoothstep(.25,1.,length(uv));float glow=exp(-7.*dot(uv-vec2(0.,-.62),uv-vec2(0.,-.62)));gl_FragColor=vec4(mix(vec3(.005,.007,.016),vec3(.01,.46,.55),glow*.83),sh*.72);}`,
);
function token(type) {
  const g = new T.Group(),
    shield = type === 'shield',
    col = shield ? new T.Color(0.03, 1.65, 0.94) : new T.Color(2.0, 0.11, 0.46);
  const mat = new T.MeshBasicMaterial({ color: col });
  const frame = new T.Mesh(new T.TorusGeometry(0.87, 0.055, 5, 4), mat);
  frame.rotation.z = Math.PI / 2;
  g.add(frame);
  const glyph = new T.Shape();
  const points = shield
    ? [
        [0, 0.52],
        [0.38, 0.35],
        [0.33, -0.08],
        [0.2, -0.31],
        [0, -0.49],
        [-0.2, -0.31],
        [-0.33, -0.08],
        [-0.38, 0.35],
      ]
    : [
        [0.12, 0.55],
        [-0.4, -0.04],
        [-0.09, -0.04],
        [-0.19, -0.52],
        [0.42, 0.13],
        [0.1, 0.13],
      ];
  points.forEach(([x, y], i) => (i ? glyph.lineTo(x, y) : glyph.moveTo(x, y)));
  glyph.closePath();
  if (shield) {
    const cutout = new T.Path();
    [...points]
      .reverse()
      .forEach(([x, y], i) =>
        i
          ? cutout.lineTo(x * 0.62, y * 0.62)
          : cutout.moveTo(x * 0.62, y * 0.62),
      );
    cutout.closePath();
    glyph.holes.push(cutout);
  }
  g.add(
    new T.Mesh(
      new T.ExtrudeGeometry(glyph, { depth: 0.07, bevelEnabled: false }),
      mat,
    ),
  );
  return g;
}
const shotMat = new T.MeshBasicMaterial({
    color: new T.Color(2.5, 0.19, 0.48),
  }),
  shotGeo = new T.SphereGeometry(1, 6, 4);
const colorBurst = new T.Color();
const chargedTrail = new T.Color(1.4, 1.65, 0.14);
const towTrail = new T.Color(0.13, 1.42, 1.28);
const trailTint = new T.Color();
export class Visuals {
  constructor(scene, camera, sim) {
    this.scene = scene;
    this.camera = camera;
    this.fov = 59;
    this.bank = 0;
    this.kick = 0;
    this.initial = true;
    this.scrollX = 0;
    this.heading = new T.Vector3();
    this.eye = new T.Vector3();
    this.look = new T.Vector3();
    this.up = new T.Vector3();
    this.ships = [];
    this.shadows = [];
    this.picks = [];
    this.shotMeshes = [];
    this.waves = [];
    this.shipCache = new Map();
    this.burstParticles = [];
    const N = 192;
    this.sparkPos = new Float32Array(N * 3);
    this.sparkCol = new Float32Array(N * 3);
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.BufferAttribute(this.sparkPos, 3));
    geom.setAttribute('color', new T.BufferAttribute(this.sparkCol, 3));
    geom.setDrawRange(0, 0);
    this.sparks = new T.Points(
      geom,
      new T.ShaderMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec3 c;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(70./max(1.,-v.z),1.,10.);}`,
        fragmentShader: `varying vec3 c;void main(){float s=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(c,s);}`,
      }),
    );
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
    this.ribbons = [];
    const geo = new T.BufferGeometry();
    this.trailPos = new Float32Array(8 * 2 * 15 * 6 * 3);
    this.trailColor = new Float32Array(this.trailPos.length);
    geo.setAttribute(
      'position',
      new T.BufferAttribute(this.trailPos, 3).setUsage(T.DynamicDrawUsage),
    );
    geo.setAttribute(
      'color',
      new T.BufferAttribute(this.trailColor, 3).setUsage(T.DynamicDrawUsage),
    );
    this.wakes = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.57,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.wakes.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <alphamap_fragment>',
        '#include <alphamap_fragment>\ndiffuseColor.a *= ' +
          cameraCoverage +
          ';',
      );
    };
    this.wakes.frustumCulled = false;
    scene.add(this.wakes);
    this.reset(sim);
  }
  reset(sim) {
    this.initial = true;
    this.kick = 0;
    this.bank = 0;
    this.scrollX = 0;
    this.burstParticles.length = 0;
    for (const wave of this.waves) wave.visible = false;
    this.ships.forEach((o) => o.removeFromParent());
    this.shadows.forEach((o) => o.removeFromParent());
    this.ships = sim.racers.map((r) => {
      const key = r.id + '-' + r.kind;
      if (!this.shipCache.has(key))
        this.shipCache.set(
          key,
          createCraft(
            r.kind,
            r === sim.player ? {} : { accent: r.color, rival: true },
          ),
        );
      const g = this.shipCache.get(key);
      this.scene.add(g);
      return g;
    });
    this.shadows = sim.racers.map(() => {
      const s = new T.Mesh(decalPlane, shadowMat);
      s.scale.set(5.1, 1, 6.7);
      this.scene.add(s);
      return s;
    });
    this.ribbons = sim.racers.map(() => []);
    this.wakeColors = sim.racers.map((r) =>
      r === sim.player
        ? new T.Color(0.02, 1.4, 1.7)
        : new T.Color(r.color).multiplyScalar(1.2),
    );
    this.trailClock = 0;
    if (!this.picks.length)
      this.picks = sim.pickups.map((p) => {
        if (p.type === 'pad') return null;
        const obj = token(p.type);
        this.scene.add(obj);
        return obj;
      });
  }
  wave(r) {
    let mesh = this.waves.find((w) => !w.visible);
    if (!mesh) {
      mesh = new T.Mesh(
        new T.RingGeometry(0.91, 1, 64).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: 0xff4abd,
          transparent: true,
          blending: T.AdditiveBlending,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      this.scene.add(mesh);
      this.waves.push(mesh);
    }
    mesh.visible = true;
    mesh.userData.life = 0.47;
    onRoad(r.frame, r.x, 0.95 + r.altitude, mesh.position);
    orient(mesh, r.frame);
  }
  burst(r, impact = true) {
    const pt = onRoad(r.frame, r.x, 1.1 + r.altitude);
    const color = impact ? 0xff9863 : 0x68ffeb;
    for (let i = 0; i < (impact ? 28 : 15); i++)
      this.burstParticles.push({
        p: pt.clone(),
        v: new T.Vector3(
          (Math.random() - 0.5) * 21,
          Math.random() * 10,
          (Math.random() - 0.5) * 21,
        ).addScaledVector(r.frame.tangent, r.v * 0.45),
        life: 0.25 + Math.random() * 0.4,
        color,
      });
  }
  update(sim, dt, time, state, sky) {
    const p = sim.player,
      cam = this.camera,
      grid = state === 'grid' || state === 'countdown';
    const nowDrift = Math.abs(p.drift),
      v = p.v;
    for (const r of sim.racers) {
      const g = this.ships[r.id],
        sh = this.shadows[r.id],
        fr = r.frame;
      onRoad(
        fr,
        r.x,
        0.93 +
          r.altitude +
          Math.sin(time * 4 + r.id * 1.6) * 0.055 -
          0.65 * r.landing * Math.sin(Math.PI * r.landing),
        g.position,
      );
      orient(g, fr);
      g.rotateY(-r.drift * 0.29 - r.steer * 0.06);
      if (r.gap)
        g.rotateX(Math.atan(flightSlope(r.gap, r.air) * r.lift) * 0.72);
      const roll = r.roll * r.roll * (3 - 2 * r.roll);
      g.rotateZ(r.bank - r.rollDirection * roll * Math.PI * 2);
      updateCraft(g, {
        time: time + r.id,
        thrust: grid ? 0.38 : Math.min(2, 0.27 + r.v / 98 + r.boost * 0.9),
        drift: r.drift,
        shield:
          r.protect > 0.05
            ? 0.48 + Math.min(0.4, r.protect * 0.14)
            : r.flash * 0.8,
      });
      onRoad(fr, r.x, 0.065, sh.position);
      sh.visible = !r.gap;
      orient(sh, fr);
    }
    this.trailClock += dt;
    const sample = this.trailClock >= 0.021;
    if (sample) this.trailClock = 0;
    let idx = 0;
    for (const r of sim.racers) {
      const hist = this.ribbons[r.id],
        g = this.ships[r.id];
      if (grid || r.v < 6) continue;
      g.updateMatrixWorld();
      if (sample || !hist.length) {
        const nodes =
          hist.length === 16 ? hist.pop() : [new T.Vector3(), new T.Vector3()];
        hist.unshift(nodes);
      }
      for (let side = 0; side < 2; side++)
        hist[0][side]
          .fromArray(g.userData.engine.exhausts[side])
          .applyMatrix4(g.matrixWorld);
      const col = trailTint.copy(this.wakeColors[r.id]);
      if (r === sim.wake.source) col.lerp(towTrail, 0.8);
      if (r === p && (p.apexReady || p.launch > 0)) col.copy(chargedTrail);
      for (let i = 0; i < hist.length - 1; i++)
        for (let side = 0; side < 2; side++) {
          for (const [offset, e] of wakeVertices) {
            const j = i + offset;
            const age = 1 - j / 15,
              pt = hist[j][side],
              width = age * (0.065 + r.boost * 0.12);
            tmp.copy(pt).addScaledVector(r.frame.right, e * width);
            this.trailPos[idx] = tmp.x;
            this.trailColor[idx++] = col.r * age;
            this.trailPos[idx] = tmp.y;
            this.trailColor[idx++] = col.g * age;
            this.trailPos[idx] = tmp.z;
            this.trailColor[idx++] = col.b * age;
          }
        }
    }
    this.wakes.geometry.setDrawRange(0, idx / 3);
    this.wakes.geometry.attributes.position.needsUpdate = true;
    this.wakes.geometry.attributes.color.needsUpdate = true;
    sim.pickups.forEach((pick, i) => {
      const obj = this.picks[i];
      if (!obj) return;
      const ahead = courseDistance(pick.s, p.s);
      obj.visible = pick.dead <= 0 && ahead > -50 && ahead < 340;
      if (!obj.visible) return;
      track.frame(pick.s, f);
      orient(obj, f);
      onRoad(f, pick.x, 1.5 + 0.14 * Math.sin(time * 3 + i), obj.position);
      obj.rotateY(Math.sin(time * 2.5 + i) * 0.32);
    });
    sim.shots.forEach((shot, i) => {
      if (!this.shotMeshes[i]) {
        const m = new T.Mesh(shotGeo, shotMat);
        m.scale.set(0.15, 0.15, 1.9);
        this.scene.add(m);
        this.shotMeshes.push(m);
      }
      const m = this.shotMeshes[i];
      m.visible = shot.acquiring <= 0;
      if (!m.visible) return;
      track.frame(shot.s, f);
      onRoad(f, shot.x, 1.05 + shot.altitude, m.position);
      orient(m, f);
    });
    for (let i = sim.shots.length; i < this.shotMeshes.length; i++)
      this.shotMeshes[i].visible = false;
    this.burstParticles = this.burstParticles
      .filter((s) => s.life > 0)
      .slice(-192);
    this.burstParticles.forEach((s, i) => {
      s.life -= dt;
      s.v.y -= dt * 11;
      s.p.addScaledVector(s.v, dt);
      s.p.toArray(this.sparkPos, i * 3);
      colorBurst
        .setHex(s.color)
        .multiplyScalar(Math.min(2, s.life * 5))
        .toArray(this.sparkCol, i * 3);
    });
    this.sparks.geometry.setDrawRange(0, this.burstParticles.length);
    this.sparks.geometry.attributes.position.needsUpdate = true;
    this.sparks.geometry.attributes.color.needsUpdate = true;
    for (const wave of this.waves) {
      if (!wave.visible) continue;
      wave.userData.life -= dt;
      const t = 1 - wave.userData.life / 0.47;
      wave.scale.setScalar(1 + 27 * t);
      wave.material.opacity = Math.max(0, 1 - t);
      wave.visible = t < 1;
    }
    const portrait = cam.aspect < 0.95,
      fr = p.frame;
    this.scrollX = damp(this.scrollX, p.x, 7.9, dt);
    const dist = (portrait ? 12.5 : 10.15) + p.boost * 1.15 + nowDrift * 0.5;
    // A single moving mount keeps the hull framed when the two ends of the
    // camera boom would otherwise sample different track banks at a crest.
    track.frame(p.s + 6, f);
    tmp.copy(f.tangent);
    if (p.gap)
      tmp
        .addScaledVector(fr.up, flightSlope(p.gap, p.air) * p.lift * 0.4)
        .normalize();
    this.heading
      .lerp(tmp, this.initial ? 1 : 1 - Math.exp(-dt * 13))
      .normalize();
    this.bank = damp(
      this.bank,
      fr.bank * 0.6 + p.bank * (grid ? 0 : 0.31),
      4,
      dt,
    );
    // The unbanked track axle stays well-defined through both verticals.
    this.up
      .copy(fr.right)
      .applyAxisAngle(fr.tangent, -fr.bank)
      .cross(this.heading)
      .normalize();
    this.up.applyAxisAngle(this.heading, this.bank);
    onRoad(fr, this.scrollX, 0.93 + p.altitude, this.eye);
    this.eye
      .addScaledVector(this.heading, -dist)
      .addScaledVector(this.up, portrait ? 3.64 : 3.02)
      .addScaledVector(fr.right, grid ? 0.58 : 0);
    track.frame(p.s - dist, f);
    const clearance = tmp.subVectors(this.eye, f.p).dot(f.up);
    if (clearance < 2.15) this.eye.addScaledVector(f.up, 2.15 - clearance);
    this.kick = Math.max(0, this.kick - dt * 2.2);
    this.eye.addScaledVector(fr.right, Math.sin(time * 71) * this.kick * 0.25);
    this.eye.y += Math.cos(time * 53) * this.kick * 0.15;
    onRoad(
      fr,
      this.scrollX + (p.x - this.scrollX) * 0.5,
      0.93 + p.altitude,
      this.look,
    );
    this.look
      .addScaledVector(this.heading, 12.8 + v * 0.029)
      .addScaledVector(this.up, portrait ? 0.45 : 0.7);
    cam.position.copy(this.eye);
    cam.up.copy(this.up);
    cam.lookAt(this.look);
    const fov =
      (portrait ? 68 : 57) +
      Math.min(v / 80, 1) * 6 +
      p.boost * 9 +
      nowDrift * 2 +
      Math.min(3.5, p.altitude * 0.26);
    this.fov = this.initial ? fov : damp(this.fov, fov, 4.4, dt);
    cam.fov = this.fov;
    cam.updateProjectionMatrix();
    sky.position.copy(cam.position);
    sky.material.uniforms.clock.value = time;
    this.initial = false;
  }
}
