import {
  track,
  courseDistance,
  newFrame,
  pickupSites,
  jumps,
  loop,
  gapAt,
  flightHeight,
  wrap,
} from './track.js';
export const types = {
  interceptor: {
    name: 'Vex Interceptor',
    role: 'Balanced interceptor',
    description:
      'Quick turn-in and a steady shield. Carries speed out of a drift.',
    speed: 76,
    grip: 1.04,
    armor: 1,
    ram: 1,
    drive: 1,
    stats: [82, 88, 70],
  },
  speeder: {
    name: 'Nyx Speeder',
    role: 'Featherlight speeder',
    description:
      'Overcharged weapons and the highest top speed. Thin armor rewards clean lines.',
    speed: 83,
    grip: 1.18,
    armor: 0.66,
    ram: 0.66,
    drive: 1.16,
    stats: [100, 95, 40],
  },
  tank: {
    name: 'Atlas Rammer',
    role: 'Armored racing tank',
    description:
      'Heavy armor and brutal contact damage. Use its mass to move rivals off line.',
    speed: 73,
    grip: 0.89,
    armor: 1.65,
    ram: 1.7,
    drive: 0.94,
    stats: [73, 64, 100],
  },
};
export const pilotColors = [
  '#ff766c',
  '#78e1ff',
  '#fbbf68',
  '#ba8fff',
  '#a3f56c',
  '#ea73be',
  '#73ffd8',
];
const names = ['NYX', 'KADE', 'ECHO', 'VOSS', 'SABLE', 'ION', 'HEX'];
const gridLanes = [-3.7, 3.8, -1.1, 5.0, -5.2, 2.3, -2.7];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, rate, dt) =>
  a + (b - a) * (1 - Math.exp(-rate * dt));
