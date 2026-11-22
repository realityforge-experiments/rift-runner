// Scale degrees of F-sharp minor. Melodies are written in sixteenth notes:
// onset, length, degree. Held notes leave space for the bass to answer.
const scale = [66, 68, 69, 71, 73, 74, 76];
const melody = (degree) => scale[degree % 7] + 12 * Math.floor(degree / 7);

const harmony = {
  'F#m': [30, 57, 61, 64, 68],
  D: [26, 57, 61, 64, 66],
  A: [33, 57, 59, 61, 64],
  E: [28, 56, 59, 64, 66],
  Bm: [35, 57, 59, 62, 66],
  'C#7': [37, 56, 59, 65, 68],
};
const changes = [
  ['F#m', 'D', 'A', 'E', 'F#m', 'D', 'Bm', 'C#7'],
  ['Bm', 'D', 'F#m', 'E', 'Bm', 'A', 'D', 'C#7'],
  ['F#m', 'D', 'A', 'E', 'D', 'Bm', 'F#m', 'C#7'],
];
const hooks = [
  [
    [[0, 4, 4], [6, 2, 2], [9, 2, 3], [12, 3, 0]],
    [[2, 3, 2], [6, 1, 4], [8, 6, 5]],
    [[0, 3, 4], [4, 2, 2], [7, 3, 3], [12, 2, 4], [15, 1, 6]],
    [[0, 7, 3], [10, 2, 1], [13, 2, 6]],
    [[0, 4, 4], [6, 2, 2], [9, 2, 3], [12, 3, 7]],
    [[2, 2, 5], [5, 2, 4], [8, 6, 2]],
    [[0, 5, 3], [7, 2, 2], [11, 3, 0]],
    [[0, 6, 1], [9, 2, 4], [13, 2, 3]],
  ], [
    [[0, 5, 3], [7, 2, 5], [11, 3, 7]],
    [[0, 3, 5], [4, 2, 4], [8, 5, 2], [14, 1, 3]],
    [[0, 3, 4], [6, 3, 7], [10, 2, 6], [13, 2, 4]],
    [[2, 6, 3], [10, 2, 6], [14, 2, 8]],
    [[0, 5, 7], [7, 2, 5], [11, 3, 3]],
    [[0, 3, 4], [5, 2, 6], [9, 5, 9]],
    [[0, 5, 7], [7, 3, 5], [12, 2, 4]],
    [[0, 6, 1], [9, 2, 3], [12, 3, 4]],
  ], [
    [[0, 5, 7], [6, 2, 6], [9, 4, 4], [14, 2, 2]],
    [[0, 6, 5], [8, 2, 7], [12, 3, 9]],
    [[0, 4, 6], [6, 2, 4], [9, 3, 2], [13, 2, 4]],
    [[0, 6, 3], [8, 2, 6], [11, 4, 8]],
    [[0, 5, 7], [6, 2, 9], [9, 4, 11]],
    [[0, 4, 10], [5, 3, 7], [10, 4, 5]],
    [[0, 3, 7], [4, 2, 6], [7, 3, 4], [12, 3, 2]],
    [[0, 5, 4], [6, 2, 3], [9, 2, 1], [12, 3, 4]],
  ],
];
const arpOrder = [0, 2, 1, 3, 2, 1, 3, 0];

export class RaceScore {
  constructor(synth) {
    this.synth = synth;
    this.reset();
  }
  reset() {
    this.tick = 0;
    this.section = 0;
    this.sectionBar = 0;
    this.intensity = 0.2;
    this.tactical = 0;
    this.tempo = 139;
    this.lastRank = null;
    this.home = 0;
    this.air = 0;
    this.inversion = 0;
    this.wantedSection = 0;
  }

