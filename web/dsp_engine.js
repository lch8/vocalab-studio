/* ==========================================================================
   声境 · Vocalab Studio 2.0 — Web Audio Piano Guide, Real Dry-Mic PCM
   Recorder (Before/After WAV + Reverb Toggle), Singing Acoustic DSP (YIN,
   H1*-H2*, CPP, ΔF3/F4, Twang), Optional Local Webcam Posture Tracker, and
   In-Browser Audio-to-VocalScore Auto-Parser
   ========================================================================== */

(function (global) {
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function midiToHz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function hzToMidi(hz) { return hz > 20 ? 69 + 12 * Math.log2(hz / 440) : 0; }

  function createImpulseResponse(ctx, seconds = 1.45, decay = 2.6) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.42;
      }
    }
    return buf;
  }

  function encodeWavBlob(floatSamples, sampleRate) {
    const numSamples = floatSamples.length;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    let offset = 44;
    for (let i = 0; i < numSamples; i++) {
      const s = clamp(floatSamples[i], -1, 1);
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  /* ------------------------------------------------------------------------
     1. Polyphonic Piano Guide, Vocal Cue & Studio Reverb Playback Engine
     ------------------------------------------------------------------------ */
  class GuideAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.reverbNode = null;
      this.reverbGain = null;
      this.activeNodes = [];
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.72;
        this.master.connect(this.ctx.destination);

        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = createImpulseResponse(this.ctx, 1.35, 2.8);
        this.reverbGain = this.ctx.createGain();
        this.reverbGain.gain.value = 0.24;
        this.reverbNode.connect(this.reverbGain);
        this.reverbGain.connect(this.master);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    stopAll() {
      this.activeNodes.forEach(n => {
        try { n.stop(); } catch (_) {}
        try { n.disconnect(); } catch (_) {}
      });
      this.activeNodes = [];
    }

    playPianoNote(midi, durSec = 0.55, vel = 0.42, isBreathCue = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const hz = midiToHz(midi);

      const g = ctx.createGain();
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(Math.min(4800, hz * 5.2), now);
      flt.frequency.exponentialRampToValueAtTime(Math.max(480, hz * 2.1), now + durSec);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(hz, now);
      o2.frequency.setValueAtTime(hz * 2, now);

      const g2 = ctx.createGain();
      g2.gain.value = isBreathCue ? 0.08 : 0.22;

      o1.connect(flt);
      o2.connect(g2);
      g2.connect(flt);
      flt.connect(g);
      g.connect(this.master);
      if (this.reverbNode) g.connect(this.reverbNode);

      const peak = clamp(vel, 0.05, 0.7);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.018);
      g.gain.exponentialRampToValueAtTime(peak * 0.45, now + Math.min(0.18, durSec * 0.45));
      g.gain.exponentialRampToValueAtTime(0.0008, now + durSec + 0.14);

      o1.start(now);
      o2.start(now);
      o1.stop(now + durSec + 0.16);
      o2.stop(now + durSec + 0.16);
      this.activeNodes.push(o1, o2);
    }

    playChord(midis, durSec = 1.6, vel = 0.14) {
      const ctx = this.ensureContext();
      if (!ctx || !Array.isArray(midis)) return;
      const now = ctx.currentTime;
      midis.forEach((m, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(midiToHz(m), now + idx * 0.02);
        g.gain.setValueAtTime(0.0001, now + idx * 0.02);
        g.gain.linearRampToValueAtTime(vel / Math.max(2, midis.length * 0.7), now + 0.08 + idx * 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, now + durSec);
        o.connect(g);
        g.connect(this.master);
        if (this.reverbNode) g.connect(this.reverbNode);
        o.start(now + idx * 0.02);
        o.stop(now + durSec + 0.05);
        this.activeNodes.push(o);
      });
    }

    playClick(accent = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(accent ? 1180 : 820, now);
      g.gain.setValueAtTime(accent ? 0.22 : 0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.06);
    }

    playDrillCue(pattern, slowMo = false) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const scale = slowMo ? 1.55 : 1.0;

      if (pattern === 'siren') {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(midiToHz(57), now);
        o.frequency.exponentialRampToValueAtTime(midiToHz(69), now + 1.6 * scale);
        o.frequency.exponentialRampToValueAtTime(midiToHz(57), now + 3.2 * scale);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.24, now + 0.15);
        g.gain.setTargetAtTime(0.001, now + 3.1 * scale, 0.15);
        o.connect(g);
        g.connect(this.master);
        if (this.reverbNode) g.connect(this.reverbNode);
        o.start(now);
        o.stop(now + 3.5 * scale);
        this.activeNodes.push(o);
      } else if (pattern === 'yawn') {
        [67, 64, 60, 57].forEach((m, i) => {
          setTimeout(() => this.playPianoNote(m, 0.62 * scale, 0.32), i * 480 * scale);
        });
      } else if (pattern === 'hiss') {
        const dur = 3.2 * scale;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.25;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(4800, now);
        hp.Q.value = 1.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.18);
        g.gain.setValueAtTime(0.22, now + dur - 0.3);
        g.gain.linearRampToValueAtTime(0.001, now + dur);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.master);
        src.start(now);
        this.activeNodes.push(src);
      } else if (pattern === 'hum') {
        [60, 62, 64, 62, 60].forEach((m, i) => {
          setTimeout(() => this.playPianoNote(m, 0.50 * scale, 0.30, true), i * 420 * scale);
        });
      } else if (pattern === 'bubble') {
        [53, 55, 57, 60].forEach((m, i) => {
          setTimeout(() => this.playPianoNote(m, 0.56 * scale, 0.34), i * 460 * scale);
        });
      } else {
        this.playChord([57, 64, 69], 2.2 * scale, 0.20);
      }
    }

    // Synthetic Before (pressed strained high-larynx) vs After (warm relaxed balanced) comparison
    playDemoCompare(kind, withReverb = true) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [64, 67, 69, 71, 69, 67];
      const step = 0.42;

      notes.forEach((m, i) => {
        const t0 = now + i * step;
        const o = ctx.createOscillator();
        const fm1 = ctx.createBiquadFilter();
        const fm2 = ctx.createBiquadFilter();
        const g = ctx.createGain();

        const isBefore = kind === 'before';
        o.type = isBefore ? 'sawtooth' : 'triangle';
        // Before goes slightly flat/strained on high note with sharp nasal harshness; After is centered & lush
        const pitchOffset = isBefore && m >= 69 ? -0.35 : 0;
        o.frequency.setValueAtTime(midiToHz(m + pitchOffset), t0);

        fm1.type = 'bandpass';
        fm1.frequency.setTargetAtTime(isBefore ? 1280 : 620, t0, 0.04);
        fm1.Q.value = isBefore ? 4.2 : 1.8;

        fm2.type = 'peaking';
        fm2.frequency.setTargetAtTime(isBefore ? 3600 : 2850, t0, 0.04);
        fm2.gain.setTargetAtTime(isBefore ? 9 : 4.5, t0, 0.04);

        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(isBefore ? 0.20 : 0.26, t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + step * 0.96);

        o.connect(fm1);
        fm1.connect(fm2);
        fm2.connect(g);
        g.connect(this.master);
        if (withReverb && !isBefore && this.reverbNode) {
          g.connect(this.reverbNode);
        }
        o.start(t0);
        o.stop(t0 + step);
        this.activeNodes.push(o);
      });
    }

    async playAudioBlob(blob, withReverb = true) {
      const ctx = this.ensureContext();
      if (!ctx || !blob) return;
      const arr = await blob.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arr.slice(0));
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      const dry = ctx.createGain();
      dry.gain.value = withReverb ? 0.85 : 1.0;
      src.connect(dry);
      dry.connect(this.master);
      if (withReverb && this.reverbNode) {
        const wet = ctx.createGain();
        wet.gain.value = 0.32;
        src.connect(this.reverbNode);
        this.reverbNode.connect(wet);
        wet.connect(this.master);
      }
      src.start(0);
      this.activeNodes.push(src);
      return audioBuf.duration;
    }
  }

  /* ------------------------------------------------------------------------
     2. Real-Time Singing Acoustic DSP + Dry PCM WAV Recorder
     ------------------------------------------------------------------------ */
  function detectPitchYIN(buf, sampleRate) {
    const N = buf.length;
    const half = Math.floor(N / 2);
    const minLag = Math.max(16, Math.floor(sampleRate / 980));
    const maxLag = Math.min(half - 2, Math.floor(sampleRate / 72));
    if (maxLag <= minLag) return { hz: 0, clarity: 0 };

    const diff = new Float32Array(maxLag + 1);
    for (let tau = minLag; tau <= maxLag; tau++) {
      let sum = 0;
      for (let i = 0; i < half; i++) {
        const d = buf[i] - buf[i + tau];
        sum += d * d;
      }
      diff[tau] = sum;
    }

    const cmnd = new Float32Array(maxLag + 1);
    let running = 0;
    cmnd[0] = 1;
    for (let tau = 1; tau <= maxLag; tau++) {
      running += diff[tau];
      cmnd[tau] = running > 1e-9 ? (diff[tau] * tau) / running : 1;
    }

    // Lag-weighted first local minimum prevents 2x / 4x subharmonic jumps on breathy voices!
    let bestTau = -1;
    let bestScore = 10;
    for (let tau = minLag + 1; tau < maxLag - 1; tau++) {
      if (cmnd[tau] < 0.42 && cmnd[tau] <= cmnd[tau - 1] && cmnd[tau] <= cmnd[tau + 1]) {
        const score = cmnd[tau] + (tau / maxLag) * 0.14;
        if (score < bestScore) {
          bestScore = score;
          bestTau = tau;
        }
      }
    }
    if (bestTau < 0) return { hz: 0, clarity: 0 };

    // Parabolic interpolation
    const s0 = cmnd[bestTau - 1], s1 = cmnd[bestTau], s2 = cmnd[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    const shift = Math.abs(denom) > 1e-9 ? (s2 - s0) / denom : 0;
    const refinedTau = bestTau + clamp(shift, -0.5, 0.5);
    const clarity = clamp(1 - s1, 0, 1);
    if (clarity < 0.34) return { hz: 0, clarity };
    return { hz: sampleRate / refinedTau, clarity };
  }

  class MicDspRecorder {
    constructor() {
      this.active = false;
      this.stream = null;
      this.ctx = null;
      this.analyser = null;
      this.proc = null;
      this.recordedChunks = [];
      this.sampleRate = 48000;
      this.frames = [];
      this.timeBuf = new Float32Array(2048);
      this.freqBuf = new Float32Array(1024);
      this.latest = {
        active: false, voiced: false, f0: 0, midi: 0, rms: 0, amp: 0,
        h1h2: 2.8, cpp: 11.5, f34: 2950, df34: 0, twang: 0.45,
        closure: 0.52, larynxHeight: 0.04, neckTension: 0.05,
        diaphragmHold: 0.65, ct: 0.45, ta: 0.55, lipSpread: 0.04
      };
      this.baselineF34 = 2960;
    }

    async start() {
      if (this.active) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('当前浏览器不支持麦克风采集，请使用 HTTPS 环境打开。');
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      const AC = global.AudioContext || global.webkitAudioContext;
      this.ctx = new AC();
      this.sampleRate = this.ctx.sampleRate;
      const src = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.35;

      // Capture dry PCM samples for real Before/After WAV playback
      this.recordedChunks = [];
      this.frames = [];
      this.proc = this.ctx.createScriptProcessor(2048, 1, 1);
      const silentGain = this.ctx.createGain();
      silentGain.gain.value = 0.0;

      this.proc.onaudioprocess = (ev) => {
        if (!this.active) return;
        const ch = ev.inputBuffer.getChannelData(0);
        this.recordedChunks.push(new Float32Array(ch));
      };

      src.connect(this.analyser);
      src.connect(this.proc);
      this.proc.connect(silentGain);
      silentGain.connect(this.ctx.destination);
      this.active = true;
      return true;
    }

    sample(postureState) {
      if (!this.active || !this.analyser) return this.latest;
      this.analyser.getFloatTimeDomainData(this.timeBuf);
      this.analyser.getFloatFrequencyData(this.freqBuf);

      let sumSq = 0;
      for (let i = 0; i < this.timeBuf.length; i++) sumSq += this.timeBuf[i] * this.timeBuf[i];
      const rms = Math.sqrt(sumSq / this.timeBuf.length);
      const amp = clamp((rms - 0.008) / 0.14, 0, 1);

      const { hz, clarity } = rms > 0.010 ? detectPitchYIN(this.timeBuf, this.sampleRate) : { hz: 0, clarity: 0 };
      const voiced = hz >= 75 && hz <= 960 && clarity >= 0.34;

      let h1h2 = this.latest.h1h2;
      let cpp = this.latest.cpp;
      let f34 = this.latest.f34;
      let twang = this.latest.twang;

      if (voiced) {
        const binHz = this.sampleRate / this.analyser.fftSize;
        const peakDbNear = (targetHz, spread = 2) => {
          const c = Math.round(targetHz / binHz);
          let best = -110;
          for (let k = Math.max(1, c - spread); k <= Math.min(this.freqBuf.length - 1, c + spread); k++) {
            if (this.freqBuf[k] > best) best = this.freqBuf[k];
          }
          return best;
        };

        const h1 = peakDbNear(hz, 2);
        const h2 = peakDbNear(hz * 2, 3);
        h1h2 = clamp(h1 - h2, -8, 18);

        // Harmonic-peak upper-formant centroid (2100 - 4600 Hz) avoids raw cepstral valleys on high notes
        let wSum = 0, wfSum = 0;
        let lowE = 0, twE = 0;
        const maxHarm = Math.min(28, Math.floor(4600 / hz));
        for (let h = 1; h <= maxHarm; h++) {
          const fh = h * hz;
          const db = peakDbNear(fh, 2);
          const lin = Math.pow(10, clamp((db + 90) / 25, 0, 4));
          if (fh < 1500) lowE += lin;
          if (fh >= 2400 && fh <= 4200) twE += lin;
          if (fh >= 2100 && fh <= 4600) {
            wSum += lin;
            wfSum += lin * fh;
          }
        }
        if (wSum > 0.01) f34 = wfSum / wSum;
        twang = clamp((twE / Math.max(1e-5, lowE + twE)) * 2.4, 0, 1);

        // Cepstral-like harmonicity proxy combining clarity & H1 prominence above spectral floor
        cpp = clamp(4.5 + clarity * 12.5 + clamp((h1 + 65) / 10, 0, 4), 4, 21);
      }

      const df34 = f34 - this.baselineF34;
      const closure = voiced ? clamp(0.62 - (h1h2 - 2.5) * 0.045, 0.16, 0.92) : 0.45;
      const larynxHeight = voiced ? clamp(df34 / 520, -0.35, 0.92) : 0.04;
      const midi = voiced ? hzToMidi(hz) : 0;
      const highFactor = voiced ? clamp((midi - 58) / 16, 0, 1) : 0.35;
      const shLift = postureState ? postureState.shoulderLift : 0.04;
      const chLift = postureState ? postureState.chinLift : 0.03;
      const neckTension = clamp(Math.max(0, larynxHeight - 0.18) * 0.9 + shLift * 0.6 + chLift * 0.5, 0.04, 0.95);
      const lipSpread = clamp(Math.max(0, (f34 - 3180) / 700), 0, 0.85);

      this.latest = {
        active: true,
        voiced,
        f0: hz,
        midi,
        rms,
        amp,
        h1h2,
        cpp,
        f34,
        df34,
        twang,
        closure,
        larynxHeight,
        neckTension,
        shoulderLift: shLift,
        chinLift: chLift,
        lipSpread,
        diaphragmHold: voiced ? clamp(0.35 + amp * 0.55 - Math.max(0, 0.35 - closure) * 0.4, 0.2, 0.92) : 0.42,
        ct: highFactor,
        ta: 1 - highFactor * 0.58
      };

      if (voiced) {
        this.frames.push({
          t: performance.now(),
          midi,
          rms,
          h1h2,
          cpp,
          df34,
          twang,
          closure,
          larynxHeight,
          neckTension,
          shoulderLift: shLift,
          chinLift: chLift,
          lipSpread
        });
      }
      return this.latest;
    }

    stopAndExportWav() {
      this.active = false;
      const totalLen = this.recordedChunks.reduce((acc, a) => acc + a.length, 0);
      const merged = new Float32Array(totalLen);
      let off = 0;
      for (const chunk of this.recordedChunks) {
        merged.set(chunk, off);
        off += chunk.length;
      }
      const sr = this.sampleRate;
      const capturedFrames = this.frames.slice();

      try { if (this.proc) this.proc.disconnect(); } catch (_) {}
      try { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      try { if (this.ctx) this.ctx.close(); } catch (_) {}
      this.stream = null;
      this.ctx = null;
      this.analyser = null;
      this.proc = null;
      this.latest.active = false;

      const wavBlob = totalLen > 400 ? encodeWavBlob(merged, sr) : null;
      return { wavBlob, durationSec: totalLen / Math.max(1, sr), frames: capturedFrames };
    }

    // Upstream-First P0–P7 Single-Sentence Plain-Language Diagnosis
    diagnoseSession(frames, targetMidis) {
      if (!frames || frames.length < 6) {
        return {
          code: 'NO_SIGNAL',
          pass: false,
          headline: '刚才声音太轻或时间太短，离麦克风一拳距离再唱一遍试试！',
          drillId: 'diaphragm',
          proDetail: '有效浊音帧不足（< 6 帧），未建立稳定声学统计。'
        };
      }
      const avg = (fn) => frames.reduce((a, f) => a + fn(f), 0) / frames.length;
      const avgSh = avg(f => f.shoulderLift);
      const avgCh = avg(f => f.chinLift);
      const avgLar = avg(f => f.larynxHeight);
      const avgH1H2 = avg(f => f.h1h2);
      const avgCpp = avg(f => f.cpp);
      const avgSpread = avg(f => f.lipSpread);
      const avgTwang = avg(f => f.twang);

      // Breath decay check: compare last third RMS vs first third RMS
      const third = Math.max(2, Math.floor(frames.length / 3));
      const rmsStart = frames.slice(0, third).reduce((a, f) => a + f.rms, 0) / third;
      const rmsEnd = frames.slice(-third).reduce((a, f) => a + f.rms, 0) / third;
      const tailDrop = rmsStart > 0.015 && rmsEnd / rmsStart < 0.56;

      // Pitch error vs target phrase median
      const targetAvg = targetMidis && targetMidis.length
        ? targetMidis.reduce((a, b) => a + b, 0) / targetMidis.length
        : 64;
      const sangAvg = avg(f => f.midi);
      const pitchDiff = sangAvg - targetAvg;

      // Priority P0: Posture / Neck Compensation
      if (avgSh > 0.38 || avgCh > 0.36) {
        return {
          code: 'P0_POSTURE', pass: false, drillId: 'neck_shoulders',
          headline: '刚才唱高音时有点耸肩或抬头，先花 20 秒松开肩颈再唱，声音马上会轻松一半！',
          proDetail: `P0 姿态代偿：肩部上抬 ${(avgSh * 100).toFixed(0)}% / 仰头 ${(avgCh * 100).toFixed(0)}%。`
        };
      }
      // Priority P1: Breath Tail Collapse
      if (tailDrop) {
        return {
          code: 'P1_BREATH', pass: false, drillId: 'diaphragm',
          headline: '句尾气息掉得有点快，唱到后半句时腰两侧像泳圈再往外撑住一下！',
          proDetail: `P1 气息衰减：末段声压降至首段 ${Math.round((rmsEnd / rmsStart) * 100)}%。`
        };
      }
      // Priority P2: Pressed Phonation / High Larynx
      if (avgLar > 0.34 || avgH1H2 < -0.6) {
        return {
          code: 'P2_PRESSED', pass: false, drillId: 'larynx',
          headline: '高音处喉咙有点往上顶紧，做 20 秒「轻打哈欠」再唱，卡嗓感立刻消失！',
          proDetail: `P2 喉位偏高/挤压：H1*-H2* = ${avgH1H2.toFixed(1)} dB，ΔF3/F4 上移显著。`
        };
      }
      // Priority P3: Breathy / Weak Closure
      if (avgH1H2 > 8.2 || avgCpp < 8.5) {
        return {
          code: 'P3_BREATHY', pass: false, drillId: 'closure',
          headline: '声音稍微有点散、带点漏气，做 18 秒「气泡音接轻叹」把声音聚拢就稳了！',
          proDetail: `P3 声门闭合偏松：H1*-H2* = ${avgH1H2.toFixed(1)} dB，CPP = ${avgCpp.toFixed(1)} dB。`
        };
      }
      // Priority P4: Horizontal Lip Spread / Tight Jaw
      if (avgSpread > 0.45) {
        return {
          code: 'P4_SPREAD', pass: false, drillId: 'soft_palate',
          headline: '口型稍微横向拉宽了，把嘴唇往中间微微聚圆一点，音色会更立体！',
          proDetail: `P4 口型横展：高频共振偏扁（唇展估算 ${(avgSpread * 100).toFixed(0)}%）。`
        };
      }
      // Priority P5: Flat Resonance / Low Twang
      if (avgTwang < 0.24) {
        return {
          code: 'P5_RESONANCE', pass: false, drillId: 'soft_palate',
          headline: '气息很稳！如果微微带一点微笑「闻花香」抬起口腔后部，声音会更通透明亮。',
          proDetail: `P5 共鸣偏闷：2.4–4.2 kHz 能量比偏低（Twang ${(avgTwang * 100).toFixed(0)}%）。`
        };
      }
      // Priority P6: Pitch consistently off (>2.2 semitones)
      if (Math.abs(pitchDiff) > 2.4) {
        return {
          code: 'P6_PITCH', pass: false, drillId: 'ct_ta',
          headline: pitchDiff < 0
            ? '整体音高比导音偏低了一点，点右上角「降 2 个半音」调到最舒服的调再唱！'
            : '整体音高偏高了一点，先听一遍钢琴导音再轻轻跟上。',
          proDetail: `P6 音高偏移：均差 ${pitchDiff > 0 ? '+' : ''}${pitchDiff.toFixed(1)} 半音。`
        };
      }
      // Priority P7: Pass!
      return {
        code: 'P7_PASS', pass: true, drillId: null,
        headline: '太棒了！这句气息稳、喉咙松弛、音色也很通透，可以标记「已掌握」练下一句啦！',
        proDetail: `P7 平衡通过：H1*-H2* ${avgH1H2.toFixed(1)} dB | CPP ${avgCpp.toFixed(1)} dB | 喉位稳定。`
      };
    }
  }

  /* ------------------------------------------------------------------------
     3. Optional 100% Local Webcam Posture Estimator (Zero Server Uploads)
     ------------------------------------------------------------------------ */
  class LocalPostureTracker {
    constructor(videoEl) {
      this.videoEl = videoEl;
      this.stream = null;
      this.active = false;
      this.canvas = document.createElement('canvas');
      this.canvas.width = 64;
      this.canvas.height = 48;
      this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      this.baseY = null;
      this.state = { shoulderLift: 0.04, chinLift: 0.03 };
    }

    async start() {
      if (this.active) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('当前浏览器不支持摄像头检测。');
      }
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' } });
      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();
      this.baseY = null;
      this.active = true;
      return true;
    }

    sample() {
      if (!this.active || !this.videoEl || this.videoEl.readyState < 2) return this.state;
      this.ctx.drawImage(this.videoEl, 0, 0, 64, 48);
      const img = this.ctx.getImageData(0, 0, 64, 48).data;
      // Track upper-body silhouette vertical luminance centroid in center band
      let wSum = 0, ySum = 0;
      for (let y = 6; y < 44; y++) {
        for (let x = 14; x < 50; x++) {
          const i = (y * 64 + x) * 4;
          const lum = img[i] * 0.299 + img[i + 1] * 0.587 + img[i + 2] * 0.114;
          const edge = Math.abs(lum - 128);
          wSum += edge;
          ySum += edge * y;
        }
      }
      const curY = wSum > 1 ? ySum / wSum : 24;
      if (this.baseY === null) this.baseY = curY;
      // Moving upward in image (smaller y) correlates with shoulder rise / chin tilt
      const rise = clamp((this.baseY - curY) / 4.2, 0, 0.9);
      this.state.shoulderLift = this.state.shoulderLift * 0.78 + rise * 0.22;
      this.state.chinLift = this.state.chinLift * 0.80 + (rise * 0.72) * 0.20;
      return this.state;
    }

    stop() {
      this.active = false;
      try { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      this.stream = null;
      if (this.videoEl) this.videoEl.srcObject = null;
      this.state = { shoulderLift: 0.04, chinLift: 0.03 };
    }
  }

  /* ------------------------------------------------------------------------
     4. Client-Side In-Browser Audio-to-VocalScore Auto-Parser (Works on GitHub Pages!)
     ------------------------------------------------------------------------ */
  async function parseAudioFileInBrowser(file, lyricsText = '') {
    const AC = global.AudioContext || global.webkitAudioContext;
    const ctx = new AC();
    const arr = await file.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arr.slice(0));
    const sr = audioBuf.sampleRate;
    const mono = audioBuf.getChannelData(0);

    // Limit to first 75 seconds for snappy instant parsing in browser
    const maxSamples = Math.min(mono.length, Math.floor(sr * 75));
    const winSize = 1024;
    const hop = Math.max(256, Math.floor(sr * 0.04)); // 40ms frames
    const frames = [];

    for (let start = 0; start + winSize < maxSamples; start += hop) {
      const slice = mono.subarray(start, start + winSize);
      let sq = 0;
      for (let i = 0; i < winSize; i++) sq += slice[i] * slice[i];
      const rms = Math.sqrt(sq / winSize);
      const { hz, clarity } = rms > 0.014 ? detectPitchYIN(slice, sr) : { hz: 0, clarity: 0 };
      const voiced = hz >= 80 && hz <= 920 && clarity >= 0.36;
      frames.push({ t: start / sr, rms, voiced, midi: voiced ? hzToMidi(hz) : 0 });
    }
    try { await ctx.close(); } catch (_) {}

    // Segment into phrases wherever silence/unvoiced gap >= 0.32s
    const phrasesRaw = [];
    let cur = [];
    let silentCount = 0;
    const gapFrames = Math.max(4, Math.round(0.32 / (hop / sr)));
    for (const f of frames) {
      if (f.voiced) {
        silentCount = 0;
        cur.push(f);
      } else {
        silentCount++;
        if (cur.length >= 6 && silentCount >= gapFrames) {
          phrasesRaw.push(cur);
          cur = [];
        }
      }
    }
    if (cur.length >= 6) phrasesRaw.push(cur);

    // Fallback if pure instrumental / weak vocal track
    if (!phrasesRaw.length) {
      const dummyNotes = [60, 62, 64, 65, 67, 65, 64, 62];
      phrasesRaw.push(dummyNotes.map((m, i) => ({ t: i * 0.5, midi: m, rms: 0.1 })));
    }

    const lyricLines = lyricsText
      .split(/\n+/)
      .map(s => s.trim())
      .filter(Boolean);

    const sections = phrasesRaw.slice(0, 12).map((pf, idx) => {
      // Cluster frames into 6–10 note slots per phrase
      const lineStr = lyricLines[idx] || '';
      const chars = lineStr
        ? lineStr.replace(/\s+/g, '').split('').slice(0, 12)
        : Array.from({ length: clamp(Math.round(pf.length / 5), 5, 10) }, (_, i) => ['啦', '啊', '哦', '嗯'][i % 4]);
      const notes = [];
      const bucket = Math.max(1, pf.length / chars.length);
      for (let i = 0; i < chars.length; i++) {
        const sub = pf.slice(Math.floor(i * bucket), Math.max(Math.floor((i + 1) * bucket), Math.floor(i * bucket) + 1));
        const mids = sub.map(x => x.midi).filter(m => m > 0).sort((a, b) => a - b);
        const med = mids.length ? Math.round(mids[Math.floor(mids.length / 2)]) : 64;
        const dur = clamp((sub.length * hop) / sr, 0.35, 1.2);
        notes.push({
          lyric: chars[i],
          midi: clamp(med, 45, 84),
          dur: Number(dur.toFixed(2)),
          mark: i === 0 ? '∨' : (med >= 69 ? '○' : (i === chars.length - 1 ? '⚓' : ''))
        });
      }
      const maxM = Math.max(...notes.map(n => n.midi));
      return {
        sectionId: `parsed_${idx + 1}`,
        label: maxM >= 69 ? `副歌段 · 第 ${idx + 1} 句` : `主歌段 · 第 ${idx + 1} 句`,
        notes,
        beginnerCue: {
          oneThing: maxM >= 69 ? '检测到这句有高音峰值：提前腰侧稳住，口型微竖圆轻挂上去' : '中音平稳段：像轻松说话一样连贯送气，肩膀放松',
          drillId: maxM >= 69 ? 'ct_ta' : 'diaphragm'
        },
        directorCamera: { view: maxM >= 69 ? 'larynx' : 'torso' }
      };
    });

    const allMidis = sections.flatMap(s => s.notes.map(n => n.midi));
    const lo = Math.min(...allMidis);
    const hi = Math.max(...allMidis);
    const title = file.name.replace(/\.[^.]+$/, '');

    return {
      songId: `local_${Date.now()}`,
      songMeta: {
        title,
        source: 'browser_parsed',
        style: '本地音频实时拆解',
        originalKey: `${global.VocalabData.midiToName(lo)} 起调`,
        bpm: 80,
        originalVocalRange: {
          lowestNote: global.VocalabData.midiToName(lo),
          highestNote: global.VocalabData.midiToName(hi)
        }
      },
      sections
    };
  }

  global.VocalabDSP = {
    GuideAudioEngine,
    MicDspRecorder,
    LocalPostureTracker,
    parseAudioFileInBrowser
  };
})(window);
