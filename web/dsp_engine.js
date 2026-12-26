/* ==========================================================================
   声境 · Vocalab Studio 3.0 — Formant Singing Vocal Guide, Piano/Backing Synth,
   Real Uploaded Track Player with Live Karaoke Vocal Reduction, Dry-Mic PCM
   WAV Before/After Recorder, Singing Acoustic DSP, Local Posture Tracker, and
   In-Browser Audio + LRC Auto-Parser
   ========================================================================== */

(function (global) {
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function midiToHz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function hzToMidi(hz) { return hz > 20 ? 69 + 12 * Math.log2(hz / 440) : 0; }

  // Vowel formant lookup (F1, F2, F3 in Hz) for natural singing formant synthesis
  const VOWEL_FORMANTS = {
    a: [730, 1180, 2650],
    o: [490, 880, 2550],
    u: [360, 740, 2450],
    e: [520, 1850, 2680],
    i: [330, 2200, 2950]
  };

  function guessVowelFromChar(ch, mark) {
    if (mark === '○') return 'o';
    if (!ch) return 'a';
    if ('呜五无雾路书珠突如都'.includes(ch)) return 'u';
    if ('衣一你里起底迷泥气微飞'.includes(ch)) return 'i';
    if ('哦风梦空东勇涌动光浪长海抱'.includes(ch)) return 'o';
    if ('夜街切越月雪灭结'.includes(ch)) return 'e';
    return 'a';
  }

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
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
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
     1. Guide Audio Engine (Formant Vocal Guide + Piano + Soft Pad + Real Track Karaoke!)
     ------------------------------------------------------------------------ */
  class GuideAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.reverbNode = null;
      this.reverbGain = null;
      this.volume = 0.76;
      this.activeNodes = [];
      this.realTrackSource = null;
      this.realTrackNodes = [];
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);

        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = createImpulseResponse(this.ctx, 1.38, 2.7);
        this.reverbGain = this.ctx.createGain();
        this.reverbGain.gain.value = 0.25;
        this.reverbNode.connect(this.reverbGain);
        this.reverbGain.connect(this.master);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setVolume(val) {
      this.volume = clamp(val, 0, 1);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }

    stopRealTrack() {
      if (this.realTrackSource) {
        try { this.realTrackSource.stop(); } catch (_) {}
        try { this.realTrackSource.disconnect(); } catch (_) {}
        this.realTrackSource = null;
      }
      this.realTrackNodes.forEach(n => {
        try { if (typeof n.stop === 'function') n.stop(); } catch (_) {}
        try { n.disconnect(); } catch (_) {}
      });
      this.realTrackNodes = [];
    }

    stopAll() {
      this.stopRealTrack();
      this.activeNodes.forEach(n => {
        try { n.stop(); } catch (_) {}
        try { n.disconnect(); } catch (_) {}
      });
      this.activeNodes = [];
    }

    /**
     * Dual-Delay Doppler Pitch Shifter (Jungle algorithm, 90ms vocal window + raised-sine crossfade).
     * Shifts pitch by pitchRatio (0.55..1.85) in real time without changing tempo or clicking.
     */
    _createJunglePitchShifter(ctx, pitchRatio) {
      const ratio = clamp(pitchRatio, 0.55, 1.85);
      const D = 0.090; // 90 ms smooth vocal grain window
      const shiftUp = ratio > 1.0;
      const modFreq = Math.max(0.05, Math.abs(ratio - 1.0) / D);
      const N = 4096;

      const makeModBuf = (phaseOffset) => {
        const b = ctx.createBuffer(1, N, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < N; i++) {
          const u = ((i / N) + phaseOffset) % 1.0;
          d[i] = shiftUp ? D * (1.0 - u) : D * u;
        }
        return b;
      };
      const makeFadeBuf = (phaseOffset) => {
        const b = ctx.createBuffer(1, N, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < N; i++) {
          const u = ((i / N) + phaseOffset) % 1.0;
          d[i] = Math.sin(Math.PI * u);
        }
        return b;
      };

      const input = ctx.createGain();
      const output = ctx.createGain();
      output.gain.value = 0.92;

      const delayA = ctx.createDelay(0.25);
      const delayB = ctx.createDelay(0.25);
      delayA.delayTime.value = 0;
      delayB.delayTime.value = 0;

      const gainA = ctx.createGain();
      const gainB = ctx.createGain();
      gainA.gain.value = 0;
      gainB.gain.value = 0;

      const rate = (modFreq * N) / ctx.sampleRate;
      const startLoop = (buf, param) => {
        const s = ctx.createBufferSource();
        s.buffer = buf;
        s.loop = true;
        s.playbackRate.value = rate;
        s.connect(param);
        s.start(ctx.currentTime);
        return s;
      };

      const modA = startLoop(makeModBuf(0.0), delayA.delayTime);
      const modB = startLoop(makeModBuf(0.5), delayB.delayTime);
      const fadeA = startLoop(makeFadeBuf(0.0), gainA.gain);
      const fadeB = startLoop(makeFadeBuf(0.5), gainB.gain);

      input.connect(delayA);
      delayA.connect(gainA);
      gainA.connect(output);

      input.connect(delayB);
      delayB.connect(gainB);
      gainB.connect(output);

      return {
        input,
        output,
        nodes: [input, output, delayA, delayB, gainA, gainB, modA, modB, fadeA, fadeB]
      };
    }

    /**
     * Plays a user-uploaded real song AudioBuffer from offsetSec with:
     *  - Real-time Karaoke mid-side vocal reduction (keeps bass punchy while ducking center vocal)
     *  - Real-time independent pitch shift (-6..+6 semitones) AND pitch-preserving 0.75x slowdown!
     */
    startRealTrack(audioBuffer, offsetSec = 0, durationSec = null, playbackRate = 1.0, karaokeMode = false, transposeShift = 0) {
      this.stopRealTrack();
      const ctx = this.ensureContext();
      if (!ctx || !audioBuffer) return;

      const speed = clamp(playbackRate, 0.5, 1.5);
      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.playbackRate.value = speed;

      const stageOut = ctx.createGain();
      stageOut.gain.value = 0.92;

      if (karaokeMode && audioBuffer.numberOfChannels >= 2) {
        // Real-time stereo mid-side vocal canceller: keep mono sub-bass (<210Hz) + stereo side (L-R)
        const splitter = ctx.createChannelSplitter(2);
        const invR = ctx.createGain();
        invR.gain.value = -1;
        const sideSum = ctx.createGain();
        sideSum.gain.value = 0.85;
        const sideHP = ctx.createBiquadFilter();
        sideHP.type = 'highpass';
        sideHP.frequency.value = 180;

        const bassSum = ctx.createGain();
        bassSum.gain.value = 0.55;
        const bassLP = ctx.createBiquadFilter();
        bassLP.type = 'lowpass';
        bassLP.frequency.value = 210;

        src.connect(splitter);
        splitter.connect(sideSum, 0);
        splitter.connect(invR, 1);
        invR.connect(sideSum);
        sideSum.connect(sideHP);
        sideHP.connect(stageOut);

        splitter.connect(bassSum, 0);
        splitter.connect(bassSum, 1);
        bassSum.connect(bassLP);
        bassLP.connect(stageOut);

        this.realTrackNodes.push(splitter, invR, sideSum, sideHP, bassSum, bassLP, stageOut);
      } else if (karaokeMode) {
        const dip = ctx.createBiquadFilter();
        dip.type = 'peaking';
        dip.frequency.value = 1850;
        dip.Q.value = 0.9;
        dip.gain.value = -11;
        src.connect(dip);
        dip.connect(stageOut);
        this.realTrackNodes.push(dip, stageOut);
      } else {
        src.connect(stageOut);
        this.realTrackNodes.push(stageOut);
      }

      // Compute independent pitch shift compensation:
      // playbackRate already shifts pitch by `speed`, so shifter applies targetPitch / speed!
      const targetPitch = Math.pow(2, clamp(transposeShift, -6, 6) / 12);
      const shifterRatio = targetPitch / speed;

      if (Math.abs(shifterRatio - 1.0) >= 0.006) {
        const shifter = this._createJunglePitchShifter(ctx, shifterRatio);
        stageOut.connect(shifter.input);
        shifter.output.connect(this.master);
        this.realTrackNodes.push(...shifter.nodes);
      } else {
        stageOut.connect(this.master);
      }

      const safeOff = clamp(offsetSec, 0, Math.max(0, audioBuffer.duration - 0.05));
      if (durationSec && durationSec > 0.05) {
        src.start(ctx.currentTime, safeOff, Math.min(durationSec, audioBuffer.duration - safeOff));
      } else {
        src.start(ctx.currentTime, safeOff);
      }
      this.realTrackSource = src;
    }

    /**
     * Formant-filtered human singing hum/vowel guide (much easier for beginners to imitate than raw beeps!)
     */
    playVocalFormantNote(midi, durSec = 0.58, vel = 0.42, mark = '', ch = '') {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const hz = midiToHz(midi);
      const vowelKey = guessVowelFromChar(ch, mark);
      const [f1Hz, f2Hz, f3Hz] = VOWEL_FORMANTS[vowelKey] || VOWEL_FORMANTS.a;

      // Glottal harmonic source (blended sawtooth + warm triangle)
      const oscSaw = ctx.createOscillator();
      const oscTri = ctx.createOscillator();
      oscSaw.type = 'sawtooth';
      oscTri.type = 'triangle';
      oscSaw.frequency.setValueAtTime(hz, now);
      oscTri.frequency.setValueAtTime(hz, now);

      // Natural expressive vibrato after onset (5.3 Hz, stronger on ~ sustain notes)
      const vibOsc = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vibOsc.frequency.setValueAtTime(5.3, now);
      vibGain.gain.setValueAtTime(0.0, now);
      vibGain.gain.linearRampToValueAtTime(hz * (mark === '~' ? 0.014 : 0.006), now + Math.min(0.28, durSec * 0.55));
      vibOsc.connect(vibGain);
      vibGain.connect(oscSaw.frequency);
      vibGain.connect(oscTri.frequency);

      const srcMix = ctx.createGain();
      const sawG = ctx.createGain();
      const triG = ctx.createGain();
      sawG.gain.value = mark === '☁' ? 0.28 : 0.48;
      triG.gain.value = 0.52;
      oscSaw.connect(sawG);
      oscTri.connect(triG);
      sawG.connect(srcMix);
      triG.connect(srcMix);

      // Soft breathy air layer for ☁ notes
      let noiseSrc = null;
      if (mark === '☁') {
        const nBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * (durSec + 0.1)), ctx.sampleRate);
        const nd = nBuf.getChannelData(0);
        for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * 0.14;
        noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = nBuf;
        const nbp = ctx.createBiquadFilter();
        nbp.type = 'bandpass';
        nbp.frequency.value = 2400;
        nbp.Q.value = 1.4;
        noiseSrc.connect(nbp);
        nbp.connect(srcMix);
      }

      // Parallel 3-formant vocal tract bank (F1, F2, F3)
      const formantOut = ctx.createGain();
      [
        { f: f1Hz, q: 5.5, g: 0.72 },
        { f: f2Hz, q: 7.5, g: 0.42 },
        { f: f3Hz, q: 9.0, g: 0.18 }
      ].forEach(({ f, q, g }) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(f, now);
        bp.Q.setValueAtTime(q, now);
        const fg = ctx.createGain();
        fg.gain.value = g;
        srcMix.connect(bp);
        bp.connect(fg);
        fg.connect(formantOut);
      });

      // Gentle warmth lowpass & singing envelope
      const warmLP = ctx.createBiquadFilter();
      warmLP.type = 'lowpass';
      warmLP.frequency.setValueAtTime(3400, now);

      const env = ctx.createGain();
      const peak = clamp(vel * 1.15, 0.06, 0.75);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + Math.min(0.065, durSec * 0.22));
      env.gain.setValueAtTime(peak * 0.92, now + Math.max(0.07, durSec - 0.08));
      env.gain.exponentialRampToValueAtTime(0.0008, now + durSec + 0.12);

      formantOut.connect(warmLP);
      warmLP.connect(env);
      env.connect(this.master);
      if (this.reverbNode) env.connect(this.reverbNode);

      oscSaw.start(now);
      oscTri.start(now);
      vibOsc.start(now);
      if (noiseSrc) noiseSrc.start(now);

      const stopAt = now + durSec + 0.14;
      oscSaw.stop(stopAt);
      oscTri.stop(stopAt);
      vibOsc.stop(stopAt);
      if (noiseSrc) noiseSrc.stop(stopAt);
      this.activeNodes.push(oscSaw, oscTri, vibOsc);
      if (noiseSrc) this.activeNodes.push(noiseSrc);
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

    playGuideNote(mode, midi, durSec, vel = 0.42, mark = '', ch = '') {
      if (mode === 'backing') return; // Pure chord backing only
      if (mode === 'vocal') {
        this.playVocalFormantNote(midi, durSec, vel, mark, ch);
      } else {
        this.playPianoNote(midi, durSec, vel, mark === '☁');
      }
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
          setTimeout(() => this.playVocalFormantNote(m, 0.56 * scale, 0.34, '○', '哦'), i * 480 * scale);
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
          setTimeout(() => this.playVocalFormantNote(m, 0.46 * scale, 0.32, '○', '嗯'), i * 420 * scale);
        });
      } else if (pattern === 'bubble') {
        [53, 55, 57, 60].forEach((m, i) => {
          setTimeout(() => this.playVocalFormantNote(m, 0.52 * scale, 0.34, '', '啊'), i * 460 * scale);
        });
      } else {
        this.playChord([57, 64, 69], 2.2 * scale, 0.20);
      }
    }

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
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const AC = global.AudioContext || global.webkitAudioContext;
      this.ctx = new AC();
      this.sampleRate = this.ctx.sampleRate;
      const src = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.35;

      this.recordedChunks = [];
      this.frames = [];
      this.proc = this.ctx.createScriptProcessor(2048, 1, 1);
      const silentGain = this.ctx.createGain();
      silentGain.gain.value = 0.0;

      this.proc.onaudioprocess = (ev) => {
        if (!this.active) return;
        this.recordedChunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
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

        let wSum = 0, wfSum = 0, lowE = 0, twE = 0;
        const maxHarm = Math.min(28, Math.floor(4600 / hz));
        for (let h = 1; h <= maxHarm; h++) {
          const fh = h * hz;
          const db = peakDbNear(fh, 2);
          const lin = Math.pow(10, clamp((db + 90) / 25, 0, 4));
          if (fh < 1500) lowE += lin;
          if (fh >= 2400 && fh <= 4200) twE += lin;
          if (fh >= 2100 && fh <= 4600) { wSum += lin; wfSum += lin * fh; }
        }
        if (wSum > 0.01) f34 = wfSum / wSum;
        twang = clamp((twE / Math.max(1e-5, lowE + twE)) * 2.4, 0, 1);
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
        active: true, voiced, f0: hz, midi, rms, amp,
        h1h2, cpp, f34, df34, twang, closure, larynxHeight,
        neckTension, shoulderLift: shLift, chinLift: chLift, lipSpread,
        diaphragmHold: voiced ? clamp(0.35 + amp * 0.55 - Math.max(0, 0.35 - closure) * 0.4, 0.2, 0.92) : 0.42,
        ct: highFactor,
        ta: 1 - highFactor * 0.58
      };

      if (voiced) {
        this.frames.push({
          t: performance.now(), midi, rms, h1h2, cpp, df34, twang,
          closure, larynxHeight, neckTension, shoulderLift: shLift, chinLift: chLift, lipSpread
        });
      }
      return this.latest;
    }

    stopAndExportWav() {
      this.active = false;
      const totalLen = this.recordedChunks.reduce((acc, a) => acc + a.length, 0);
      const merged = new Float32Array(totalLen);
      let off = 0;
      for (const chunk of this.recordedChunks) { merged.set(chunk, off); off += chunk.length; }
      const sr = this.sampleRate;
      const capturedFrames = this.frames.slice();

      try { if (this.proc) this.proc.disconnect(); } catch (_) {}
      try { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      try { if (this.ctx) this.ctx.close(); } catch (_) {}
      this.stream = null; this.ctx = null; this.analyser = null; this.proc = null;
      this.latest.active = false;

      const wavBlob = totalLen > 400 ? encodeWavBlob(merged, sr) : null;
      return { wavBlob, durationSec: totalLen / Math.max(1, sr), frames: capturedFrames };
    }

    diagnoseSession(frames, targetMidis) {
      if (!frames || frames.length < 6) {
        return {
          code: 'NO_SIGNAL', pass: false, drillId: 'diaphragm',
          headline: '刚才声音太轻或时间太短，离麦克风一拳距离再唱一遍试试！',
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

      const third = Math.max(2, Math.floor(frames.length / 3));
      const rmsStart = frames.slice(0, third).reduce((a, f) => a + f.rms, 0) / third;
      const rmsEnd = frames.slice(-third).reduce((a, f) => a + f.rms, 0) / third;
      const tailDrop = rmsStart > 0.015 && rmsEnd / rmsStart < 0.56;

      const targetAvg = targetMidis && targetMidis.length
        ? targetMidis.reduce((a, b) => a + b, 0) / targetMidis.length : 64;
      const pitchDiff = avg(f => f.midi) - targetAvg;

      if (avgSh > 0.38 || avgCh > 0.36) {
        return { code: 'P0_POSTURE', pass: false, drillId: 'neck_shoulders', headline: '刚才唱高音时有点耸肩或抬头，先花 20 秒松开肩颈再唱，声音马上会轻松一半！', proDetail: `P0 姿态代偿：肩部 ${(avgSh * 100).toFixed(0)}% / 仰头 ${(avgCh * 100).toFixed(0)}%。` };
      }
      if (tailDrop) {
        return { code: 'P1_BREATH', pass: false, drillId: 'diaphragm', headline: '句尾气息掉得有点快，唱到后半句时腰两侧像泳圈再往外撑住一下！', proDetail: `P1 气息衰减：末段声压降至首段 ${Math.round((rmsEnd / rmsStart) * 100)}%。` };
      }
      if (avgLar > 0.34 || avgH1H2 < -0.6) {
        return { code: 'P2_PRESSED', pass: false, drillId: 'larynx', headline: '高音处喉咙有点往上顶紧，做 20 秒「轻打哈欠」再唱，卡嗓感立刻消失！', proDetail: `P2 喉位偏高/挤压：H1*-H2* = ${avgH1H2.toFixed(1)} dB，ΔF3/F4 上移显著。` };
      }
      if (avgH1H2 > 8.2 || avgCpp < 8.5) {
        return { code: 'P3_BREATHY', pass: false, drillId: 'closure', headline: '声音稍微有点散、带点漏气，做 18 秒「气泡音接轻叹」把声音聚拢就稳了！', proDetail: `P3 声门闭合偏松：H1*-H2* = ${avgH1H2.toFixed(1)} dB，CPP = ${avgCpp.toFixed(1)} dB。` };
      }
      if (avgSpread > 0.45) {
        return { code: 'P4_SPREAD', pass: false, drillId: 'soft_palate', headline: '口型稍微横向拉宽了，把嘴唇往中间微微聚圆一点，音色会更立体！', proDetail: `P4 口型横展：高频共振偏扁。` };
      }
      if (avgTwang < 0.24) {
        return { code: 'P5_RESONANCE', pass: false, drillId: 'soft_palate', headline: '气息很稳！如果微微带一点微笑「闻花香」抬起口腔后部，声音会更通透明亮。', proDetail: `P5 共鸣偏闷：Twang ${(avgTwang * 100).toFixed(0)}%。` };
      }
      if (Math.abs(pitchDiff) > 2.4) {
        return {
          code: 'P6_PITCH', pass: false, drillId: 'ct_ta',
          headline: pitchDiff < 0 ? '整体音高比导音偏低了一点，点右上角「降调 -」调到最舒服的调再唱！' : '整体音高偏高了一点，先听一遍人声哼唱导音再轻轻跟上。',
          proDetail: `P6 音高偏移：均差 ${pitchDiff > 0 ? '+' : ''}${pitchDiff.toFixed(1)} 半音。`
        };
      }
      return {
        code: 'P7_PASS', pass: true, drillId: null,
        headline: '太棒了！这句气息稳、喉咙松弛、音色也很通透，可以标记「已学会」练下一句啦！',
        proDetail: `P7 平衡通过：H1*-H2* ${avgH1H2.toFixed(1)} dB | CPP ${avgCpp.toFixed(1)} dB | 喉位稳定。`
      };
    }

    evaluateStageAttempt(stageId, frames, targetMidis, baseDiag, opts = {}) {
      const sid = Math.max(1, Math.min(5, Number(stageId) || 1));
      const fallbackDrills = { 1: 'neck_shoulders', 2: 'diaphragm', 3: 'ct_ta', 4: 'soft_palate', 5: 'diaphragm' };
      if (!frames || frames.length < 6) {
        return {
          stageId: sid,
          passed: false,
          score: 0,
          headline: (baseDiag && baseDiag.headline) || '有效人声太短，离麦克风一拳距离再唱一遍试试！',
          proDetail: (baseDiag && baseDiag.proDetail) || '有效浊音帧不足（< 6 帧）。',
          drillId: (baseDiag && baseDiag.drillId) || fallbackDrills[sid],
          metrics: { pitchPct: 0, breathPct: 0, resonancePct: 0, overallPct: 0 }
        };
      }

      const avg = (fn) => frames.reduce((a, f) => a + fn(f), 0) / frames.length;
      const avgSh = avg(f => f.shoulderLift || 0);
      const avgCh = avg(f => f.chinLift || 0);
      const avgLar = avg(f => f.larynxHeight || 0);
      const avgH1H2 = avg(f => f.h1h2 ?? 2.5);
      const avgCpp = avg(f => f.cpp ?? 10);
      const avgSpread = avg(f => f.lipSpread || 0);
      const avgTwang = avg(f => f.twang ?? 0.42);

      // Pitch hit rate: check sequential position OR closest target note within ±2.0 semitones
      const targets = (Array.isArray(targetMidis) && targetMidis.length) ? targetMidis : [64];
      let pitchHits = 0;
      frames.forEach((f, i) => {
        const expected = targets[Math.min(targets.length - 1, Math.floor((i / frames.length) * targets.length))];
        let minErr = Math.abs(f.midi - expected);
        for (let k = 0; k < targets.length; k++) {
          const e = Math.abs(f.midi - targets[k]);
          if (e < minErr) minErr = e;
        }
        if (minErr <= 2.0) pitchHits++;
      });
      const pitchPct = Math.round((pitchHits / frames.length) * 100);

      // Breath stability: compare tail vs start RMS + smooth energy retention
      const third = Math.max(2, Math.floor(frames.length / 3));
      const rmsStart = frames.slice(0, third).reduce((a, f) => a + f.rms, 0) / third;
      const rmsEnd = frames.slice(-third).reduce((a, f) => a + f.rms, 0) / third;
      const tailRatio = rmsStart > 0.008 ? clamp(rmsEnd / rmsStart, 0, 1.25) : 0.85;
      const tailDrop = rmsStart > 0.015 && tailRatio < 0.56;
      const breathPct = Math.round(clamp((Math.min(1, tailRatio / 0.85) * 0.7 + clamp(frames.length / 26, 0.35, 1) * 0.3) * 100, 20, 98));

      // Resonance & vocal-tract balance score
      const cppNorm = clamp((avgCpp - 5.5) / 8.5, 0, 1);
      const twangNorm = clamp((avgTwang - 0.14) / 0.42, 0, 1);
      const spreadPen = avgSpread > 0.45 ? 0.35 : 0;
      const resonancePct = Math.round(clamp((cppNorm * 0.55 + twangNorm * 0.45 - spreadPen) * 100, 18, 98));

      const relaxPct = Math.round(clamp((1 - Math.max(avgLar, avgSh, avgCh)) * 100, 15, 98));
      const overallPct = Math.round(pitchPct * 0.32 + breathPct * 0.24 + relaxPct * 0.24 + resonancePct * 0.20);
      const metrics = { pitchPct, breathPct, resonancePct, relaxPct, overallPct };
      const proDetail = `第 ${sid} 关遥测：音准 ${pitchPct}% | 稳气 ${breathPct}% | 松弛 ${relaxPct}% | 共鸣 ${resonancePct}% (H1*-H2* ${avgH1H2.toFixed(1)} dB, CPP ${avgCpp.toFixed(1)} dB)`;

      if (sid === 1) {
        const passed = pitchPct >= 70 && avgLar <= 0.36 && avgSh <= 0.40 && avgCh <= 0.38;
        if (passed) {
          return { stageId: 1, passed: true, score: overallPct, headline: `🎉 第 1 关通过！中音命中 ${pitchPct}%、肩颈松弛，唱出来已经很顺耳了！`, proDetail, drillId: null, metrics };
        }
        if (avgSh > 0.40 || avgCh > 0.38) {
          return { stageId: 1, passed: false, score: overallPct, headline: '肩颈有点发紧或抬头，先花 20 秒松开双肩再唱一遍就能过第 1 关！', proDetail, drillId: 'neck_shoulders', metrics };
        }
        if (avgLar > 0.36) {
          return { stageId: 1, passed: false, score: overallPct, headline: '中音区不需要使劲挤嗓子，像平时聊天一样放松轻唱就能过第 1 关！', proDetail, drillId: 'larynx', metrics };
        }
        return { stageId: 1, passed: false, score: overallPct, headline: `第 1 关音准命中 ${pitchPct}%（目标 ≥ 70%），先点单字找准起步音高再跟唱一遍！`, proDetail, drillId: 'neck_shoulders', metrics };
      }

      if (sid === 2) {
        const passed = breathPct >= 75 && !tailDrop;
        if (passed) {
          return { stageId: 2, passed: true, score: overallPct, headline: `🎉 第 2 关通过！气息稳度 ${breathPct}%，整句连贯、尾音托得很稳！`, proDetail, drillId: null, metrics };
        }
        return { stageId: 2, passed: false, score: overallPct, headline: `第 2 关气息稳度 ${breathPct}%（目标 ≥ 75%），唱到后半句腰侧像泳圈撑住，别急着塌腰！`, proDetail, drillId: 'diaphragm', metrics };
      }

      if (sid === 3) {
        const passed = pitchPct >= 72 && avgLar <= 0.34 && avgH1H2 >= -0.6;
        if (passed) {
          return { stageId: 3, passed: true, score: overallPct, headline: `🎉 第 3 关通过！高音命中 ${pitchPct}% 且喉位稳定未爆红，成功跨过换声点！`, proDetail, drillId: null, metrics };
        }
        if (avgLar > 0.34 || avgH1H2 < -0.6) {
          return { stageId: 3, passed: false, score: overallPct, headline: '高音处喉结顶紧了！点下方「🪄 3步偷渡」先用轻哼「呜」顺滑上去再贴原词！', proDetail, drillId: 'ct_ta', metrics };
        }
        return { stageId: 3, passed: false, score: overallPct, headline: `第 3 关高音准度 ${pitchPct}%（目标 ≥ 72%），先点「🔊 听难点两字」轻挂上去再试！`, proDetail, drillId: 'ct_ta', metrics };
      }

      if (sid === 4) {
        const passed = resonancePct >= 70 && avgSpread <= 0.45 && avgLar <= 0.35 && avgCpp >= 8.5;
        if (passed) {
          return { stageId: 4, passed: true, score: overallPct, headline: `🎉 第 4 关通过！共鸣通透度 ${resonancePct}%，声音立体有质感，告别大白嗓！`, proDetail, drillId: null, metrics };
        }
        if (avgSpread > 0.45) {
          return { stageId: 4, passed: false, score: overallPct, headline: '口型稍微横向咧开了，嘴唇微竖圆像含半口温水，声音立刻变立体！', proDetail, drillId: 'soft_palate', metrics };
        }
        if (avgCpp < 8.5) {
          return { stageId: 4, passed: false, score: overallPct, headline: '声音有点漏气发虚，做 18 秒「气泡音」把声音聚拢后再唱一遍！', proDetail, drillId: 'closure', metrics };
        }
        return { stageId: 4, passed: false, score: overallPct, headline: `第 4 关共鸣通透 ${resonancePct}%（目标 ≥ 70%），像闻花香微抬口腔后部试试！`, proDetail, drillId: 'soft_palate', metrics };
      }

      // Stage 5: Full-song backing track performance
      const passed = overallPct >= 80 && avgLar <= 0.35 && !tailDrop;
      if (passed) {
        return { stageId: 5, passed: true, score: overallPct, headline: `🏆 第 5 关通关！${opts.isBacking ? '纯伴奏' : '实战'}综合表现 ${overallPct}%，这首歌已经拿下了！`, proDetail, drillId: null, metrics };
      }
      return {
        stageId: 5,
        passed: false,
        score: overallPct,
        headline: `第 5 关综合表现 ${overallPct}%（目标 ≥ 80%）：${(baseDiag && baseDiag.headline) || '稳住气息与喉位再唱一遍就能通关！'}`,
        proDetail,
        drillId: (baseDiag && baseDiag.drillId) || 'diaphragm',
        metrics
      };
    }
  }

  /* ------------------------------------------------------------------------
     3. Optional 100% Local Webcam Posture Estimator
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
      this.baseHeadY = null;
      this.baseShoulderY = null;
      this.calibFrames = 0;
      this.state = { shoulderLift: 0.04, chinLift: 0.03, headNormY: 0.36, shoulderNormY: 0.76, calibrated: false };
    }

    attachVideo(videoEl) {
      if (this.videoEl && this.videoEl !== videoEl) {
        try { this.videoEl.srcObject = null; } catch (_) {}
      }
      this.videoEl = videoEl;
      if (this.active && this.stream && this.videoEl) {
        this.videoEl.srcObject = this.stream;
        this.videoEl.play().catch(() => {});
      }
    }

    recalibrate() {
      this.baseHeadY = null;
      this.baseShoulderY = null;
      this.calibFrames = 0;
      this.state.shoulderLift = 0.03;
      this.state.chinLift = 0.03;
      this.state.calibrated = false;
    }

    async start(videoEl) {
      if (videoEl) this.videoEl = videoEl;
      if (this.active) {
        if (this.videoEl && this.stream && this.videoEl.srcObject !== this.stream) {
          this.videoEl.srcObject = this.stream;
          await this.videoEl.play().catch(() => {});
        }
        return true;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('当前浏览器不支持摄像头检测。');
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      if (this.videoEl) {
        this.videoEl.srcObject = this.stream;
        await this.videoEl.play();
      }
      this.recalibrate();
      this.active = true;
      return true;
    }

    sample() {
      if (!this.active || !this.videoEl || this.videoEl.readyState < 2) return this.state;
      this.ctx.drawImage(this.videoEl, 0, 0, 64, 48);
      const img = this.ctx.getImageData(0, 0, 64, 48).data;
      const lumAt = (x, y) => {
        const i = (y * 64 + x) * 4;
        return img[i] * 0.299 + img[i + 1] * 0.587 + img[i + 2] * 0.114;
      };

      // Upper-center zone (head & chin vertical gradient centroid)
      let hw = 0, hy = 0;
      for (let y = 4; y < 27; y++) {
        for (let x = 20; x < 44; x++) {
          const dy = Math.abs(lumAt(x, y) - lumAt(x, y - 1));
          const dx = Math.abs(lumAt(x, y) - lumAt(x - 1, y));
          const e = dy * 1.4 + dx * 0.6;
          if (e > 8) { hw += e; hy += e * y; }
        }
      }
      // Lower bilateral shoulder bands (left & right shoulder contours)
      let sw = 0, sy = 0;
      for (let y = 27; y < 46; y++) {
        for (let x = 4; x < 60; x++) {
          if (x >= 22 && x <= 42) continue;
          const dy = Math.abs(lumAt(x, y) - lumAt(x, y - 1));
          if (dy > 7) { sw += dy; sy += dy * y; }
        }
      }

      const curHeadY = hw > 4 ? hy / hw : 16;
      const curShoulderY = sw > 4 ? sy / sw : 36;

      if (this.calibFrames < 12) {
        this.baseHeadY = this.baseHeadY === null ? curHeadY : this.baseHeadY * 0.8 + curHeadY * 0.2;
        this.baseShoulderY = this.baseShoulderY === null ? curShoulderY : this.baseShoulderY * 0.8 + curShoulderY * 0.2;
        this.calibFrames += 1;
        this.state.calibrated = this.calibFrames >= 12;
      }

      const chinRise = clamp(((this.baseHeadY ?? curHeadY) - curHeadY) / 3.4, 0, 0.95);
      const shRise = clamp(((this.baseShoulderY ?? curShoulderY) - curShoulderY) / 3.2, 0, 0.95);

      this.state.chinLift = this.state.chinLift * 0.76 + chinRise * 0.24;
      this.state.shoulderLift = this.state.shoulderLift * 0.76 + shRise * 0.24;
      this.state.headNormY = clamp(curHeadY / 48, 0.14, 0.62);
      this.state.shoulderNormY = clamp(curShoulderY / 48, 0.56, 0.92);
      return this.state;
    }

    stop() {
      this.active = false;
      try { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
      this.stream = null;
      if (this.videoEl) {
        try { this.videoEl.srcObject = null; } catch (_) {}
      }
      this.recalibrate();
    }
  }

  /* ------------------------------------------------------------------------
     4. Real-Song Auto-Parser with LRC Sync + Retained Playable AudioBuffer + Waveform!
     ------------------------------------------------------------------------ */
  function parseLrcLines(text) {
    if (!text) return [];
    const out = [];
    const rx = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
    for (const rawLine of text.split(/\r?\n/)) {
      const m = rawLine.trim().match(rx);
      if (!m) continue;
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
      const lyric = m[4].trim();
      if (lyric) out.push({ t: min * 60 + sec + frac, text: lyric });
    }
    return out.sort((a, b) => a.t - b.t);
  }

  function extractWaveformBins(channelData, nBins = 140) {
    const bins = [];
    const step = Math.max(1, Math.floor(channelData.length / nBins));
    let peakMax = 0.001;
    for (let i = 0; i < nBins; i++) {
      let sq = 0;
      const s0 = i * step;
      const s1 = Math.min(channelData.length, s0 + step);
      for (let k = s0; k < s1; k += 4) sq += channelData[k] * channelData[k];
      const rms = Math.sqrt(sq / Math.max(1, (s1 - s0) / 4));
      bins.push(rms);
      if (rms > peakMax) peakMax = rms;
    }
    return bins.map(v => Number(clamp(v / peakMax, 0.06, 1).toFixed(3)));
  }

  async function parseAudioFileInBrowser(file, lyricsText = '') {
    const AC = global.AudioContext || global.webkitAudioContext;
    const ctx = new AC();
    let audioBuf;
    try {
      const arr = await file.arrayBuffer();
      audioBuf = await ctx.decodeAudioData(arr.slice(0));
    } catch (_) {
      try { await ctx.close(); } catch (__) {}
      throw new Error('浏览器无法解码该音视频轨，请改用常见 .mp3 / .m4a / .wav 或常规 MP4/WebM 录屏文件');
    }
    const sr = audioBuf.sampleRate;
    const mono = audioBuf.getChannelData(0);
    const totalDur = audioBuf.duration;
    const waveformBins = extractWaveformBins(mono, 160);

    // Analyze up to 240s cleanly (45ms hops -> ~22 fps frame-exact 3D envelope & F0!)
    const maxSamples = Math.min(mono.length, Math.floor(sr * 240));
    const winSize = 1024;
    const hop = Math.max(256, Math.floor(sr * 0.045));
    const frames = [];
    let peakRms = 0.04;

    for (let start = 0; start + winSize < maxSamples; start += hop) {
      const slice = mono.subarray(start, start + winSize);
      let sq = 0;
      for (let i = 0; i < winSize; i++) sq += slice[i] * slice[i];
      const rms = Math.sqrt(sq / winSize);
      if (rms > peakRms) peakRms = rms;
      const { hz, clarity } = rms > 0.012 ? detectPitchYIN(slice, sr) : { hz: 0, clarity: 0 };
      const voiced = hz >= 80 && hz <= 960 && clarity >= 0.34;
      frames.push({ t: start / sr, rms, voiced, midi: voiced ? hzToMidi(hz) : 0 });
    }
    try { await ctx.close(); } catch (_) {}

    const normScale = Math.max(0.05, peakRms * 0.85);
    const audioTrackFrames = frames.map(f => ({
      voiced: f.voiced,
      midi: f.midi,
      amp: Number(clamp(f.rms / normScale, 0, 1).toFixed(3))
    }));
    const audioTrackHopSec = hop / sr;

    const lrcLines = parseLrcLines(lyricsText);
    const sections = [];

    if (lrcLines.length >= 2) {
      // Exact LRC-timestamped phrase alignment on the user's real song!
      for (let i = 0; i < Math.min(28, lrcLines.length); i++) {
        const tStart = lrcLines[i].t;
        const tEnd = i + 1 < lrcLines.length ? Math.min(lrcLines[i + 1].t, tStart + 11) : Math.min(totalDur, tStart + 6.5);
        const durTotal = Math.max(1.2, tEnd - tStart);
        const chars = lrcLines[i].text.replace(/\s+/g, '').split('').slice(0, 16);
        if (!chars.length) continue;
        const subFrames = frames.filter(f => f.t >= tStart && f.t <= tEnd);
        const notes = chars.map((ch, ci) => {
          const w0 = tStart + (ci / chars.length) * durTotal;
          const w1 = tStart + ((ci + 1) / chars.length) * durTotal;
          const mids = subFrames.filter(f => f.voiced && f.t >= w0 && f.t <= w1).map(f => f.midi).sort((a, b) => a - b);
          const med = mids.length ? Math.round(mids[Math.floor(mids.length / 2)]) : 64;
          return {
            lyric: ch,
            midi: clamp(med, 45, 84),
            dur: Number((durTotal / chars.length).toFixed(3)),
            mark: ci === 0 ? '∨' : (med >= 69 ? '○' : (ci === chars.length - 1 ? '⚓' : ''))
          };
        });
        const maxM = Math.max(...notes.map(n => n.midi));
        sections.push({
          sectionId: `lrc_${i + 1}`,
          label: maxM >= 69 ? `副歌高音 · 第 ${i + 1} 句` : `原曲乐句 · 第 ${i + 1} 句`,
          audioStartSec: Number(tStart.toFixed(2)),
          audioEndSec: Number(tEnd.toFixed(2)),
          notes,
          beginnerCue: {
            oneThing: maxM >= 69 ? '检测到这句有高音峰值：提前腰侧稳住，口型微竖圆轻挂上去' : '中音平稳段：跟着原曲律动轻松说话感送气',
            drillId: maxM >= 69 ? 'ct_ta' : 'diaphragm'
          },
          directorCamera: { view: maxM >= 69 ? 'larynx' : 'torso' }
        });
      }
    } else {
      // Automatic energy/voiced phrase segmentation (with exact duration scaling!)
      const phrasesRaw = [];
      let cur = [], silentCount = 0;
      const gapFrames = Math.max(4, Math.round(0.36 / audioTrackHopSec));
      for (const f of frames) {
        if (f.voiced) { silentCount = 0; cur.push(f); }
        else {
          silentCount++;
          if (cur.length >= 6 && silentCount >= gapFrames) { phrasesRaw.push(cur); cur = []; }
        }
      }
      if (cur.length >= 6) phrasesRaw.push(cur);
      if (!phrasesRaw.length) {
        // Fallback: slice audio into clean 6-second loopable real-audio chunks!
        const chunkSec = Math.min(6.0, Math.max(2.0, totalDur));
        const nChunks = Math.max(1, Math.min(12, Math.ceil(totalDur / chunkSec)));
        for (let ci = 0; ci < nChunks; ci++) {
          const t0 = ci * chunkSec;
          const t1 = Math.min(totalDur, t0 + chunkSec);
          phrasesRaw.push([
            { t: t0, midi: 64, rms: 0.1 },
            { t: Math.max(t0 + 0.5, t1 - 0.35), midi: 64, rms: 0.1 }
          ]);
        }
      }
      const plainLines = lyricsText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      phrasesRaw.slice(0, 18).forEach((pf, idx) => {
        const lineStr = plainLines[idx] || '';
        const chars = lineStr
          ? lineStr.replace(/\s+/g, '').split('').slice(0, 14)
          : Array.from({ length: clamp(Math.round(pf.length / 5), 5, 10) }, (_, i) => ['第', String(idx + 1), '段', '真', '歌', '跟', '唱', '轨', '·', '♪'][i % 10]);
        const tStart = Math.max(0, pf[0].t - 0.12);
        const tEnd = Math.min(totalDur, Math.max(tStart + 1.5, pf[pf.length - 1].t + 0.35));
        const exactDur = Math.max(1.2, tEnd - tStart);
        const bucket = Math.max(1, pf.length / chars.length);
        const notes = chars.map((ch, i) => {
          const sub = pf.slice(Math.floor(i * bucket), Math.max(Math.floor((i + 1) * bucket), Math.floor(i * bucket) + 1));
          const mids = sub.map(x => x.midi).filter(m => m > 0).sort((a, b) => a - b);
          const med = mids.length ? Math.round(mids[Math.floor(mids.length / 2)]) : 64;
          return {
            lyric: ch,
            midi: clamp(med, 45, 84),
            dur: Number((exactDur / chars.length).toFixed(3)),
            mark: i === 0 ? '∨' : (med >= 69 ? '○' : (i === chars.length - 1 ? '⚓' : ''))
          };
        });
        const maxM = Math.max(...notes.map(n => n.midi));
        sections.push({
          sectionId: `parsed_${idx + 1}`,
          label: maxM >= 69 ? `高音重点 · 第 ${idx + 1} 句` : `原曲乐句 · 第 ${idx + 1} 句`,
          audioStartSec: Number(tStart.toFixed(2)),
          audioEndSec: Number(tEnd.toFixed(2)),
          notes,
          beginnerCue: {
            oneThing: maxM >= 69 ? '检测到高音峰值：提前腰侧稳住，口型微竖圆轻挂上去' : '中音平稳段：跟着原曲律动轻松送气，可用下方微调按钮精准卡句',
            drillId: maxM >= 69 ? 'ct_ta' : 'diaphragm'
          },
          directorCamera: { view: maxM >= 69 ? 'larynx' : 'torso' }
        });
      });
    }

    const allMidis = sections.flatMap(s => s.notes.map(n => n.midi));
    const lo = Math.min(...allMidis);
    const hi = Math.max(...allMidis);
    const title = file.name.replace(/\.[^.]+$/, '');
    const isVideo = /\.(mp4|mov|webm|m4v|mkv)$/i.test(file.name) || (file.type && file.type.startsWith('video/'));

    return {
      songId: `real_${Date.now()}`,
      audioBuffer: audioBuf,
      audioTrackFrames,
      audioTrackHopSec,
      waveformBins,
      songMeta: {
        title,
        source: 'real_audio_upload',
        style: lrcLines.length >= 2 ? '本地真歌 + LRC 精确同步' : (isVideo ? '录屏视频抽音轨 · 真歌逐帧 3D 同步' : '本地真歌 · 逐帧 3D 同步'),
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

  /* ------------------------------------------------------------------------
     5. Live Browser Tab Audio Capture Engine (QQ音乐 / 网易云 / B站 真人原唱直连!)
        Captures desktop browser tab audio via getDisplayMedia -> vocal bandpass
        filter -> YIN live F0/MIDI + spectral brightness -> drives 3D hologram!
     ------------------------------------------------------------------------ */
  class TabAudioCaptureEngine {
    constructor() {
      this.active = false;
      this.stream = null;
      this.ctx = null;
      this.analyser = null;
      this.timeBuf = new Float32Array(2048);
      this.freqBuf = new Float32Array(1024);
      this.sampleRate = 48000;
      this.smoothMidi = 64;
      this.smoothAmp = 0;
      this.onEnded = null;
      this.latest = {
        active: false, voiced: false, f0: 0, midi: 64, rms: 0, amp: 0,
        ribExpansion: 0.45, diaphragmHold: 0.48, lowerAbs: 0.35,
        ct: 0.38, ta: 0.52, closure: 0.52, softPalate: 0.62,
        jawDrop: 0.42, lipRound: 0.32, larynxHeight: 0.02, twang: 0.45
      };
    }

    async start(onEndedCallback = null) {
      if (this.active) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error('当前手机或浏览器暂不支持「网页标签页音频直连」；请直接使用上方的「B站真人原唱嵌入」或「本地 MP3 导入」！');
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        preferCurrentTab: false
      });

      const audioTracks = stream.getAudioTracks();
      if (!audioTracks || !audioTracks.length) {
        stream.getTracks().forEach(t => t.stop());
        throw new Error('未检测到标签页音频！请在弹窗中选中 QQ音乐 / 网易云 / B站 标签页，并务必勾选左下角「同时分享标签页音频」。');
      }

      this.stream = stream;
      this.onEnded = onEndedCallback;
      const AC = global.AudioContext || global.webkitAudioContext;
      this.ctx = new AC();
      this.sampleRate = this.ctx.sampleRate;

      const src = this.ctx.createMediaStreamSource(stream);
      // Vocal presence bandpass (130 Hz – 3200 Hz) so kick drums & sub-bass don't confuse YIN!
      const vocalHP = this.ctx.createBiquadFilter();
      vocalHP.type = 'highpass';
      vocalHP.frequency.value = 135;
      const vocalLP = this.ctx.createBiquadFilter();
      vocalLP.type = 'lowpass';
      vocalLP.frequency.value = 3200;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.32;

      src.connect(vocalHP);
      vocalHP.connect(vocalLP);
      vocalLP.connect(this.analyser);
      // Intentionally NOT connected to ctx.destination so there is zero double-audio echo!

      audioTracks[0].onended = () => {
        this.stop();
        if (typeof this.onEnded === 'function') this.onEnded();
      };

      this.active = true;
      this.latest.active = true;
      return true;
    }

    sample() {
      if (!this.active || !this.analyser) return this.latest;
      this.analyser.getFloatTimeDomainData(this.timeBuf);
      this.analyser.getFloatFrequencyData(this.freqBuf);

      let sq = 0;
      for (let i = 0; i < this.timeBuf.length; i++) sq += this.timeBuf[i] * this.timeBuf[i];
      const rms = Math.sqrt(sq / this.timeBuf.length);
      const amp = clamp(rms * 5.2, 0, 1);
      this.smoothAmp = this.smoothAmp * 0.65 + amp * 0.35;

      let f0 = 0;
      let voiced = false;
      if (rms > 0.012) {
        const res = detectPitchYIN(this.timeBuf, this.sampleRate);
        if (res.hz >= 95 && res.hz <= 1050 && res.clarity >= 0.38) {
          f0 = res.hz;
          voiced = true;
          const m = hzToMidi(f0);
          this.smoothMidi = this.smoothMidi * 0.55 + m * 0.45;
        }
      }

      // Spectral vocal presence brightness (2.2k - 3.6kHz) for twang & palate lift estimation
      const binHz = this.sampleRate / this.analyser.fftSize;
      const bLo = Math.max(1, Math.floor(2000 / binHz));
      const bHi = Math.min(this.freqBuf.length - 1, Math.floor(3600 / binHz));
      let hiSum = 0;
      for (let i = bLo; i <= bHi; i++) hiSum += this.freqBuf[i];
      const hiAvg = hiSum / Math.max(1, bHi - bLo + 1);
      const twang = clamp((hiAvg + 82) / 42, 0.15, 0.92);

      const midi = this.smoothMidi;
      const highFrac = clamp((midi - 55) / 18, 0, 1);
      const activeAmp = voiced ? Math.max(0.32, this.smoothAmp) : this.smoothAmp * 0.4;

      this.latest = {
        active: true,
        voiced,
        inhaling: !voiced && this.smoothAmp < 0.08,
        f0,
        midi,
        rms,
        amp: activeAmp,
        ribExpansion: clamp(0.46 + activeAmp * 0.34 + highFrac * 0.14, 0.36, 0.96),
        diaphragmHold: clamp(0.48 + activeAmp * 0.36 + highFrac * 0.12, 0.38, 0.96),
        lowerAbs: clamp(0.36 + activeAmp * 0.40 + highFrac * 0.12, 0.28, 0.94),
        ct: clamp(0.24 + highFrac * 0.68, 0.18, 0.95),
        ta: clamp(0.74 - highFrac * 0.44, 0.24, 0.86),
        closure: clamp(0.42 + activeAmp * 0.28, 0.32, 0.78),
        softPalate: clamp(0.56 + highFrac * 0.34, 0.46, 0.95),
        jawDrop: clamp(0.34 + activeAmp * 0.32 + highFrac * 0.24, 0.28, 0.90),
        lipRound: clamp(0.28 + highFrac * 0.46, 0.22, 0.86),
        lipSpread: 0.04,
        tongueRetraction: 0.05,
        larynxHeight: clamp(highFrac * 0.08, -0.04, 0.14),
        neckTension: 0.03,
        shoulderLift: 0.02,
        chinLift: 0.02,
        twang
      };
      return this.latest;
    }

    stop() {
      this.active = false;
      this.latest.active = false;
      this.latest.voiced = false;
      if (this.stream) {
        try { this.stream.getTracks().forEach(t => t.stop()); } catch (_) {}
        this.stream = null;
      }
      if (this.ctx) {
        try { this.ctx.close(); } catch (_) {}
        this.ctx = null;
      }
      this.analyser = null;
    }
  }

  global.VocalabDSP = {
    GuideAudioEngine,
    MicDspRecorder,
    LocalPostureTracker,
    TabAudioCaptureEngine,
    parseAudioFileInBrowser
  };
})(window);