  follow(race, length, dt) {
    const player = race.player;
    const rank = race.ranking.indexOf(player) + 1;
    this.air = player.gap ? Math.sin(Math.PI * player.air) : 0;
    this.inversion = Math.max(0, -player.frame.up.y);
    const progress = Math.min(1, player.s / (3 * length + 58));
    let traffic = 0,
      behind = 0;
    for (const rival of race.racers) {
      if (rival === player || rival.finish) continue;
      const gap = rival.s - player.s;
      const proximity = Math.max(0, 1 - Math.abs(gap) / Math.max(23, player.v * 0.85));
      traffic += proximity;
      if (gap < 0) behind = Math.max(behind, proximity);
    }
    this.tactical *= Math.exp(-dt / 1.5);
    if (race.shots.some((shot) => shot.to === player)) this.tactical = 1;
    if (this.lastRank !== null && rank !== this.lastRank)
      this.tactical = Math.max(this.tactical, 0.65);
    this.lastRank = rank;
    const contact = Math.min(1, traffic / 2.1);
    const fight = rank === 1 ? behind : contact * (0.55 + rank / 15);
    this.home = Math.max(0, (progress - 0.81) / 0.19);
    this.wantedSection = Math.min(2, player.lap - 1);
    const target = Math.min(
      1,
      0.18 +
        0.34 * progress +
        0.22 * fight +
        0.16 * this.tactical +
        0.075 * player.boost +
        0.055 * Math.abs(player.drift) +
        0.33 * this.home,
    );
    const response = target > this.intensity ? 0.38 : 2.1;
    this.intensity += (target - this.intensity) * (1 - Math.exp(-dt / response));
    const tempo = 139 + 6 * this.wantedSection + 5 * this.intensity + 4 * this.home;
    this.tempo += (tempo - this.tempo) * (1 - Math.exp(-dt / 2.5));
  }

