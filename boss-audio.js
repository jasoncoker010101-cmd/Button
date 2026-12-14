/**
 * boss-audio.js
 * Synthesized Web Audio sound kit for a boss encounter.
 *
 * No audio files, no dependencies, no network. Every sound is built from
 * oscillators, noise and biquad filters at call time.
 *
 * Public API: createBossAudio(options) -> {
 *   unlock(), glassSplit(), scan(), taunt(), hit(), win(), fail(), heartbeat(),
 *   setMuted(flag), dispose()
 * }
 *
 * All trigger methods return true when a sound was scheduled and false when it
 * was skipped (muted, no AudioContext, throttled, or voice budget full).
 */

/** Scheduling budget per sound: audible tail, minimum gap, max overlapping copies. */
export const BOSS_AUDIO_SPEC = Object.freeze({
  glassSplit: Object.freeze({ duration: 0.38, gap: 0.14, max: 2 }),
  scan: Object.freeze({ duration: 0.24, gap: 0.09, max: 3 }),
  taunt: Object.freeze({ duration: 0.52, gap: 0.24, max: 2 }),
  hit: Object.freeze({ duration: 0.16, gap: 0.035, max: 4 }),
  win: Object.freeze({ duration: 1.02, gap: 0.7, max: 1 }),
  fail: Object.freeze({ duration: 0.26, gap: 0.22, max: 2 }),
  heartbeat: Object.freeze({ duration: 0.26, gap: 0.22, max: 2 })
});

const DEFAULT_MASTER = 0.82;
const LOOKAHEAD = 0.004;

