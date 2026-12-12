// 借星 · 夜航 / Original score and sound effects, synthesized locally.
(() => {
  'use strict';

  // Six eighth notes per bar. The left hand breaks a four-note chord beneath
  // the melody. A second pass changes the picking order and answers the tune.
  const score = [
    [[38, 57, 62, 66], [69, 0, 74, 76, 0, 0]],
    [[37, 57, 64, 69], [0, 0, 73, 71, 0, 69]],
    [[35, 54, 62, 69], [66, 0, 0, 0, 69, 71]],
    [[43, 59, 62, 66], [74, 0, 0, 0, 0, 0]],
    [[42, 57, 62, 69], [0, 0, 74, 78, 0, 76]],
    [[40, 55, 62, 66], [71, 0, 0, 69, 0, 0]],
    [[45, 57, 62, 64], [0, 0, 64, 69, 0, 71]],
    [[38, 57, 62, 66], [69, 0, 0, 0, 0, 0]],
    [[35, 54, 62, 69], [66, 0, 71, 74, 0, 0]],
    [[42, 57, 61, 64], [0, 0, 73, 76, 0, 78]],
    [[43, 59, 62, 69], [81, 0, 0, 0, 78, 76]],
    [[45, 57, 62, 66], [74, 0, 0, 0, 0, 0]],
    [[40, 59, 62, 66], [0, 0, 69, 71, 0, 74]],
    [[45, 57, 61, 64], [76, 0, 0, 73, 0, 69]],
    [[38, 57, 62, 66], [0, 0, 66, 64, 0, 0]],
    [[38, 57, 64, 66], [62, 0, 0, 0, 0, 0]]
  ];
  const scale = [69, 71, 74, 76, 78, 81, 83, 86];
  const voices = new Set();
  let ctx, output, mix, felt, paper;
  let enabled = true, unlocked = false;
  let beat = 0, nextBeat = 0, timer, suspendTimer;

  function init() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    output = ctx.createGain();
    output.gain.value = 0;
    output.connect(ctx.destination);
    mix = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    mix.connect(limiter).connect(output);
    felt = ctx.createPeriodicWave(new Float32Array(5), Float32Array.of(0, 1, .27, .09, .04));

    // A short diffuse stereo room and the sound of air along a paper wing.
    const room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const samples = impulse.getChannelData(ch);
      let soft = 0;
      for (let i = 0; i < samples.length; i++) {
        soft = soft * .78 + .22 * (Math.random() * 2 - 1);
        samples[i] = soft * (1 - i / samples.length) ** 4;
      }
    }
    room.buffer = impulse;
    const send = ctx.createGain();
    send.gain.value = .24;
    mix.connect(send).connect(room).connect(limiter);
    paper = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .7), ctx.sampleRate);
    const noise = paper.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  }

  function start(source, time, length) {
    voices.add(source);
    source.onended = () => voices.delete(source);
    source.start(time);
    source.stop(time + length + .02);
  }

  function envelope(time, length, volume, attack, pan) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + attack);
    gain.gain.exponentialRampToValueAtTime(.00001, time + length);
    if (ctx.createStereoPanner && pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner).connect(mix);
    } else gain.connect(mix);
    return gain;
  }

  function note(midi, time, length, volume, pan = 0, bell = false) {
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    const body = ctx.createOscillator();
    if (!bell) body.setPeriodicWave(felt);
    body.frequency.value = frequency;
    body.connect(envelope(time, length, volume, bell ? .008 : .022, pan));
    start(body, time, length);
    // A gently stretched partial gives each attack a different color.
    const edge = ctx.createOscillator();
    edge.frequency.value = frequency * (bell ? 4.014 : 2.006);
    edge.connect(envelope(time, length * .32, volume * (bell ? .105 : .19), .005, pan));
    start(edge, time, length * .32);
  }

  function wing(time) {
    const air = ctx.createBufferSource();
    air.buffer = paper;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .86;
    filter.frequency.setValueAtTime(500, time);
    filter.frequency.exponentialRampToValueAtTime(1950, time + .12);
    filter.frequency.exponentialRampToValueAtTime(530, time + .54);
    air.connect(filter).connect(envelope(time, .68, .13, .115, 0));
    start(air, time, .68);
  }

  // Schedule on the audio clock, leaving a small margin for busy UI frames.
  function schedule() {
    const now = ctx.currentTime;
    if (nextBeat < now) nextBeat = now + .04;
    while (nextBeat < now + .32) {
      const bar = Math.floor(beat / 6);
      const [chord, tune] = score[bar % score.length];
      const k = beat % 6;
      const answer = bar >= score.length;
      const hand = (answer ? [0, 2, -1, 1, 3, -1] : [0, 1, -1, 3, 2, -1])[k];
      if (hand >= 0) note(chord[hand], nextBeat, hand ? 2.6 : 4, hand ? .052 : .081, -.24);
      if (tune[k]) note(tune[k], nextBeat + .03, 2.95, .074, .23);
      if (answer && k === 4 && bar % 2) note(chord[2] + 12, nextBeat, 2.4, .035, .4, true);
      nextBeat += .402;
      beat = (beat + 1) % (score.length * 12);
    }
  }

  function sync() {
    if (!unlocked || !enabled || document.hidden) {
      if (!ctx || timer === undefined) return;
      clearInterval(timer);
      timer = undefined;
      const t = ctx.currentTime;
      output.gain.cancelScheduledValues(t);
      output.gain.setTargetAtTime(0, t, .008);
      for (const voice of voices) voice.stop(t + .045);
      suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 65);
      return;
    }
    if (!ctx) {
      try { init(); } catch { enabled = false; return; }
      if (!ctx) return;
    }
    clearTimeout(suspendTimer);
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (timer !== undefined) return;
    output.gain.cancelScheduledValues(ctx.currentTime);
    output.gain.setTargetAtTime(.84, ctx.currentTime, .016);
    nextBeat = ctx.currentTime + .18;
    schedule();
    timer = setInterval(schedule, 110);
  }

  function play(name, index = 0) {
    if (!enabled || !ctx || timer === undefined || document.hidden) return;
    const t = ctx.currentTime + .008;
    const i = Math.abs(Math.trunc(index) || 0) % scale.length;
    const chime = (notes, spacing, volume, length = 1.55) => {
      notes.forEach((n, j) => note(n, t + j * spacing, length, volume, 0, true));
    };
    switch (name) {
      case 'pick': note(scale[i], t, 1.48, .19, (i - 3.5) * .09, true); break;
      case 'cancel': note(62, t, .55, .10); break;
      case 'hint': chime([76, 81], .15, .135); break;
      case 'fly': wing(t); chime([69, 76], .09, .10); break;
      case 'stamp': chime([81, 86, 90], .066, .15); break;
      case 'land': note(62, t, 1.4, .14); chime([74], 0, .10); break;
      case 'win': note(50, t, 3, .17); chime([69, 74, 78, 81], .125, .16, 2.35); break;
      case 'complete':
        note(50, t, 4.5, .18);
        chime([62, 69, 74, 78, 81, 83, 81, 86], .17, .16, 2.9);
        note(62, t + 1.19, 3.8, .15);
        break;
      case 'undo': chime([76, 69], .09, .12, .95); break;
      case 'reset': chime([74, 69, 62], .105, .115); break;
      case 'blocked': note(54, t, .48, .14); note(50, t + .08, .6, .12); break;
      case 'open': chime([62, 69], .065, .115); break;
    }
  }

  document.addEventListener('visibilitychange', sync);
  globalThis.Music = {
    unlock() { unlocked = true; sync(); },
    setEnabled(value) { enabled = Boolean(value); sync(); },
    play
  };
})();