export const APEX_CHARGE = 0.42;
export const APEX_WINDOW_END = 1.12;
function driver(id, kind) {
  const you = id === 7;
  return {
    id,
    kind,
    name: you ? 'YOU' : names[id],
    color: you ? '#dfff41' : pilotColors[id],
    s: you ? 0 : 8 + (6 - id) * 6.7,
    x: you ? 0 : gridLanes[id],
    v: 0,
    vx: 0,
    steer: 0,
    bank: 0,
    drift: 0,
    slip: 0,
    cornerTime: 0,
    apexReady: false,
    scraped: false,
    launch: 0,
    gap: null,
    air: 0,
    altitude: 0,
    lift: 1,
    roll: 0,
    rollDirection: 0,
    rollHeld: false,
    rollTap: null,
    ring: false,
    landing: 0,
    energy: 75,
    hp: 100,
    ammo: 1,
    boost: 0,
    burn: 0,
    slow: 0,
    protect: 0,
    flash: 0,
    cool: 0,
    collide: 0,
    lap: 1,
    finish: 0,
    nextShot: 3 + id * 0.73,
    targetLane: gridLanes[id] || 0,
    decision: 0,
    frame: newFrame(),
  };
}
export class Race {
  constructor(kind = 'interceptor') {
    this.reset(kind);
  }
  reset(kind) {
    const kinds = [
      'speeder',
      'interceptor',
      'tank',
      'speeder',
      'tank',
      'interceptor',
      'speeder',
    ];
    this.racers = names.map((_, i) => driver(i, kinds[i]));
    this.player = driver(7, kind);
    this.racers.push(this.player);
    this.elapsed = 0;
    this.lastLapAt = 0;
    this.bestLap = Infinity;
    this.laps = [];
    this.events = [];
    this.shots = [];
    this.done = false;
    this.boostLatch = false;
    this.boostHeld = false;
    this.wake = { source: null, charge: 0, hold: 0 };
    this.spentBend = 0;
    this.maneuvers = { apex: 0, slingshot: 0, evade: 0, rings: 0, rolls: 0 };
    this.pickups = pickupSites.map((site) => ({ ...site, dead: 0 }));
    this.racers.forEach((r) => track.frame(r.s, r.frame));
    this.ranking = [...this.racers];
    this.locked = null;
    this.locked = this.target(this.player);
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }
  updateWake(dt, input) {
    const p = this.player,
      wake = this.wake;
    let nearest = 34,
      source = null;
    if (!p.gap && p.v > 32 && p.burn <= 0 && !input.brake && p.slow <= 0) {
      for (const rival of this.racers) {
        if (rival === p || rival.finish || rival.gap) continue;
        const gap = courseDistance(rival.s, p.s);
        if (
          gap > 4.5 &&
          gap < nearest &&
          Math.abs(rival.x - p.x) < 1.6 + gap * 0.037
        ) {
          nearest = gap;
          source = rival;
        }
      }
    }
    wake.source = source;
    if (source && !input.boost) {
      const wasReady = wake.charge === 1;
      wake.charge = Math.min(1, wake.charge + dt * (1.18 - nearest * 0.01));
      wake.hold = 2;
      if (!wasReady && wake.charge === 1) this.emit('wakeReady', { r: p });
    } else if (wake.charge === 1 && wake.hold > 0) {
      wake.hold -= dt;
    } else {
      wake.charge = Math.max(0, wake.charge - dt * 1.6);
    }
    if (wake.charge === 1 && input.boost && !this.boostHeld) {
      p.launch = p.burn = 1.25;
      wake.charge = wake.hold = 0;
      this.maneuvers.slingshot++;
      this.emit('slingshot', { r: p });
    }
    this.boostHeld = input.boost;
  }
  updateDrift(dt, drifting, steering) {
    const p = this.player;
    if (p.frame.bend * this.spentBend < 0.0015) this.spentBend = 0;
    if (drifting) {
      p.slip = Math.min(2.5, p.slip + dt);
      // Only the inside air-brake in a real bend charges the apex release.
      if (p.frame.bend * steering > 0.0025 && !p.scraped && !this.spentBend)
        p.cornerTime += dt;
      else p.cornerTime = 0;
      const ready = p.cornerTime >= APEX_CHARGE && p.slip <= APEX_WINDOW_END;
      if (ready && !p.apexReady) this.emit('apexReady', { r: p });
      p.apexReady = ready;
      return;
    }
    if (p.slip > 0.39 && !p.scraped) {
      if (p.apexReady) {
        p.burn = Math.max(p.burn, 1.16);
        p.energy = Math.min(100, p.energy + 9);
        this.spentBend = Math.sign(p.frame.bend);
        this.maneuvers.apex++;
        this.emit('perfect', { r: p });
      } else {
        p.burn = Math.max(p.burn, 0.25 + Math.min(p.slip * 0.42, 0.95));
        this.emit('drift', { r: p });
      }
    }
    p.slip = p.cornerTime = 0;
    p.apexReady = p.scraped = false;
  }
  updateFlight(r, previousS, rollInput, steering, dt) {
    const local = wrap(r.s, track.length);
    const previous = local - (r.s - previousS);
    const gap = gapAt(r.s);
    const player = r === this.player;
    if (rollInput && !r.rollHeld)
      r.rollTap = {
        until: this.elapsed + 0.15,
        direction: Math.sign(steering),
      };
    if (r.rollTap && r.rollTap.until < this.elapsed) r.rollTap = null;
    if (gap && !r.gap) {
      r.lift = clamp(0.48 + (r.v - 40) * 0.016, 0.48, 1.08);
      r.ring = false;
      r.rollDirection = r.roll = 0;
      r.slip = r.cornerTime = 0;
      r.apexReady = false;
      if (player) this.emit('takeoff', { r });
    }
    if (gap) {
      r.air = (local - gap.start) / (gap.end - gap.start);
      r.altitude = flightHeight(gap, r.air) * r.lift;
      if (!r.rollDirection && r.rollTap) {
        r.rollDirection = r.rollTap.direction;
        r.rollTap = null;
      }
      if (r.rollDirection) {
        const duration =
          r.kind === 'tank' ? 0.62 : r.kind === 'speeder' ? 0.46 : 0.54;
        r.roll = Math.min(1, r.roll + dt / duration);
      }
      const gate = (gap.start + gap.end) * 0.5;
      if (
        previous < gate &&
        local >= gate &&
        Math.hypot(r.x - gap.lane, r.altitude - gap.height) <= 3.4
      ) {
        r.ring = true;
        r.energy = Math.min(100, r.energy + 15);
        if (player) {
          this.maneuvers.rings++;
          this.emit('ring', { r });
        }
      }
    } else if (r.gap) {
      const cleanRoll = r.roll >= 1;
      const shortRoll = r.rollDirection && !cleanRoll;
      r.air = r.altitude = 0;
      r.landing = 1;
      if (shortRoll) {
        r.v *= 0.82;
        r.hp = Math.max(5, r.hp - 6 / types[r.kind].armor);
      } else if (cleanRoll || r.ring) {
        const stacked = cleanRoll && r.ring;
        r.burn = Math.max(r.burn, stacked ? 1.65 : cleanRoll ? 1.05 : 0.6);
        if (cleanRoll) r.energy = Math.min(100, r.energy + 8);
      }
      if (player) {
        if (cleanRoll) this.maneuvers.rolls++;
        this.emit('landing', { r, cleanRoll, shortRoll });
      }
    } else {
      // Let a late roll settle onto the nearest level attitude after touchdown.
      r.roll = damp(r.roll, r.roll > 0.5 ? 1 : 0, 8.5, dt);
    }
    r.rollHeld = rollInput;
    r.gap = gap;
    if (
      previous < loop.crown &&
      local >= loop.crown &&
      Math.abs(r.x - loop.lane) <= 2.65
    ) {
      r.energy = Math.min(100, r.energy + 17);
      r.burn = Math.max(r.burn, 1.15);
      if (player) this.emit('inversion', { r });
    }
  }
  target(r) {
    let nearest,
      range = 122,
      heldRange = Infinity;
    for (const other of this.racers) {
      const gap = courseDistance(other.s, r.s);
      if (other === r || other.finish || gap <= 1 || gap >= 122) continue;
      if (r === this.player && other === this.locked) heldRange = gap;
      if (gap < range) {
        nearest = other;
        range = gap;
      }
    }
    return heldRange <= range + 8 ? this.locked : nearest;
  }
  fire(r) {
    if (r.ammo <= 0 || r.cool > 0) return false;
    const target = this.target(r),
      power = r.kind === 'speeder' ? 1.35 : 1;
    if (target) {
      this.shots.push({
        s: r.s + 2.5,
        x: r.x,
        from: r,
        to: target,
        life: 1.65,
        v: r.v + 150,
        power,
        altitude: r.altitude,
        acquiring: target === this.player ? 0.82 : 0,
      });
      this.emit('fire', { r });
      if (target === this.player) this.emit('incoming', { r: target });
    } else {
      const nearby = this.racers.filter(
        (a) =>
          a !== r &&
          !a.finish &&
          Math.hypot(
            courseDistance(a.s, r.s),
            a.x - r.x,
            a.altitude - r.altitude,
          ) < 27,
      );
      if (r !== this.player && !nearby.length) return false;
      for (const other of nearby) {
        this.damage(other, 19 * power, r);
        this.emit('burst', { r: other });
      }
      this.shots = this.shots.filter(
        (shot) => shot.to !== r || Math.abs(courseDistance(shot.s, r.s)) > 27,
      );
      this.emit('pulse', { r });
    }
    r.ammo--;
    r.cool = 1.5;
    return true;
  }
  damage(r, amount, source) {
    if (r.protect > 0) {
      r.flash = 0.4;
      return;
    }
    r.hp = Math.max(0, r.hp - amount / types[r.kind].armor);
    r.slow = Math.max(r.slow, 0.58);
    r.flash = 0.7;
    if (!r.hp) {
      r.hp = 68;
      r.v *= 0.5;
      r.protect = 2.2;
      r.slow = 1.05;
      this.emit('reboot', { r, source });
    } else this.emit('hit', { r, source });
  }
  step(dt, input) {
    if (this.done) return;
    this.elapsed += dt;
    for (const p of this.pickups) p.dead = Math.max(0, p.dead - dt);
    const me = this.player;
    this.updateWake(dt, input);
    for (const r of this.racers) {
      const type = types[r.kind],
        isPlayer = r === me,
        fr = r.frame,
        oldS = r.s;
      for (const k of [
        'burn',
        'launch',
        'slow',
        'protect',
        'flash',
        'cool',
        'collide',
      ])
        r[k] = Math.max(0, r[k] - dt);
      let steering,
        brake = false,
        drifting = false,
        boost = false;
      let desiredSpeed = type.speed,
        rollInput = false;
      if (isPlayer) {
        this.locked = this.target(r);
        steering = clamp(input.steer, -1, 1);
        brake = input.brake;
        rollInput = input.drift && Math.abs(steering) > 0.25;
        drifting =
          !r.gap && input.drift && Math.abs(steering) > 0.12 && r.v > 24;
        if (!input.boost) this.boostLatch = false;
        if (input.boost && r.launch <= 0 && r.energy > 4 && !this.boostLatch) {
          boost = true;
          r.energy -= dt * 23;
          if (r.energy <= 4) this.boostLatch = true;
        }
        r.energy = Math.min(
          100,
          r.energy + dt * (drifting ? 9 : boost ? 0 : 2.4),
        );
        if (!r.gap) this.updateDrift(dt, drifting, steering);
        if (input.fire) this.fire(r);
      } else {
        r.decision -= dt;
        r.nextShot -= dt;
        if (r.decision <= 0) {
          const t = this.elapsed + 0.7 * r.id;
          r.targetLane = clamp(
            Math.sin(t * 0.42 + r.id * 2.4) * 4.4 + fr.bend * 95,
            -6.4,
            6.4,
          );
          const close = courseDistance(me.s, r.s);
          if (
            close > -3 &&
            close < 14 &&
            Math.abs(me.x - r.x) < 3.7 &&
            r.id % 3 === 0
          )
            r.targetLane = me.x;
          else {
            const p = this.pickups.find(
              (p) =>
                !p.dead &&
                courseDistance(p.s, r.s) > 12 &&
                courseDistance(p.s, r.s) < 43,
            );
            if (p && r.id % 3 !== 1) r.targetLane = p.x;
          }
          r.decision = 0.45 + (r.id % 4) * 0.12;
        }
        const jump =
          r.gap ||
          jumps.find((j) => {
            const d = courseDistance(j.start, r.s);
            return d > 0 && d < 74;
          });
        const crown = courseDistance(loop.crown, r.s);
        if (jump && r.id % 4 !== 1)
          r.targetLane = jump.lane + Math.sin(r.id * 3 + r.lap) * 1.5;
        else if (crown > 0 && crown < 63 && r.id % 3 === 0)
          r.targetLane = loop.lane;
        steering = clamp(
          (r.targetLane - r.x) * 0.3 + fr.bend * r.v * r.v * 0.0027,
          -0.96,
          0.96,
        );
        rollInput =
          !!r.gap &&
          r.air > 0.08 + (r.id % 3) * 0.075 &&
          (r.id + r.lap) % 3 !== 0;
        drifting =
          !r.gap && Math.abs(fr.bend) > 0.012 && Math.abs(steering) > 0.28;
        const gap = me.s - r.s;
        desiredSpeed =
          (70.5 +
            (6 - r.id) * 0.89 +
            Math.sin(this.elapsed * 0.6 + r.id * 3) * 3.3 +
            clamp(gap * 0.044, -4.5, 13)) *
          (1 - Math.min(0.12, Math.abs(fr.bend) * 4.1));
        if (
          r.energy > 56 &&
          ((gap > 24 && Math.sin(this.elapsed * 0.61 + r.id * 1.7) > 0.76) ||
            (Math.abs(gap) < 16 && r.id % 3 === 2))
        ) {
          r.burn = Math.max(r.burn, 0.95);
          r.energy -= 32;
        }
        r.energy = Math.min(100, r.energy + dt * 2.0);
        if (r.nextShot <= 0) {
          if (this.fire(r)) {
            r.nextShot = 4.5 + r.id * 0.7;
          } else r.nextShot = 0.9;
        }
      }
      r.steer = damp(r.steer, steering, isPlayer ? 12 : 7, dt);
      r.drift = damp(r.drift, drifting ? steering : 0, drifting ? 9 : 5.5, dt);
      r.boost = damp(r.boost, boost || r.burn > 0 ? 1 : 0, 8, dt);
      if (brake) desiredSpeed *= 0.53;
      if (drifting) desiredSpeed *= 0.91;
      desiredSpeed += r.boost * 36 * type.drive - fr.tangent.y * 12;
      if (r.launch > 0) desiredSpeed += 14 * type.drive;
      if (r.slow > 0) desiredSpeed *= 0.66;
      r.v = damp(
        r.v,
        desiredSpeed,
        r.v < desiredSpeed ? (r.boost > 0.2 ? 2.15 : 1.06) : 3.2,
        dt,
      );
      const cornerForce =
        fr.bend * r.v * r.v * (r.gap ? 0.15 : drifting ? 0.34 : 0.63);
      const rolling = r.roll > 0 && r.roll < 1;
      let lateralSpeed = drifting ? 22 : 15.8;
      if (r.gap) lateralSpeed = rolling ? 7 : 13;
      const sideSpeed = r.steer * lateralSpeed * type.grip - cornerForce * 0.14;
      r.vx = damp(r.vx, sideSpeed, drifting ? 5.8 : 7.5, dt);
      r.x += r.vx * dt;
      const rail = type === types.tank ? 8.15 : 8.42;
      if (Math.abs(r.x) >= rail) {
        r.x = Math.sign(r.x) * rail;
        if (!r.gap && r.collide <= 0 && Math.abs(r.vx) > 1.5) {
          r.v *= 0.81;
          r.hp = Math.max(5, r.hp - 5 / type.armor);
          r.vx = -Math.sign(r.x) * 5.5;
          r.collide = 0.68;
          if (r.slip > 0) {
            r.scraped = true;
            r.apexReady = false;
          }
          this.emit('rail', { r });
        }
      }
      r.bank = damp(r.bank, -r.steer * (drifting ? 0.43 : 0.21), 6, dt);
      r.s += r.v * dt;
      track.frame(r.s, fr);
      r.landing = Math.max(0, r.landing - dt * 3.4);
      this.updateFlight(
        r,
        oldS,
        rollInput,
        isPlayer ? steering : Math.sign(steering) || (r.id % 2 ? 1 : -1),
        dt,
      );
      for (const p of this.pickups) {
        const dist = courseDistance(p.s, r.s);
        if (
          p.dead > 0 ||
          dist > 1.6 ||
          dist < -(r.s - oldS + 1.3) ||
          Math.abs(p.x - r.x) > (p.type === 'pad' ? 2.15 : 2.55)
        )
          continue;
        if (p.type === 'pad' && r.lastPad === p && r.s - r.lastPadAt < 20)
          continue;
        if (p.type === 'pad') {
          r.burn = Math.max(r.burn, 0.82);
          r.energy = Math.min(100, r.energy + 12);
        }
        if (p.type === 'shield') {
          r.hp = Math.min(100, r.hp + 38);
          r.protect = 2.6;
        }
        if (p.type === 'weapon') {
          r.ammo = Math.min(3, r.ammo + 1);
        }
        if (p.type !== 'pad') p.dead = 3.2;
        if (p.type === 'pad') {
          r.lastPad = p;
          r.lastPadAt = r.s;
        }
        this.emit('pickup', { r, p });
      }
      if (r.s >= 58 + track.length * r.lap && !r.finish) {
        if (isPlayer) {
          const split = this.elapsed - this.lastLapAt;
          this.laps.push(split);
          this.bestLap = Math.min(this.bestLap, split);
          this.lastLapAt = this.elapsed;
        }
        if (r.lap === 3) {
          r.finish = this.elapsed;
          if (isPlayer) this.done = true;
        } else {
          r.lap++;
          if (isPlayer) this.emit('lap', { r });
        }
      }
    }
    for (let i = 0; i < this.racers.length; i++)
      for (let j = i + 1; j < this.racers.length; j++) {
        const a = this.racers[i],
          b = this.racers[j];
        const along = Math.abs(courseDistance(a.s, b.s)),
          across = Math.abs(a.x - b.x);
        if (
          along > 4.5 ||
          across > 3.35 ||
          Math.abs(a.altitude - b.altitude) > 2.2
        )
          continue;
        const overlap =
          3.35 * Math.sqrt(Math.max(0, 1 - (along / 4.5) ** 2)) - across;
        if (overlap <= 0) continue;
        const dir = Math.sign(a.x - b.x) || 1;
        const share =
          types[b.kind].ram / (types[a.kind].ram + types[b.kind].ram);
        const push = dir * overlap * (1 - Math.exp(-dt * 22));
        a.x = clamp(a.x + push * share, -8.4, 8.4);
        b.x = clamp(b.x - push * (1 - share), -8.4, 8.4);
        if (a.collide > 0 || b.collide > 0) continue;
        a.vx += dir * 8;
        b.vx -= dir * 8;
        a.collide = b.collide = 0.8;
        const attacker =
            a.v + types[a.kind].ram * 16 > b.v + types[b.kind].ram * 16 ? a : b,
          other = attacker === a ? b : a;
        this.damage(other, 9 * types[attacker.kind].ram, attacker);
        other.v *= 0.94;
        this.emit('ram', { r: attacker, other });
      }
    for (const shot of this.shots) {
      if (shot.acquiring > 0) {
        // The seeker stays on the launch rail while the pilot has time to react.
        shot.s = shot.from.s + 2.5;
        shot.x = shot.from.x;
        shot.altitude = shot.from.altitude;
        shot.acquiring = Math.max(0, shot.acquiring - dt);
        const gap = courseDistance(shot.to.s, shot.from.s);
        if (
          gap < 1 ||
          gap > 140 ||
          (Math.abs(shot.to.drift) > 0.65 &&
            Math.abs(shot.to.vx) > 8 &&
            shot.to.slip > 0.2)
        ) {
          shot.life = 0;
          if (gap >= 1 && gap <= 140) {
            this.maneuvers.evade++;
            this.emit('evade', { r: shot.to });
          }
        }
        continue;
      }
      shot.life -= dt;
      const old = shot.s;
      shot.s += shot.v * dt;
      if (shot.to) {
        shot.altitude = damp(shot.altitude, shot.to.altitude, 6, dt);
        shot.x = damp(
          shot.x,
          shot.to.x,
          Math.abs(shot.to.drift) > 0.65 ? 2.6 : 8,
          dt,
        );
        const gap = courseDistance(shot.to.s, old);
        if (
          gap >= -3 &&
          gap <= shot.s - old + 3 &&
          Math.abs(shot.to.x - shot.x) < 3.4 &&
          Math.abs(shot.altitude - shot.to.altitude) < 3
        ) {
          this.damage(shot.to, 31 * shot.power, shot.from);
          shot.to.v *= shot.to.protect > 0 ? 1 : 0.8;
          shot.life = 0;
          this.emit('burst', { r: shot.to });
          if (shot.from === me) this.emit('strike', { r: shot.to });
        } else if (gap < -3) {
          if (shot.to === me) {
            this.maneuvers.evade++;
            this.emit('evade', { r: me });
          }
          shot.to = null;
        }
      }
    }
    this.shots = this.shots.filter((p) => p.life > 0);
    this.ranking.sort((a, b) =>
      a.finish && b.finish
        ? a.finish - b.finish
        : a.finish
          ? -1
          : b.finish
            ? 1
            : b.s - a.s,
    );
  }
}
export function formatTime(s) {
  const ms = Math.floor(s * 1000);
  return (
    String(Math.floor(ms / 60000)).padStart(2, '0') +
    ':' +
    String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
    '.' +
    String(ms % 1000).padStart(3, '0')
  );
}