export function createBossAudio(options = {}) {
  const opts = options || {};
  const isMuted =
    typeof opts.isMuted === "function" ? opts.isMuted : () => false;
  const getContext =
    typeof opts.getContext === "function" ? opts.getContext : null;
  const injectedContext = opts.context || null;
  const destination = opts.destination || null;
  const autoResume = opts.autoResume !== false;
  const masterLevel = clamp(
    typeof opts.masterGain === "number" ? opts.masterGain : DEFAULT_MASTER,
    0,
    1
  );
  const maxVoices =
    typeof opts.maxVoices === "number" ? Math.max(1, opts.maxVoices) : 14;

  let ownContext = null;
  let activeContext = null;
  let master = null;
  let limiter = null;
  let safety = null;
  let localMuted = false;

  const noiseCache = new WeakMap();
  const curveCache = new WeakMap();
  const lastAt = Object.create(null);
  const active = Object.create(null);
  let scheduled = [];

  // ---------------------------------------------------------------- context

  function resolveContext() {
    let ctx = null;
    if (injectedContext) {
      ctx = injectedContext;
    } else if (getContext) {
      try {
        ctx = getContext();
      } catch {
        return null;
      }
    } else if (ownContext) {
      ctx = ownContext;
    } else {
      const Ctor =
        typeof window !== "undefined"
          ? window.AudioContext || window.webkitAudioContext
          : null;
      if (!Ctor) return null;
      try {
        ownContext = new Ctor();
        ctx = ownContext;
      } catch {
        return null;
      }
    }
    if (!ctx || ctx.state === "closed") return null;
    return ctx;
  }

  function ensureBus(ctx) {
    if (master && activeContext === ctx) return true;
    if (master && activeContext !== ctx) {
      try {
        master.disconnect();
      } catch {
        /* ignore */
      }
      if (limiter) {
        try {
          limiter.disconnect();
        } catch {
          /* ignore */
        }
      }
      if (safety) {
        try {
          safety.disconnect();
        } catch {
          /* ignore */
        }
      }
      master = null;
      limiter = null;
      safety = null;
      lastAtReset();
    }
    if (!master) {
      try {
        master = ctx.createGain();
        master.gain.value = localMuted ? 0 : masterLevel;
        const out = destination || ctx.destination;
        let tail = master;
        if (typeof ctx.createDynamicsCompressor === "function") {
          limiter = ctx.createDynamicsCompressor();
          limiter.threshold.value = -4;
          limiter.knee.value = 6;
          limiter.ratio.value = 12;
          limiter.attack.value = 0.002;
          limiter.release.value = 0.12;
          tail.connect(limiter);
          tail = limiter;
        } else {
          limiter = null;
        }
        // Last-resort soft clipper: identity below 0.7, approaching 1 above,
        // and a hard ceiling at the curve's endpoint. Prevents digital clipping
        // if several voices and two copies of a sound line up.
        if (typeof ctx.createWaveShaper === "function") {
          safety = ctx.createWaveShaper();
          safety.curve = safetyCurve(ctx);
          // No oversampling: keeps the curve's endpoint a literal sample ceiling.
          safety.oversample = "none";
          tail.connect(safety);
          tail = safety;
        } else {
          safety = null;
        }
        tail.connect(out);
        activeContext = ctx;
      } catch {
        master = null;
        limiter = null;
        safety = null;
        activeContext = null;
        return false;
      }
    }
    return true;
  }

  function lastAtReset() {
    for (const key in lastAt) delete lastAt[key];
    for (const key in active) delete active[key];
    scheduled = [];
  }

  function acquire(name, duration) {
    if (localMuted || isMuted()) return null;
    const ctx = resolveContext();
    if (!ctx) return null;
    if (!ensureBus(ctx)) return null;
    if (ctx.state === "suspended" && autoResume && typeof ctx.resume === "function") {
      try {
        const p = ctx.resume();
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch {
        /* ignore */
      }
    }
    const now = ctx.currentTime;
    const spec = BOSS_AUDIO_SPEC[name];
    const prev = lastAt[name];
    if (prev !== undefined && now - prev < spec.gap) return null;

    const ends = active[name] || (active[name] = []);
    prune(ends, now);
    if (ends.length >= spec.max) return null;

    prune(scheduled, now);
    if (scheduled.length >= maxVoices) return null;

    lastAt[name] = now;
    const end = now + LOOKAHEAD + duration + 0.04;
    ends.push(end);
    scheduled.push(end);
    return { ctx, t0: now + LOOKAHEAD };
  }

  function play(name, duration, build) {
    const slot = acquire(name, duration);
    if (!slot) return false;
    try {
      build(slot.ctx, slot.t0);
      return true;
    } catch {
      return false;
    }
  }

  // ----------------------------------------------------------------- voices

  function env(ctx, t0, peak, attack, total) {
    const g = ctx.createGain();
    const p = g.gain;
    const a = Math.max(0.0005, Math.min(attack, total - 0.002));
    const end = t0 + Math.max(total, a + 0.002);
    const safePeak = Math.max(0.0001, Math.min(peak, 0.5));
    p.setValueAtTime(0.0001, t0);
    p.linearRampToValueAtTime(safePeak, t0 + a);
    p.exponentialRampToValueAtTime(0.0001, end);
    return g;
  }

  function makeFilter(ctx, cfg, t0, total) {
    const f = ctx.createBiquadFilter();
    f.type = cfg.type || "lowpass";
    f.frequency.setValueAtTime(Math.max(10, cfg.freq), t0);
    if (cfg.freqEnd) {
      f.frequency.exponentialRampToValueAtTime(
        Math.max(10, cfg.freqEnd),
        t0 + total
      );
    }
    f.Q.setValueAtTime(Math.max(0.0001, cfg.q == null ? 1 : cfg.q), t0);
    return f;
  }

  function safetyCurve(ctx) {
    let curves = curveCache.get(ctx);
    if (!curves) {
      curves = new Map();
      curveCache.set(ctx, curves);
    }
    let curve = curves.get("safety");
    if (!curve) {
      const n = 2048;
      const knee = 0.7;
      curve = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        const x = (i / (n - 1)) * 2 - 1;
        const ax = Math.abs(x);
        const y =
          ax <= knee
            ? x
            : Math.sign(x) * (knee + (1 - knee) * Math.tanh((ax - knee) / (1 - knee)));
        curve[i] = y;
      }
      curves.set("safety", curve);
    }
    return curve;
  }

  function makeShaper(ctx, drive) {
    if (typeof ctx.createWaveShaper !== "function") return null;
    let curves = curveCache.get(ctx);
    if (!curves) {
      curves = new Map();
      curveCache.set(ctx, curves);
    }
    const key = String(Math.round(drive * 100));
    let curve = curves.get(key);
    if (!curve) {
      const n = 1024;
      curve = new Float32Array(n);
      const k = 1 + drive * 2;
      const norm = Math.tanh(k) || 1;
      for (let i = 0; i < n; i += 1) {
        const x = (i / (n - 1)) * 2 - 1;
        curve[i] = Math.tanh(k * x) / norm;
      }
      curves.set(key, curve);
    }
    const ws = ctx.createWaveShaper();
    ws.curve = curve;
    ws.oversample = "2x";
    return ws;
  }

  function tone(ctx, bus, t0, cfg) {
    const total = cfg.dur;
    const o = ctx.createOscillator();
    o.type = cfg.type || "sine";
    o.frequency.setValueAtTime(Math.max(1, cfg.f0), t0);
    if (cfg.f1 && cfg.f1 !== cfg.f0) {
      o.frequency.exponentialRampToValueAtTime(Math.max(1, cfg.f1), t0 + total);
    }
    if (cfg.detune && o.detune) o.detune.setValueAtTime(cfg.detune, t0);

    const g = env(ctx, t0, cfg.peak, cfg.attack == null ? 0.004 : cfg.attack, total);
    let tail = o;
    if (cfg.drive) {
      const ws = makeShaper(ctx, cfg.drive);
      if (ws) {
        tail.connect(ws);
        tail = ws;
      }
    }
    if (cfg.filter) {
      const f = makeFilter(ctx, cfg.filter, t0, total);
      tail.connect(f);
      tail = f;
    }
    tail.connect(g);
    g.connect(bus);
    o.start(t0);
    o.stop(t0 + total + 0.03);
  }

  function noise(ctx, bus, t0, cfg) {
    const total = cfg.dur;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, cfg.color);
    src.loop = true;
    if (src.playbackRate && cfg.rate) src.playbackRate.value = cfg.rate;
    const f = makeFilter(
      ctx,
      {
        type: cfg.type || "highpass",
        freq: cfg.freq || 1000,
        freqEnd: cfg.freqEnd,
        q: cfg.q
      },
      t0,
      total
    );
    const g = env(ctx, t0, cfg.peak, cfg.attack == null ? 0.002 : cfg.attack, total);
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + total + 0.02);
  }

  function noiseBuffer(ctx, color) {
    const kind = color === "brown" ? "brown" : "white";
    let buffers = noiseCache.get(ctx);
    if (!buffers) {
      buffers = new Map();
      noiseCache.set(ctx, buffers);
    }
    let buffer = buffers.get(kind);
    if (buffer) return buffer;

    const length = Math.max(1, Math.floor(ctx.sampleRate * 1.6));
    buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    if (kind === "brown") {
      // Leaky-integrated white noise: far more energy at low frequencies than
      // white noise through the same low-pass, without a DC walk.
      let last = 0;
      let max = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last;
        const abs = Math.abs(last);
        if (abs > max) max = abs;
      }
      const scale = max > 0 ? 0.98 / max : 1;
      for (let i = 0; i < length; i += 1) data[i] *= scale;
    } else {
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    buffers.set(kind, buffer);
    return buffer;
  }

  // ----------------------------------------------------------------- sounds

  function buildGlassSplit(ctx, t0) {
    // Crack: two noise transients, the second thinner and brighter.
    noise(ctx, master, t0, {
      dur: 0.05,
      peak: 0.26,
      type: "highpass",
      freq: 2500,
      q: 0.7,
      attack: 0.001,
      rate: rand(0.94, 1.06)
    });
    noise(ctx, master, t0 + 0.005, {
      dur: 0.028,
      peak: 0.12,
      type: "bandpass",
      freq: rand(4700, 6200),
      q: 1.4,
      attack: 0.001
    });

    // Shards: short glassy tinks scattered after the crack.
    const shards = 3 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < shards; i += 1) {
      tone(ctx, master, t0 + rand(0.008, 0.14), {
        type: "triangle",
        f0: rand(1900, 4300),
        dur: rand(0.045, 0.11),
        peak: rand(0.02, 0.035),
        attack: 0.002
      });
    }

    // Metal shear under the glass: detuned saws falling through a band-pass.
    tone(ctx, master, t0 + 0.004, {
      type: "sawtooth",
      f0: rand(180, 210),
      f1: rand(70, 85),
      dur: 0.2,
      peak: 0.05,
      attack: 0.006,
      filter: { type: "bandpass", freq: 900, freqEnd: 420, q: 2.4 }
    });
    tone(ctx, master, t0 + 0.012, {
      type: "sawtooth",
      f0: rand(205, 235),
      f1: rand(78, 95),
      dur: 0.16,
      peak: 0.035,
      attack: 0.008,
      filter: { type: "bandpass", freq: 1250, freqEnd: 560, q: 3 }
    });
    noise(ctx, master, t0 + 0.01, {
      dur: 0.15,
      peak: 0.04,
      type: "bandpass",
      freq: 1800,
      q: 1.8,
      attack: 0.008
    });

    // Sub drop: the weight of the screen coming apart.
    tone(ctx, master, t0 + 0.008, {
      type: "sine",
      f0: rand(92, 104),
      f1: 36,
      dur: 0.3,
      peak: 0.15,
      attack: 0.006
    });
  }

  function buildScan(ctx, t0) {
    const chirps = [
      { at: 0, f0: 720, f1: 1480, dur: 0.055, peak: 0.05, detune: -9 },
      { at: 0.062, f0: 1380, f1: 660, dur: 0.045, peak: 0.045, detune: 9 },
      { at: 0.122, f0: 980, f1: 1820, dur: 0.05, peak: 0.04, detune: -5 }
    ];
    for (const c of chirps) {
      tone(ctx, master, t0 + c.at, {
        type: "square",
        f0: c.f0,
        f1: c.f1,
        dur: c.dur,
        peak: c.peak,
        attack: 0.002,
        detune: c.detune,
        filter: { type: "bandpass", freq: 1500, q: 1.1 }
      });
    }
    // Sensor tick and a low pulse make it read as hostile hardware.
    noise(ctx, master, t0, {
      dur: 0.014,
      peak: 0.05,
      type: "highpass",
      freq: 3400,
      q: 1,
      attack: 0.001
    });
    noise(ctx, master, t0 + 0.06, {
      dur: 0.012,
      peak: 0.035,
      type: "highpass",
      freq: 3000,
      q: 1,
      attack: 0.001
    });
    tone(ctx, master, t0, {
      type: "sine",
      f0: 72,
      f1: 58,
      dur: 0.12,
      peak: 0.04,
      attack: 0.006
    });
  }

  function buildTaunt(ctx, t0) {
    // Two low growl syllables, no clean pitch, breath between them.
    tone(ctx, master, t0, {
      type: "sawtooth",
      f0: 82,
      f1: 60,
      dur: 0.2,
      peak: 0.11,
      attack: 0.012,
      drive: 2,
      filter: { type: "lowpass", freq: 560, q: 3 }
    });
    tone(ctx, master, t0 + 0.006, {
      type: "sawtooth",
      f0: 84,
      f1: 62,
      dur: 0.2,
      peak: 0.05,
      attack: 0.012,
      detune: 11,
      filter: { type: "lowpass", freq: 420, q: 2 }
    });
    noise(ctx, master, t0, {
      dur: 0.22,
      peak: 0.035,
      type: "bandpass",
      freq: 380,
      q: 0.8,
      attack: 0.03
    });

    tone(ctx, master, t0 + 0.24, {
      type: "sawtooth",
      f0: 74,
      f1: 52,
      dur: 0.24,
      peak: 0.09,
      attack: 0.014,
      drive: 2,
      filter: { type: "lowpass", freq: 500, q: 3 }
    });
    noise(ctx, master, t0 + 0.22, {
      dur: 0.24,
      peak: 0.03,
      type: "bandpass",
      freq: 320,
      q: 0.8,
      attack: 0.04
    });
    tone(ctx, master, t0 + 0.01, {
      type: "sine",
      f0: 58,
      f1: 42,
      dur: 0.42,
      peak: 0.06,
      attack: 0.01
    });
  }

  function buildHit(ctx, t0) {
    // Pitch and level vary per hit so repeated clicks do not sound cloned.
    const pitch = Math.pow(2, rand(-1.1, 1.1) / 12);
    const amp = Math.pow(10, rand(-1.2, 1.2) / 20);

    noise(ctx, master, t0, {
      dur: 0.022,
      peak: 0.15 * amp,
      type: "highpass",
      freq: 1300,
      q: 0.9,
      attack: 0.001,
      rate: rand(0.95, 1.05)
    });
    noise(ctx, master, t0, {
      dur: 0.08,
      peak: 0.13 * amp,
      type: "bandpass",
      freq: rand(400, 520),
      q: 1.2,
      attack: 0.002
    });
    tone(ctx, master, t0, {
      type: "sine",
      f0: 155 * pitch,
      f1: 54 * pitch,
      dur: 0.13,
      peak: 0.19 * amp,
      attack: 0.004
    });
    tone(ctx, master, t0, {
      type: "triangle",
      f0: 360 * pitch,
      f1: 300 * pitch,
      dur: 0.035,
      peak: 0.035 * amp,
      attack: 0.002
    });
  }

  function buildWin(ctx, t0) {
    // Impact, a long low collapse, metal giving way, then debris settling.
    noise(ctx, master, t0, {
      dur: 0.18,
      peak: 0.1,
      type: "lowpass",
      freq: 900,
      freqEnd: 300,
      q: 0.8,
      attack: 0.002
    });
    tone(ctx, master, t0, {
      type: "sine",
      f0: 96,
      f1: 34,
      dur: 0.55,
      peak: 0.16,
      attack: 0.008
    });
    tone(ctx, master, t0 + 0.002, {
      type: "sawtooth",
      f0: 155,
      f1: 62,
      dur: 0.45,
      peak: 0.05,
      attack: 0.01,
      drive: 1.5,
      filter: { type: "bandpass", freq: 520, freqEnd: 280, q: 2 }
    });
    tone(ctx, master, t0 + 0.008, {
      type: "sawtooth",
      f0: 162,
      f1: 66,
      dur: 0.4,
      peak: 0.035,
      attack: 0.012,
      detune: -8,
      filter: { type: "bandpass", freq: 610, freqEnd: 300, q: 2.2 }
    });
    noise(ctx, master, t0, {
      dur: 0.95,
      peak: 0.07,
      color: "brown",
      type: "lowpass",
      freq: 140,
      q: 0.7,
      attack: 0.03
    });
    tone(ctx, master, t0, {
      type: "sine",
      f0: 132,
      f1: 62,
      dur: 0.85,
      peak: 0.035,
      attack: 0.02
    });

    // Second, softer settle so the defeat has weight rather than one click.
    tone(ctx, master, t0 + 0.16, {
      type: "sine",
      f0: 70,
      f1: 32,
      dur: 0.4,
      peak: 0.08,
      attack: 0.01
    });
    noise(ctx, master, t0 + 0.16, {
      dur: 0.2,
      peak: 0.05,
      color: "brown",
      type: "lowpass",
      freq: 300,
      freqEnd: 120,
      q: 0.8,
      attack: 0.006
    });

    // Debris, kept quiet and short so it reads as detail, not a tail.
    for (let i = 0; i < 4; i += 1) {
      noise(ctx, master, t0 + rand(0.12, 0.65), {
        dur: rand(0.02, 0.045),
        peak: 0.022,
        type: "highpass",
        freq: rand(1400, 3800),
        q: 1.2,
        attack: 0.001
      });
    }
  }

  function buildFail(ctx, t0) {
    // Dry: two descending blips and a short thud, no noise tail.
    tone(ctx, master, t0, {
      type: "triangle",
      f0: 220,
      f1: 196,
      dur: 0.1,
      peak: 0.075,
      attack: 0.004,
      filter: { type: "lowpass", freq: 1600, q: 0.7 }
    });
    tone(ctx, master, t0 + 0.1, {
      type: "square",
      f0: 165,
      f1: 147,
      dur: 0.13,
      peak: 0.055,
      attack: 0.004,
      filter: { type: "lowpass", freq: 1200, q: 0.7 }
    });
    tone(ctx, master, t0, {
      type: "sine",
      f0: 82,
      f1: 70,
      dur: 0.09,
      peak: 0.045,
      attack: 0.004
    });
  }

  function buildHeartbeat(ctx, t0, intensity) {
    const k = clamp(typeof intensity === "number" ? intensity : 1, 0, 1);
    const amp = 0.65 + 0.55 * k;
    tone(ctx, master, t0, {
      type: "sine",
      f0: 58,
      f1: 42,
      dur: 0.1,
      peak: 0.13 * amp,
      attack: 0.006
    });
    tone(ctx, master, t0 + 0.145, {
      type: "sine",
      f0: 52,
      f1: 36,
      dur: 0.085,
      peak: 0.095 * amp,
      attack: 0.006
    });
    noise(ctx, master, t0, {
      dur: 0.07,
      peak: 0.03 * amp,
      color: "brown",
      type: "lowpass",
      freq: 170,
      q: 0.8,
      attack: 0.004
    });
  }

  // ------------------------------------------------------------------- API

  return {
    unlock() {
      if (localMuted || isMuted()) return false;
      const ctx = resolveContext();
      if (!ctx) return false;
      if (!ensureBus(ctx)) return false;
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        try {
          const p = ctx.resume();
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch {
          return false;
        }
      }
      return true;
    },

    glassSplit() {
      return play("glassSplit", BOSS_AUDIO_SPEC.glassSplit.duration, buildGlassSplit);
    },

    scan() {
      return play("scan", BOSS_AUDIO_SPEC.scan.duration, buildScan);
    },

    taunt() {
      return play("taunt", BOSS_AUDIO_SPEC.taunt.duration, buildTaunt);
    },

    hit() {
      return play("hit", BOSS_AUDIO_SPEC.hit.duration, buildHit);
    },

    win() {
      return play("win", BOSS_AUDIO_SPEC.win.duration, buildWin);
    },

    fail() {
      return play("fail", BOSS_AUDIO_SPEC.fail.duration, buildFail);
    },

    heartbeat(intensity) {
      return play("heartbeat", BOSS_AUDIO_SPEC.heartbeat.duration, (ctx, t0) =>
        buildHeartbeat(ctx, t0, intensity)
      );
    },

    /**
     * Local mute override for hosts that do not pass isMuted. Ramps the shared
     * master to 0 so a tail already playing is cut rather than left ringing.
     */
    setMuted(muted) {
      localMuted = Boolean(muted);
      if (!master || !activeContext) return;
      const t = activeContext.currentTime;
      const g = master.gain;
      const target = localMuted ? 0 : masterLevel;
      try {
        if (typeof g.cancelAndHoldAtTime === "function") {
          g.cancelAndHoldAtTime(t);
        } else {
          g.cancelScheduledValues(t);
          g.setValueAtTime(typeof g.value === "number" ? g.value : target, t);
        }
        g.linearRampToValueAtTime(target, t + 0.03);
      } catch {
        g.value = target;
      }
    },

    dispose() {
      if (master) {
        try {
          master.disconnect();
        } catch {
          /* ignore */
        }
      }
      if (limiter) {
        try {
          limiter.disconnect();
        } catch {
          /* ignore */
        }
      }
      if (safety) {
        try {
          safety.disconnect();
        } catch {
          /* ignore */
        }
      }
      master = null;
      limiter = null;
      safety = null;
      activeContext = null;
      lastAtReset();

      // Only close a context this kit created; a host's context is the host's.
      if (ownContext && typeof ownContext.close === "function") {
        try {
          const p = ownContext.close();
          if (p && typeof p.catch === "function") p.catch(() => {});
        } catch {
          /* ignore */
        }
      }
      ownContext = null;
    }
  };
}


function prune(list, now) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i] <= now) list.splice(i, 1);
  }
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export default createBossAudio;