  play(at) {
    const s = this.synth,
      tick = this.tick++,
      beat = tick % 16,
      bar = Math.floor(tick / 16);
    if (beat === 0 && this.section !== this.wantedSection) {
      this.section = this.wantedSection;
      this.sectionBar = bar;
    }
    const part = this.section,
      barInPart = bar - this.sectionBar,
      phrase = barInPart % 8;
    const chord = harmony[changes[part][phrase]];
    const step = 15 / this.tempo,
      heat = this.intensity;
    const quietBar = barInPart % 16 === 7 && this.home < 0.7;
    const fill = phrase === 7 && beat >= 12;
    const time = at + (beat % 2 ? step * 0.055 : 0);
    if (s.muted) return step;

    // A four-on-the-floor launch gives way to a broken kick on the pursuit lap.
    const kicks = part === 1 ? [0, 3, 7, 10] : [0, 4, 8, 12];
    if (kicks.includes(beat) && !(quietBar && beat >= 12)) s.drum('kick', at, 0.8 - 0.64 * this.air);
    if ((beat === 4 || beat === 12) && !(quietBar && beat === 12))
      s.drum('snare', at, (0.68 + 0.13 * heat) * (1 - 0.42 * this.air));
    if (heat > 0.43 && (beat === 3 || (phrase % 2 && beat === 10))) s.drum('snare', time, 0.16);
    if (heat > 0.76 && beat === 14 && phrase % 2 === 0) s.drum('kick', at, 0.5);
    if (beat % 2 === 0 || heat > 0.69) {
      const offbeat = beat % 4 === 2;
      s.drum(
        offbeat ? 'open' : 'hat',
        time,
        offbeat ? 0.42 + 0.1 * heat : beat % 2 ? 0.18 : 0.27,
        beat % 4 < 2 ? -0.36 : 0.4,
      );
    }
    if (fill && (beat % 2 === 0 || heat > 0.55))
      s.drum('snare', time, 0.2 + 0.074 * (beat - 12), (beat - 13.5) * 0.23);
    if (beat === 0 && (barInPart === 0 || (phrase === 0 && heat > 0.5))) s.drum('crash', at, 0.47);
    // Compress the fill into successively shorter subdivisions on the run to the line.
    if (this.home > 0.58 && (beat === 7 || beat === 15))
      s.drum('tom', time, 0.4 + 0.18 * this.home, beat === 7 ? -0.4 : 0.4);
    if (this.home > 0.83 && (beat % 4 === 3 || (this.home > 0.93 && beat % 2 === 1)))
      s.drum('snare', time, 0.2 + 0.17 * this.home, beat % 4 === 3 ? 0.31 : -0.28);
    if (beat === 8 && ((phrase === 7 && heat > 0.4) || (this.home > 0.68 && bar % 2 === 1)))
      s.drum('rise', at, 0.48, 0.15, step * 8);

    const bassPattern = part === 1 ? [0, 3, 6, 8, 11, 14] : [0, 2, 6, 8, 10, 14];
    if (bassPattern.includes(beat) || (heat > 0.63 && (beat === 7 || beat === 15))) {
      const octave = beat === 6 || beat === 14 || beat === 15;
      const pitch = chord[0] + (octave ? 12 : 0) + (beat === 15 && phrase % 2 ? 7 : 0);
      s.note(
        'bass',
        pitch,
        time + 0.009,
        step * (octave ? 0.74 : 1.45),
        octave ? 0.79 : 1,
        0,
        heat,
      );
    }

    if (beat === 0) {
      for (let i = 1; i <= 4; i++)
        s.note(
          'pad',
          chord[i],
          at + i * 0.009,
          step * (quietBar ? 10.8 : 13.7),
          1,
          [-0.68, 0.42, -0.32, 0.73][i - 1],
          heat,
        );
    }
    if (part >= 1 && (beat === 2 || beat === 10 || (heat > 0.65 && beat === 14))) {
      for (let i = 2; i <= 4; i++)
        s.note('stab', chord[i], time, step * 0.85, 0.88, (i - 3) * 0.49, heat);
    }

    for (const [onset, length, degree] of hooks[part][phrase]) {
      if (beat !== onset) continue;
      const pitch = melody(degree);
      s.note('lead', pitch, time, step * length * 0.91, 1, -0.12, heat);
      if (part === 2 && (this.home > 0.35 || length > 3))
        s.note('harmony', pitch - 12, time + 0.012, step * length, 1, 0.35, heat);
    }

    // Thin the backbeat over open sky. An octave pair sounds over the inverted crown.
    if (this.inversion > 0.28 && beat % 4 === 0) {
      const pitch = chord[1 + (beat / 4 + phrase) % 4];
      s.note('harmony', pitch + 12, time, step * 3.4, 0.85 * this.inversion, -0.52, heat);
      s.note('arp', pitch + 24, time + step * 0.5, step * 1.6, 0.68 * this.inversion, 0.52, heat);
    }

    // The opposing stereo ostinato cuts in when rivals run close.
    if (
      (heat > 0.37 && beat % 4 === 2) ||
      (heat > 0.54 && beat % 2 === 0) ||
      (this.home > 0.58 && beat % 4 === 3)
    ) {
      const index = arpOrder[(Math.floor(beat / 2) + phrase) % 8] + 1;
      s.note(
        'arp',
        chord[index] + 12,
        time,
        step * 0.54,
        0.65 + 0.35 * heat,
        beat % 4 < 2 ? 0.61 : -0.55,
        heat,
      );
    }
    return step;
  }

  finish(at, won) {
    const s = this.synth,
      beat = 60 / this.tempo;
    // A dominant pickup resolves to the tonic and lets the harmony ring out.
    [61, 65, 68, 71].forEach((n, i) =>
      s.note('pad', n, at, beat * 0.68, 1, (i - 1.5) * 0.39, 0.65),
    );
    s.drum('snare', at, 0.62);
    const down = at + beat * 0.75;
    s.drum('kick', down, 0.9);
    s.drum('crash', down, 0.65);
    s.note('bass', 30, down, beat * 2.8, 1, 0, 0.4);
    const resolved = won ? [57, 61, 66, 68, 73] : [57, 61, 64, 66];
    resolved.forEach((n, i) =>
      s.note('pad', n, down + i * 0.017, beat * 3.2, 1.2, -0.65 + i * 0.31, 0.7),
    );
    (won ? [73, 76, 78, 85] : [73, 71, 69, 66]).forEach((n, i) =>
      s.note('lead', n, down + i * beat * 0.45, beat * (i === 3 ? 1.65 : 0.32), 1, -0.1, 0.85),
    );
  }
}
