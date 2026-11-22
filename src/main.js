import './style.css';
import * as T from 'three';
import { track, wrap, jumps, loop, courseDistance } from './track.js';
import { Race, types, formatTime, APEX_CHARGE } from './race.js';
import { makeRenderer, makeWorld } from './world.js';
import { Visuals } from './visuals.js';
import { Synth } from './sound.js';

const $ = (id) => document.getElementById(id);
const icon = (id) =>
  '<svg aria-hidden="true"><use href="#i-' + id + '"/></svg>';
const read = (key, fallback) => {
  try {
    return localStorage.getItem('rift-runner:' + key) ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem('rift-runner:' + key, value);
  } catch {}
};
const two = (n) => String(n).padStart(2, '0');
function run() {
  const screen = makeRenderer($('game')),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.12, 2200),
    sky = makeWorld(scene);
  let fireQueued = false;
  let selected = read('craft', 'interceptor');
  if (!Object.hasOwn(types, selected)) selected = 'interceptor';
  const race = new Race(selected),
    visual = new Visuals(scene, camera, race),
    sound = new Synth();
  const lockPoint = new T.Vector3();
  const keys = new Set(),
    input = { steer: 0, brake: false, drift: false, boost: false, fire: false };
  let state = 'grid',
    menu = '',
    returnState = 'grid',
    count = 0,
    lastCount = -1,
    time = 0,
    last = 0,
    uiAt = -1,
    acc = 0,
    hudSig = '',
    announceUntil = 0,
    noticeUntil = 0,
    evadedUntil = 0,
    splitUntil = 0,
    rewardUntil = 0,
    rewardName = '',
    lockCandidate = null,
    lockAge = 0,
    flash = 0,
    prevBoost = false,
    badTime = 0,
    slowSample = 0,
    padStart = false,
    hangarOriginal = selected,
    lastFocus;
  function stateTo(s) {
    state = s;
    $('lock').hidden = true;
    document.body.dataset.state = s;
    $('pause').disabled = !['race', 'countdown', 'paused'].includes(s);
    $('hangar').disabled = s !== 'grid';
    $('race-status').textContent =
      {
        grid: 'ON GRID',
        countdown: 'START SEQUENCE',
        race: 'RACE LIVE',
        paused: 'PAUSED',
        finish: 'FINISHED',
      }[s] || 'ON GRID';
    document.querySelector('.live i').classList.toggle('racing', s === 'race');
    sound.update(s, race, track.length);
  }
  function audioUI() {
    const b = $('sound');
    b.innerHTML = icon(sound.muted ? 'muted' : 'sound');
    b.setAttribute('aria-label', sound.muted ? 'Enable audio' : 'Mute audio');
    b.setAttribute('aria-pressed', String(!sound.muted));
  }
  sound.mute(read('muted', 'false') === 'true');
  audioUI();
  function toggleSound() {
    sound.start();
    sound.mute(!sound.muted);
    save('muted', String(sound.muted));
    audioUI();
  }
  function start() {
    if (state !== 'grid') return;
    sound.start();
    keys.clear();
    count = 2.55;
    lastCount = -1;
    stateTo('countdown');
    document.activeElement?.blur();
    $('center-announce').textContent = '3';
    sound.effect('count');
    lastCount = 3;
  }
  function reset(kind = selected) {
    selected = kind;
    fireQueued = false;
    race.reset(kind);
    visual.reset(race);
    sound.resetRace();
    acc = 0;
    time = 0;
    uiAt = -1;
    hudSig = '';
    flash = 0;
    prevBoost = false;
    announceUntil = noticeUntil = evadedUntil = splitUntil = rewardUntil = 0;
    lockCandidate = null;
    lockAge = 0;
    $('notice').textContent = '';
    $('center-announce').textContent = '';
    $('hit').style.opacity = '0';
    $('craft-name').textContent = types[kind].name.toUpperCase();
    keys.clear();
    stateTo('grid');
    updateHUD();
  }
  function announce(s, d = 0.85) {
    $('center-announce').textContent = s;
    announceUntil = time + d;
  }
  function notify(s, d = 1.05) {
    if (time < noticeUntil) return;
    $('notice').textContent = s;
    noticeUntil = time + Math.max(0.95, d);
  }
  function reward(name, effect) {
    rewardName = name;
    rewardUntil = time + 1.05;
    sound.effect(effect);
  }
  function raceEvents() {
    const me = race.player;
    for (const e of race.events) {
      if (e.type === 'burst' || e.type === 'ram') visual.burst(e.r);
      if (e.type === 'pulse') visual.wave(e.r);
      if (e.type === 'strike') {
        notify('DIRECT HIT');
        sound.effect('strike');
      }
      if (e.r !== me && !(e.type === 'ram' && e.other === me)) continue;
      if (e.type === 'takeoff') sound.effect('lift');
      if (e.type === 'ring') sound.effect('ring');
      if (e.type === 'inversion') reward('POLARITY SURGE', 'ring');
      if (e.type === 'landing') {
        const stacked = e.cleanRoll && e.r.ring;
        visual.kick = e.shortRoll ? 0.55 : stacked ? 0.32 : 0.19;
        sound.effect('touchdown');
        if (e.shortRoll) reward('ROUGH LANDING', 'rail');
        else if (stacked || e.cleanRoll || e.r.ring) {
          reward(
            stacked
              ? 'RING + ROLL BOOST'
              : e.cleanRoll
                ? 'BARREL ROLL BOOST'
                : 'RING BOOST',
            'perfect',
          );
          visual.burst(me, false);
        }
      }
      if (e.type === 'pickup') {
        const word = {
          weapon: 'WEAPON CHARGED',
          shield: 'SHIELD FIELD',
          pad: 'BOOST PAD',
        }[e.p.type];
        if (e.p.type === 'pad') reward(word, 'boost');
        else {
          notify(word);
          sound.effect('pickup');
        }
        visual.burst(me, false);
      }
      if (e.type === 'lap') {
        splitUntil = time + 2.8;
        sound.effect('lap');
      }
      if (e.type === 'drift') {
        reward('DRIFT BOOST', 'drift');
      }
      if (e.type === 'perfect') reward('APEX BOOST', 'perfect');
      if (e.type === 'slingshot') reward('SLINGSHOT', 'draft');
      if (e.type === 'apexReady' || e.type === 'wakeReady') {
        rewardUntil = 0;
        sound.effect('charge');
      }
      if (e.type === 'evade') {
        evadedUntil = time + 1.15;
        sound.effect('pickup');
      }
      if (e.type === 'pulse') {
        notify('ION PULSE', 0.8);
        sound.effect('boost');
      }
      if (e.type === 'incoming') {
        sound.effect('incoming');
      }
      if (e.type === 'fire') {
        notify('MISSILE AWAY', 0.7);
        sound.effect('fire');
      }
      if (
        e.type === 'hit' ||
        e.type === 'rail' ||
        e.type === 'reboot' ||
        e.type === 'ram'
      ) {
        visual.kick = e.type === 'rail' ? 0.42 : 0.7;
        flash = 0.34;
        sound.effect(e.type === 'reboot' ? 'hit' : e.type);
        if (e.type !== 'ram' || e.r === me)
          notify(
            {
              hit: 'SHIELD HIT',
              rail: 'RAIL CONTACT',
              ram: 'RAM HIT',
              reboot: 'CORE REBOOT',
            }[e.type],
            0.7,
          );
        if (e.type === 'rail') visual.burst(me);
      }
    }
    race.events.length = 0;
  }
  const mapPts = Array.from(
    { length: 161 },
    (_, i) => track.frame((i / 160) * track.length).p,
  );
  const xs = mapPts.map((p) => p.x),
    zs = mapPts.map((p) => p.z),
    minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs),
    maxZ = Math.max(...zs);
  const scale = Math.min(140 / (maxZ - minZ), 78 / (maxX - minX));
  const mapPoint = (p) => [
    80 + (p.z - (minZ + maxZ) / 2) * scale,
    49 - (p.x - (minX + maxX) / 2) * scale,
  ];
  const mapD =
    'M' +
    mapPts
      .map((p) =>
        mapPoint(p)
          .map((n) => n.toFixed(1))
          .join(','),
      )
      .join('L') +
    'Z';
  $('map').innerHTML =
    '<path d="' +
    mapD +
    '" fill="#14122255" stroke="#151324" stroke-width="5.5"/><path d="' +
    mapD +
    '" fill="none" stroke="#e9e4ef" stroke-width="1.8"/>' +
    [...jumps.map((j) => [j.start, '#d090ff']), [loop.crown, '#ffc86e']]
      .map(([s, tint]) => {
        const [x, y] = mapPoint(track.frame(s).p);
        return (
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="2.0" fill="' +
          tint +
          '" stroke="#21192b" stroke-width=".7"/>'
        );
      })
      .join('') +
    race.racers
      .map(
        (r) =>
          '<circle id="dot-' +
          r.id +
          '" r="' +
          (r === race.player ? 3.7 : 2.3) +
          '" fill="' +
          r.color +
          '" stroke="#21192b" stroke-width="1"/>',
      )
      .join('');
  const dots = race.racers.map((r) => $('dot-' + r.id));
  function updateTechnique(p) {
    let label = '',
      fill = 0,
      ready = false;
    if (p.gap) {
      label = p.rollDirection
        ? p.roll >= 1
          ? 'ROLL COMPLETE'
          : 'BARREL ROLL'
        : 'DRIFT + STEER TO ROLL';
      fill = p.rollDirection ? p.roll : p.air;
      ready = p.roll >= 1;
    } else if (time < rewardUntil) {
      label = rewardName;
      fill = 1;
      ready = true;
    } else if (p.apexReady) {
      label = 'RELEASE DRIFT';
      fill = 1;
      ready = true;
    } else if (race.wake.charge === 1) {
      label = 'BOOST TO SLINGSHOT';
      fill = 1;
      ready = true;
    } else if (p.slip > 0.12 && !p.scraped) {
      label = p.cornerTime > 0 ? 'APEX CHARGE' : 'DRIFT';
      fill = Math.min(1, (p.cornerTime || p.slip) / APEX_CHARGE);
    } else if (race.wake.charge > 0.14) {
      label = 'SLIPSTREAM';
      fill = race.wake.charge;
    }
    const box = $('technique');
    box.hidden = !label || state !== 'race';
    if (box.hidden) return;
    box.classList.toggle('ready', ready);
    $('technique-name').textContent = label;
    $('technique-fill').style.transform = 'scaleX(' + fill + ')';
  }
  function updateHUD() {
    const p = race.player,
      rank = race.ranking.indexOf(p) + 1;
    $('position').textContent = two(rank);
    $('lap').textContent = two(p.lap);
    $('time').textContent = formatTime(race.elapsed);
    $('speed').textContent = String(Math.round(p.v * 9)).padStart(3, '0');
    $('boost-value').textContent = Math.round(p.energy) + '%';
    $('boost-bar').style.transform = 'scaleX(' + p.energy / 100 + ')';
    $('shield-value').textContent = Math.round(p.hp) + '%';
    $('shield-bar').style.transform = 'scaleX(' + p.hp / 100 + ')';
    updateTechnique(p);
    const local = wrap(p.s, track.length);
    const approaching =
      p.gap ||
      jumps.find((j) => {
        const d = courseDistance(j.start, p.s);
        return d > 0 && d < 112 && p.s + d < 58 + 3 * track.length;
      });
    const halo = local > loop.start - 95 && local < loop.end;
    const landmark = $('landmark');
    landmark.hidden = state !== 'race' || (!approaching && !halo);
    if (!landmark.hidden) {
      const title = approaching?.name || loop.name;
      const side = approaching?.lane < 0 ? 'LEFT' : 'RIGHT';
      const instruction = approaching
        ? p.gap
          ? p.ring
            ? 'RING CLEARED'
            : 'AIRBORNE'
          : side + ' RING'
        : local < loop.crown
          ? 'GOLD LANE · RIGHT'
          : 'INVERSION EXIT';
      $('landmark-title').textContent = title;
      $('landmark-line').textContent = instruction;
      landmark.classList.toggle('halo', !approaching);
    }
    const incoming = race.shots.find((shot) => shot.to === p && shot.life > 0);
    const evaded = !incoming && time < evadedUntil;
    $('threat').hidden = (!incoming && !evaded) || state !== 'race';
    $('threat').classList.toggle('evaded', evaded);
    $('threat-name').textContent = evaded ? 'MISSILE EVADED' : incoming?.acquiring ? 'MISSILE LOCK' : 'MISSILE INBOUND';
    $('threat-action').textContent = evaded ? '' : incoming?.acquiring ? 'DRIFT TO BREAK' : 'MOVE OFF LINE';
    const remaining = Math.max(0, (58 + 3 * track.length - p.s) * 2.5);
    $('lap-note').textContent =
      splitUntil > time
        ? (p.lap === 3 ? 'FINAL LAP' : 'LAP SPLIT') +
          ' · ' +
          formatTime(race.laps.at(-1))
        : p.lap === 3 && remaining < 1500
          ? Math.ceil(remaining / 10) * 10 + ' M TO FINISH'
          : '';
    const target = p.ammo ? race.target(p) : null;
    $('weapon').textContent = p.ammo
      ? (target ? 'ARC MISSILE' : 'ION PULSE') +
        (p.ammo > 1 ? ' ×' + p.ammo : '')
      : 'EMPTY';
    let visible = rank > 4 ? [0, rank - 3, rank - 2, rank - 1] : [0, 1, 2, 3];
    const sig = visible.map((i) => i + '-' + race.ranking[i].id).join(',');
    if (sig !== hudSig) {
      $('standings').innerHTML = visible
        .map((i) => {
          const r = race.ranking[i];
          return (
            '<div class="standing ' +
            (r === p ? 'me' : '') +
            '"><b>' +
            two(i + 1) +
            '</b><span>' +
            r.name +
            '</span><i style="background:' +
            (r === p ? '#20241a' : r.color) +
            '"></i></div>'
          );
        })
        .join('');
      hudSig = sig;
    }
    race.racers.forEach((r) => {
      const [x, y] = mapPoint(r.frame.p);
      dots[r.id].setAttribute('cx', x);
      dots[r.id].setAttribute('cy', y);
    });
  }
  function close(restore = true) {
    if (menu === 'hangar' && selected !== hangarOriginal) reset(hangarOriginal);
    $('overlay').hidden = true;
    $('overlay').className = '';
    menu = '';
    keys.clear();
    if (restore && state === 'paused') stateTo(returnState);
    if (restore && lastFocus?.isConnected)
      lastFocus.focus({ preventScroll: true });
  }
  function open(type) {
    if (!menu) {
      lastFocus = document.activeElement;
      returnState = state;
      if (type === 'hangar') hangarOriginal = selected;
    }
    if (state === 'race' || state === 'countdown') stateTo('paused');
    menu = type;
    $('overlay').hidden = false;
    $('overlay').className = type;
    keys.clear();
    const c = $('panel-content');
    $('close').hidden = type === 'finish';
    if (type === 'help') {
      c.innerHTML =
        '<h2 id="panel-title">Flight controls</h2><p>Thrust is automatic. Drift into a bend. When RELEASE DRIFT lights up, let go for an apex boost. Tuck behind a rival until the slipstream fills, then boost to slingshot past.</p>' +
        [
          ['Steer', 'A / D or ← / →'],
          ['Drift / airborne roll', 'Shift + steer'],
          ['Boost', 'Space'],
          ['Fire arc missile', 'F'],
          ['Brake', 'S or ↓'],
          ['Pause', 'Esc / P'],
        ]
          .map(
            ([a, b]) =>
              '<div class="control-row"><span>' +
              a +
              '</span><kbd>' +
              b +
              '</kbd></div>',
          )
          .join('') +
        '<p>Line up with the violet ring before a gap. Once airborne, tap drift while steering to roll. Finish the rotation before touchdown for boost. At the top of the Halo Engine, cross the gold lane for a surge.</p><p>Blue chevrons boost. Green pickups shield. Pink pickups arm a missile, or a close-range pulse with no target ahead. A sharp drift can break an incoming missile lock.</p><button id="back-btn" class="primary">BACK TO CIRCUIT</button>';
      $('back-btn').onclick = () => close();
    } else if (type === 'pause') {
      c.innerHTML =
        '<h2 id="panel-title">Race paused</h2><p>Choir Rift GP · Lap ' +
        two(race.player.lap) +
        ' / 03</p><button class="primary" id="resume">RESUME RACE</button><button class="menu-btn" id="flight">Flight controls</button><button class="menu-btn" id="restart">Restart on grid</button>';
      $('resume').onclick = () => close();
      $('restart').onclick = () => {
        close(false);
        reset();
      };
      $('flight').onclick = () => open('help');
    } else if (type === 'hangar') {
      const k = types[selected];
      c.innerHTML =
        '<h2 id="panel-title">Select craft</h2><div class="craft-nav"><button class="icon-btn" id="prev-craft" aria-label="Previous craft">' +
        icon('left') +
        '</button><strong>' +
        k.name.toUpperCase() +
        '</strong><button class="icon-btn" id="next-craft" aria-label="Next craft">' +
        icon('right') +
        '</button></div><p>' +
        k.description +
        '</p>' +
        ['Speed', 'Handling', 'Armor']
          .map(
            (v, i) =>
              '<div class="stat-row"><span>' +
              v +
              '</span><i><em style="width:' +
              k.stats[i] +
              '%"></em></i></div>',
          )
          .join('') +
        '<button class="primary" id="equip">EQUIP CRAFT</button>';
      const cycle = (n) => {
        const ids = Object.keys(types);
        reset(ids[wrap(ids.indexOf(selected) + n, ids.length)]);
        open('hangar');
      };
      $('prev-craft').onclick = () => cycle(-1);
      $('next-craft').onclick = () => cycle(1);
      $('equip').onclick = () => {
        hangarOriginal = selected;
        save('craft', selected);
        close();
      };
    } else if (type === 'finish') {
      const rank = race.ranking.indexOf(race.player) + 1,
        record = Number(read('record:inversion', 0)),
        best = record ? Math.min(record, race.elapsed) : race.elapsed;
      save('record:inversion', best);
      c.innerHTML =
        '<h2 id="panel-title">' +
        (rank === 1 ? 'Victory' : 'Race complete') +
        '</h2><div class="result-row"><span>Finish position</span><b>' +
        two(rank) +
        ' / 08</b></div>' +
        [
          ['Race time', race.elapsed],
          ['Best lap', race.bestLap],
          ['Circuit record', best],
        ]
          .map(
            ([s, t]) =>
              '<div class="result-row"><span>' +
              s +
              '</span><b>' +
              formatTime(t) +
              '</b></div>',
          )
          .join('') +
        '<div class="result-row"><span>Apex boosts / slingshots</span><b>' +
        race.maneuvers.apex +
        ' / ' +
        race.maneuvers.slingshot +
        '</b></div>' +
        '<div class="result-row"><span>Rings threaded / rolls landed</span><b>' +
        race.maneuvers.rings +
        ' / ' +
        race.maneuvers.rolls +
        '</b></div>' +
        '<button class="primary" id="again">RACE AGAIN</button><button class="menu-btn" id="change-finish">Change craft</button>';
      $('again').onclick = () => {
        close(false);
        reset();
        start();
      };
      $('change-finish').onclick = () => {
        close(false);
        reset();
        open('hangar');
      };
    }
    $('panel')
      .querySelector('button:not([hidden])')
      ?.focus({ preventScroll: true });
  }
  function pause() {
    if (menu) {
      if (menu !== 'finish') close();
    } else if (state === 'race' || state === 'countdown') open('pause');
  }
  $('start').onclick = start;
  $('help').onclick = () => open('help');
  $('pause').onclick = pause;
  $('sound').onclick = toggleSound;
  $('hangar').onclick = () => {
    if (state === 'grid') open('hangar');
  };
  $('close').onclick = () => close();
  $('overlay').onclick = (e) => {
    if (e.target === $('overlay') && menu !== 'finish') close();
  };
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify('FULLSCREEN UNAVAILABLE');
    }
  };
  document.addEventListener('fullscreenchange', () => {
    $('full').setAttribute(
      'aria-label',
      document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen',
    );
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab' && menu) {
      const options = [...$('panel').querySelectorAll('button:not([hidden])')];
      if (e.shiftKey && document.activeElement === options[0]) {
        e.preventDefault();
        options.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === options.at(-1)) {
        e.preventDefault();
        options[0].focus();
      }
      return;
    }
    if (['Escape', 'KeyP', 'KeyH', 'KeyM'].includes(e.code) && !e.repeat) {
      if (e.code === 'Escape' || e.code === 'KeyP') pause();
      if (e.code === 'KeyM') toggleSound();
      if (e.code === 'KeyH' && menu !== 'finish') {
        if (menu === 'help') close();
        else open('help');
      }
      return;
    }
    if (menu) return;
    if (
      e.code === 'Enter' &&
      state === 'grid' &&
      !e.repeat &&
      !(document.activeElement instanceof HTMLButtonElement)
    ) {
      e.preventDefault();
      start();
      return;
    }
    if (
      [
        'Space',
        'ArrowDown',
        'ArrowUp',
        'ArrowLeft',
        'ArrowRight',
        'ShiftLeft',
        'ShiftRight',
        'KeyF',
        'KeyA',
        'KeyD',
        'KeyW',
        'KeyS',
      ].includes(e.code)
    ) {
      if (
        document.activeElement instanceof HTMLButtonElement &&
        e.code === 'Space' &&
        state === 'grid'
      )
        return;
      e.preventDefault();
      keys.add(e.code);
      if (e.code === 'KeyF' && state === 'race' && !e.repeat) fireQueued = true;
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  function suspend() {
    keys.clear();
    if (!menu && (state === 'race' || state === 'countdown')) open('pause');
  }
  window.addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });
  document.querySelectorAll('[data-key]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      keys.add(b.dataset.key);
      if (b.dataset.key === 'KeyF' && state === 'race') fireQueued = true;
    });
    const release = () => keys.delete(b.dataset.key);
    b.addEventListener('lostpointercapture', release);
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
  });
  let padIndex = null;
  window.addEventListener('gamepadconnected', (e) => {
    padIndex = e.gamepad.index;
  });
  window.addEventListener('gamepaddisconnected', (e) => {
    if (e.gamepad.index === padIndex) padIndex = null;
  });
  function readInput() {
    const gamepad =
        padIndex === null ? null : navigator.getGamepads()[padIndex],
      axis = gamepad?.axes[0] || 0,
      buttons = gamepad?.buttons || [];
    const startBtn = !!buttons[9]?.pressed;
    if (startBtn && !padStart) {
      if (state === 'grid' && !menu) start();
      else pause();
    }
    padStart = startBtn;
    const pressed = (...codes) => codes.some((k) => keys.has(k));
    input.steer =
      (pressed('ArrowRight', 'KeyD') ? 1 : 0) -
      (pressed('ArrowLeft', 'KeyA') ? 1 : 0) +
      (Math.abs(axis) > 0.12 ? axis : 0);
    input.brake = pressed('KeyS', 'ArrowDown') || !!buttons[6]?.pressed;
    input.drift =
      pressed('ShiftLeft', 'ShiftRight') ||
      !!buttons[4]?.pressed ||
      !!buttons[5]?.pressed;
    input.boost = keys.has('Space') || !!buttons[0]?.pressed;
    input.fire = fireQueued || keys.has('KeyF') || !!buttons[2]?.pressed;
  }
  function resize() {
    screen.resize(camera);
    visual.initial = true;
  }
  window.addEventListener('resize', resize);
  resize();
  reset();
  const tick = (stamp) => {
    requestAnimationFrame(tick);
    const raw = last ? (stamp - last) / 1000 : 1 / 60;
    last = stamp;
    const dt = Math.min(0.075, raw);
    if (document.hidden) return;
    readInput();
    if (state === 'paused' || state === 'finish') return;
    time += dt;
    if (state === 'countdown') {
      count -= dt;
      const n = Math.ceil(count);
      if (n !== lastCount && n > 0) {
        $('center-announce').textContent = n;
        sound.effect('count');
        lastCount = n;
      }
      if (count <= 0) {
        stateTo('race');
        race.racers.forEach((r) => (r.v = 28));
        announce('GO', 0.68);
        sound.effect('go');
      }
    }
    if (state === 'race') {
      acc += dt;
      while (acc >= 1 / 120 && !race.done) {
        race.step(1 / 120, input);
        fireQueued = false;
        acc -= 1 / 120;
      }
      raceEvents();
      if (
        input.boost &&
        !prevBoost &&
        race.player.energy > 4 &&
        race.player.launch <= 0
      )
        sound.effect('boost');
      prevBoost = input.boost;
    }
    if (announceUntil && time > announceUntil) {
      $('center-announce').textContent = '';
      announceUntil = 0;
    }
    if (noticeUntil && time > noticeUntil) {
      $('notice').textContent = '';
      noticeUntil = 0;
    }
    flash = Math.max(0, flash - dt * 1.2);
    $('hit').style.opacity = String(flash);
    const p = race.player;
    sound.update(state, race, track.length);
    visual.update(race, dt, time, state, sky);
    screen.draw(scene, camera, p.v / 135 + p.boost * 1.4);
    const target = state === 'race' && p.ammo > 0 ? race.target(p) : null;
    const lock = $('lock');
    if (lockCandidate !== target) {
      lockCandidate = target;
      lockAge = 0;
      $('lock-name').textContent = target ? target.name : '';
    }
    lock.hidden = true;
    if (target) {
      lockPoint.copy(visual.ships[target.id].position).project(camera);
      if (
        lockPoint.z > 0 &&
        lockPoint.z < 1 &&
        Math.abs(lockPoint.x) < 0.93 &&
        Math.abs(lockPoint.y) < 0.83
      ) {
        lockAge += dt;
        if (lockAge >= 0.18) {
          lock.hidden = false;
          lock.style.opacity = Math.min(1, (lockAge - 0.18) / 0.12);
          lock.style.left = 50 + 50 * lockPoint.x + '%';
          lock.style.top = 50 - 50 * lockPoint.y + '%';
          const size = Math.min(
            70,
            Math.max(
              17,
              (innerHeight * 2.25) /
                camera.position.distanceTo(visual.ships[target.id].position),
            ),
          );
          lock.style.width = size + 'px';
          lock.style.height = size * 0.6 + 'px';
        }
      } else {
        lockAge = 0;
      }
    }
    if (time - uiAt > 0.045) {
      updateHUD();
      uiAt = time;
    }
    if (race.done) {
      updateHUD();
      stateTo('finish');
      open('finish');
    }
    slowSample++;
    if (raw > 0.03 && raw < 0.4) badTime += 1;
    if (slowSample > 100) {
      if (badTime > 65) screen.reduce(camera);
      slowSample = badTime = 0;
    }
  };
  requestAnimationFrame(tick);
}
try {
  run();
} catch (error) {
  console.error(error);
  document.body.dataset.state = 'error';
  $('overlay').hidden = false;
  $('close').hidden = true;
  $('panel-content').innerHTML =
    '<h2 id="panel-title">Engine offline</h2><p>The renderer needs WebGL 2. Enable hardware acceleration in your browser, then reload the circuit.</p><button class="primary" id="reload">RELOAD CIRCUIT</button>';
  $('reload').onclick = () => location.reload();
}
