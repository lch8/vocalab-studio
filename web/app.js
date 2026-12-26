/* ==========================================================================
   声境 · Vocalab Studio 8.0 — Zen 3-Hero 5-Stage Singing Workspace
   Features:
   - Clean 3-Hero Focus: Living Animated Stage Diagram + Large Lyrics + Stage Coaching
   - Collapsible Drawers for Difficulty Switcher, Phrase Map, Video Dock & Tools
   - 5 Freely-Selectable Stages with Stage-Aware Acoustic DSP Auto-Grading
   - Full 4-Layer Panorama retained cleanly in Tab 2 (发力谱)
   ========================================================================== */

(function () {
  'use strict';

  const Data = window.VocalabData;
  const DSP = window.VocalabDSP;

  const STORAGE_KEY = 'vocalab_studio_v7_state';
  const IS_LOCAL_SERVER = (location.hostname === '127.0.0.1' || location.hostname === 'localhost') && location.protocol.startsWith('http');

  const audioEngine = new DSP.GuideAudioEngine();
  const micEngine = new DSP.MicDspRecorder();
  const tabAudioEngine = new DSP.TabAudioCaptureEngine();
  let postureTracker = null;

  const INITIAL_SONGS = (Data.REAL_HOT_SONGS && Data.REAL_HOT_SONGS.length)
    ? [...Data.REAL_HOT_SONGS]
    : [...Data.CURATED_SONGS];

  const DEFAULT_BILI_LEAD = (typeof window !== 'undefined' && window.innerWidth <= 760) ? 2.0 : 1.3;

  const state = {
    activeTab: 'teach',
    theme: 'dark',
    experienceMode: 'beginner',
    voicePresetIdx: 1,
    transposeShift: -2,
    speed: 1.0,
    guideTrack: 'piano',        // subtle melody reference ('piano' | 'vocal' | 'backing')
    karaokeMode: false,         // true = vocal-reduced backing on uploaded real audio
    biliTrackMode: 'vocal',     // 'vocal' | 'backing'
    biliLoadedKey: '',
    biliLooping: false,
    biliWaitingBuffer: false,
    biliStartPerf: 0,
    biliLoadAtPerf: 0,
    biliBufferLeadSec: DEFAULT_BILI_LEAD,
    biliElapsedSec: 0,
    biliSeekNonce: 0,
    lyricAutoScroll: true,
    focusedWordIdx: null,       // null = whole phrase anatomy; number = specific character anatomy
    tabAudioActive: false,
    lastLiveLayerUpdateMs: 0,
    loopPhrase: true,
    coachMode: 'single',
    timelineScope: 'phrase',
    timelineMode: 'force',
    reverbOn: true,
    postureCamOn: false,
    backendAvailable: false,

    // Vocalab 7.0/8.0: 5-Stage Progressive Mastery & Folded Zen Drawers
    currentStage: 1,
    clearedStages: {},          // { [stageId]: true }
    songStageCleared: {},       // { `${songId}:${stageId}`: true }
    openDrawer: null,           // null | 'stage' | 'phrase' | 'tools'
    videoDrawerOpen: false,     // false = compact 1-line dock; true = expanded video
    animPaused: false,
    heroOrganId: 'neck_shoulders',

    // A-B Loop (local seconds within current phrase)
    abStart: null,
    abEnd: null,

    songs: INITIAL_SONGS,
    songId: INITIAL_SONGS[0].id,
    phraseIdx: Data.pickPhraseIdxForStage ? Data.pickPhraseIdxForStage(INITIAL_SONGS[0], 1) : 0,
    metaphorIdx: 0,

    // Playback & 3-Beat Countdown & Call-and-Response ("一带一自动跟练")
    playing: false,
    playLocalTime: 0,
    lastTriggeredWordIdx: -1,
    countdownActive: false,
    countdownTimer: null,
    callResp: {
      active: false,
      stage: 'idle',            // 'idle' | 'listen' | 'countdown' | 'sing'
      prevKaraoke: false
    },

    // 3-Step Lyric Transfer Bridge (0=off, 1=呜 hum, 2=pure vowel, 3=feather lyrics)
    bridgeStep: 0,

    // Live Pitch Ribbon trail for current singing take
    pitchTrail: [],             // [{ xFrac, midi, status: 'good'|'warn'|'strain' }]

    // Mic & Before/After WAV blobs
    micMode: null,              // null | 'check' | 'before' | 'after' | 'calib' | 'drill' | 'contrast'
    micCheckElapsed: 0,
    beforeBlob: null,
    afterBlob: null,
    lastDiagnosis: null,

    // In-place static anatomy organ self-check card
    activeOrganId: null,

    // Drill & 8-Problem Atlas state
    drillSubView: 'drills',     // 'drills' | 'atlas'
    atlasSelectedId: (Data.MISCONCEPTIONS_8 && Data.MISCONCEPTIONS_8[0]) ? Data.MISCONCEPTIONS_8[0].id : 'm1_throat',
    drillId: Data.DRILLS[0].id,
    drillReturnContext: null,
    drillSlow: false,
    drillShowScience: false,
    drillRounds: 1,
    drillRunning: false,
    drillRemaining: Data.DRILLS[0].durationSec,
    drillStepIdx: 0,
    drillInterval: null,
    drillChecks: {},            // { [drillId]: [bool, bool, bool] }

    // 6s Wrong-vs-Right Contrast Lab state
    contrast: {
      running: false,
      mode: 'demo',             // 'demo' | 'mic'
      phase: 'idle',            // 'idle' | 'wrong' | 'rest' | 'right' | 'done'
      elapsed: 0,
      wrongFrames: [],
      rightFrames: [],
      result: null,
      startedAudioWrong: false,
      startedAudioRight: false
    },

    // Teleprompter state
    prompterRunning: false,
    prompterClick: true,
    prompterBeat: 0,
    prompterTimer: null,

    libCategory: '全部',
    libQuery: '',

    mastered: {},
    history: [],
    drillsDone: 0
  };

  const DRILL_PLATE_MAP = {
    diaphragm: {
      img: './assets/layer_breath.webp',
      wrongCap: '❌ 吸气耸肩提胸口 · 句尾腰腹猛塌漏气发抖',
      rightCap: '✅ 下肋腰侧 360° 撑开 · 膈肌稳托顺滑送气'
    },
    larynx: {
      img: './assets/layer_larynx.webp',
      wrongCap: '❌ 唱高音喉结猛顶上抬 · 声带挤紧发白卡喉',
      rightCap: '✅ 半叹气保持喉位中低 · 声带通道松弛透亮'
    },
    ct_ta: {
      img: './assets/layer_larynx.webp',
      wrongCap: '❌ 死扛真声硬喊 · 过换声点突然卡死破音',
      rightCap: '✅ 音量先轻一格拉薄声带 · 轻盈无痛滑上高音'
    },
    soft_palate: {
      img: './assets/layer_tract.webp',
      wrongCap: '❌ 软腭塌陷横向咧嘴 · 声音闷扁发尖没共鸣',
      rightCap: '✅ 软腭微笑抬起 · 竖圆口型把声音送往眉心'
    },
    closure: {
      img: './assets/layer_larynx.webp',
      wrongCap: '❌ 声门边缘闭合太松 · 哗哗漏气声音发虚没穿透',
      rightCap: '✅ 气泡音轻柔靠拢声带 · 省气且音色聚焦清晰'
    },
    neck_shoulders: {
      img: './assets/layer_posture.webp',
      wrongCap: '❌ 耸肩伸下巴抬头唱 · 脖子青筋暴起喉部锁死',
      rightCap: '✅ 双肩下沉下巴微收 · 颈侧柔软松弛通道畅通'
    }
  };

  const $ = (id) => document.getElementById(id);

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function showToast(msg, ms = 2500) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  function getSong() { return state.songs.find(s => s.id === state.songId) || state.songs[0]; }
  function getPhrase() {
    const song = getSong();
    state.phraseIdx = Math.max(0, Math.min(song.phrases.length - 1, state.phraseIdx));
    return song.phrases[state.phraseIdx];
  }
  function getDrill() { return Data.DRILLS.find(d => d.id === state.drillId) || Data.DRILLS[0]; }
  function getStage() { return Data.getStageById ? Data.getStageById(state.currentStage) : { id: 1, num: '①', short: '顺耳起步', title: '第 1 关', badge: '', goal: '', passText: '', focusLayer: 'posture', activeLayers: ['posture'], drillId: 'neck_shoulders', recommendedSongIds: [] }; }

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
        || localStorage.getItem('vocalab_studio_v6_state')
        || localStorage.getItem('vocalab_studio_v4_state')
        || localStorage.getItem('vocalab_studio_v3_state')
        || localStorage.getItem('vocalab_studio_v2_state');
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved.voicePresetIdx === 'number') state.voicePresetIdx = saved.voicePresetIdx;
      if (typeof saved.transposeShift === 'number') state.transposeShift = saved.transposeShift;
      if (saved.theme === 'light' || saved.theme === 'dark') state.theme = saved.theme;
      if (saved.experienceMode === 'pro' || saved.experienceMode === 'beginner') state.experienceMode = saved.experienceMode;
      if (typeof saved.biliBufferLeadSec === 'number' && saved.biliBufferLeadSec >= 0.2 && saved.biliBufferLeadSec <= 5.5) {
        state.biliBufferLeadSec = saved.biliBufferLeadSec;
      }
      if (typeof saved.lyricAutoScroll === 'boolean') state.lyricAutoScroll = saved.lyricAutoScroll;
      if (typeof saved.currentStage === 'number' && saved.currentStage >= 1 && saved.currentStage <= 5) {
        state.currentStage = saved.currentStage;
      }
      if (saved.clearedStages && typeof saved.clearedStages === 'object') state.clearedStages = saved.clearedStages;
      if (saved.songStageCleared && typeof saved.songStageCleared === 'object') state.songStageCleared = saved.songStageCleared;
      if (saved.mastered && typeof saved.mastered === 'object') state.mastered = saved.mastered;
      if (saved.drillChecks && typeof saved.drillChecks === 'object') state.drillChecks = saved.drillChecks;
      if (Array.isArray(saved.history)) state.history = saved.history.slice(0, 60);
      if (typeof saved.drillsDone === 'number') state.drillsDone = saved.drillsDone;
    } catch (_) {}
  }

  function savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        voicePresetIdx: state.voicePresetIdx,
        transposeShift: state.transposeShift,
        theme: state.theme,
        experienceMode: state.experienceMode,
        biliBufferLeadSec: state.biliBufferLeadSec,
        lyricAutoScroll: state.lyricAutoScroll,
        currentStage: state.currentStage,
        clearedStages: state.clearedStages,
        songStageCleared: state.songStageCleared,
        mastered: state.mastered,
        drillChecks: state.drillChecks,
        history: state.history.slice(0, 60),
        drillsDone: state.drillsDone
      }));
    } catch (_) {}

    if (state.backendAvailable) {
      fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceProfileIndex: state.voicePresetIdx,
          transposeShift: state.transposeShift,
          experienceMode: state.experienceMode,
          masteredSections: Object.keys(state.mastered).filter(k => state.mastered[k])
        })
      }).catch(() => {});
    }
  }

  function addHistory(entry) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const timeStr = `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    state.history.unshift({ time: timeStr, ...entry });
    if (state.history.length > 50) state.history.length = 50;
    savePersisted();
    renderHistoryTab();
  }

  async function initOptionalBackend() {
    if (!IS_LOCAL_SERVER) return;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 900);
      const res = await fetch('/api/health', { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) return;
      const info = await res.json();
      if (info && info.status === 'ok') {
        state.backendAvailable = true;
        const listRes = await fetch('/api/songs');
        if (listRes.ok) {
          const listData = await listRes.json();
          for (const item of (listData.songs || [])) {
            if (state.songs.some(s => s.id === item.id)) continue;
            try {
              const sRes = await fetch(`/api/songs/${encodeURIComponent(item.id)}`);
              if (!sRes.ok) continue;
              const score = await sRes.json();
              const adapted = Data.adaptVocalScoreJson(score, item.id);
              if (adapted) { adapted.id = item.id; state.songs.push(adapted); }
            } catch (_) {}
          }
          renderSongSelect();
        }
      }
    } catch (_) {
      state.backendAvailable = false;
    }
  }

  /* ------------------------------------------------------------------------
     Theme, Mode, Real-Song Source & Voice Controls
     ------------------------------------------------------------------------ */
  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    $('btnThemeToggle').textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  function applyExperienceMode() {
    const isPro = state.experienceMode === 'pro';
    document.body.classList.toggle('mode-pro', isPro);
    const modeBtn = $('btnModeToggle');
    if (modeBtn) {
      modeBtn.classList.toggle('btn-active', isPro);
      modeBtn.textContent = isPro ? '专业原理：开' : '专业原理';
    }
    renderStudioCoach();
    renderTeachPhrase();
    syncStaticLayersForCurrentFocus();
  }

  function updateGuideTrackUI() {
    // Track source is reflected directly on the real-vocal card & strip tools
  }

  function isBiliKeyLocked() {
    const song = getSong();
    return !!(song && song.isRealBili && !song.hasRealAudio);
  }

  function getEffectiveShift() {
    return isBiliKeyLocked() ? 0 : state.transposeShift;
  }

  function updateVoiceUI() {
    const song = getSong();
    const preset = Data.VOICE_PRESETS[state.voicePresetIdx] || Data.VOICE_PRESETS[1];
    const locked = isBiliKeyLocked();
    const showLocalTools = !!(song && song.hasRealAudio);
    const shiftStr = state.transposeShift === 0 ? '原调' : (state.transposeShift > 0 ? `+${state.transposeShift}` : `${state.transposeShift}`);
    if ($('headerVoiceLabel')) {
      $('headerVoiceLabel').textContent = showLocalTools ? `${preset.label} ${shiftStr}` : preset.label;
    }
    const stripTools = $('localAudioStripTools');
    if (stripTools) stripTools.style.display = showLocalTools ? 'inline-flex' : 'none';
    const studioTools = $('studioLocalControls');
    if (studioTools) studioTools.style.display = showLocalTools ? 'inline-flex' : 'none';

    const readout = $('keyShiftReadout');
    if (readout) {
      readout.textContent = state.transposeShift === 0 ? '原调' : (state.transposeShift < 0 ? `降 ${Math.abs(state.transposeShift)}` : `升 ${state.transposeShift}`);
    }
    ['btnKeyDown', 'btnKeyUp', 'btnUtKeyDown', 'btnUtKeyUp'].forEach(id => {
      const el = $(id);
      if (el) el.classList.toggle('btn-dimmed', locked);
    });
    if ($('statVoiceRange')) $('statVoiceRange').textContent = `${preset.label} (${shiftStr})`;
  }

  function updateSpeedUI() {
    const locked = isBiliKeyLocked();
    const txt = locked ? '1.0×' : (state.speed === 1.0 ? '1.0×' : '0.75×');
    ['btnSpeedToggle', 'btnUtSpeed'].forEach(id => {
      const el = $(id);
      if (el) {
        el.textContent = txt;
        el.classList.toggle('btn-dimmed', locked);
      }
    });
  }

  function updateBiliSyncBarUI() {
    const leadEl = $('biliLeadReadout');
    if (leadEl) {
      leadEl.textContent = `缓冲 ${state.biliBufferLeadSec.toFixed(1)}s`;
    }
    const scrollBtn = $('btnLyricAutoScroll');
    if (scrollBtn) {
      scrollBtn.textContent = state.lyricAutoScroll ? '滚字：开' : '滚字：静';
      scrollBtn.classList.toggle('btn-active', state.lyricAutoScroll);
    }
  }

  /* ------------------------------------------------------------------------
     Vocalab 8.0: Shared Organ Popover & Real-Vocal Dock Reparenting
     ------------------------------------------------------------------------ */
  function attachLayersBoardToActiveTab() {
    const pop = $('organPopover');
    if (!pop) return;
    const host = state.activeTab === 'studio' ? $('anatomyLayersBoard') : $('heroAnimCard');
    if (host && pop.parentElement !== host) {
      host.appendChild(pop);
    }
  }

  function attachRealVocalCardToActiveTab() {
    const card = $('realVocalCard');
    if (!card) return;
    const targetSlot = state.activeTab === 'studio' ? $('studioRealVocalSlot') : $('teachRealVocalSlot');
    if (targetSlot && card.parentElement !== targetSlot) {
      targetSlot.appendChild(card);
    }
  }

  function updateAnatomyLayers(aState, focusLabel = '整句发力', isWordFocus = false, focusLayerKey = null) {
    if (!aState) return;
    const isPro = state.experienceMode === 'pro';

    const focusEl = $('layersFocusBadge');
    if (focusEl) focusEl.textContent = focusLabel;
    const resetBtn = $('btnLayersResetPhrase');
    if (resetBtn) resetBtn.style.display = isWordFocus ? 'inline-flex' : 'none';

    // 1. Breath Support Layer (Diaphragm + Lower Ribs)
    const rib = clamp(aState.ribExpansion ?? 0.72, 0.1, 1);
    const diaph = clamp(aState.diaphragmHold ?? 0.76, 0.1, 1);
    const breathPct = Math.round(clamp(diaph * 0.56 + rib * 0.44, 0.18, 0.98) * 100);
    if ($('layerValBreath')) $('layerValBreath').textContent = `稳撑 ${breathPct}%`;
    if ($('layerStateBreath')) {
      $('layerStateBreath').textContent = breathPct >= 78 ? '下肋强撑 · 膈肌对抗' : (breathPct >= 62 ? '下肋稳撑 · 均匀送气' : '轻吸稳气 · 说话感');
    }
    if ($('layerBarBreath')) {
      $('layerBarBreath').style.width = `${breathPct}%`;
      $('layerBarBreath').style.background = breathPct >= 75 ? '#10b981' : '#22d3ee';
    }
    if ($('layerCueBreath')) {
      $('layerCueBreath').textContent = isPro
        ? (breathPct >= 75 ? '膈肌保持低位对抗 + 下肋外扩稳压' : '肋间外肌轻度外扩，维持稳定声门下压')
        : (breathPct >= 75 ? '腰侧像泳圈撑满，高音绝不猛收小腹' : '轻吸到腰两侧，顺畅匀速往外送气');
    }
    const ribReach = Math.round(24 + (breathPct / 100) * 20);
    if ($('svgRibL')) $('svgRibL').setAttribute('x2', String(78 - ribReach));
    if ($('svgRibLTip')) {
      const lx = 78 - ribReach;
      $('svgRibLTip').setAttribute('points', `${lx + 9},98 ${lx - 1},104 ${lx + 9},110`);
    }
    if ($('svgRibR')) $('svgRibR').setAttribute('x2', String(162 + ribReach));
    if ($('svgRibRTip')) {
      const rx = 162 + ribReach;
      $('svgRibRTip').setAttribute('points', `${rx - 9},98 ${rx + 1},104 ${rx - 9},110`);
    }
    if ($('svgDiaphArc')) {
      const archY = Math.round(112 - (breathPct / 100) * 20);
      $('svgDiaphArc').setAttribute('d', `M 64 118 Q 120 ${archY} 176 118`);
    }

    // 2. Larynx & Vocal Folds Layer (CT / TA + Larynx Position)
    const ctPct = Math.round(clamp(aState.ct ?? 0.50, 0.15, 0.98) * 100);
    const larynxHigh = (aState.larynxHeight ?? 0.05) > 0.34;
    if ($('layerValLarynx')) $('layerValLarynx').textContent = larynxHigh ? '喉位偏高!' : `拉长 ${ctPct}%`;
    if ($('layerStateLarynx')) {
      $('layerStateLarynx').textContent = larynxHigh
        ? '⚠️ 喉结上顶 · 立刻松喉'
        : (ctPct >= 62 ? '喉位中低 · 拉长轻挂混声' : '喉位稳沉 · 中音自然闭合');
    }
    if ($('layerBarLarynx')) {
      $('layerBarLarynx').style.width = `${larynxHigh ? 94 : ctPct}%`;
      $('layerBarLarynx').style.background = larynxHigh ? '#ef4444' : '#f59e0b';
    }
    if ($('layerCueLarynx')) {
      $('layerCueLarynx').textContent = larynxHigh
        ? '喉结别跟着高音往上冲，立刻找半打哈欠松开'
        : (isPro
          ? (ctPct >= 62 ? '环甲肌 (CT) 前倾拉薄声带，减小甲杓肌硬挤' : 'CT / TA 均衡张力，喉位维持中立低位')
          : (ctPct >= 62 ? '高音先轻一格音量，带半叹气感轻挂上去' : '喉结摸着不动，像聊天一样轻松发声'));
    }
    if ($('svgLarynxRefLine')) {
      const refY = larynxHigh ? 64 : 88;
      $('svgLarynxRefLine').setAttribute('y1', String(refY));
      $('svgLarynxRefLine').setAttribute('y2', String(refY));
      $('svgLarynxRefLine').setAttribute('stroke', larynxHigh ? '#ef4444' : '#10b981');
    }

    // 3. Vocal Tract & Resonance Layer (Soft Palate + Pharynx + Lip Shape)
    const sp = clamp(aState.softPalate ?? 0.76, 0.2, 1);
    const lr = clamp(aState.lipRound ?? 0.42, 0.1, 1);
    const tractPct = Math.round(clamp(sp * 0.68 + lr * 0.32, 0.22, 0.98) * 100);
    const roundLips = lr >= 0.50;
    if ($('layerValTract')) $('layerValTract').textContent = `空间 ${tractPct}%`;
    if ($('layerStateTract')) {
      $('layerStateTract').textContent = roundLips ? '软腭高抬 · 竖圆口型' : '软腭微抬 · 后腔舒展';
    }
    if ($('layerBarTract')) {
      $('layerBarTract').style.width = `${tractPct}%`;
      $('layerBarTract').style.background = '#a78bfa';
    }
    if ($('layerCueTract')) {
      $('layerCueTract').textContent = isPro
        ? (roundLips ? '软腭高抬 + 咽腔纵扩 + 唇部微聚增强头腔泛音' : '软腭微抬隔离过重鼻音，舌根平放不后缩')
        : (roundLips ? '嘴唇微竖圆像含温水，声音往眉心送' : '像含半口温水，嘴巴松开绝不横向咧嘴');
    }
    if ($('svgPalateArc')) {
      const palY = Math.round(68 - (tractPct / 100) * 18);
      $('svgPalateArc').setAttribute('d', `M 96 76 Q 126 ${palY} 158 64`);
    }

    // 4. Neck, Shoulders & Jaw Relaxation Layer
    const tension = Math.max(aState.neckTension ?? 0.05, aState.shoulderLift ?? 0.04, aState.chinLift ?? 0.04);
    const tense = tension > 0.34;
    const relaxPct = Math.round(clamp(1 - tension, 0.12, 0.98) * 100);
    if ($('layerValPosture')) $('layerValPosture').textContent = tense ? '紧绷提醒!' : `松弛 ${relaxPct}%`;
    if ($('layerStatePosture')) {
      $('layerStatePosture').textContent = tense ? '⚠️ 耸肩抬下巴 · 立即放松' : '肩沉颈松 · 下颌垂软';
    }
    if ($('layerBarPosture')) {
      $('layerBarPosture').style.width = `${tense ? 92 : relaxPct}%`;
      $('layerBarPosture').style.background = tense ? '#ef4444' : '#38bdf8';
    }
    if ($('layerCuePosture')) {
      $('layerCuePosture').textContent = tense
        ? '立刻呼气把双肩放沉、下巴微收平视前方'
        : (isPro
          ? '胸锁乳突肌 (SCM) 与上斜方肌零代偿，下颌自然垂落'
          : '高音下巴微收，脖子两侧柔软不发硬');
    }
    if ($('svgChinLine')) $('svgChinLine').setAttribute('stroke', tense ? '#ef4444' : '#22d3ee');

    // Card highlight states (Alert red vs Focus cyan vs Later-stage subtle dim)
    const stage = getStage();
    const activeSet = Array.isArray(stage.activeLayers) ? stage.activeLayers : ['breath', 'larynx', 'tract', 'posture'];
    const mapFocus = { torso: 'breath', larynx: 'larynx', tract: 'tract', posture: 'posture' };
    const activeLayer = mapFocus[focusLayerKey] || focusLayerKey;
    document.querySelectorAll('.layer-card').forEach(card => {
      const layer = card.dataset.layer;
      const isAlert = (layer === 'larynx' && larynxHigh) || (layer === 'posture' && tense);
      const isStageLater = !isWordFocus && !isAlert && !activeSet.includes(layer);
      card.classList.toggle('alert-layer', isAlert);
      card.classList.toggle('focus-layer', !isAlert && (activeLayer === 'all' || layer === activeLayer));
      card.classList.toggle('layer-later', isStageLater);
    });

    // Vocalab 8.0: Sync Tab 1 Big Living Animated Stage Schematic
    updateHeroAnimStage({
      stage,
      focusLabel,
      isWordFocus,
      activeLayer,
      breathPct,
      ctPct,
      tractPct,
      relaxPct,
      larynxHigh,
      tense
    });
  }

  function updateHeroAnimStage(info) {
    const stageEl = $('heroAnimStage');
    if (!stageEl || !info) return;
    const { stage, focusLabel, isWordFocus, activeLayer, breathPct, ctPct, tractPct, relaxPct, larynxHigh, tense } = info;
    const p = getPhrase();

    // Decide which biomechanical plate & animated SVG group to showcase
    let displayLayer = stage.focusLayer;
    if (isWordFocus && ['breath', 'larynx', 'tract', 'posture'].includes(activeLayer)) {
      displayLayer = activeLayer;
    } else if (displayLayer === 'all') {
      const pMap = { torso: 'breath', larynx: 'larynx', tract: 'tract', full: 'breath', posture: 'posture' };
      displayLayer = pMap[(p && p.cameraView) || 'torso'] || 'breath';
    }
    if (!['breath', 'larynx', 'tract', 'posture'].includes(displayLayer)) displayLayer = 'posture';

    const plateMap = {
      posture: './assets/layer_posture.webp',
      breath: './assets/layer_breath.webp',
      larynx: './assets/layer_larynx.webp',
      tract: './assets/layer_tract.webp'
    };
    const organMap = {
      posture: 'neck_shoulders',
      breath: 'diaphragm',
      larynx: 'larynx',
      tract: 'soft_palate'
    };
    state.heroOrganId = organMap[displayLayer] || 'neck_shoulders';

    const img = $('heroAnimImg');
    if (img && img.getAttribute('src') !== plateMap[displayLayer]) {
      img.setAttribute('src', plateMap[displayLayer]);
    }

    const groups = {
      posture: $('animGroupPosture'),
      breath: $('animGroupBreath'),
      larynx: $('animGroupLarynx'),
      tract: $('animGroupTract')
    };
    Object.keys(groups).forEach(k => {
      if (groups[k]) groups[k].classList.toggle('show', k === displayLayer);
    });

    const isAlert = (displayLayer === 'larynx' && larynxHigh) || (displayLayer === 'posture' && tense);
    stageEl.classList.toggle('alert-stage', isAlert);

    const pctMap = {
      posture: tense ? '紧绷提醒!' : `松弛 ${relaxPct}%`,
      breath: `稳撑 ${breathPct}%`,
      larynx: larynxHigh ? '喉位偏高!' : `拉长 ${ctPct}%`,
      tract: `空间 ${tractPct}%`
    };
    const captionMap = {
      posture: tense ? '⚠️ 检测到耸肩/抬头，立刻呼气沉肩平视前方' : (stage.id === 1 ? stage.animCaption : '双肩下沉、下巴微收，脖子两侧柔软不发硬'),
      breath: breathPct >= 75 ? '腰侧像泳圈 360° 撑满，膈肌稳托匀速送气' : '轻吸到腰两侧，顺畅匀速往外送气不断气',
      larynx: larynxHigh ? '⚠️ 喉结上顶！立刻找半打哈欠松开通道' : '喉位稳在中低绿线，声带拉薄轻挂过高音',
      tract: '软腭像闻花香微微抬起，竖圆口型把声音送往眉心'
    };

    if ($('heroAnimTitle')) {
      $('heroAnimTitle').textContent = isWordFocus
        ? `🔍 ${focusLabel}`
        : `🎯 ${stage.animTitle || `${stage.short}发力示意`}`;
    }
    if ($('heroAnimPct')) {
      $('heroAnimPct').textContent = pctMap[displayLayer];
      $('heroAnimPct').className = `badge ${isAlert ? 'badge-red' : 'badge-cyan'}`;
    }
    if ($('heroAnimCaption')) {
      $('heroAnimCaption').textContent = captionMap[displayLayer] || stage.animCaption;
    }
    if ($('btnHeroResetPhrase')) {
      $('btnHeroResetPhrase').style.display = isWordFocus ? 'inline-flex' : 'none';
    }

    // Dynamic alert coloring on key SVG anchor lines
    if ($('heroChinLine')) $('heroChinLine').setAttribute('stroke', tense ? '#ef4444' : '#22d3ee');
    if ($('heroLarynxRef')) {
      const ly = larynxHigh ? 104 : 142;
      $('heroLarynxRef').setAttribute('y1', String(ly));
      $('heroLarynxRef').setAttribute('y2', String(ly));
      $('heroLarynxRef').setAttribute('stroke', larynxHigh ? '#ef4444' : '#10b981');
    }

    // Stage 5 live 4-layer coordination strip
    const s5 = $('heroStage5Bars');
    if (s5) {
      s5.style.display = stage.id === 5 ? 'flex' : 'none';
      if (stage.id === 5) {
        if ($('s5Breath')) $('s5Breath').textContent = `气息 ${breathPct}%`;
        if ($('s5Larynx')) $('s5Larynx').textContent = larynxHigh ? '喉位高!' : `声带 ${ctPct}%`;
        if ($('s5Tract')) $('s5Tract').textContent = `共鸣 ${tractPct}%`;
        if ($('s5Posture')) $('s5Posture').textContent = `肩颈 ${relaxPct}%`;
      }
    }
  }

  function syncStaticLayersForCurrentFocus() {
    const p = getPhrase();
    if (!p) return;
    const effShift = getEffectiveShift();
    const passMidi = (Data.VOICE_PRESETS[state.voicePresetIdx] || Data.VOICE_PRESETS[1]).passaggio;

    if (state.focusedWordIdx !== null && p.words[state.focusedWordIdx]) {
      const w = p.words[state.focusedWordIdx];
      const aState = Data.sampleAnatomyState(p, w.start + w.dur * 0.5, effShift, null);
      const adjMidi = w.midi + effShift;
      const isHigh = adjMidi >= passMidi;
      const focusKey = w.mark === '∨' ? 'breath' : (isHigh ? 'larynx' : (w.mark === '○' ? 'tract' : p.cameraView));
      updateAnatomyLayers(
        aState,
        `单字「${w.ch}」${Data.midiToName(adjMidi)}`,
        true,
        focusKey
      );
      return;
    }

    const stage = getStage();
    const t = p.targets || {};
    const peakState = {
      ribExpansion: t.ribExpansion ?? 0.76,
      diaphragmHold: t.diaphragmHold ?? 0.78,
      lowerAbs: t.lowerAbs ?? 0.62,
      ta: t.ta ?? 0.52,
      ct: t.ct ?? 0.58,
      closure: t.closure ?? 0.58,
      larynxHeight: t.larynxHeight ?? 0.04,
      softPalate: t.softPalate ?? 0.78,
      jawDrop: t.jawDrop ?? 0.62,
      lipRound: t.lipRound ?? 0.50,
      neckTension: t.neckTension ?? 0.05,
      shoulderLift: t.shoulderLift ?? 0.04,
      chinLift: t.chinLift ?? 0.04
    };
    const stageFocus = stage.focusLayer === 'all' ? 'all' : stage.focusLayer;
    updateAnatomyLayers(peakState, `第 ${stage.id} 关 · ${stage.short}`, false, stageFocus);
  }

  function showOrganPopover(organId) {
    const card = Data.ORGAN_CARDS[organId] || Data.ORGAN_CARDS.ribs;
    state.activeOrganId = organId;
    if ($('opTitle')) $('opTitle').textContent = card.title;
    if ($('opBadge')) $('opBadge').textContent = card.badge;
    if ($('opFeel')) $('opFeel').textContent = `✋ 怎么感受：${card.feel}`;
    if ($('opMistake')) $('opMistake').textContent = `⚠️ ${card.mistake}`;
    if ($('btnOpGoDrill')) $('btnOpGoDrill').dataset.drill = card.drillId;
    if ($('organPopover')) $('organPopover').classList.add('show');
  }

  function hideOrganPopover() {
    state.activeOrganId = null;
    if ($('organPopover')) $('organPopover').classList.remove('show');
  }

  /* ------------------------------------------------------------------------
     Vocalab 8.0: Collapsible Drawer & Video Dock Controllers
     ------------------------------------------------------------------------ */
  function toggleFoldDrawer(which) {
    const next = state.openDrawer === which ? null : which;
    state.openDrawer = next;
    const map = [
      { key: 'stage', drawer: $('stageDrawer'), btn: $('btnToggleStageDrawer') },
      { key: 'phrase', drawer: $('phraseDrawer'), btn: $('btnTogglePhraseDrawer') },
      { key: 'tools', drawer: $('toolsDrawer'), btn: $('btnToggleToolsDrawer') }
    ];
    map.forEach(({ key, drawer, btn }) => {
      const isOpen = next === key;
      if (drawer) drawer.classList.toggle('open', isOpen);
      if (btn) {
        btn.classList.toggle('open', isOpen);
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      }
    });
  }

  function closeAllFoldDrawers() {
    if (state.openDrawer !== null) toggleFoldDrawer(state.openDrawer);
  }

  function setVideoDrawerOpen(open) {
    state.videoDrawerOpen = !!open;
    const body = $('realVocalBody');
    const btn = $('btnToggleVideoDrawer');
    const leftCol = document.querySelector('.zen-left');
    if (body) body.classList.toggle('open', state.videoDrawerOpen);
    if (leftCol) leftCol.classList.toggle('video-open', state.videoDrawerOpen);
    if (btn) {
      btn.classList.toggle('open', state.videoDrawerOpen);
      btn.setAttribute('aria-expanded', state.videoDrawerOpen ? 'true' : 'false');
      btn.textContent = state.videoDrawerOpen ? '收起 ▴' : '视频 ▾';
    }
  }

  /* ------------------------------------------------------------------------
     Vocalab 7.0: 5-Stage Progressive Mastery Controller (All 5 Freely Clickable!)
     ------------------------------------------------------------------------ */
  function getGlobalClearedCount() {
    return (Data.STAGE_LADDER || []).filter(s => !!state.clearedStages[s.id]).length;
  }

  function getSongClearedCount(songId) {
    return (Data.STAGE_LADDER || []).filter(s => !!state.songStageCleared[`${songId}:${s.id}`]).length;
  }

  function getRecommendedNextStage() {
    const list = Data.STAGE_LADDER || [];
    const next = list.find(s => !state.clearedStages[s.id]);
    return next ? next.id : 5;
  }

  function markStageCleared(stageId, silent = false) {
    const sid = clamp(Number(stageId) || 1, 1, 5);
    const song = getSong();
    const already = !!state.songStageCleared[`${song.id}:${sid}`];
    state.clearedStages[sid] = true;
    state.songStageCleared[`${song.id}:${sid}`] = true;
    savePersisted();
    renderStageBar();
    updateStats();
    renderLibraryGrid();
    if (!silent && !already) {
      const st = Data.getStageById(sid);
      addHistory({
        type: `第 ${sid} 关通过`,
        songId: song.id,
        songTitle: song.title,
        phraseIdx: state.phraseIdx,
        phraseTitle: `${st.short} · ${getPhrase().title}`,
        note: `已解锁「${st.title}」（累计 ${getGlobalClearedCount()}/5 关）`
      });
    }
  }

  function renderStageBar() {
    const stage = getStage();
    const song = getSong();
    const recNext = getRecommendedNextStage();
    const globalDone = getGlobalClearedCount();

    // Update collapsed top context trigger chip
    if ($('stageTriggerLabel')) {
      $('stageTriggerLabel').textContent = `🎯 第 ${stage.id} 关 · ${stage.short}`;
    }
    if ($('stageTriggerCount')) {
      $('stageTriggerCount').textContent = `${globalDone}/5`;
    }

    const pillsWrap = $('stagePills');
    if (pillsWrap) {
      pillsWrap.querySelectorAll('.stage-pill').forEach(btn => {
        const sid = Number(btn.dataset.stage);
        const st = Data.getStageById(sid);
        const cleared = !!(state.songStageCleared[`${song.id}:${sid}`] || state.clearedStages[sid]);
        const isActive = sid === state.currentStage;
        btn.classList.toggle('active', isActive);
        btn.classList.toggle('cleared', cleared && !isActive);
        btn.classList.toggle('recommended', !cleared && sid === recNext && !isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.textContent = cleared ? `✓ ${st.short}` : `${st.num} ${st.short}`;
        btn.title = `${st.title}（${st.badge}）\n目标：${st.goal}\n过关：${st.passText}`;
      });
    }

    if ($('stageGoalText')) {
      $('stageGoalText').textContent = stage.goal;
      $('stageGoalText').title = `过关条件：${stage.passText}`;
    }

    const recWrap = $('stageRecSongs');
    if (recWrap) {
      recWrap.innerHTML = '';
      (stage.recommendedSongIds || []).forEach(rid => {
        const sObj = state.songs.find(x => x.id === rid);
        if (!sObj) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `stage-rec-btn${sObj.id === song.id ? ' current' : ''}`;
        b.textContent = `♪ ${sObj.title}`;
        b.title = `切换到本关推荐曲《${sObj.title}》（${sObj.artist}）`;
        b.addEventListener('click', () => {
          selectSong(sObj.id, Data.pickPhraseIdxForStage(sObj, stage.id));
          if (stage.preferBacking && sObj.isRealBili && sObj.biliBacking) {
            state.biliTrackMode = 'backing';
            state.biliLoadedKey = '';
            renderAllSongViews(true);
          }
          closeAllFoldDrawers();
          showToast(`已切到本关推荐曲《${sObj.title}》· ${stage.title}`, 2400);
        });
        recWrap.appendChild(b);
      });
    }

    if ($('stageProgressBadge')) {
      $('stageProgressBadge').textContent = `${globalDone} / 5 关`;
      $('stageProgressBadge').className = globalDone > 0 ? 'badge badge-green' : 'badge';
    }
    if ($('historyStageBadge')) {
      $('historyStageBadge').textContent = `闯关 ${globalDone} / 5 关`;
    }
  }

  function selectStage(stageId, opts = {}) {
    const sid = clamp(Number(stageId) || 1, 1, 5);
    const st = Data.getStageById(sid);
    const song = getSong();
    const autoPhrase = opts.autoPhrase !== false;
    const showMsg = opts.toast !== false;

    stopPlayback();
    stopBiliPhraseSync();
    cancelCountdown();
    cancelCallAndResponse(true);
    hideDiagBanners();
    closeAllFoldDrawers();

    state.currentStage = sid;
    state.focusedWordIdx = null;
    state.metaphorIdx = 0;
    state.playLocalTime = 0;
    state.abStart = null;
    state.abEnd = null;
    state.pitchTrail = [];
    if (sid !== 3 && state.bridgeStep > 0) {
      state.bridgeStep = 0;
    }

    if (autoPhrase && song) {
      state.phraseIdx = Data.pickPhraseIdxForStage(song, sid);
    }

    // Auto-switch track mode cleanly for Stage 5 (Backing) vs Stages 1-4 (Vocal reference)
    if (st.preferBacking) {
      if (song.hasRealAudio) {
        state.karaokeMode = true;
      } else if (song.isRealBili && song.biliBacking) {
        state.biliTrackMode = 'backing';
        state.biliLoadedKey = '';
      }
    } else {
      if (song.isRealBili && state.biliTrackMode === 'backing' && !opts.keepTrackMode) {
        state.biliTrackMode = 'vocal';
        state.biliLoadedKey = '';
      }
    }

    savePersisted();
    syncBridgeUI();
    updateABLoopUI();
    renderStageBar();
    renderAllSongViews(true);

    if (showMsg) {
      const extra = st.preferBacking
        ? '（已自动切换纯伴奏，试着独立唱完整首！）'
        : (st.suggestBridge ? '（卡高音时可点右侧「🪄 3步偷渡」无痛过关）' : '');
      showToast(`${st.title}：${st.goal}${extra}`, 3000);
    }
  }

  /* ------------------------------------------------------------------------
     Tab Switching & Drill/Atlas Subview Switching
     ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    if (state.activeTab === 'drills' && tabId !== 'drills') {
      stopContrastLab(false);
    }
    state.activeTab = tabId;
    hideOrganPopover();
    document.querySelectorAll('.nav-tab').forEach(btn => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(sec => {
      sec.classList.toggle('active', sec.id === `tab-${tabId}`);
    });

    if (tabId === 'teach' || tabId === 'studio') {
      attachLayersBoardToActiveTab();
      attachRealVocalCardToActiveTab();
      syncStaticLayersForCurrentFocus();
      requestAnimationFrame(() => {
        if (tabId === 'studio') drawTimeline();
        if (tabId === 'teach') drawPitchRibbon();
      });
    }
    if (tabId === 'history') renderHistoryTab();
    if (tabId === 'library') renderLibraryGrid();
    if (tabId === 'drills') {
      syncDrillSubViewUI();
      if (state.drillSubView === 'atlas') renderAtlasView();
      else renderDrillView();
    }
    updatePlayButtons();
  }

  function syncDrillSubViewUI() {
    const isAtlas = state.drillSubView === 'atlas';
    $('btnSubDrills').classList.toggle('active', !isAtlas);
    $('btnSubAtlas').classList.toggle('active', isAtlas);
    $('drillsSubView').style.display = isAtlas ? 'none' : 'block';
    $('atlasSubView').style.display = isAtlas ? 'block' : 'none';
  }

  function setDrillSubView(subView) {
    if (subView !== 'drills') {
      stopDrillTimer();
      stopContrastLab(false);
    }
    state.drillSubView = subView === 'atlas' ? 'atlas' : 'drills';
    syncDrillSubViewUI();
    if (state.drillSubView === 'atlas') {
      renderAtlasView();
    } else {
      renderDrillView();
    }
  }

  function openAtlasView(misconceptionId = null, recordReturn = true) {
    if (recordReturn && state.activeTab !== 'drills') {
      state.drillReturnContext = { tab: state.activeTab, songId: state.songId, phraseIdx: state.phraseIdx };
    }
    stopPlayback();
    if (misconceptionId && Data.MISCONCEPTIONS_8.some(m => m.id === misconceptionId)) {
      state.atlasSelectedId = misconceptionId;
    }
    state.drillSubView = 'atlas';
    switchTab('drills');
    showToast('已打开 8 大常见发声误区自检图谱 — 点选你的卡点看日常反射破解法');
  }

  function jumpToDrill(drillId, recordReturn = true) {
    if (recordReturn && state.activeTab !== 'drills') {
      state.drillReturnContext = { tab: state.activeTab, songId: state.songId, phraseIdx: state.phraseIdx };
    }
    stopPlayback();
    stopDrillTimer();
    stopContrastLab(true);
    const exists = Data.DRILLS.some(d => d.id === drillId);
    state.drillId = exists ? drillId : Data.DRILLS[0].id;
    state.drillRemaining = getDrill().durationSec * state.drillRounds;
    state.drillStepIdx = 0;
    state.drillSubView = 'drills';
    switchTab('drills');
    showToast(`已打开专项训练：${getDrill().pill}`);
  }

  /* ------------------------------------------------------------------------
     3-Step Lyric Transfer Bridge (去字轻哼「呜」→ 纯母音 → 羽毛贴原词)
     ------------------------------------------------------------------------ */
  const BRIDGE_TIPS = {
    1: '第 1 步（屏蔽朗读反射）：把汉字先藏起来！全程只用委屈轻哼「呜」（或吹唇颤音）跟着高低音滑唱一遍，先锁住零紧绷喉咙通道。',
    2: '第 2 步（保通道换母音）：保持喉咙通道一毫米不变，把每个字换成圆润纯母音（呜 / 哦 / 啊 / 衣），立刻听出立体共鸣！',
    3: '第 3 步（羽毛贴词实战）：恢复汉字原词！舌尖与嘴唇像羽毛一样轻碰字头（占 10%），把 90% 留给下方标出的顺滑母音，立刻录对比！'
  };

  function syncBridgeUI() {
    const step = state.bridgeStep;
    const bar = $('bridgeBar');
    if (!bar) return;
    bar.classList.toggle('show', step > 0);

    const startBtn = $('btnStartBridge');
    if (startBtn) {
      startBtn.textContent = step > 0 ? `🪄 偷渡中 (${step}/3)` : '🪄 3步偷渡';
      startBtn.classList.toggle('btn-green', step > 0);
      startBtn.classList.toggle('btn-primary', step === 0);
    }

    document.querySelectorAll('.bridge-step-pill').forEach(btn => {
      const s = Number(btn.dataset.bridgeStep);
      btn.classList.toggle('active', s === step);
      btn.classList.toggle('passed', step > 0 && s < step);
    });

    if (step > 0) {
      $('bridgeTip').textContent = BRIDGE_TIPS[step] || '';
      const nextBtn = $('btnBridgeNext');
      if (nextBtn) {
        if (step === 1) nextBtn.textContent = '下一步：纯母音 →';
        else if (step === 2) nextBtn.textContent = '下一步：贴原词 →';
        else nextBtn.textContent = '🎉 过关！标为已学会';
      }
    }
  }

  function setBridgeStep(step) {
    const clamped = Math.max(0, Math.min(3, Number(step) || 0));
    state.bridgeStep = clamped;
    syncBridgeUI();
    renderTeachPhrase();
    if (clamped === 1) showToast('三步偷渡 ①：已屏蔽汉字，先用「呜」轻松滑唱一遍！', 2800);
    else if (clamped === 2) showToast('三步偷渡 ②：保持通道不变，换成顺滑纯母音「哦/啊/呜」！', 2800);
    else if (clamped === 3) showToast('三步偷渡 ③：恢复原词，字头轻碰、90% 留给圆润母音！', 2800);
  }

  function advanceBridgeStep() {
    if (state.bridgeStep < 3) {
      setBridgeStep(state.bridgeStep + 1);
    } else {
      const song = getSong(), p = getPhrase(), key = `${song.id}:${p.id}`;
      state.mastered[key] = true;
      state.bridgeStep = 0;
      if (state.currentStage === 3) {
        markStageCleared(3, true);
      }
      savePersisted();
      syncBridgeUI();
      renderTeachPhrase();
      renderSongMap();
      renderStageBar();
      updateStats();
      addHistory({
        type: '三步偷渡过关',
        songId: song.id,
        songTitle: song.title,
        phraseIdx: state.phraseIdx,
        phraseTitle: p.title,
        note: `完成「去字呜 → 纯母音 → 羽毛贴词」并拿下第 ${String(p.index).padStart(2, '0')} 句${state.currentStage === 3 ? '（第 3 关通过）' : ''}`
      });
      showToast(state.currentStage === 3
        ? `🎉 第 3 关通过！完成三步偷渡并拿下第 ${String(p.index).padStart(2, '0')} 句，可点「④ 立体音色」继续进阶！`
        : `🎉 恭喜通过三步偷渡！第 ${String(p.index).padStart(2, '0')} 句已标为已学会！`, 3200);
    }
  }

  /* ------------------------------------------------------------------------
     Vocalab 6.1: Bilibili Studio Sync, Buffer Calibration & One-Tap Alignment
     ------------------------------------------------------------------------ */
  function renderRealVocalCard(forceAutoplay = false, jumpSec = null, seekNonce = 0) {
    const song = getSong();
    const p = getPhrase();
    const wrap = $('biliPlayerWrap');
    const iframe = $('biliPlayerIframe');
    const sw = $('biliTrackSwitch');
    const localBox = $('localTrackBox');
    const labelEl = $('biliTrackLabel');
    const trimRow = $('biliTrimRow');
    const syncBar = $('biliSyncBar');
    const customBtn = $('btnToggleBiliCustom');
    const openLink = $('linkBiliOpen');
    if (!wrap || !iframe) return;

    if (song.hasRealAudio) {
      wrap.style.display = 'none';
      if (sw) sw.style.display = 'none';
      if (trimRow) trimRow.style.display = 'none';
      if (syncBar) syncBar.style.display = 'none';
      if (customBtn) customBtn.style.display = 'none';
      if (openLink) openLink.style.display = 'none';
      if ($('biliCustomRow')) $('biliCustomRow').classList.remove('show');
      if (localBox) localBox.classList.add('show');
      if ($('localTrimControls')) $('localTrimControls').style.display = 'flex';

      const shiftStr = state.transposeShift === 0 ? '原调' : (state.transposeShift > 0 ? `+${state.transposeShift} 半音` : `${state.transposeShift} 半音`);
      if ($('localTrackTitle')) $('localTrackTitle').textContent = `🎵 ${song.title}`;
      if ($('localTrackMeta')) $('localTrackMeta').textContent = `真升降调：${shiftStr} · 速度：${state.speed}× · 消人声：${state.karaokeMode ? '开' : '关'}`;
      if ($('localTrimStartVal') && typeof p.audioStartSec === 'number') {
        $('localTrimStartVal').textContent = `${p.audioStartSec.toFixed(1)}s`;
      }
      if ($('localTrimEndVal') && typeof p.audioEndSec === 'number') {
        $('localTrimEndVal').textContent = `${p.audioEndSec.toFixed(1)}s`;
      }
      return;
    }

    if (song.isRealBili && (song.biliVocal || song.biliBacking)) {
      wrap.style.display = 'block';
      if (localBox) localBox.classList.remove('show');
      if (trimRow) trimRow.style.display = 'flex';
      if (syncBar) syncBar.style.display = 'flex';
      if (sw) {
        sw.style.display = 'inline-flex';
        sw.querySelectorAll('button').forEach(b => {
          const mode = b.dataset.biliMode;
          b.classList.toggle('active', mode === state.biliTrackMode);
          if (mode === 'backing') {
            b.title = song.biliBacking ? '切换为 B站 KTV 纯伴奏版本' : '该自定义歌曲暂未填伴奏 BV，点「换BV」可绑定纯伴奏';
          }
        });
      }
      if (customBtn) customBtn.style.display = 'inline-flex';
      if (openLink) openLink.style.display = 'inline-flex';

      const track = (state.biliTrackMode === 'backing' && song.biliBacking)
        ? song.biliBacking
        : (song.biliVocal || song.biliBacking);
      const page = track.page || 1;
      const baseKey = `${track.bvid}|${page}`;
      const tVal = typeof jumpSec === 'number' ? Math.max(0, Math.floor(jumpSec)) : Math.max(0, Math.floor((p && p.tSec) || 0));

      if (forceAutoplay || jumpSec !== null || seekNonce > 0 || state.biliLoadedKey !== baseKey) {
        const src = `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(track.bvid)}&p=${page}&danmaku=0&high_quality=1&autoplay=${forceAutoplay ? 1 : 0}${tVal > 0 ? `&t=${tVal}` : ''}${seekNonce > 0 ? `&_r=${seekNonce}` : ''}`;
        state.biliLoadAtPerf = 0;
        iframe.src = src;
        state.biliLoadedKey = baseKey;
      }

      if (labelEl) {
        const modeTag = (state.biliTrackMode === 'backing' && song.biliBacking) ? 'KTV纯伴奏' : '录音室原唱';
        labelEl.textContent = track.label || `${song.artist ? song.artist + '《' + song.title + '》' : song.title}（${modeTag}）`;
      }
      if (openLink) {
        openLink.href = `https://www.bilibili.com/video/${track.bvid}${page > 1 ? `?p=${page}` : ''}`;
      }
      if ($('biliStartReadout')) $('biliStartReadout').textContent = formatMMSS((p && p.tSec) || 0);
      if ($('biliDurReadout')) $('biliDurReadout').textContent = `${Math.round((p && p.biliDurSec) || 7)}s`;
      updateBiliSyncBarUI();
      return;
    }

    // Fallback for parsed JSON / demo songs without local audio or BV ID yet
    wrap.style.display = 'none';
    if (sw) sw.style.display = 'none';
    if (trimRow) trimRow.style.display = 'none';
    if (syncBar) syncBar.style.display = 'none';
    if (openLink) openLink.style.display = 'none';
    if (customBtn) customBtn.style.display = 'inline-flex';
    if (localBox) localBox.classList.add('show');
    if ($('localTrimControls')) $('localTrimControls').style.display = 'none';
    if ($('localTrackTitle')) $('localTrackTitle').textContent = `🎹 ${song.title}`;
    if ($('localTrackMeta')) $('localTrackMeta').textContent = '解析乐谱 · 点「换BV」可随时挂载这首歌的 B站原唱视频';
  }

  function startBiliPhraseSync(silentToast = false) {
    const song = getSong();
    const p = getPhrase();
    if (!song.isRealBili || (!song.biliVocal && !song.biliBacking)) return;
    if (!state.videoDrawerOpen) setVideoDrawerOpen(true);
    stopPlayback();
    state.biliLooping = true;
    state.biliWaitingBuffer = true;
    state.biliStartPerf = performance.now();
    state.biliLoadAtPerf = 0;
    state.biliElapsedSec = 0;
    state.playLocalTime = 0;
    state.lastTriggeredWordIdx = -1;
    state.biliSeekNonce += 1;
    highlightWordIndex(-1);
    if ($('teachProgressFill')) $('teachProgressFill').style.width = '0%';
    const sec = (p && typeof p.tSec === 'number') ? p.tSec : 0;
    renderRealVocalCard(true, sec, state.biliSeekNonce);
    updatePlayButtons();
    if ($('teach3DSyncBadge')) $('teach3DSyncBadge').textContent = `⏳ 缓冲对齐中 (${state.biliBufferLeadSec.toFixed(1)}s)…`;
    if (!silentToast) {
      const modeName = (state.biliTrackMode === 'backing' && song.biliBacking) ? 'KTV纯伴奏' : '录音室原唱';
      const firstCh = (p && p.words && p.words[0]) ? p.words[0].ch : '第1字';
      showToast(`🎬 ${modeName} 定位 ${formatMMSS(sec)}（自动等视频缓冲 ${state.biliBufferLeadSec.toFixed(1)}s 再走字）；听到「${firstCh}」开口瞬间点「🎯 对齐第1字」可精确锁拍！`, 4200);
    }
  }

  function stopBiliPhraseSync() {
    if (!state.biliLooping) return;
    state.biliLooping = false;
    state.biliWaitingBuffer = false;
    state.biliElapsedSec = 0;
    highlightWordIndex(state.focusedWordIdx !== null ? state.focusedWordIdx : -1);
    if ($('teachProgressFill')) $('teachProgressFill').style.width = '0%';
    const song = getSong();
    const p = getPhrase();
    if (song && song.isRealBili) {
      renderRealVocalCard(false, (p && p.tSec) || 0, 0);
    }
    updatePlayButtons();
  }

  function tapSyncFirstWord() {
    const song = getSong();
    const p = getPhrase();
    if (!p) return;
    const firstCh = (p.words && p.words[0]) ? p.words[0].ch : '第1字';

    if (song.hasRealAudio) {
      state.playLocalTime = 0;
      state.lastTriggeredWordIdx = 0;
      highlightWordIndex(0);
      if (state.playing) { stopPlayback(); startPlayback(); }
      else startPlayback();
      showToast(`🎯 本地真歌已毫秒级对齐句首「${firstCh}」！`, 2200);
      return;
    }

    const nowMs = performance.now();
    const wasLooping = state.biliLooping;

    // Auto-learn real network/mobile iframe buffering latency when user taps during Bilibili launch!
    if (wasLooping) {
      const refPerf = state.biliLoadAtPerf > 0 ? state.biliLoadAtPerf : state.biliStartPerf;
      if (refPerf > 0 && (nowMs - refPerf) > 150 && (nowMs - refPerf) < 9500) {
        const measured = clamp((nowMs - refPerf) / 1000, 0.2, 5.5);
        state.biliBufferLeadSec = Number(measured.toFixed(1));
        savePersisted();
        updateBiliSyncBarUI();
      }
    } else {
      // User tapped Play directly inside the Bilibili iframe! Lock lyrics immediately WITHOUT reloading!
      stopPlayback();
      state.biliLooping = true;
    }

    const winDur = Math.max(3, Number(p.biliDurSec) || Math.round(p.duration + 1.0));
    const firstStart = (p.words && p.words[0] && typeof p.words[0].start === 'number') ? p.words[0].start : 0;
    state.biliWaitingBuffer = false;
    state.playLocalTime = firstStart;
    state.biliElapsedSec = p.duration > 0 ? (firstStart / p.duration) * winDur : 0;
    state.lastTriggeredWordIdx = 0;
    state.lyricAutoScroll = true;
    updateBiliSyncBarUI();
    updatePlayButtons();
    highlightWordIndex(0);
    if ($('teachProgressFill')) $('teachProgressFill').style.width = '4%';
    if ($('teach3DSyncBadge')) $('teach3DSyncBadge').textContent = '🟢 歌词已对齐第1字';

    if (wasLooping) {
      showToast(`🎯 已精准对齐第 1 字「${firstCh}」！已记住当前网络缓冲 ${state.biliBufferLeadSec.toFixed(1)}s，后续循环自动卡准`, 3200);
    } else {
      showToast(`🎯 已锁定正在播放的原唱！歌词从第 1 字「${firstCh}」开始同步走拍`, 3000);
    }
  }

  function adjustBiliTiming(deltaStart, deltaDur) {
    const p = getPhrase();
    if (!p) return;
    if (deltaStart) p.tSec = Math.max(0, Math.round((p.tSec || 0) + deltaStart));
    if (deltaDur) p.biliDurSec = Math.max(3, Math.min(20, Math.round((p.biliDurSec || 7) + deltaDur)));
    renderRealVocalCard(false, p.tSec, 0);
    if (state.biliLooping) {
      startBiliPhraseSync(true);
    }
    showToast(`已微调本句时间：起始 ${formatMMSS(p.tSec)} · 循环时长 ${p.biliDurSec}s`, 2200);
  }

  function adjustLocalPhraseTrim(deltaStart, deltaEnd) {
    const song = getSong();
    const p = getPhrase();
    if (!song.hasRealAudio || !song.audioBuffer || typeof p.audioStartSec !== 'number') return;
    const maxDur = song.audioBuffer.duration;
    let s = Math.max(0, p.audioStartSec + deltaStart);
    let e = Math.min(maxDur, (p.audioEndSec || (p.audioStartSec + p.duration)) + deltaEnd);
    if (e - s < 1.2) {
      if (deltaStart > 0) s = Math.max(0, e - 1.2);
      else e = Math.min(maxDur, s + 1.2);
    }
    p.audioStartSec = Number(s.toFixed(2));
    p.audioEndSec = Number(e.toFixed(2));
    const newDur = Math.max(1.2, p.audioEndSec - p.audioStartSec);
    p.duration = newDur;
    // Rescale word timings cleanly to match exact trimmed audio boundaries!
    const perWord = newDur / Math.max(1, p.words.length);
    p.words.forEach((w, i) => {
      w.start = i * perWord;
      w.end = (i + 1) * perWord;
      w.dur = perWord;
    });
    state.abStart = null;
    state.abEnd = null;
    state.playLocalTime = 0;
    renderRealVocalCard(false, null, 0);
    drawTimeline();
    if (state.playing) { stopPlayback(); startPlayback(); }
    showToast(`已微调本句卡点：${p.audioStartSec.toFixed(1)}s – ${p.audioEndSec.toFixed(1)}s（共 ${newDur.toFixed(1)}s）`, 2200);
  }

  function playRealSingerCurrentPhrase() {
    const song = getSong();
    if (song.hasRealAudio) {
      if (!state.videoDrawerOpen) setVideoDrawerOpen(true);
      togglePlayback();
      return;
    }
    if (song.isRealBili && (song.biliVocal || song.biliBacking)) {
      if (state.biliLooping) {
        stopBiliPhraseSync();
        showToast('已停止真人原唱单句循环与歌词同步');
      } else {
        if (!state.videoDrawerOpen) setVideoDrawerOpen(true);
        startBiliPhraseSync(false);
      }
      return;
    }
    togglePlayback();
  }

  function updateTabAudioUI() {
    const on = state.tabAudioActive;
    const banner = $('tabAudioBanner');
    if (banner) banner.classList.toggle('show', on);

    const studioBadge = $('studioTabAudioBadge');
    if (studioBadge) studioBadge.style.display = on ? 'inline-flex' : 'none';

    const btn3 = $('btnLibTabAudio');
    if (btn3) {
      btn3.textContent = on ? '⏹ 停止采集' : '🎧 网页原唱直连';
      btn3.classList.toggle('btn-danger', on);
      btn3.classList.toggle('btn-green', !on);
    }
    updateGuideTrackUI();
  }

  async function toggleTabAudioCapture() {
    if (state.tabAudioActive) {
      tabAudioEngine.stop();
      state.tabAudioActive = false;
      updateTabAudioUI();
      syncStaticLayersForCurrentFocus();
      showToast('已停止网页音乐直连采集');
      return;
    }
    try {
      await tabAudioEngine.start(() => {
        state.tabAudioActive = false;
        updateTabAudioUI();
        syncStaticLayersForCurrentFocus();
        showToast('网页标签页音频共享已结束');
      });
      state.tabAudioActive = true;
      updateTabAudioUI();
      addHistory({
        type: '网页原唱直连',
        songId: state.songId,
        songTitle: getSong().title,
        phraseIdx: state.phraseIdx,
        phraseTitle: 'QQ音乐 / 网易云 / B站 实时直连',
        note: '开启浏览器标签页原唱音频实时采集并映射 4 层发力图谱'
      });
      showToast('🎧 已直连网页真人原唱！上方 4 层发力图谱将随原唱歌声更新读数', 3600);
    } catch (err) {
      state.tabAudioActive = false;
      updateTabAudioUI();
      showToast(err && err.message ? err.message : '已取消网页标签页音频直连', 3600);
    }
  }

  function applyQuickBiliSwap() {
    const input = $('biliQuickInput');
    if (!input) return;
    const bvid = Data.extractBvid(input.value);
    if (!bvid) {
      showToast('请粘贴有效的 B站视频链接或 BV号（例如 BV1BZbSzZEGT）', 3000);
      return;
    }
    const song = getSong();
    song.isRealBili = true;
    const newTrack = { bvid, page: 1, label: `${song.artist ? song.artist + '《' + song.title + '》' : song.title} · 自定义 (${bvid})` };
    if (state.biliTrackMode === 'backing') {
      song.biliBacking = newTrack;
    } else {
      song.biliVocal = newTrack;
    }
    state.biliLoadedKey = '';
    input.value = '';
    if ($('biliCustomRow')) $('biliCustomRow').classList.remove('show');
    renderAllSongViews();
    renderRealVocalCard(true, 0);
    showToast(`✓ 已为「${song.title}」载入 B站视频 ${bvid}！`, 2600);
  }

  function loadCustomBiliSong(rawUrl, rawTitle = '') {
    const bvid = Data.extractBvid(rawUrl);
    if (!bvid) {
      showToast('未识别到 BV号，请粘贴 B站视频完整链接或 12 位 BV号（如 BV1w3411H7Fr）', 3200);
      return;
    }
    const title = (rawTitle || '').trim() || `B站自选热歌 (${bvid})`;
    const id = `custom_bili_${bvid}_${Date.now()}`;
    const makeQuickSection = (sid, idx, part, diff, view, tSec, chars, midis, durs, marks, oneThing) => {
      let cur = 0;
      const words = chars.map((ch, i) => {
        const dur = durs[i] || 0.52;
        const start = cur;
        cur += dur;
        return { ch, midi: midis[i], start, end: cur, dur, mark: marks[i] || '' };
      });
      return {
        id: sid, index: idx, part, title: chars.join(''), difficulty: diff,
        cameraView: view, chord: [60, 64, 67], tSec, duration: cur, words,
        oneThing,
        proNote: '自定义 B站真人原唱练唱框架：先听原唱确立咬字与气口，再用「3步偷渡」无痛攻克副歌高点。',
        targets: {
          ribExpansion: 0.72, diaphragmHold: 0.74, lowerAbs: 0.58,
          ta: 0.52, ct: idx === 2 ? 0.72 : 0.44, closure: 0.56,
          larynxHeight: 0.04, softPalate: 0.76, jawDrop: 0.58,
          lipRound: idx === 2 ? 0.64 : 0.38, lipSpread: 0.04,
          tongueRetraction: 0.06, twang: 0.52, neckTension: 0.05,
          shoulderLift: 0.04, chinLift: 0.04
        }
      };
    };

    const phrases = [
      makeQuickSection(`${id}_1`, 1, '主歌 · 稳气起句', '入门', 'torso', 15,
        ['先', '听', '原', '唱', '找', '准', '气', '口'],
        [60, 62, 64, 64, 62, 60, 62, 64],
        [0.48, 0.46, 0.50, 0.52, 0.46, 0.46, 0.48, 0.84],
        ['∨', '', '', '☁', '', '', '', '⚓'],
        {
          tag: '主歌松弛起句', title: '听右侧 B站原唱找准换气点，双肩下沉用说话感自然进入',
          metaphors: ['把主歌当成对着朋友轻声聊天，腰两侧像泳圈微微撑开。', '不要一开口就猛灌一大口胸口气，轻吸三分就够唱整句。', '唱完可点「3D 透视精修」对照呼吸与喉位发力。'],
          drillId: 'diaphragm', spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
        }),
      makeQuickSection(`${id}_2`, 2, '副歌 · 建议先唱', '高音重点', 'larynx', 60,
        ['高', '音', '微', '圆', '口', '型', '轻', '挂'],
        [64, 67, 69, 71, 69, 67, 69, 67],
        [0.46, 0.48, 0.50, 0.68, 0.48, 0.48, 0.50, 0.90],
        ['∨', '⚓', '↗', '○', '', '', '○', '~'],
        {
          tag: '副歌防挤喉', title: '听清原唱最高音那两字，用「3步偷渡」先轻哼「呜」顺滑上去！',
          metaphors: ['最高音前把音量先轻一格、口型微竖圆，别仰头往上硬顶。', '如果原调太高，可以在电脑开网页直连或下载音频后用真降调功能。', '先用右侧 B站视频跟着副歌哼两遍，再开 3 拍倒计时体检！'],
          drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['larynx', 'neck_shoulders'] }
        }),
      makeQuickSection(`${id}_3`, 3, '收尾 · 尾音托稳', '进阶', 'torso', 120,
        ['长', '音', '小', '腹', '微', '收', '落', '稳'],
        [67, 64, 62, 64, 62, 60, 62, 60],
        [0.50, 0.48, 0.46, 0.50, 0.46, 0.48, 0.50, 1.0],
        ['∨', '', '', '⚓', '', '', '', '~'],
        {
          tag: '长音不发抖', title: '最后一句留三分余气、小腹像拉拉链微微上托，收尾绝不散气',
          metaphors: ['尾音就像慢慢放掉气球里的气，腰腹撑住喉咙就能保持放松。', '最后一口气别咬紧牙关，下巴轻垂自然收光。', '如果尾音发颤，点下方「气不够/尾音抖」练 30 秒。'],
          drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
        })
    ];
    let cursor = 0;
    phrases.forEach(ph => { ph.startSec = cursor; ph.endSec = cursor + ph.duration; cursor = ph.endSec + 0.35; });

    const newSong = {
      id, title, artist: 'B站自选', style: '自定义 B站真人原唱练唱', category: '全部',
      key: '原曲调性', bpm: 78, range: '跟原唱校准', difficulty: '自选',
      isTemplate: false, isRealBili: true,
      biliVocal: { bvid, page: 1, label: `${title} · B站真人视频 (${bvid})` },
      biliBacking: null,
      defaultPhraseIndex: 1,
      totalDuration: Math.max(4, cursor - 0.35),
      phrases
    };

    state.songs.unshift(newSong);
    state.biliTrackMode = 'vocal';
    state.biliLoadedKey = '';
    if ($('libBiliUrlInput')) $('libBiliUrlInput').value = '';
    if ($('libBiliTitleInput')) $('libBiliTitleInput').value = '';
    selectSong(newSong.id, 1);
    switchTab('teach');
    renderRealVocalCard(true, 0);
    addHistory({ type: 'B站自选热歌', songId: newSong.id, songTitle: newSong.title, phraseIdx: 1, phraseTitle: bvid, note: `载入 B站视频 ${bvid} 并生成三段跟练骨架` });
    showToast(`✓ 已载入 B站真人热歌「${title}」（${bvid}）！`, 3200);
  }

  /* ------------------------------------------------------------------------
     Song & Phrase Selection + Rendering
     ------------------------------------------------------------------------ */
  function renderSongSelect() {
    const sel = $('songSelect');
    sel.innerHTML = '';
    state.songs.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      if (s.hasRealAudio) opt.textContent = `🎵 ${s.title}（本地真歌）`;
      else if (s.isRealBili) opt.textContent = `🎬 ${s.title}${s.artist ? ' · ' + s.artist : ''}`;
      else opt.textContent = s.title;
      if (s.id === state.songId) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function selectSong(songId, phraseIdxOverride = null) {
    stopPlayback();
    stopBiliPhraseSync();
    cancelCountdown();
    cancelCallAndResponse(true);
    state.songId = songId;
    state.biliLoadedKey = '';
    const song = getSong();
    state.phraseIdx = phraseIdxOverride !== null
      ? phraseIdxOverride
      : (Data.pickPhraseIdxForStage ? Data.pickPhraseIdxForStage(song, state.currentStage) : (song.defaultPhraseIndex ?? 0));
    state.focusedWordIdx = null;
    state.metaphorIdx = 0;
    state.bridgeStep = 0;
    state.playLocalTime = 0;
    state.abStart = null;
    state.abEnd = null;
    state.pitchTrail = [];
    state.beforeBlob = null;
    state.afterBlob = null;
    syncBridgeUI();
    updateVoiceUI();
    updateSpeedUI();
    updateCompareUI();
    updateABLoopUI();
    renderSongSelect();
    renderStageBar();
    renderAllSongViews(true);
  }

  function selectPhrase(idx) {
    stopPlayback();
    stopBiliPhraseSync();
    cancelCountdown();
    cancelCallAndResponse(true);
    if (state.openDrawer === 'phrase') closeAllFoldDrawers();
    const song = getSong();
    state.phraseIdx = Math.max(0, Math.min(song.phrases.length - 1, idx));
    state.focusedWordIdx = null;
    state.metaphorIdx = 0;
    state.playLocalTime = 0;
    state.abStart = null;
    state.abEnd = null;
    state.pitchTrail = [];
    updateABLoopUI();
    hideDiagBanners();
    renderAllSongViews(true);
  }

  function renderAllSongViews(requeueBili = false) {
    const song = getSong();
    const p = getPhrase();
    if ($('songMetaBadge')) $('songMetaBadge').textContent = `${song.key} · ${song.range}`;
    const karBtn = $('btnKaraokeMode');
    if (karBtn) {
      karBtn.style.display = song.hasRealAudio ? 'inline-flex' : 'none';
      karBtn.textContent = state.karaokeMode ? '伴奏消音：开' : '伴奏消音';
      karBtn.classList.toggle('btn-green', state.karaokeMode);
    }
    updateVoiceUI();
    updateSpeedUI();
    updateGuideTrackUI();
    updateBiliSyncBarUI();
    renderStageBar();
    renderRealVocalCard(false, requeueBili ? ((p && typeof p.tSec === 'number') ? p.tSec : 0) : null, 0);
    renderTeachPhrase();
    renderSongMap();
    renderStudioPhrase();
    renderStudioCoach();
    syncStaticLayersForCurrentFocus();
    updatePlayButtons();
    updateLoopButtons();
    drawTimeline();
    drawPitchRibbon();
    updateStats();
  }

  function renderTeachPhrase() {
    const song = getSong();
    const p = getPhrase();
    const stage = getStage();
    const effShift = getEffectiveShift();
    const numStr = String(p.index).padStart(2, '0');
    $('teachPhraseBadge').textContent = `第 ${numStr} 句 · ${p.part}`;
    if ($('phraseTriggerLabel')) {
      $('phraseTriggerLabel').textContent = `第 ${p.index}/${song.phrases.length} 句`;
    }
    syncBridgeUI();

    if (state.bridgeStep === 1) {
      $('teachWordTip').textContent = '偷渡 ①：全程轻哼「呜」，零紧绷过音高';
    } else if (state.bridgeStep === 2) {
      $('teachWordTip').textContent = '偷渡 ②：已换顺滑纯母音，保持喉腔圆润';
    } else if (state.bridgeStep === 3) {
      $('teachWordTip').textContent = '偷渡 ③：字头轻碰，90% 留给绿色母音';
    } else {
      $('teachWordTip').textContent = '点任意字听音高并看左侧动态示意';
    }

    const mKey = `${song.id}:${p.id}`;
    const isMastered = !!state.mastered[mKey];
    const mBtn = $('btnToggleMastered');
    mBtn.textContent = isMastered ? '✓ 已学会' : '○ 已学会';
    mBtn.className = isMastered ? 'btn-xs btn-green' : 'btn-xs btn-ghost';

    // Pitch Contour Words (aware of 3-Step Lyric Transfer Bridge & honest effectiveShift!)
    const container = $('contourWords');
    container.innerHTML = '';
    const midis = p.words.map(w => w.midi + effShift);
    const minM = Math.min(...midis);
    const maxM = Math.max(...midis);
    const span = Math.max(4, maxM - minM);
    const passMidi = (Data.VOICE_PRESETS[state.voicePresetIdx] || Data.VOICE_PRESETS[1]).passaggio;

    p.words.forEach((w, i) => {
      const adjMidi = w.midi + effShift;
      const pct = ((adjMidi - minM) / span) * 26;
      const isHigh = adjMidi >= passMidi;
      const pureVowel = Data.getStepVowel(w.ch, w.mark);
      const displayChar = state.bridgeStep === 1 ? '呜' : (state.bridgeStep === 2 ? pureVowel : w.ch);
      const charCls = (state.bridgeStep === 1 || state.bridgeStep === 2) ? 'c-char bridge-vowel' : 'c-char';
      const vowelHint = state.bridgeStep === 3 ? `<div class="c-vowel-hint">${pureVowel}</div>` : '';

      const cell = document.createElement('div');
      cell.className = `c-word${isHigh ? ' is-high' : ''}${state.focusedWordIdx === i ? ' active' : ''}`;
      cell.dataset.idx = String(i);
      cell.title = state.bridgeStep > 0 ? `原词「${w.ch}」→ 锚定母音「${pureVowel}」 (${Data.midiToName(adjMidi)})` : `${w.ch} · ${Data.midiToName(adjMidi)}`;
      const markCls = w.mark === '∨' ? 'mark-breath' : (w.mark === '○' || w.mark === '↗' ? 'mark-warn' : '');
      cell.innerHTML = `
        <div class="c-pitch-bar-wrap">
          <div class="c-mark ${markCls}" style="margin-bottom:${pct.toFixed(1)}px;">${w.mark || ''}</div>
          <div class="c-pill" style="margin-bottom:${Math.max(0, pct * 0.12).toFixed(1)}px;"></div>
        </div>
        <div class="${charCls}">${displayChar}</div>
        ${vowelHint}
        <div class="c-note">${Data.midiToName(adjMidi)}</div>
      `;
      cell.addEventListener('click', () => {
        const mode = (state.bridgeStep === 1 || state.bridgeStep === 2 || state.guideTrack === 'backing') ? 'vocal' : state.guideTrack;
        const synthCh = state.bridgeStep === 1 ? '呜' : (state.bridgeStep === 2 ? pureVowel : w.ch);
        const synthMark = state.bridgeStep === 1 ? '○' : w.mark;
        audioEngine.playGuideNote(mode, adjMidi, Math.max(0.46, w.dur), 0.45, synthMark, synthCh);
        state.playLocalTime = w.start + 0.05;
        state.focusedWordIdx = i;
        highlightWordIndex(i);
        syncStaticLayersForCurrentFocus();
        const meaning = state.bridgeStep === 1
          ? `步骤①「呜」(${Data.midiToName(adjMidi)})：先屏蔽「${w.ch}」的咬字，用圆润轻哼过音高`
          : state.bridgeStep === 2
            ? `步骤② 纯母音「${pureVowel}」(${Data.midiToName(adjMidi)})：对应原词「${w.ch}」，保持后口腔空间`
            : (w.mark && Data.MARK_MEANINGS[w.mark]
              ? `「${w.ch}」${Data.midiToName(adjMidi)} · 符号 ${w.mark}：${Data.MARK_MEANINGS[w.mark]}`
              : `「${w.ch}」音高 ${Data.midiToName(adjMidi)}${isHigh ? '（高音区：腰侧撑稳、微圆口型）' : '（中音区：放松说话感）'}`);
        $('teachWordTip').textContent = meaning;
      });
      container.appendChild(cell);
    });

    // HERO 3: Dedicated Stage-Specific Coaching + Phrase Micro-Cue
    const ot = p.oneThing;
    const totalMeta = ot.metaphors.length;
    const mIdx = state.metaphorIdx % totalMeta;
    const pairIdx = Data.getHardestTwoWordIndex(p);
    const pairText = p.words.length >= 2 ? `${p.words[pairIdx].ch}${p.words[pairIdx + 1].ch}` : (p.words[0]?.ch || '');
    $('btnHearTwoWords').textContent = `🔊 听「${pairText}」`;

    if ($('stageCoachBadge')) $('stageCoachBadge').textContent = `第 ${stage.id} 关专属技巧`;
    $('oneThingTag').textContent = stage.badge || ot.tag;
    if ($('stageTipHeadline')) $('stageTipHeadline').textContent = stage.tipHeadline || ot.title;
    const listEl = $('stageTipPoints');
    if (listEl) {
      const pts = Array.isArray(stage.tipPoints) ? stage.tipPoints : [ot.title];
      listEl.innerHTML = pts.map(item => `<li>${item}</li>`).join('');
    }
    $('oneThingTitle').textContent = `本句要点：${ot.title}`;
    $('oneThingMetaphor').textContent = `💡 ${ot.metaphors[mIdx]}`;
    $('btnSwapMetaphor').textContent = `换说法 (${mIdx + 1}/${totalMeta})`;
    if ($('stageTactileText')) $('stageTactileText').textContent = `✋ ${stage.tactileCheck || ''}`;
    if ($('stagePassRule')) $('stagePassRule').textContent = `过关：${stage.passText}`;
    $('oneThingProNote').textContent = `🔬 专业声学与肌群解析：${p.proNote}`;
  }

  function renderSongMap() {
    const song = getSong();
    const list = $('songMapList');
    if (!list) return;
    list.innerHTML = '';

    let masteredCount = 0;
    song.phrases.forEach(p => { if (state.mastered[`${song.id}:${p.id}`]) masteredCount++; });
    $('mapProgressBadge').textContent = `已掌握 ${masteredCount} / ${song.phrases.length} 句`;

    song.phrases.forEach((phrase, idx) => {
      const isMastered = !!state.mastered[`${song.id}:${phrase.id}`];
      const isRecommended = phrase.part.includes('建议先唱');
      const shortPart = phrase.part.split('·')[0].trim();
      const btn = document.createElement('button');
      btn.className = `phrase-pill${idx === state.phraseIdx ? ' active' : ''}${isMastered ? ' mastered' : ''}${phrase.difficulty === '高音重点' ? ' high-peak' : ''}`;
      btn.title = `第 ${String(phrase.index).padStart(2, '0')} 句 · ${phrase.part}：${phrase.title}`;
      btn.innerHTML = `
        <span class="phrase-pill-head">
          <span class="phrase-pill-num">${isMastered ? '✓' : String(phrase.index).padStart(2, '0')}</span>
          <span>${shortPart}${isRecommended ? '★' : ''}</span>
        </span>
        <span class="phrase-pill-tag">${phrase.title}</span>
      `;
      btn.addEventListener('click', () => selectPhrase(idx));
      list.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     TAB 2: Full-Song Force Spectrum — 3-Line Context Lyrics & Coaching
     ------------------------------------------------------------------------ */
  function renderStudioPhrase() {
    const song = getSong();
    const p = getPhrase();
    const effShift = getEffectiveShift();
    $('studioPhraseLabel').textContent = `第 ${String(p.index).padStart(2, '0')} 句 · ${p.part}`;
    const prevP = state.phraseIdx > 0 ? song.phrases[state.phraseIdx - 1] : null;
    const nextP = state.phraseIdx < song.phrases.length - 1 ? song.phrases[state.phraseIdx + 1] : null;
    $('studioPrevLyric').textContent = prevP ? `上一句：${prevP.title}` : '';
    $('studioNextLyric').textContent = nextP ? `下一句：${nextP.title}` : '';

    const line = $('studioLyricLine');
    line.innerHTML = '';
    p.words.forEach((w, i) => {
      const el = document.createElement('div');
      el.className = `s-word${state.focusedWordIdx === i ? ' active' : ''}`;
      el.dataset.idx = String(i);
      el.innerHTML = `<span class="s-word-mark">${w.mark || ''}</span><span class="s-word-ch">${w.ch}</span>`;
      el.title = `${Data.midiToName(w.midi + effShift)} ${w.mark ? '· ' + (Data.MARK_MEANINGS[w.mark] || '') : ''}`;
      el.addEventListener('click', () => {
        const mode = state.guideTrack === 'backing' ? 'vocal' : state.guideTrack;
        audioEngine.playGuideNote(mode, w.midi + effShift, Math.max(0.45, w.dur), 0.44, w.mark, w.ch);
        state.playLocalTime = w.start + 0.04;
        state.focusedWordIdx = i;
        highlightWordIndex(i);
        syncStaticLayersForCurrentFocus();
        drawTimeline();
      });
      line.appendChild(el);
    });
  }

  function renderStudioCoach() {
    const p = getPhrase();
    const isPro = state.experienceMode === 'pro';
    const body = $('studioCoachBody');
    const ot = p.oneThing;
    const mIdx = state.metaphorIdx % ot.metaphors.length;

    $('btnCoachSingle').classList.toggle('btn-active', state.coachMode === 'single');
    $('btnCoachAll').classList.toggle('btn-active', state.coachMode === 'all');

    if (state.coachMode === 'single') {
      body.innerHTML = `
        <div style="font-weight:700;font-size:14.5px;margin-bottom:5px;">${ot.title}</div>
        <div style="font-size:12.5px;color:var(--muted);background:var(--bg-elev);border:1px solid var(--border);border-radius:9px;padding:8px 10px;">
          💡 ${ot.metaphors[mIdx]}
        </div>
      `;
    } else {
      const t = p.targets;
      body.innerHTML = `
        <div class="action-list">
          <div class="action-chip good">
            <strong>${isPro ? '气息支撑 (膈肌 / 下肋)' : '气息支撑'}</strong>
            下肋向两侧撑开 ${Math.round(t.ribExpansion * 100)}%，句尾小腹微托
          </div>
          <div class="action-chip">
            <strong>${isPro ? '声带协调 (CT / TA)' : '声带协调'}</strong>
            ${t.ct > 0.62 ? '稍微唱轻一点，轻盈挂上高音' : '中音放松说话感，声带自然聚拢'}
          </div>
          <div class="action-chip good">
            <strong>${isPro ? '声道共鸣 (软腭 / 口型)' : '声道共鸣'}</strong>
            软腭微抬 ${Math.round(t.softPalate * 100)}%，${t.lipRound > 0.5 ? '口型微竖圆不咧嘴' : '下巴自然垂落'}
          </div>
          <div class="action-chip warn">
            <strong>${isPro ? '放松提醒 (SCM / 斜方肌)' : '放松提醒'}</strong>
            双肩下沉、平视前方、头别跟着高音抬
          </div>
        </div>
      `;
    }
  }

  function highlightWordIndex(wordIdx) {
    document.querySelectorAll('#contourWords .c-word').forEach((el, i) => el.classList.toggle('active', i === wordIdx));
    document.querySelectorAll('#studioLyricLine .s-word').forEach((el, i) => el.classList.toggle('active', i === wordIdx));
  }

  function computePhaseLabel(st) {
    if (st.inhaling) return '吸气准备';
    if (!st.voiced) return '本句发力要点';
    if ((st.ct || 0) >= 0.64) return '换声过渡';
    if ((st.lowerAbs || 0) >= 0.72) return '收尾减压';
    if (state.playLocalTime < 1.1) return '轻柔起音';
    return '延音维持';
  }

  /* ------------------------------------------------------------------------
     Playback Engine (Real Uploaded Track + Timed Bilibili Loop + Reference Guide + A-B Loop!)
     ------------------------------------------------------------------------ */
  function startPlayback() {
    if (state.playing) return;
    stopBiliPhraseSync();
    audioEngine.ensureContext();
    const song = getSong();
    const p = getPhrase();
    const effShift = getEffectiveShift();
    const effSpeed = isBiliKeyLocked() ? 1.0 : state.speed;
    state.playing = true;
    state.lastTriggeredWordIdx = -1;

    const startBound = state.abStart !== null ? state.abStart : 0;
    const endBound = state.abEnd !== null ? state.abEnd : p.duration;
    if (state.playLocalTime < startBound || state.playLocalTime >= endBound - 0.08) {
      state.playLocalTime = startBound;
    }

    if (song.hasRealAudio && song.audioBuffer && typeof p.audioStartSec === 'number') {
      const segDur = Math.max(0.2, endBound - state.playLocalTime);
      audioEngine.startRealTrack(song.audioBuffer, p.audioStartSec + state.playLocalTime, segDur, effSpeed, state.karaokeMode, effShift);
    } else {
      audioEngine.playChord(p.chord.map(m => m + effShift), Math.min(3.8, (endBound - state.playLocalTime) / effSpeed), 0.16);
    }

    updatePlayButtons();
  }

  function stopPlayback() {
    state.playing = false;
    state.lastTriggeredWordIdx = -1;
    audioEngine.stopAll();
    updatePlayButtons();
  }

  function togglePlayback() {
    if (state.playing) stopPlayback();
    else startPlayback();
  }

  function updateLoopButtons() {
    const label = state.loopPhrase ? '↻ 循环：开' : '↻ 循环：关';
    ['btnTeachLoop', 'btnStudioLoop'].forEach(id => {
      const el = $(id);
      if (el) {
        el.textContent = label;
        el.classList.toggle('btn-active', state.loopPhrase);
      }
    });
  }

  function updatePlayButtons() {
    const song = getSong();
    const realBtn = $('btnPlayRealSinger');
    if (realBtn) {
      if (song.hasRealAudio) {
        realBtn.textContent = state.playing ? '⏸ 暂停真歌' : '▶ 播本句真歌';
      } else if (song.isRealBili) {
        if (state.biliLooping) {
          realBtn.textContent = '⏹ 停原唱';
          realBtn.classList.add('btn-danger');
          realBtn.classList.remove('btn-primary');
        } else {
          realBtn.textContent = (state.biliTrackMode === 'backing' && song.biliBacking) ? '▶ 播本句伴奏' : '▶ 播本句原唱';
          realBtn.classList.remove('btn-danger');
          realBtn.classList.add('btn-primary');
        }
      } else {
        realBtn.textContent = state.playing ? '⏸ 暂停' : '▶ 播本句';
      }
    }
    if ($('btnTeachPlay')) $('btnTeachPlay').textContent = state.playing ? '⏸ 停旋律' : '🎹 听旋律';
    const studioActive = song.isRealBili && !song.hasRealAudio ? state.biliLooping : state.playing;
    if ($('btnStudioPlay')) $('btnStudioPlay').textContent = studioActive ? '⏹' : '▶';
    if ($('btnMobPlay')) {
      $('btnMobPlay').textContent = (song.isRealBili && !song.hasRealAudio)
        ? (state.biliLooping ? '⏹ 停' : ((state.biliTrackMode === 'backing' && song.biliBacking) ? '▶ 伴奏' : '▶ 原唱'))
        : (state.playing ? '⏸ 停' : '▶ 播放');
    }
  }

  function playHardestTwoWords() {
    stopPlayback();
    stopBiliPhraseSync();
    const p = getPhrase();
    const effShift = getEffectiveShift();
    const idx = Data.getHardestTwoWordIndex(p);
    const w1 = p.words[idx];
    const w2 = p.words[idx + 1];
    if (!w1) return;
    const mode = (state.bridgeStep === 1 || state.bridgeStep === 2 || state.guideTrack === 'backing') ? 'vocal' : state.guideTrack;
    const ch1 = state.bridgeStep === 1 ? '呜' : (state.bridgeStep === 2 ? Data.getStepVowel(w1.ch, w1.mark) : w1.ch);
    const ch2 = w2 ? (state.bridgeStep === 1 ? '呜' : (state.bridgeStep === 2 ? Data.getStepVowel(w2.ch, w2.mark) : w2.ch)) : '';
    const mk1 = state.bridgeStep === 1 ? '○' : w1.mark;
    const mk2 = w2 ? (state.bridgeStep === 1 ? '○' : w2.mark) : '';
    state.focusedWordIdx = idx;
    highlightWordIndex(idx);
    syncStaticLayersForCurrentFocus();
    audioEngine.playGuideNote(mode, w1.midi + effShift, Math.max(0.55, w1.dur * 1.15), 0.48, mk1, ch1);
    if (w2) {
      setTimeout(() => {
        state.focusedWordIdx = idx + 1;
        highlightWordIndex(idx + 1);
        syncStaticLayersForCurrentFocus();
        audioEngine.playGuideNote(mode, w2.midi + effShift, Math.max(0.62, w2.dur * 1.18), 0.48, mk2, ch2);
      }, Math.round(Math.max(0.50, w1.dur * 1.1) * 1000));
    }
    showToast(`慢速精听难点两字「${ch1}${ch2}」— 注意圆口型轻挂上去`);
  }

  function updateABLoopUI() {
    const btn = $('btnUtAB');
    const badge = $('abLoopBadge');
    if (state.abStart === null) {
      btn.textContent = 'A-B 区间';
      btn.classList.remove('btn-active');
      badge.style.display = 'none';
    } else if (state.abEnd === null) {
      btn.textContent = `A:${state.abStart.toFixed(1)}s → 点设B`;
      btn.classList.add('btn-active');
      badge.style.display = 'inline-flex';
      badge.textContent = `已设起点 A (${state.abStart.toFixed(1)}s)`;
    } else {
      btn.textContent = `A-B (${state.abStart.toFixed(1)}-${state.abEnd.toFixed(1)}s)`;
      btn.classList.add('btn-active');
      badge.style.display = 'inline-flex';
      badge.textContent = `A-B 循环：${state.abStart.toFixed(1)}s – ${state.abEnd.toFixed(1)}s`;
    }
    drawTimeline();
  }

  function cycleABLoop() {
    const p = getPhrase();
    if (state.abStart === null) {
      state.abStart = Math.max(0, Math.min(p.duration - 0.5, state.playLocalTime));
      state.abEnd = null;
      showToast(`已设起点 A (${state.abStart.toFixed(1)}s)，播放或拖动到终点后再点一次设 B`);
    } else if (state.abEnd === null) {
      let b = Math.max(state.abStart + 0.5, Math.min(p.duration, state.playLocalTime));
      if (b <= state.abStart + 0.45) b = Math.min(p.duration, state.abStart + 1.8);
      state.abEnd = b;
      state.playLocalTime = state.abStart;
      showToast(`已开启 A-B 循环（${state.abStart.toFixed(1)}s – ${state.abEnd.toFixed(1)}s）`);
    } else {
      state.abStart = null;
      state.abEnd = null;
      showToast('已清除 A-B 区间循环');
    }
    updateABLoopUI();
  }

  /* ------------------------------------------------------------------------
     Vocalab 5.0: Call-and-Response ("一带一自动跟练": 听1遍 → 3拍倒计时 → 跟唱自动停出体检!)
     ------------------------------------------------------------------------ */
  function syncCallRespUI() {
    const cr = state.callResp;
    const banner = $('callRespBanner');
    const btn = $('btnCallResponse');
    if (banner) banner.classList.toggle('show', cr.active);
    if (btn) {
      btn.textContent = cr.active ? '⏹ 退出一带一' : '🔄 一带一跟练';
      btn.classList.toggle('btn-danger', cr.active);
      btn.classList.toggle('btn-green', !cr.active);
    }
    if (cr.active && $('callRespText')) {
      if (cr.stage === 'listen') {
        $('callRespText').textContent = '① 先听一遍原唱示范（对照上方 4 层发力图）→ 结束后自动倒计时轮到你唱！';
      } else if (cr.stage === 'countdown') {
        $('callRespText').textContent = '② 3 拍准备吸气！🎧 建议佩戴耳机，防止伴奏串音干扰音准判定';
      } else if (cr.stage === 'sing') {
        $('callRespText').textContent = '③ 现在轮到你唱！跟着歌词光带唱完这一句，系统将自动停止并秒出体检 + 保存录音';
      }
    }
  }

  function cancelCallAndResponse(silent = false) {
    if (!state.callResp.active) return;
    const prevK = state.callResp.prevKaraoke;
    state.callResp.active = false;
    state.callResp.stage = 'idle';
    if (getSong().hasRealAudio) {
      state.karaokeMode = prevK;
      renderRealVocalCard(false, null, 0);
    }
    syncCallRespUI();
    if (!silent) showToast('已退出一带一自动跟练');
  }

  function startCallAndResponse() {
    if (state.callResp.active) {
      stopPlayback();
      stopBiliPhraseSync();
      cancelCountdown();
      if (state.micMode === 'check') { micEngine.stopAndExportWav(); state.micMode = null; updateMicButtons(); }
      cancelCallAndResponse(false);
      return;
    }
    stopPlayback();
    stopBiliPhraseSync();
    cancelCountdown();
    hideDiagBanners();
    const song = getSong();
    state.callResp.active = true;
    state.callResp.stage = 'listen';
    state.callResp.prevKaraoke = state.karaokeMode;
    syncCallRespUI();

    if (song.hasRealAudio) {
      state.karaokeMode = false;
      state.playLocalTime = 0;
      renderRealVocalCard(false, null, 0);
      startPlayback();
      showToast('🔄 一带一启动：① 先听一遍本地真歌原唱，播完自动切伴奏并 3 拍倒计时轮到你唱！', 3400);
    } else if (song.isRealBili && (song.biliVocal || song.biliBacking)) {
      startBiliPhraseSync(true);
      showToast('🔄 一带一启动：① 先听一遍原唱（若未自动播轻点左侧视频▶），本句结束后自动进入 3 拍跟唱体检！', 3600);
    } else {
      state.playLocalTime = 0;
      startPlayback();
      showToast('🔄 一带一启动：① 先听一遍旋律与 4 层发力图，播完自动倒计时轮到你唱！', 3000);
    }
  }

  /* ------------------------------------------------------------------------
     3-Beat Preparation Countdown + Auto-Stop Mic Check + Live Pitch Ribbon!
     ------------------------------------------------------------------------ */
  function cancelCountdown() {
    state.countdownActive = false;
    if (state.countdownTimer) { clearInterval(state.countdownTimer); state.countdownTimer = null; }
    $('countdownOverlay').classList.remove('show');
  }

  async function startMicCheckWithCountdown(fromCallResp = false) {
    if (!fromCallResp && state.micMode === 'check') {
      await toggleMicSession('check');
      return;
    }
    if (!fromCallResp && state.countdownActive) {
      cancelCountdown();
      return;
    }
    // Acquire mic permission BEFORE countdown so user never gets interrupted mid-count!
    try {
      await micEngine.start();
    } catch (err) {
      if (fromCallResp) cancelCallAndResponse(true);
      showToast(err && err.message ? err.message : '无法开启麦克风，请检查浏览器权限');
      return;
    }

    stopPlayback();
    stopBiliPhraseSync();
    const song = getSong();
    if (fromCallResp && song.hasRealAudio) {
      state.karaokeMode = true;
      renderRealVocalCard(false, null, 0);
    }
    if (fromCallResp) {
      state.callResp.stage = 'countdown';
      syncCallRespUI();
    }

    state.pitchTrail = [];
    drawPitchRibbon();
    const p = getPhrase();
    const firstWord = p.words[0];
    const firstChar = !firstWord ? '第一字'
      : (state.bridgeStep === 1 ? '呜'
        : (state.bridgeStep === 2 ? Data.getStepVowel(firstWord.ch, firstWord.mark) : firstWord.ch));
    let count = 3;
    state.countdownActive = true;
    $('countdownOverlay').classList.add('show');
    $('countdownNum').textContent = String(count);
    $('countdownSub').textContent = `准备 ${count} · 🎧 戴耳机更准，听完三声唱「${firstChar}」`;
    audioEngine.playClick(true);

    const beatMs = Math.round(60000 / Math.max(60, Math.min(115, song.bpm || 78)));
    state.countdownTimer = setInterval(() => {
      count -= 1;
      if (count > 0) {
        $('countdownNum').textContent = String(count);
        $('countdownSub').textContent = `准备 ${count} · 腰侧轻轻吸气，准备唱「${firstChar}」`;
        audioEngine.playClick(false);
      } else {
        cancelCountdown();
        state.micMode = 'check';
        state.micCheckElapsed = 0;
        state.playLocalTime = state.abStart !== null ? state.abStart : 0;
        if (state.callResp.active) {
          state.callResp.stage = 'sing';
          syncCallRespUI();
        }
        hideDiagBanners();
        updateMicButtons();
        startPlayback();
        showToast('开唱！唱完本句将自动停止并秒出体检报告（绿色轨=音准很棒）');
      }
    }, beatMs);
  }

  function drawPitchRibbon() {
    const canvas = $('pitchRibbonCanvas');
    const stage = $('contourStage');
    if (!canvas || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.floor(rect.width);
    const H = Math.floor(rect.height);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!state.pitchTrail.length) return;

    const p = getPhrase();
    const effShift = getEffectiveShift();
    const mids = p.words.map(w => w.midi + effShift);
    const minM = Math.min(...mids) - 2.5;
    const maxM = Math.max(...mids) + 2.5;
    const span = Math.max(6, maxM - minM);

    const padX = 16;
    const plotTop = 18;
    const plotH = Math.max(40, H - 56);

    for (let i = 1; i < state.pitchTrail.length; i++) {
      const a = state.pitchTrail[i - 1];
      const b = state.pitchTrail[i];
      if (b.xFrac < a.xFrac || b.xFrac - a.xFrac > 0.14) continue;
      const x0 = padX + a.xFrac * (W - padX * 2);
      const x1 = padX + b.xFrac * (W - padX * 2);
      const y0 = plotTop + (1 - Math.max(0, Math.min(1, (a.midi - minM) / span))) * plotH;
      const y1 = plotTop + (1 - Math.max(0, Math.min(1, (b.midi - minM) / span))) * plotH;

      ctx.strokeStyle = b.status === 'strain' ? '#ef4444' : (b.status === 'warn' ? '#f59e0b' : '#10b981');
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Glowing live cursor head
    const last = state.pitchTrail[state.pitchTrail.length - 1];
    const lx = padX + last.xFrac * (W - padX * 2);
    const ly = plotTop + (1 - Math.max(0, Math.min(1, (last.midi - minM) / span))) * plotH;
    ctx.beginPath();
    ctx.arc(lx, ly, 5, 0, Math.PI * 2);
    ctx.fillStyle = last.status === 'strain' ? '#ef4444' : (last.status === 'warn' ? '#f59e0b' : '#10b981');
    ctx.fill();
  }

  /* ------------------------------------------------------------------------
     Mic Check, Before/After Recorder & Diagnosis
     ------------------------------------------------------------------------ */
  function hideDiagBanners() {
    $('teachDiagnosis').classList.remove('show', 'pass');
    $('studioDiagnosis').classList.remove('show', 'pass');
  }

  function showDiagnosis(diag) {
    state.lastDiagnosis = diag;
    const isPass = !!diag.pass;
    ['teach', 'studio'].forEach(prefix => {
      const box = $(`${prefix}Diagnosis`);
      box.classList.toggle('pass', isPass);
      box.classList.add('show');
      $(`${prefix}DiagText`).textContent = diag.headline;
      const btn = $(`btn${prefix === 'teach' ? 'Teach' : 'Studio'}DiagDrill`);
      if (diag.drillId) { btn.style.display = 'inline-flex'; btn.dataset.drill = diag.drillId; }
      else btn.style.display = 'none';
    });
    const nextBtn = $('btnTeachNextStage');
    if (nextBtn) {
      if (diag.nextStageId) {
        const nextSt = Data.getStageById(diag.nextStageId);
        nextBtn.style.display = 'inline-flex';
        nextBtn.textContent = `进入 ${nextSt.num} ${nextSt.short} →`;
        nextBtn.dataset.nextStage = String(diag.nextStageId);
      } else {
        nextBtn.style.display = 'none';
      }
    }
    const proEl = $('teachDiagPro');
    if (proEl) proEl.textContent = diag.proDetail || '';
  }

  async function toggleMicSession(mode) {
    cancelCountdown();
    if (state.micMode === mode) {
      const result = micEngine.stopAndExportWav();
      const finishedMode = state.micMode;
      state.micMode = null;
      state.micCheckElapsed = 0;
      if (finishedMode === 'check') stopPlayback();
      const wasCallResp = state.callResp.active;
      if (wasCallResp) cancelCallAndResponse(true);
      updateMicButtons();

      const song = getSong();
      const p = getPhrase();

      if (finishedMode === 'before' && result.wavBlob) {
        state.beforeBlob = result.wavBlob;
        updateCompareUI();
        showToast(`已录好「练前」版本（${result.durationSec.toFixed(1)}s），现在练一下再录「练后」！`);
      } else if (finishedMode === 'after' && result.wavBlob) {
        state.afterBlob = result.wavBlob;
        updateCompareUI();
        showToast(`已录好「练后」版本（${result.durationSec.toFixed(1)}s），点对比播放听听变化！`);
        addHistory({ type: '对比录制', songId: song.id, songTitle: song.title, phraseIdx: state.phraseIdx, phraseTitle: p.title, note: '完成练前/练后真实干声录制对比' });
      } else if (finishedMode === 'check') {
        const effShift = getEffectiveShift();
        const targetMidis = p.words.map(w => w.midi + effShift);
        const baseDiag = micEngine.diagnoseSession(result.frames, targetMidis);
        const isBacking = (song.isRealBili && state.biliTrackMode === 'backing') || (song.hasRealAudio && state.karaokeMode);
        const stageEval = micEngine.evaluateStageAttempt
          ? micEngine.evaluateStageAttempt(state.currentStage, result.frames, targetMidis, baseDiag, { isBacking })
          : { passed: !!baseDiag.pass, headline: baseDiag.headline, proDetail: baseDiag.proDetail, drillId: baseDiag.drillId };

        const diag = {
          pass: !!stageEval.passed,
          headline: stageEval.headline,
          proDetail: stageEval.proDetail,
          drillId: stageEval.drillId,
          nextStageId: stageEval.passed && state.currentStage < 5 ? state.currentStage + 1 : null
        };

        if (result.wavBlob) {
          if (!state.beforeBlob) state.beforeBlob = result.wavBlob;
          else state.afterBlob = result.wavBlob;
          updateCompareUI();
        }
        if (stageEval.passed) {
          markStageCleared(state.currentStage, true);
        }
        showDiagnosis(diag);
        addHistory({
          type: stageEval.passed ? `第 ${state.currentStage} 关通过` : (wasCallResp ? '一带一跟练' : '跟唱体检'),
          songId: song.id,
          songTitle: song.title,
          phraseIdx: state.phraseIdx,
          phraseTitle: `${getStage().short} · ${p.title}`,
          note: diag.headline
        });
        showToast(stageEval.passed
          ? `🎉 第 ${state.currentStage} 关通过！干声已存至底部回听区${diag.nextStageId ? `，可点「进入第 ${diag.nextStageId} 关」进阶！` : '，5 关全部通关！'}`
          : (wasCallResp
            ? '一带一完成！体检建议已生成，点底部「▶ 练前/练后」回听自己的声音'
            : '✓ 体检已生成，干声录音已自动保存至底部回听区'), 3600);
      } else if (finishedMode === 'calib') {
        if (result.frames.length >= 4) {
          const avgMidi = result.frames.reduce((a, f) => a + f.midi, 0) / result.frames.length;
          let bestIdx = avgMidi < 50 ? 0 : (avgMidi < 55 ? 1 : (avgMidi < 60 ? 2 : (avgMidi < 64 ? 3 : 4)));
          const preset = Data.VOICE_PRESETS[bestIdx];
          state.voicePresetIdx = bestIdx;
          state.transposeShift = preset.shift;
          savePersisted();
          updateVoiceUI();
          renderVoicePresets();
          renderAllSongViews();
          $('calibLiveReadout').textContent = `实测中音中心 ${Data.midiToName(avgMidi)} → 已自动匹配「${preset.label}」`;
          showToast(`音域校准完成：已匹配 ${preset.label}`);
        } else {
          $('calibLiveReadout').textContent = '未检测到清晰人声，请靠近麦克风再试一次。';
        }
      }
      return;
    }

    if (state.micMode) { micEngine.stopAndExportWav(); state.micMode = null; }

    try {
      await micEngine.start();
      state.micMode = mode;
      hideDiagBanners();
      updateMicButtons();
      if (mode === 'before') showToast('正在录制「练前」原声… 唱完点击停止');
      else if (mode === 'after') showToast('正在录制「练后」原声… 唱完点击停止');
      else if (mode === 'drill') showToast('已开麦！跟着声音过山车轨道滑上去试试');
      else if (mode === 'calib') $('calibLiveReadout').textContent = '正在采集… 请用最自然的音量哼「啊——」2 秒，然后点击停止';
    } catch (err) {
      showToast(err && err.message ? err.message : '无法开启麦克风，请检查浏览器权限');
    }
  }

  function updateMicButtons() {
    const isCheck = state.micMode === 'check';
    if ($('btnTeachMic')) {
      $('btnTeachMic').classList.toggle('active-rec', isCheck);
      $('btnTeachMic').textContent = isCheck ? '⏹ 停并出体检' : '🎙 跟唱体检';
    }
    if ($('btnStudioMic')) {
      $('btnStudioMic').classList.toggle('active-rec', isCheck);
      $('btnStudioMic').textContent = isCheck ? '⏹ 停' : '🎙 体检';
    }
    if ($('btnMobMic')) {
      $('btnMobMic').classList.toggle('active-rec', isCheck);
      $('btnMobMic').textContent = isCheck ? '⏹ 停' : '🎙 跟唱';
    }
    if ($('btnDrillLiveMic')) {
      $('btnDrillLiveMic').classList.toggle('active-rec', state.micMode === 'drill');
      $('btnDrillLiveMic').textContent = state.micMode === 'drill' ? '⏹ 停轨' : '🎙 开麦画轨';
    }
    if ($('btnCalibMic')) {
      $('btnCalibMic').textContent = state.micMode === 'calib' ? '⏹ 停止并计算' : '开始实测';
    }
  }

  function updateCompareUI() {
    const hasB = !!state.beforeBlob;
    const hasA = !!state.afterBlob;
    if ($('btnPlayBefore')) $('btnPlayBefore').disabled = !hasB;
    if ($('btnPlayAfter')) $('btnPlayAfter').disabled = !hasA;
    if ($('btnToggleToolsDrawer')) {
      $('btnToggleToolsDrawer').title = (hasB || hasA)
        ? '已存练前/练后干声对比，点开回放对比或导入本地歌'
        : '练前练后干声对比 / 导入录屏与 MP3 / 4 层全景';
      $('btnToggleToolsDrawer').classList.toggle('btn-green', hasB || hasA);
    }
    const badge = $('compareStatusBadge');
    if (!badge) return;
    if (hasB && hasA) { badge.textContent = '练前 / 练后就绪'; badge.className = 'badge badge-green'; }
    else if (hasB) { badge.textContent = '已存练前，再唱自动存练后'; badge.className = 'badge badge-cyan'; }
    else if (hasA) { badge.textContent = '已存练后'; badge.className = 'badge badge-cyan'; }
    else { badge.textContent = '跟唱自动保存'; badge.className = 'badge'; }
  }

  /* ------------------------------------------------------------------------
     Waveform + Smooth Curves Timeline Canvas (With A-B Loop Region!)
     ------------------------------------------------------------------------ */
  function drawTimeline() {
    const canvas = $('timelineCanvas');
    const wrap = $('timelineWrap');
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 30) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.floor(rect.width);
    const H = Math.floor(rect.height);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const song = getSong();
    const p = getPhrase();
    const isPhrase = state.timelineScope === 'phrase';
    const isLight = state.theme === 'light';
    const totalDur = isPhrase ? p.duration : song.totalDuration;
    const curT = isPhrase ? state.playLocalTime : (p.startSec + state.playLocalTime);

    $('timelineScopeBadge').textContent = isPhrase ? `当前句（第 ${String(p.index).padStart(2, '0')} 句 · 局部放大）` : `整首全景（${song.phrases.length} 句）`;
    $('timelineTimeLabel').textContent = `${curT.toFixed(1)}s / ${totalDur.toFixed(1)}s`;

    // 1. Subtle symmetric audio waveform bars behind the curves!
    const nBars = 120;
    const bw = W / nBars;
    const midY = H * 0.58;
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.13)';
    for (let i = 0; i < nBars; i++) {
      let amp = 0.25;
      if (!isPhrase && song.waveformBins && song.waveformBins.length) {
        const bi = Math.floor((i / nBars) * song.waveformBins.length);
        amp = song.waveformBins[bi];
      } else {
        const frac = i / nBars;
        amp = 0.22 + 0.52 * Math.abs(Math.sin(frac * Math.PI * (isPhrase ? p.words.length : 18) + 0.4)) * (0.65 + 0.35 * Math.sin(frac * Math.PI));
      }
      const bh = amp * (H * 0.56);
      ctx.fillRect(i * bw + 1, midY - bh * 0.5, Math.max(1.5, bw - 2), bh);
    }

    // 2. A-B Loop Highlight Region (in Phrase scope)
    if (isPhrase && state.abStart !== null) {
      const ax = (state.abStart / totalDur) * W;
      const bx = state.abEnd !== null ? (state.abEnd / totalDur) * W : ax + 4;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.fillRect(ax, 0, Math.max(4, bx - ax), H);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax, 0); ctx.lineTo(ax, H);
      if (state.abEnd !== null) { ctx.moveTo(bx, 0); ctx.lineTo(bx, H); }
      ctx.stroke();
    }

    // 3. Syllable Headers (Phrase) or Phrase Dividers (Full)
    if (isPhrase) {
      p.words.forEach(w => {
        const x0 = (w.start / totalDur) * W;
        const x1 = (w.end / totalDur) * W;
        const active = state.playLocalTime >= w.start && state.playLocalTime <= w.end;
        if (active) {
          ctx.fillStyle = isLight ? 'rgba(2,132,199,0.13)' : 'rgba(34,211,238,0.13)';
          ctx.fillRect(x0 + 1, 2, Math.max(4, x1 - x0 - 2), H - 4);
        }
        ctx.fillStyle = active ? (isLight ? '#0284c7' : '#22d3ee') : (isLight ? '#334155' : '#cbd5e1');
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${w.mark ? w.mark + ' ' : ''}${w.ch}`, (x0 + x1) * 0.5, 16);
      });
    } else {
      song.phrases.forEach((ph, idx) => {
        const x0 = (ph.startSec / totalDur) * W;
        const x1 = (ph.endSec / totalDur) * W;
        if (idx === state.phraseIdx) {
          ctx.fillStyle = isLight ? 'rgba(2,132,199,0.12)' : 'rgba(34,211,238,0.12)';
          ctx.fillRect(x0, 0, Math.max(4, x1 - x0), H);
        }
        ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.10)' : 'rgba(148,163,184,0.14)';
        ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, H); ctx.stroke();
        if (x1 - x0 > 24) {
          ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
          ctx.font = '600 10px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(String(ph.index).padStart(2, '0'), x0 + 3, 13);
        }
      });
    }

    const plotTop = 24;
    const plotH = H - plotTop - 8;

    const effShift = getEffectiveShift();

    if (state.timelineMode === 'pitch') {
      const allWords = isPhrase
        ? p.words.map(w => ({ ...w, gStart: w.start, gEnd: w.end }))
        : song.phrases.flatMap(ph => ph.words.map(w => ({ ...w, gStart: ph.startSec + w.start, gEnd: ph.startSec + w.end })));
      const mids = allWords.map(w => w.midi + effShift);
      const lo = Math.min(...mids) - 2;
      const hi = Math.max(...mids) + 2;
      allWords.forEach(w => {
        const adj = w.midi + effShift;
        const x0 = (w.gStart / totalDur) * W;
        const x1 = (w.gEnd / totalDur) * W;
        const y = plotTop + (1 - (adj - lo) / Math.max(4, hi - lo)) * plotH;
        ctx.fillStyle = adj >= 67 ? '#f59e0b' : '#22d3ee';
        ctx.beginPath(); ctx.roundRect(x0 + 2, y - 5, Math.max(4, x1 - x0 - 4), 10, 5); ctx.fill();
      });
    } else {
      const samples = 110;
      const curves = [
        { key: 'diaphragmHold', color: '#10b981', width: 2.3 },
        { key: 'ct', color: '#22d3ee', width: 2.3 },
        { key: 'softPalate', color: '#a78bfa', width: 2.0 }
      ];
      const sampledStates = [];
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * totalDur;
        let ph = p, lt = t;
        if (!isPhrase) {
          ph = song.phrases.find(x => t >= x.startSec && t <= x.endSec + 0.35) || song.phrases[song.phrases.length - 1];
          lt = Math.max(0, Math.min(ph.duration, t - ph.startSec));
        }
        sampledStates.push(Data.sampleAnatomyState(ph, lt, effShift, null));
      }
      curves.forEach(c => {
        ctx.save();
        ctx.strokeStyle = c.color;
        ctx.lineWidth = c.width;
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const x = (i / samples) * W;
          const v = sampledStates[i][c.key] || 0;
          const y = plotTop + (1 - Math.max(0, Math.min(1, v))) * plotH;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    // Playhead needle with glowing diamond cap
    const px = Math.max(2, Math.min(W - 2, (curT / Math.max(0.1, totalDur)) * W));
    ctx.strokeStyle = isLight ? '#0f172a' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath(); ctx.arc(px, 6, 4, 0, Math.PI * 2); ctx.fill();
  }

  function scrubTimelineFromPointer(clientX) {
    const wrap = $('timelineWrap');
    const rect = wrap.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const song = getSong();
    if (state.timelineScope === 'phrase') {
      state.playLocalTime = frac * getPhrase().duration;
    } else {
      const tGlobal = frac * song.totalDuration;
      const foundIdx = song.phrases.findIndex(ph => tGlobal <= ph.endSec + 0.35);
      const targetIdx = foundIdx >= 0 ? foundIdx : song.phrases.length - 1;
      if (targetIdx !== state.phraseIdx) { state.phraseIdx = targetIdx; renderAllSongViews(false); }
      const p = getPhrase();
      state.playLocalTime = Math.max(0, Math.min(p.duration, tGlobal - p.startSec));
    }
    const p = getPhrase();
    if (p) {
      const effShift = getEffectiveShift();
      const aState = Data.sampleAnatomyState(p, state.playLocalTime, effShift, null);
      let activeIdx = -1;
      for (let i = 0; i < p.words.length; i++) {
        if (state.playLocalTime >= p.words[i].start && state.playLocalTime <= p.words[i].end) { activeIdx = i; break; }
      }
      state.focusedWordIdx = activeIdx >= 0 ? activeIdx : null;
      highlightWordIndex(activeIdx);
      const wCh = activeIdx >= 0 ? `「${p.words[activeIdx].ch}」` : '';
      updateAnatomyLayers(aState, `时间点 ${state.playLocalTime.toFixed(1)}s ${wCh}`, activeIdx >= 0, p.cameraView);
    }
    drawTimeline();
  }

  /* ------------------------------------------------------------------------
     TAB 3: Drill Interactive Sound Rollercoaster Track + Countdown
     ------------------------------------------------------------------------ */
  function drawDrillRollercoaster(live, nowSec) {
    if (state.activeTab !== 'drills' || state.drillSubView !== 'drills') return;
    const canvas = $('drillRollerCanvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 40) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.floor(rect.width);
    const H = Math.floor(rect.height);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const drill = getDrill();
    const isLight = state.theme === 'light';
    const targetYAt = (u) => {
      if (drill.audioPattern === 'siren') return H * (0.78 - 0.56 * Math.sin(u * Math.PI));
      if (drill.audioPattern === 'yawn') return H * (0.24 + 0.54 * u);
      if (drill.audioPattern === 'hiss') return H * (0.48 - 0.05 * Math.sin(u * Math.PI * 2));
      if (drill.audioPattern === 'hum') return H * (0.62 - 0.28 * Math.sin(u * Math.PI * 2));
      return H * (0.70 - 0.35 * u);
    };

    // Draw target rollercoaster track
    ctx.strokeStyle = isLight ? 'rgba(2,132,199,0.28)' : 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const x = 14 + u * (W - 28);
      const y = targetYAt(u);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Animated guide orb along curve
    const cycleSec = state.drillSlow ? 5.2 : 3.4;
    const uOrb = (nowSec % cycleSec) / cycleSec;
    const ox = 14 + uOrb * (W - 28);
    const oy = targetYAt(uOrb);
    ctx.beginPath();
    ctx.arc(ox, oy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fill();

    // Live user voice tracking orb when mic is active!
    if (micEngine.active && (live.voiced || live.amp > 0.06)) {
      const normY = drill.audioPattern === 'hiss'
        ? Math.max(0.15, Math.min(0.85, 0.82 - live.amp * 0.6))
        : Math.max(0.12, Math.min(0.88, 1 - (live.midi - 52) / 22));
      const uy = normY * H;
      const onTrack = Math.abs(uy - oy) < 20;
      ctx.beginPath();
      ctx.arc(ox, uy, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = onTrack ? '#10b981' : '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  /* ------------------------------------------------------------------------
     6s Wrong-vs-Right Contrast Lab Controller (Static Dual Medical Plates!)
     ------------------------------------------------------------------------ */
  function syncContrastUI() {
    const drill = getDrill();
    const c = state.contrast;
    const info = drill.contrast;
    if (!info) return;

    $('contrastWrongText').textContent = info.wrongCue;
    $('contrastRightText').textContent = info.rightCue;

    const pct = Math.max(0, Math.min(100, (c.elapsed / 5.0) * 100));
    $('contrastProgressFill').style.width = `${c.phase === 'done' ? 100 : pct.toFixed(1)}%`;

    const wrongOn = c.running && c.phase === 'wrong';
    const rightOn = c.running && c.phase === 'right';
    $('contrastWrongBox').classList.toggle('active-phase', wrongOn);
    $('contrastRightBox').classList.toggle('active-phase', rightOn);
    if ($('drillPlateWrong')) $('drillPlateWrong').classList.toggle('active-phase', wrongOn);
    if ($('drillPlateRight')) $('drillPlateRight').classList.toggle('active-phase', rightOn);

    const badge = $('contrastPhaseBadge');
    if (wrongOn) {
      badge.textContent = `🔴 故意做错中 · ${c.elapsed.toFixed(1)}s / 5.0s`;
      badge.className = 'badge badge-red';
    } else if (c.running && c.phase === 'rest') {
      badge.textContent = `⏸ 停 1 秒松肩呼气 · ${c.elapsed.toFixed(1)}s / 5.0s`;
      badge.className = 'badge badge-amber';
    } else if (rightOn) {
      badge.textContent = `🟢 反射做对中 · ${c.elapsed.toFixed(1)}s / 5.0s`;
      badge.className = 'badge badge-green';
    } else if (c.phase === 'done' && c.result) {
      badge.textContent = c.result.isMic ? '✓ 实测反差完成' : '✓ 错对演示完成';
      badge.className = 'badge badge-green';
    } else {
      badge.textContent = '待体验 · 0.0s / 5.0s';
      badge.className = 'badge badge-cyan';
    }

    const demoBtn = $('btnContrastDemo');
    const micBtn = $('btnContrastMic');
    demoBtn.textContent = (c.running && c.mode === 'demo') ? '⏹ 停止演示' : '🔊 演示错对反差 (6秒)';
    micBtn.textContent = (c.running && c.mode === 'mic') ? '⏹ 停止实测' : '🎙 开麦实测 6 秒反差';
    micBtn.classList.toggle('active-rec', c.running && c.mode === 'mic');

    const resBox = $('contrastResultBox');
    if (c.phase === 'done' && c.result) {
      const r = c.result;
      resBox.classList.add('show');
      $('cbarWrongStrain').style.width = `${r.wrongStrain}%`;
      $('cbarWrongStrainVal').textContent = `${r.wrongStrain}%`;
      $('cbarRightStrain').style.width = `${r.rightStrain}%`;
      $('cbarRightStrainVal').textContent = `${r.rightStrain}%`;
      $('cbarWrongStab').style.width = `${r.wrongStab}%`;
      $('cbarWrongStabVal').textContent = `${r.wrongStab}%`;
      $('cbarRightStab').style.width = `${r.rightStab}%`;
      $('cbarRightStabVal').textContent = `${r.rightStab}%`;
      $('contrastTakeaway').textContent = `💡 顿悟总结：${info.takeaway}`;
    } else {
      resBox.classList.remove('show');
    }
  }

  function stopContrastLab(clearResult = true) {
    const c = state.contrast;
    if (c.running) {
      c.running = false;
      audioEngine.stopAll();
      if (state.micMode === 'contrast') {
        micEngine.stopAndExportWav();
        state.micMode = null;
        updateMicButtons();
      }
    }
    if (clearResult) {
      c.phase = 'idle';
      c.elapsed = 0;
      c.result = null;
    } else if (c.phase !== 'done') {
      c.phase = 'idle';
      c.elapsed = 0;
    }
    c.wrongFrames = [];
    c.rightFrames = [];
    c.startedAudioWrong = false;
    c.startedAudioRight = false;
    syncContrastUI();
  }

  async function startContrastLab(mode = 'demo') {
    const c = state.contrast;
    if (c.running && c.mode === mode) {
      stopContrastLab(true);
      showToast('已停止错对反差实验');
      return;
    }
    stopPlayback();
    stopDrillTimer();
    stopContrastLab(true);

    if (mode === 'mic') {
      try {
        await micEngine.start();
        state.micMode = 'contrast';
        updateMicButtons();
      } catch (_) {
        showToast('未能开启麦克风，已为你切换为「错对声音与静态图演示」模式！', 3200);
        mode = 'demo';
      }
    }

    c.running = true;
    c.mode = mode;
    c.phase = 'wrong';
    c.elapsed = 0;
    c.wrongFrames = [];
    c.rightFrames = [];
    c.result = null;
    c.startedAudioWrong = false;
    c.startedAudioRight = false;
    syncContrastUI();

    showToast(mode === 'mic'
      ? '开始！前 2 秒先按红色框故意做错 → 停 1 秒松肩 → 后 2 秒按绿色框反射做对！'
      : '请对照左侧静态错对双图：先听红色紧绷 2 秒 → 停 1 秒松肩 → 再听绿色松弛 2 秒！', 3800);
  }

  function finishContrastLab() {
    const c = state.contrast;
    const drill = getDrill();
    const wp = (drill.contrast && drill.contrast.wrongPose) || {};
    const rp = drill.pose || {};
    const wasMic = c.mode === 'mic';

    c.running = false;
    audioEngine.stopAll();
    if (state.micMode === 'contrast') {
      micEngine.stopAndExportWav();
      state.micMode = null;
      updateMicButtons();
    }

    let wrongStrain = Math.round(Math.max(wp.neckTension || 0, wp.larynxHeight || 0, wp.shoulderLift || 0, 0.78) * 100);
    let rightStrain = Math.round(Math.max(rp.neckTension || 0.04, rp.shoulderLift || 0.04, 0.14) * 100);
    let wrongStab = Math.round(Math.min(0.45, Math.max(0.24, (wp.diaphragmHold || 0.30))) * 100);
    let rightStab = Math.round(Math.min(0.94, Math.max(0.84, (rp.diaphragmHold || 0.86))) * 100);
    let usedRealMic = false;

    if (wasMic && c.wrongFrames.length >= 2 && c.rightFrames.length >= 2) {
      usedRealMic = true;
      const avg = (arr, fn) => arr.reduce((a, x) => a + fn(x), 0) / arr.length;
      const wStr = avg(c.wrongFrames, f => Math.min(1, Math.max(0, (f.larynxHeight || 0) * 0.7 + (f.neckTension || 0) * 0.5 + Math.max(0, (f.closure || 0.5) - 0.55) * 0.8)));
      const rStr = avg(c.rightFrames, f => Math.min(1, Math.max(0, (f.larynxHeight || 0) * 0.7 + (f.neckTension || 0) * 0.5 + Math.max(0, (f.closure || 0.5) - 0.55) * 0.8)));
      const wSt = avg(c.wrongFrames, f => Math.min(1, Math.max(0.18, (f.diaphragmHold || 0.45) * 0.65 + Math.min(1, (f.cpp || 8) / 20) * 0.35)));
      const rSt = avg(c.rightFrames, f => Math.min(1, Math.max(0.25, (f.diaphragmHold || 0.72) * 0.65 + Math.min(1, (f.cpp || 12) / 20) * 0.35)));
      wrongStrain = Math.max(22, Math.min(96, Math.round(wStr * 100)));
      rightStrain = Math.max(10, Math.min(92, Math.round(rStr * 100)));
      wrongStab = Math.max(18, Math.min(92, Math.round(wSt * 100)));
      rightStab = Math.max(24, Math.min(96, Math.round(rSt * 100)));
    }

    c.phase = 'done';
    c.elapsed = 5.0;
    c.result = { wrongStrain, rightStrain, wrongStab, rightStab, isMic: usedRealMic };
    syncContrastUI();

    addHistory({
      type: '6秒错对实验',
      songId: state.songId,
      songTitle: getSong().title,
      phraseIdx: state.phraseIdx,
      phraseTitle: drill.pill,
      note: `${usedRealMic ? '开麦实测' : '错对演示'}反差完成：紧绷度 ${wrongStrain}% → ${rightStrain}%`
    });
    showToast(`✓ 反差完成！记住刚才绿色的松弛体感，勾选左侧自检并回原句验证！`, 3400);
  }

  function stepContrastLab(dt, live) {
    const c = state.contrast;
    if (!c.running) return;
    c.elapsed += dt;
    if (c.elapsed < 2.0) {
      c.phase = 'wrong';
      if (c.mode === 'demo' && !c.startedAudioWrong) {
        c.startedAudioWrong = true;
        audioEngine.playDemoCompare('before', false);
      }
      if (c.mode === 'mic' && live && live.voiced) c.wrongFrames.push({ ...live });
    } else if (c.elapsed < 3.0) {
      if (c.phase !== 'rest') {
        c.phase = 'rest';
        audioEngine.stopAll();
        audioEngine.playClick(false);
      }
    } else if (c.elapsed < 5.0) {
      c.phase = 'right';
      if (c.mode === 'demo' && !c.startedAudioRight) {
        c.startedAudioRight = true;
        audioEngine.playDemoCompare('after', state.reverbOn);
      }
      if (c.mode === 'mic' && live && live.voiced) c.rightFrames.push({ ...live });
    } else {
      finishContrastLab();
      return;
    }
    syncContrastUI();
  }

  /* ------------------------------------------------------------------------
     8 Everyday Vocal Misconceptions Interactive Diagnostic Atlas Renderer
     ------------------------------------------------------------------------ */
  function renderAtlasView() {
    const items = Data.MISCONCEPTIONS_8 || [];
    const listEl = $('atlasList');
    const detailEl = $('atlasDetail');
    if (!listEl || !detailEl || !items.length) return;

    const active = items.find(m => m.id === state.atlasSelectedId) || items[0];
    state.atlasSelectedId = active.id;

    listEl.innerHTML = '';
    items.forEach(m => {
      const btn = document.createElement('button');
      btn.className = `atlas-item${m.id === active.id ? ' active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', m.id === active.id ? 'true' : 'false');
      btn.innerHTML = `
        <span class="atlas-num">${m.num}</span>
        <span class="atlas-item-body">
          <span class="badge ${m.id === active.id ? 'badge-cyan' : ''}" style="align-self:flex-start;">${m.tag}</span>
          <span class="atlas-item-title">${m.title}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        state.atlasSelectedId = m.id;
        renderAtlasView();
        if (window.innerWidth <= 1080) {
          detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      listEl.appendChild(btn);
    });

    detailEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="badge badge-cyan">误区 ${active.num} · ${active.tag}</span>
        <span class="badge badge-amber">${active.commonTrap}</span>
      </div>
      <h2 style="margin:0;font-size:18px;line-height:1.35;">${active.title}</h2>

      <div class="atlas-block trap">
        <strong>❌ 为什么听了常见建议还是不会？</strong>
        ${active.whyFail}
      </div>

      <div class="atlas-block reflex">
        <strong>⚡ 10 秒日常反射唤醒（无需听懂肌肉词，身体自动做对）</strong>
        ${active.reflexCue}
      </div>

      <div class="atlas-block prop">
        <strong>✋ 0 成本物理自检法（不用猜，手摸/眼睛看/道具验证）</strong>
        ${active.physicalProp}
      </div>

      <div class="contrast-cols" style="margin-bottom:0;">
        <div class="contrast-box wrong">
          <strong>🔴 故意做错的感觉</strong>
          ${active.wrongAction}
        </div>
        <div class="contrast-box right">
          <strong>🟢 反射做对的感觉</strong>
          ${active.rightAction}
        </div>
      </div>

      <div class="atlas-block">
        <strong>🎵 怎么带回热门歌曲里唱出来？</strong>
        ${active.transferTip}
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-top:4px;">
        <button id="btnAtlasHearDemo" class="btn-sm">🔊 听错对声音对比</button>
        <button id="btnAtlasToContrast" class="btn-sm btn-primary">⚡ 去测 6 秒错对实验 →</button>
        <button id="btnAtlasToBridge" class="btn-sm btn-green">🪄 回当前句启动 3 步偷渡法 →</button>
      </div>
    `;

    $('btnAtlasHearDemo').addEventListener('click', () => {
      audioEngine.stopAll();
      showToast('先听 🔴 紧绷错误发声 → 2.6 秒后播 🟢 松弛立体共鸣！', 4600);
      audioEngine.playDemoCompare('before', false);
      setTimeout(() => audioEngine.playDemoCompare('after', state.reverbOn), 2600);
    });

    $('btnAtlasToContrast').addEventListener('click', () => {
      jumpToDrill(active.drillId, false);
      const card = $('contrastLabCard');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast(`已定位到「${getDrill().pill}」，点击「演示错对反差」或「开麦实测」体验！`, 3400);
    });

    $('btnAtlasToBridge').addEventListener('click', () => {
      switchTab('teach');
      setBridgeStep(1);
    });
  }

  function renderDrillView() {
    const drill = getDrill();
    const pillWrap = $('drillPills');
    pillWrap.innerHTML = '';
    Data.DRILLS.forEach(d => {
      const btn = document.createElement('button');
      btn.className = `btn-sm btn-pill${d.id === drill.id ? ' btn-primary' : ''}`;
      btn.textContent = d.pill;
      btn.addEventListener('click', () => {
        stopDrillTimer();
        stopContrastLab(true);
        state.drillId = d.id;
        state.drillRemaining = d.durationSec * state.drillRounds;
        state.drillStepIdx = 0;
        renderDrillView();
      });
      pillWrap.appendChild(btn);
    });

    const backBtn = $('btnBackToPhrase');
    if (state.drillReturnContext) {
      const retSong = state.songs.find(s => s.id === state.drillReturnContext.songId) || getSong();
      const retP = retSong.phrases[state.drillReturnContext.phraseIdx] || retSong.phrases[0];
      backBtn.style.display = 'inline-flex';
      backBtn.textContent = `← 回到第 ${String(retP.index).padStart(2, '0')} 句「${retP.title.slice(0, 6)}…」`;
    } else {
      backBtn.style.display = 'none';
    }

    $('drill3DTitle').textContent = `静态解剖对比 · ${drill.pill}`;
    const plate = DRILL_PLATE_MAP[drill.id] || DRILL_PLATE_MAP.larynx;
    if ($('drillWrongImg')) $('drillWrongImg').src = plate.img;
    if ($('drillRightImg')) $('drillRightImg').src = plate.img;
    if ($('drillPlateWrongCap')) $('drillPlateWrongCap').textContent = plate.wrongCap;
    if ($('drillPlateRightCap')) $('drillPlateRightCap').textContent = plate.rightCap;
    $('drillTactileText').textContent = drill.tactileCue;
    $('drillSymptomBadge').textContent = `针对：${drill.symptom}`;
    $('drillTitle').textContent = drill.title;

    // Physical Self-Checks (3 clickable tactile confirmation checkboxes)
    const checks = drill.selfChecks || [];
    if (!Array.isArray(state.drillChecks[drill.id]) || state.drillChecks[drill.id].length !== checks.length) {
      state.drillChecks[drill.id] = checks.map(() => false);
    }
    const checkArr = state.drillChecks[drill.id];
    const doneCount = checkArr.filter(Boolean).length;
    const badgeEl = $('drillCheckBadge');
    if (doneCount === checks.length && checks.length > 0) {
      badgeEl.textContent = '✓ 身体已锁定正确体感';
      badgeEl.className = 'badge badge-green';
    } else {
      badgeEl.textContent = `${doneCount} / ${checks.length} 已确认`;
      badgeEl.className = 'badge';
    }
    const checksWrap = $('drillSelfChecks');
    checksWrap.innerHTML = '';
    checks.forEach((label, idx) => {
      const item = document.createElement('button');
      const isOn = !!checkArr[idx];
      item.className = `selfcheck-item${isOn ? ' checked' : ''}`;
      item.innerHTML = `<span class="selfcheck-box">${isOn ? '✓' : ''}</span><span>${label}</span>`;
      item.addEventListener('click', () => {
        checkArr[idx] = !checkArr[idx];
        savePersisted();
        renderDrillView();
        if (checkArr.every(Boolean)) {
          showToast('✓ 太棒了！3 项体表物理自检全部锁定，快回歌曲里用 3 步偷渡法验证！', 3200);
        }
      });
      checksWrap.appendChild(item);
    });

    // 6s Contrast Lab text & state sync
    syncContrastUI();

    const stepsEl = $('drillSteps');
    stepsEl.innerHTML = '';
    drill.steps.forEach((st, idx) => {
      const cell = document.createElement('div');
      cell.className = `step-cell${idx === state.drillStepIdx ? ' active' : ''}`;
      cell.innerHTML = `<span>${st.num}</span>${st.name}`;
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', () => { state.drillStepIdx = idx; renderDrillView(); });
      stepsEl.appendChild(cell);
    });

    const curStep = drill.steps[state.drillStepIdx] || drill.steps[0];
    $('drillStepDetail').innerHTML = `<strong>步骤 ${curStep.num} · ${curStep.name}：</strong>${curStep.desc}`;

    const totalSec = Math.max(0, Math.ceil(state.drillRemaining));
    const mm = Math.floor(totalSec / 60);
    const ss = totalSec % 60;
    $('drillTimerReadout').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    $('btnDrillStart').textContent = state.drillRunning ? '⏸ 暂停跟练' : '▶ 开始引导跟练';
    $('btnDrillSlow').classList.toggle('btn-active', state.drillSlow);

    const sciBox = $('drillScienceBox');
    const showSci = state.drillShowScience || state.experienceMode === 'pro';
    sciBox.style.display = showSci ? 'block' : 'none';
    sciBox.textContent = drill.science;
    $('btnDrillScience').textContent = showSci ? '切回简明' : '看科学原理';
  }

  function stopDrillTimer() {
    state.drillRunning = false;
    if (state.drillInterval) { clearInterval(state.drillInterval); state.drillInterval = null; }
    audioEngine.stopAll();
  }

  function toggleDrillTimer() {
    const drill = getDrill();
    if (state.drillRunning) { stopDrillTimer(); renderDrillView(); return; }
    stopContrastLab(false);
    const totalGoal = drill.durationSec * state.drillRounds;
    if (state.drillRemaining <= 0) state.drillRemaining = totalGoal;
    state.drillRunning = true;
    audioEngine.playDrillCue(drill.audioPattern, state.drillSlow);

    const tickMs = state.drillSlow ? 1500 : 1000;
    state.drillInterval = setInterval(() => {
      state.drillRemaining -= 1;
      const elapsed = totalGoal - state.drillRemaining;
      const stepIdx = Math.min(drill.steps.length - 1, Math.floor(((elapsed % drill.durationSec) / drill.durationSec) * drill.steps.length));
      if (stepIdx !== state.drillStepIdx) {
        state.drillStepIdx = stepIdx;
        if (stepIdx === 2) audioEngine.playDrillCue(drill.audioPattern, state.drillSlow);
      }
      if (state.drillRemaining <= 0) {
        stopDrillTimer();
        state.drillsDone += 1;
        addHistory({ type: '专项完成', songId: state.songId, songTitle: getSong().title, phraseIdx: state.phraseIdx, phraseTitle: drill.title, note: `完成了「${drill.pill}」引导练习` });
        showToast(`太棒了！已完成「${drill.pill}」，回原句试试是不是更轻松！`);
      }
      renderDrillView();
    }, tickMs);
    renderDrillView();
  }

  function returnFromDrill() {
    stopDrillTimer();
    stopContrastLab(false);
    const ctx = state.drillReturnContext;
    if (ctx) {
      state.songId = ctx.songId;
      state.phraseIdx = ctx.phraseIdx;
      renderAllSongViews();
      switchTab(ctx.tab || 'teach');
    } else switchTab('teach');
    showToast('已回到原句！立刻再试唱一遍对比手感');
  }

  /* ------------------------------------------------------------------------
     Pro FFT Spectrum
     ------------------------------------------------------------------------ */
  function drawProSpectrum(live, nowSec) {
    if (state.experienceMode !== 'pro' || state.activeTab !== 'studio') return;
    const canvas = $('fftCanvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 40) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.floor(rect.width);
    const H = Math.floor(rect.height);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const isLive = micEngine.active && micEngine.analyser;
    const bars = 48;
    const bw = W / bars;
    for (let i = 0; i < bars; i++) {
      let norm = 0.08;
      if (isLive) {
        const bin = Math.min(micEngine.freqBuf.length - 1, Math.floor((i / bars) * 260));
        norm = Math.max(0.05, Math.min(1, (micEngine.freqBuf[bin] + 95) / 65));
      } else if (state.playing) {
        norm = Math.max(0.06, Math.min(0.95, 0.2 + 0.5 * Math.abs(Math.sin(i * 0.42 + nowSec * 4.5)) * Math.exp(-i / 28)));
      }
      const bh = norm * (H - 8);
      ctx.fillStyle = i >= 24 && i <= 38 ? '#22d3ee' : '#10b981';
      ctx.fillRect(i * bw + 1, H - bh - 3, Math.max(2, bw - 2), bh);
    }

    $('dspPitchBadge').textContent = live.voiced ? `F0: ${live.f0.toFixed(0)} Hz (${Data.midiToName(live.midi)})` : 'F0: 待发声';
    $('mH1H2').textContent = live.voiced ? `${live.h1h2.toFixed(1)} dB` : '-- dB';
    $('mCPP').textContent = live.voiced ? `${live.cpp.toFixed(1)} dB` : '-- dB';
    $('mDF34').textContent = live.voiced ? `${live.df34 >= 0 ? '+' : ''}${Math.round(live.df34)} Hz` : '-- Hz';
    $('mTwang').textContent = live.voiced ? `${Math.round(live.twang * 100)} %` : '-- %';
  }

  /* ------------------------------------------------------------------------
     TAB 4: Real-Human Hit-Song Catalog, Local MP3 Pitch-Shift & B站 Custom Loader
     ------------------------------------------------------------------------ */
  function renderLibraryGrid() {
    const grid = $('hotSongsGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const q = state.libQuery.trim().toLowerCase();
    const isStageFilter = state.libCategory.startsWith('stage:');
    const filterStageId = isStageFilter ? Number(state.libCategory.split(':')[1]) : null;
    const list = (Data.REAL_HOT_SONGS || Data.HOT_TEMPLATES).filter(t => {
      const catOk = state.libCategory === '全部'
        || (isStageFilter ? (t.stageLevel === filterStageId) : (t.category === state.libCategory));
      const stInfo = Data.getStageById ? Data.getStageById(t.stageLevel || 2) : null;
      const qOk = !q || `${t.title} ${t.artist} ${t.style} ${t.key} ${t.category} ${stInfo ? stInfo.title : ''}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
    if (!list.length) {
      grid.innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;color:var(--muted);">没有找到匹配的歌曲 — 试试在上方粘贴任意 B站视频链接/BV号，或拖入本地 MP3 真歌！</div>';
      return;
    }
    list.forEach(t => {
      const stInfo = Data.getStageById(t.stageLevel || 2);
      const clearedCnt = getSongClearedCount(t.id);
      const card = document.createElement('div');
      card.className = 'hot-card';
      card.innerHTML = `
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
            <span class="badge badge-cyan">${stInfo.num} ${stInfo.short}</span>
            <span style="font-size:11px;color:${clearedCnt > 0 ? 'var(--green)' : 'var(--muted)'};">${clearedCnt > 0 ? `✓ ${clearedCnt}/5 关` : t.difficulty}</span>
          </div>
          <h3 class="hot-card-title">${t.title} <span style="font-size:12px;font-weight:500;color:var(--muted);">· ${t.artist}</span></h3>
          <div class="hot-card-meta">${t.key} · ${t.range}</div>
        </div>
        <div style="display:flex;gap:6px;margin-top:6px;">
          <button class="btn-primary btn-xs" style="flex:1;" data-open-vocal="${t.id}">▶ 学唱</button>
          <button class="btn-xs" data-open-backing="${t.id}" title="直接用纯伴奏挑战第 5 关">🎹 伴奏</button>
        </div>
      `;
      card.querySelector(`[data-open-vocal="${t.id}"]`).addEventListener('click', () => {
        const targetStage = filterStageId || t.stageLevel || 1;
        state.biliTrackMode = targetStage === 5 ? 'backing' : 'vocal';
        selectSong(t.id, Data.pickPhraseIdxForStage(t, targetStage));
        selectStage(targetStage, { toast: false, autoPhrase: true });
        switchTab('teach');
        showToast(`🎬 已载入 ${t.artist}《${t.title}》· ${Data.getStageById(targetStage).title}`, 2600);
      });
      card.querySelector(`[data-open-backing="${t.id}"]`).addEventListener('click', () => {
        state.biliTrackMode = 'backing';
        selectSong(t.id, Data.pickPhraseIdxForStage(t, 5));
        selectStage(5, { toast: false, autoPhrase: true });
        switchTab('teach');
        showToast(`🎹 已切到 ${t.artist}《${t.title}》纯伴奏 · 第 5 关实战`, 2600);
      });
      grid.appendChild(card);
    });
  }

  async function handleAudioUpload(file) {
    if (!file) return;
    const status = $('importStatusText');
    const lyricsText = $('importLyricsInput').value || '';
    status.textContent = `正在解析「${file.name}」（保留原音频 + 提取音高与气口）…`;

    try {
      // Always decode in browser so we retain the playable AudioBuffer + Karaoke vocal reduction + waveform!
      const vocalScore = await DSP.parseAudioFileInBrowser(file, lyricsText);
      const adapted = Data.adaptVocalScoreJson(vocalScore, `real_${Date.now()}`);
      if (!adapted) throw new Error('未检测到有效乐句，请换一段包含人声的音频');
      state.songs.unshift(adapted);
      state.karaokeMode = false;
      selectSong(adapted.id, adapted.defaultPhraseIndex || 0);
      status.textContent = `✓ 已导入真歌「${adapted.title}」（${adapted.phrases.length} 句，支持原音/伴奏切换）`;
      addHistory({ type: '真歌导入', songId: adapted.id, songTitle: adapted.title, phraseIdx: 0, phraseTitle: adapted.phrases[0].title, note: `保留原音频并自动拆解 ${adapted.phrases.length} 个乐句` });
      closeAllFoldDrawers();
      switchTab('teach');
      showToast(`导入成功！现在可直接播「${adapted.title}」原曲，或开启「伴奏模式」跟唱！`, 3600);
    } catch (err) {
      status.textContent = `解析提示：${err && err.message ? err.message : '音频格式不支持'}`;
      showToast('解析失败，请确认选择的是标准 MP3 / M4A / WAV 文件');
    }
  }

  function loadSampleParsedSong() {
    const sampleScore = {
      songId: 'sample_autoparsed_demo',
      songMeta: {
        title: '星河清唱 · LRC 拆解示范曲',
        source: 'browser_parsed',
        style: '自动音高与气口解析演示',
        originalKey: 'D 大调',
        bpm: 78,
        originalVocalRange: { lowestNote: 'A3', highestNote: 'A4' }
      },
      sections: [
        {
          sectionId: 'sp_1', label: '主歌 · 第 1 句',
          notes: [
            { lyric: '夜', midi: 62, dur: 0.48, mark: '∨' }, { lyric: '空', midi: 64, dur: 0.48, mark: '' },
            { lyric: '闪', midi: 66, dur: 0.54, mark: '☁' }, { lyric: '烁', midi: 64, dur: 0.48, mark: '' },
            { lyric: '着', midi: 62, dur: 0.44, mark: '' }, { lyric: '微', midi: 64, dur: 0.52, mark: '' },
            { lyric: '光', midi: 66, dur: 0.92, mark: '⚓' }
          ],
          beginnerCue: { oneThing: '解析气口在「夜」前：轻吸到腰两侧，中音保持平稳说话感', drillId: 'diaphragm' },
          directorCamera: { view: 'torso' }
        },
        {
          sectionId: 'sp_2', label: '副歌 · 建议先唱',
          notes: [
            { lyric: '奔', midi: 66, dur: 0.46, mark: '∨' }, { lyric: '向', midi: 69, dur: 0.54, mark: '↗' },
            { lyric: '星', midi: 71, dur: 0.68, mark: '○' }, { lyric: '河', midi: 69, dur: 0.50, mark: '' },
            { lyric: '不', midi: 66, dur: 0.46, mark: '' }, { lyric: '再', midi: 69, dur: 0.52, mark: '○' },
            { lyric: '迷', midi: 66, dur: 0.50, mark: '' }, { lyric: '茫', midi: 62, dur: 1.02, mark: '~' }
          ],
          beginnerCue: { oneThing: '检测到「星」字高音峰值：下巴自然垂落，嘴唇微聚圆轻挂上去', drillId: 'ct_ta' },
          directorCamera: { view: 'larynx' }
        }
      ]
    };
    if (!state.songs.some(s => s.id === sampleScore.songId)) {
      state.songs.unshift(Data.adaptVocalScoreJson(sampleScore, sampleScore.songId));
    }
    selectSong(sampleScore.songId, 1);
    switchTab('teach');
    showToast('已载入示例拆解曲（已自动定位到副歌段）');
  }

  const PROMPTER_CUES = [
    { cue: '∨ 轻吸气到腰两侧', sub: '肩膀保持下沉不动，想象腰部套着泳圈微微撑开' },
    { cue: '⚓ 稳住腰腹均匀送气', sub: '像对着耳边说话一样轻松开口，喉咙零紧绷' },
    { cue: '○ 高音微竖圆口型', sub: '别横向咧嘴、别抬头！把声音轻送到眉心前方' },
    { cue: '~ 尾音小腹轻收托住', sub: '保留三分余气顺畅收尾，准备下一句无声换气' }
  ];

  function togglePrompter() {
    if (state.prompterRunning) {
      state.prompterRunning = false;
      clearInterval(state.prompterTimer); state.prompterTimer = null;
      $('btnPrompterToggle').textContent = '▶ 启动提词器';
      $('prompterCueText').textContent = '已暂停 · 随时可重新跟拍';
      document.querySelectorAll('#beatDots .beat-dot').forEach(d => d.classList.remove('on'));
      return;
    }
    const bpm = Math.max(50, Math.min(150, Number($('prompterBpm').value) || 76));
    state.prompterRunning = true;
    state.prompterBeat = 0;
    $('btnPrompterToggle').textContent = '⏹ 停止提词器';
    const intervalMs = Math.round(60000 / bpm);
    const tick = () => {
      const beatInBar = state.prompterBeat % 4;
      const barIdx = Math.floor(state.prompterBeat / 4) % PROMPTER_CUES.length;
      document.querySelectorAll('#beatDots .beat-dot').forEach((d, i) => d.classList.toggle('on', i === beatInBar));
      $('prompterCueText').textContent = PROMPTER_CUES[barIdx].cue;
      $('prompterSubText').textContent = PROMPTER_CUES[barIdx].sub;
      if (state.prompterClick) audioEngine.playClick(beatInBar === 0);
      state.prompterBeat += 1;
    };
    tick();
    state.prompterTimer = setInterval(tick, intervalMs);
  }

  /* ------------------------------------------------------------------------
     TAB 5: History & Modals
     ------------------------------------------------------------------------ */
  function updateStats() {
    const song = getSong();
    let count = 0;
    song.phrases.forEach(p => { if (state.mastered[`${song.id}:${p.id}`]) count++; });
    $('statMastered').textContent = `${count} / ${song.phrases.length} 句`;
    $('statSessions').textContent = `${state.history.length} 次`;
    $('statDrillsDone').textContent = `${state.drillsDone} 项`;
  }

  function renderHistoryTab() {
    updateStats();
    const list = $('historyList');
    if (!list) return;
    list.innerHTML = '';
    if (!state.history.length) {
      list.innerHTML = '<div style="text-align:center;padding:24px;color:var(--muted);">还没有练习记录哦！回到「歌曲教学」听示范或跟唱体检一次，进度就会自动记录在这里。</div>';
      return;
    }
    state.history.forEach(item => {
      const row = document.createElement('div');
      row.className = 'history-row';
      row.innerHTML = `
        <div>
          <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
            <span class="badge badge-cyan">${item.type}</span>
            <strong>${item.songTitle}</strong>
            <span style="font-size:12px;color:var(--muted);">${item.phraseTitle}</span>
            <span style="font-size:11.5px;color:var(--muted-2);font-family:var(--mono);">${item.time}</span>
          </div>
          <div style="font-size:12.5px;color:var(--muted);margin-top:3px;">${item.note}</div>
        </div>
        <button class="btn-xs btn-primary">回到这句继续练 →</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (state.songs.some(s => s.id === item.songId)) selectSong(item.songId, item.phraseIdx || 0);
        switchTab('teach');
      });
      list.appendChild(row);
    });
  }

  function renderVoicePresets() {
    const grid = $('voicePresetGrid');
    grid.innerHTML = '';
    Data.VOICE_PRESETS.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.className = `voice-preset-btn${idx === state.voicePresetIdx ? ' active' : ''}`;
      btn.innerHTML = `
        <div style="display:flex;justify-content:space-between;width:100%;font-weight:700;">
          <span>${p.label}</span>
          <span class="badge badge-cyan">${p.range}</span>
        </div>
        <div style="font-size:11.5px;color:var(--muted);margin-top:3px;white-space:normal;">${p.desc}</div>
      `;
      btn.addEventListener('click', () => {
        state.voicePresetIdx = idx;
        state.transposeShift = p.shift;
        savePersisted();
        updateVoiceUI();
        renderVoicePresets();
        renderAllSongViews(false);
        showToast(`已切换为「${p.label}」（自动移调 ${p.shift === 0 ? '原调' : (p.shift > 0 ? '+' + p.shift : p.shift)}）`);
      });
      grid.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     Main Playback, Sync & Real-Time DSP Loop (Zero 60fps 3D Flicker!)
     ------------------------------------------------------------------------ */
  let lastFrameMs = performance.now();

  function mainLoop(nowMs) {
    try {
      const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
      lastFrameMs = nowMs;
      const nowSec = nowMs / 1000;
      const song = getSong();
      const p = getPhrase();
      const effShift = getEffectiveShift();
      const effSpeed = isBiliKeyLocked() ? 1.0 : state.speed;

      const startBound = state.abStart !== null ? state.abStart : 0;
      const endBound = state.abEnd !== null ? state.abEnd : (p ? p.duration : 5);

      let syncLabel = song.hasRealAudio ? '毫秒就绪' : '就绪';

      // A. Bilibili Buffer-Calibrated Timed Single-Phrase Sync & Loop Clock
      if (state.biliLooping && p && song.isRealBili) {
        if (state.biliWaitingBuffer) {
          const sinceStart = (nowMs - state.biliStartPerf) / 1000;
          const sinceLoad = state.biliLoadAtPerf > 0 ? (nowMs - state.biliLoadAtPerf) / 1000 : -1;
          const isReady = (sinceLoad >= state.biliBufferLeadSec) || (sinceStart >= state.biliBufferLeadSec + 2.8);
          if (!isReady) {
            const rem = sinceLoad >= 0
              ? Math.max(0.1, state.biliBufferLeadSec - sinceLoad)
              : Math.max(0.1, state.biliBufferLeadSec + 1.0 - sinceStart);
            syncLabel = `⏳ 视频缓冲校准中 (${rem.toFixed(1)}s)…`;
          } else {
            state.biliWaitingBuffer = false;
            state.biliElapsedSec = 0;
            state.playLocalTime = 0;
            state.lastTriggeredWordIdx = -1;
          }
        }

        if (!state.biliWaitingBuffer) {
          const winDur = Math.max(3, Number(p.biliDurSec) || Math.round(p.duration + 1.0));
          state.biliElapsedSec += dt;
          state.playLocalTime = Math.min(p.duration, (state.biliElapsedSec / winDur) * p.duration);

          if (state.lyricAutoScroll) {
            let activeIdx = -1;
            for (let i = 0; i < p.words.length; i++) {
              if (state.playLocalTime >= p.words[i].start && state.playLocalTime < p.words[i].end) { activeIdx = i; break; }
            }
            if (activeIdx >= 0 && activeIdx !== state.lastTriggeredWordIdx) {
              state.lastTriggeredWordIdx = activeIdx;
              highlightWordIndex(activeIdx);
            }
            syncLabel = '🟢 歌词对拍同步中';
          } else {
            syncLabel = '🟢 原唱循环中（静词模式）';
          }

          const pct = Math.max(0, Math.min(100, (state.biliElapsedSec / winDur) * 100));
          if ($('teachProgressFill')) $('teachProgressFill').style.width = `${pct.toFixed(1)}%`;
          if (state.activeTab === 'studio') drawTimeline();

          if (state.biliElapsedSec >= winDur) {
            if (state.callResp.active && state.callResp.stage === 'listen') {
              stopBiliPhraseSync();
              startMicCheckWithCountdown(true);
            } else if (state.loopPhrase) {
              state.biliWaitingBuffer = true;
              state.biliStartPerf = nowMs;
              state.biliLoadAtPerf = 0;
              state.biliElapsedSec = 0;
              state.playLocalTime = 0;
              state.lastTriggeredWordIdx = -1;
              highlightWordIndex(-1);
              if ($('teachProgressFill')) $('teachProgressFill').style.width = '0%';
              state.biliSeekNonce += 1;
              renderRealVocalCard(true, p.tSec || 0, state.biliSeekNonce);
            } else {
              stopBiliPhraseSync();
            }
          }
        }
      }

      // B. Controllable Local Real Audio (MP3/MP4/WAV) or Reference Guide Playback Clock
      if (state.playing && p) {
        state.playLocalTime += dt * effSpeed;
        if (state.micMode === 'check') {
          state.micCheckElapsed += dt;
        }
        if (state.playLocalTime >= endBound) {
          if (state.micMode === 'check') {
            toggleMicSession('check');
          } else if (state.callResp.active && state.callResp.stage === 'listen') {
            stopPlayback();
            startMicCheckWithCountdown(true);
          } else if (state.loopPhrase) {
            state.playLocalTime = startBound;
            state.lastTriggeredWordIdx = -1;
            if (song.hasRealAudio && song.audioBuffer && typeof p.audioStartSec === 'number') {
              audioEngine.startRealTrack(song.audioBuffer, p.audioStartSec + startBound, endBound - startBound, effSpeed, state.karaokeMode, effShift);
            } else {
              audioEngine.playChord(p.chord.map(m => m + effShift), Math.min(3.8, (endBound - startBound) / effSpeed), 0.15);
            }
          } else {
            stopPlayback();
            state.playLocalTime = endBound;
          }
        }

        let activeIdx = -1;
        for (let i = 0; i < p.words.length; i++) {
          const w = p.words[i];
          if (state.playLocalTime >= w.start && state.playLocalTime < w.end) { activeIdx = i; break; }
        }
        if (activeIdx >= 0 && activeIdx !== state.lastTriggeredWordIdx) {
          state.lastTriggeredWordIdx = activeIdx;
          const w = p.words[activeIdx];
          if (!song.hasRealAudio) {
            if (state.bridgeStep === 1) {
              audioEngine.playGuideNote('vocal', w.midi + effShift, Math.max(0.34, w.dur / effSpeed), 0.44, '○', '呜');
            } else if (state.bridgeStep === 2) {
              audioEngine.playGuideNote('vocal', w.midi + effShift, Math.max(0.34, w.dur / effSpeed), 0.44, w.mark, Data.getStepVowel(w.ch, w.mark));
            } else {
              audioEngine.playGuideNote(state.guideTrack, w.midi + effShift, Math.max(0.32, w.dur / effSpeed), 0.42, w.mark, w.ch);
            }
          }
          highlightWordIndex(activeIdx);
        }
        const pct = Math.max(0, Math.min(100, (state.playLocalTime / Math.max(0.1, p.duration)) * 100));
        if ($('teachProgressFill')) $('teachProgressFill').style.width = `${pct.toFixed(1)}%`;
        if (state.activeTab === 'studio') drawTimeline();
        syncLabel = song.hasRealAudio ? '🟢 毫秒真同步播放中' : '🎹 参考音高导唱中';
      }

      // Live DSP, Posture & Browser Tab-Audio sampling
      const posture = (postureTracker && postureTracker.active) ? postureTracker.sample() : null;
      const live = micEngine.active ? micEngine.sample(posture) : micEngine.latest;
      const tabLive = tabAudioEngine.active ? tabAudioEngine.sample() : null;

      if (tabLive && tabLive.active) {
        const readText = tabLive.voiced
          ? `网页原唱实时同步 · 音高 ${Data.midiToName(tabLive.midi)} (${Math.round(tabLive.f0)} Hz)`
          : '网页原唱已直连 · 检测到歌声时将更新上方 4 层发力读数…';
        const rEl = $('tabAudioReadout');
        if (rEl && rEl.textContent !== readText) rEl.textContent = readText;
        const badgeText = tabLive.voiced
          ? `🎧 原唱 ${Data.midiToName(tabLive.midi)} · ${Math.round(tabLive.f0)}Hz`
          : '🎧 原唱直连中';
        const bEl = $('studioTabAudioBadge');
        if (bEl && bEl.textContent !== badgeText) bEl.textContent = badgeText;
        syncLabel = tabLive.voiced ? `🎧 原唱实时 ${Data.midiToName(tabLive.midi)}` : '🎧 网页原唱直连中';
      }

      if (state.micMode === 'calib' && live.voiced) {
        $('calibLiveReadout').textContent = `实时检测音高：${Data.midiToName(live.midi)}（${live.f0.toFixed(0)} Hz）`;
      }

      // Advance 6s Wrong-vs-Right Contrast Lab if active
      if (state.contrast.running) {
        stepContrastLab(dt, live);
      }

      // Record live pitch ribbon point while singing!
      if (state.micMode === 'check' && live.voiced && p) {
        const xFrac = Math.max(0, Math.min(1, state.playLocalTime / Math.max(0.1, p.duration)));
        let targetMidi = (p.words[0]?.midi || 64) + effShift;
        for (const w of p.words) {
          if (state.playLocalTime >= w.start && state.playLocalTime <= w.end) { targetMidi = w.midi + effShift; break; }
        }
        const err = Math.abs(live.midi - targetMidi);
        const status = live.larynxHeight > 0.36 ? 'strain' : (err <= 1.4 ? 'good' : 'warn');
        state.pitchTrail.push({ xFrac, midi: live.midi, status });
        if (state.pitchTrail.length > 420) state.pitchTrail.shift();
        if (state.activeTab === 'teach') drawPitchRibbon();
        syncLabel = '🎙 实时声学体检中';
      }

      // Calm throttled (~2.5 Hz) live status reflection onto static 4-layer board ONLY while mic or tab-audio is actively capturing
      if ((micEngine.active && live.voiced) || (tabLive && tabLive.active && tabLive.voiced)) {
        if (nowMs - state.lastLiveLayerUpdateMs >= 420 && p && (state.activeTab === 'teach' || state.activeTab === 'studio')) {
          state.lastLiveLayerUpdateMs = nowMs;
          const liveState = micEngine.active
            ? Data.sampleAnatomyState(p, state.playLocalTime, effShift, live)
            : { ...Data.sampleAnatomyState(p, state.playLocalTime, effShift, null), ...tabLive };
          const label = micEngine.active
            ? `🎙 实时声学检测 · ${Data.midiToName(live.midi)}`
            : `🎧 原唱实时读数 · ${Data.midiToName(tabLive.midi)}`;
          updateAnatomyLayers(liveState, label, false, p.cameraView);
        }
      }

      const syncEl = $('teach3DSyncBadge');
      if (syncEl && syncEl.textContent !== syncLabel) syncEl.textContent = syncLabel;

      const phaseBadge = $('coachPhaseBadge');
      if (phaseBadge && state.activeTab === 'studio' && p) {
        const st = Data.sampleAnatomyState(p, state.playLocalTime, effShift, null);
        const phaseStr = computePhaseLabel(st);
        if (phaseBadge.textContent !== phaseStr) phaseBadge.textContent = phaseStr;
      }

      drawProSpectrum(live, nowSec);
      drawDrillRollercoaster(live, nowSec);
    } catch (err) {
      console.error('Main loop error:', err);
    } finally {
      requestAnimationFrame(mainLoop);
    }
  }

  /* ------------------------------------------------------------------------
     Event Wiring
     ------------------------------------------------------------------------ */
  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    if ($('btnModeToggle')) {
      $('btnModeToggle').addEventListener('click', () => {
        state.experienceMode = state.experienceMode === 'pro' ? 'beginner' : 'pro';
        savePersisted();
        applyExperienceMode();
        showToast(state.experienceMode === 'pro' ? '已开启「专业原理」：显示解剖术语与频谱遥测' : '已切回「简明模式」');
      });
    }
    $('btnThemeToggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; savePersisted(); applyTheme(); drawTimeline(); });

    // 4-Layer Static Anatomy Cards -> Non-disruptive 3-second touch self-check popover
    document.querySelectorAll('.layer-card').forEach(card => {
      card.addEventListener('click', () => showOrganPopover(card.dataset.organ || 'diaphragm'));
    });
    if ($('btnLayersResetPhrase')) {
      $('btnLayersResetPhrase').addEventListener('click', () => {
        state.focusedWordIdx = null;
        highlightWordIndex(-1);
        syncStaticLayersForCurrentFocus();
        showToast('已恢复查看整句 4 层发力图谱');
      });
    }
    if ($('btnCloseOrganPop')) $('btnCloseOrganPop').addEventListener('click', hideOrganPopover);
    if ($('btnOpGoDrill')) {
      $('btnOpGoDrill').addEventListener('click', (e) => {
        const d = e.currentTarget.dataset.drill || 'diaphragm';
        hideOrganPopover();
        jumpToDrill(d, true);
      });
    }

    // Track Bilibili iframe real load event so lyric timer waits for actual video buffer
    const biliIframe = $('biliPlayerIframe');
    if (biliIframe) {
      biliIframe.addEventListener('load', () => {
        state.biliLoadAtPerf = performance.now();
      });
    }

    // One-Tap Beat Sync Alignment & Static/Auto-Scroll Lyrics Toggle
    if ($('btnBiliTapSync')) $('btnBiliTapSync').addEventListener('click', tapSyncFirstWord);
    if ($('btnMobSync')) $('btnMobSync').addEventListener('click', tapSyncFirstWord);
    if ($('btnLyricAutoScroll')) {
      $('btnLyricAutoScroll').addEventListener('click', () => {
        state.lyricAutoScroll = !state.lyricAutoScroll;
        savePersisted();
        updateBiliSyncBarUI();
        if (!state.lyricAutoScroll) highlightWordIndex(state.focusedWordIdx !== null ? state.focusedWordIdx : -1);
        showToast(state.lyricAutoScroll ? '已开启自动滚字（随原唱逐字高亮）' : '已切为静词模式（歌词静止不乱跳）', 2400);
      });
    }

    // Karaoke vocal reduction toggle for uploaded real songs
    if ($('btnKaraokeMode')) {
      $('btnKaraokeMode').addEventListener('click', () => {
        state.karaokeMode = !state.karaokeMode;
        renderAllSongViews(false);
        if (state.playing) { stopPlayback(); startPlayback(); }
        showToast(state.karaokeMode ? '已开启伴奏消音（实时减弱本地真歌中置人声）' : '已切回本地真歌原音');
      });
    }

    // Live Browser Tab-Audio Capture & Quick Import Navigation
    if ($('btnLibTabAudio')) $('btnLibTabAudio').addEventListener('click', toggleTabAudioCapture);
    if ($('btnStopTabAudioBanner')) $('btnStopTabAudioBanner').addEventListener('click', () => { if (state.tabAudioActive) toggleTabAudioCapture(); });
    if ($('btnQuickImportMp3')) $('btnQuickImportMp3').addEventListener('click', () => { switchTab('library'); window.scrollTo({ top: 0, behavior: 'smooth' }); });

    // Bilibili Vocal/Backing Switcher & Trim Micro-Adjusters
    document.querySelectorAll('#biliTrackSwitch button').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.biliMode;
        const song = getSong();
        if (mode === 'backing' && !song.biliBacking) {
          showToast('这首自选歌曲暂未绑定伴奏 BV，请点「换BV」粘贴伴奏链接', 2800);
          setVideoDrawerOpen(true);
          if ($('biliCustomRow')) $('biliCustomRow').classList.add('show');
          state.biliTrackMode = 'backing';
          renderAllSongViews(false);
          return;
        }
        state.biliTrackMode = mode;
        state.biliLoadedKey = '';
        renderAllSongViews(false);
        startBiliPhraseSync(true);
        showToast(mode === 'backing' ? '🎹 已切换为 B站纯伴奏并定位当前句' : '🎤 已切换为 B站录音室原唱并定位当前句');
      });
    });
    if ($('btnBiliStartMinus')) $('btnBiliStartMinus').addEventListener('click', () => adjustBiliTiming(-1, 0));
    if ($('btnBiliStartPlus')) $('btnBiliStartPlus').addEventListener('click', () => adjustBiliTiming(1, 0));
    if ($('btnBiliDurMinus')) $('btnBiliDurMinus').addEventListener('click', () => adjustBiliTiming(0, -1));
    if ($('btnBiliDurPlus')) $('btnBiliDurPlus').addEventListener('click', () => adjustBiliTiming(0, 1));
    if ($('btnLocalTrimStartMinus')) $('btnLocalTrimStartMinus').addEventListener('click', () => adjustLocalPhraseTrim(-0.5, 0));
    if ($('btnLocalTrimStartPlus')) $('btnLocalTrimStartPlus').addEventListener('click', () => adjustLocalPhraseTrim(0.5, 0));
    if ($('btnLocalTrimEndMinus')) $('btnLocalTrimEndMinus').addEventListener('click', () => adjustLocalPhraseTrim(0, -0.5));
    if ($('btnLocalTrimEndPlus')) $('btnLocalTrimEndPlus').addEventListener('click', () => adjustLocalPhraseTrim(0, 0.5));

    if ($('btnToggleBiliCustom')) {
      $('btnToggleBiliCustom').addEventListener('click', () => {
        const row = $('biliCustomRow');
        if (!row) return;
        const opened = row.classList.toggle('show');
        if (opened) {
          setVideoDrawerOpen(true);
          if ($('biliQuickInput')) $('biliQuickInput').focus();
        }
      });
    }
    if ($('btnBiliQuickApply')) $('btnBiliQuickApply').addEventListener('click', applyQuickBiliSwap);
    if ($('biliQuickInput')) {
      $('biliQuickInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') applyQuickBiliSwap(); });
    }
    if ($('btnLibLoadBili')) {
      $('btnLibLoadBili').addEventListener('click', () => loadCustomBiliSong($('libBiliUrlInput')?.value, $('libBiliTitleInput')?.value));
    }
    if ($('libBiliUrlInput')) {
      $('libBiliUrlInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadCustomBiliSong($('libBiliUrlInput')?.value, $('libBiliTitleInput')?.value); });
    }

    $('songSelect').addEventListener('change', (e) => selectSong(e.target.value));
    const shiftKey = (delta) => {
      if (isBiliKeyLocked()) {
        showToast('外链视频不支持变调；点「🎬 导入录屏/MP3」可实时 ±6 半音真升降调', 3200);
        return;
      }
      state.transposeShift = Math.max(-6, Math.min(6, state.transposeShift + delta));
      savePersisted(); updateVoiceUI(); renderAllSongViews(false);
      if (getSong().hasRealAudio) {
        if (state.playing) { stopPlayback(); startPlayback(); }
        const s = state.transposeShift === 0 ? '原调' : (state.transposeShift > 0 ? `+${state.transposeShift} 半音` : `${state.transposeShift} 半音`);
        showToast(`🎵 本地真歌已实时真移调至 ${s}（保持原速）`);
      }
    };
    if ($('btnKeyDown')) $('btnKeyDown').addEventListener('click', () => shiftKey(-1));
    if ($('btnKeyUp')) $('btnKeyUp').addEventListener('click', () => shiftKey(1));
    if ($('btnUtKeyDown')) $('btnUtKeyDown').addEventListener('click', () => shiftKey(-1));
    if ($('btnUtKeyUp')) $('btnUtKeyUp').addEventListener('click', () => shiftKey(1));

    const toggleSpeed = () => {
      if (isBiliKeyLocked()) {
        showToast('外链视频不支持变速；导入本地录屏/MP3 可一键 0.75× 慢放', 3200);
        return;
      }
      state.speed = state.speed === 1.0 ? 0.75 : 1.0;
      updateSpeedUI();
      renderRealVocalCard(false, null, 0);
      if (state.playing && getSong().hasRealAudio) { stopPlayback(); startPlayback(); }
      showToast(state.speed === 0.75 ? '已开启 0.75× 不变调慢放' : '已恢复 1.0× 原速');
    };
    if ($('btnSpeedToggle')) $('btnSpeedToggle').addEventListener('click', toggleSpeed);
    if ($('btnUtSpeed')) $('btnUtSpeed').addEventListener('click', toggleSpeed);

    // Tab 1 controls + Call-and-Response + 3-Step Bridge
    if ($('btnPlayRealSinger')) $('btnPlayRealSinger').addEventListener('click', playRealSingerCurrentPhrase);
    if ($('btnCallResponse')) $('btnCallResponse').addEventListener('click', startCallAndResponse);
    if ($('btnCancelCallResp')) $('btnCancelCallResp').addEventListener('click', () => startCallAndResponse());
    if ($('btnTeachPlay')) $('btnTeachPlay').addEventListener('click', togglePlayback);
    $('btnTeachMic').addEventListener('click', () => startMicCheckWithCountdown(false));
    $('btnHearTwoWords').addEventListener('click', playHardestTwoWords);
    $('btnStartBridge').addEventListener('click', () => setBridgeStep(state.bridgeStep > 0 ? 0 : 1));
    document.querySelectorAll('.bridge-step-pill').forEach(btn => {
      btn.addEventListener('click', () => setBridgeStep(Number(btn.dataset.bridgeStep)));
    });
    $('btnBridgeNext').addEventListener('click', advanceBridgeStep);
    $('btnBridgeExit').addEventListener('click', () => { setBridgeStep(0); showToast('已退出三步偷渡'); });

    const toggleLoop = () => {
      state.loopPhrase = !state.loopPhrase;
      updateLoopButtons();
      showToast(state.loopPhrase ? '已开启单句循环' : '已关闭单句循环', 2000);
    };
    $('btnTeachLoop').addEventListener('click', toggleLoop);
    $('btnStudioLoop').addEventListener('click', toggleLoop);

    $('btnPrevPhrase').addEventListener('click', () => selectPhrase(state.phraseIdx - 1));
    $('btnNextPhrase').addEventListener('click', () => selectPhrase(state.phraseIdx + 1));
    $('btnUtPrev').addEventListener('click', () => selectPhrase(state.phraseIdx - 1));
    $('btnUtNext').addEventListener('click', () => selectPhrase(state.phraseIdx + 1));

    // Vocalab 7.0 + 8.0: 5-Stage Progressive Mastery & Collapsible Drawers
    if ($('btnToggleStageDrawer')) $('btnToggleStageDrawer').addEventListener('click', () => toggleFoldDrawer('stage'));
    if ($('btnTogglePhraseDrawer')) $('btnTogglePhraseDrawer').addEventListener('click', () => toggleFoldDrawer('phrase'));
    if ($('btnToggleToolsDrawer')) $('btnToggleToolsDrawer').addEventListener('click', () => toggleFoldDrawer('tools'));
    if ($('btnToggleVideoDrawer')) $('btnToggleVideoDrawer').addEventListener('click', () => setVideoDrawerOpen(!state.videoDrawerOpen));

    if ($('btnAnimPause')) {
      $('btnAnimPause').addEventListener('click', () => {
        state.animPaused = !state.animPaused;
        const stageEl = $('heroAnimStage');
        if (stageEl) stageEl.classList.toggle('paused', state.animPaused);
        $('btnAnimPause').textContent = state.animPaused ? '▶' : '⏸';
        $('btnAnimPause').title = state.animPaused ? '继续动态示意' : '暂停/继续动态示意';
      });
    }
    if ($('btnHeroResetPhrase')) {
      $('btnHeroResetPhrase').addEventListener('click', () => {
        state.focusedWordIdx = null;
        highlightWordIndex(-1);
        syncStaticLayersForCurrentFocus();
      });
    }
    if ($('heroAnimStage')) {
      const openHeroDetail = () => showOrganPopover(state.heroOrganId || 'neck_shoulders');
      $('heroAnimStage').addEventListener('click', openHeroDetail);
      $('heroAnimStage').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openHeroDetail(); }
      });
    }
    if ($('btnGotoStudioLayers')) {
      $('btnGotoStudioLayers').addEventListener('click', () => {
        closeAllFoldDrawers();
        switchTab('studio');
      });
    }

    document.querySelectorAll('#stagePills .stage-pill').forEach(btn => {
      btn.addEventListener('click', () => selectStage(Number(btn.dataset.stage)));
    });
    if ($('btnTeachNextStage')) {
      $('btnTeachNextStage').addEventListener('click', (e) => {
        const nextId = Number(e.currentTarget.dataset.nextStage) || Math.min(5, state.currentStage + 1);
        selectStage(nextId);
      });
    }

    $('btnToggleMastered').addEventListener('click', () => {
      const song = getSong(), p = getPhrase(), key = `${song.id}:${p.id}`;
      state.mastered[key] = !state.mastered[key];
      let clearedNow = false;
      if (state.mastered[key]) {
        const masteredCount = song.phrases.filter(ph => !!state.mastered[`${song.id}:${ph.id}`]).length;
        if (state.currentStage < 5) {
          markStageCleared(state.currentStage, true);
          clearedNow = true;
        } else if (masteredCount >= Math.min(4, song.phrases.length)) {
          markStageCleared(5, true);
          clearedNow = true;
        }
      }
      savePersisted(); renderTeachPhrase(); renderSongMap(); renderStageBar(); updateStats();
      if (state.mastered[key]) {
        addHistory({ type: clearedNow ? `第 ${state.currentStage} 关通过` : '已掌握', songId: song.id, songTitle: song.title, phraseIdx: state.phraseIdx, phraseTitle: p.title, note: `已拿下第 ${String(p.index).padStart(2, '0')} 句${clearedNow ? `（点亮第 ${state.currentStage} 关）` : ''}` });
        showToast(clearedNow
          ? `🎉 第 ${state.currentStage} 关已点亮！${state.currentStage < 5 ? `可点「${Data.getStageById(state.currentStage + 1).num} ${Data.getStageById(state.currentStage + 1).short}」继续进阶` : '5 关全部通关！'}`
          : `太棒了！第 ${String(p.index).padStart(2, '0')} 句已标为已学会`, 2800);
      }
    });

    $('btnSwapMetaphor').addEventListener('click', () => { state.metaphorIdx += 1; renderTeachPhrase(); renderStudioCoach(); });
    $('btnOpenFocusedDrill').addEventListener('click', () => jumpToDrill(getStage().drillId || getPhrase().oneThing.drillId, true));
    $('btnTeachDiagDrill').addEventListener('click', (e) => jumpToDrill(e.currentTarget.dataset.drill || 'diaphragm', true));
    $('btnStudioDiagDrill').addEventListener('click', (e) => jumpToDrill(e.currentTarget.dataset.drill || 'diaphragm', true));

    // Before / After Real Mic Playback (Auto-saved from 跟唱体检)
    $('btnPlayBefore').addEventListener('click', () => { if (state.beforeBlob) { audioEngine.stopAll(); audioEngine.playAudioBlob(state.beforeBlob, state.reverbOn); } });
    $('btnPlayAfter').addEventListener('click', () => { if (state.afterBlob) { audioEngine.stopAll(); audioEngine.playAudioBlob(state.afterBlob, state.reverbOn); } });
    $('btnDemoCompare').addEventListener('click', () => {
      audioEngine.stopAll();
      showToast('先听「练前」挤卡示范 → 2.8 秒后播「练后」松弛混声', 4800);
      audioEngine.playDemoCompare('before', false);
      setTimeout(() => audioEngine.playDemoCompare('after', state.reverbOn), 2800);
    });

    // Tab 2 Controls
    $('btnStudioPlay').addEventListener('click', playRealSingerCurrentPhrase);
    $('btnStudioMic').addEventListener('click', () => startMicCheckWithCountdown(false));
    $('btnUtAB').addEventListener('click', cycleABLoop);
    $('volSlider').addEventListener('input', (e) => audioEngine.setVolume(Number(e.target.value) / 100));

    $('btnCoachSingle').addEventListener('click', () => { state.coachMode = 'single'; renderStudioCoach(); });
    $('btnCoachAll').addEventListener('click', () => { state.coachMode = 'all'; renderStudioCoach(); });
    $('btnStudioStuck').addEventListener('click', () => jumpToDrill(getPhrase().oneThing.drillId, true));

    $('btnPostureCam').addEventListener('click', async () => {
      if (!postureTracker) postureTracker = new DSP.LocalPostureTracker($('postureVideo'));
      if (state.postureCamOn) {
        postureTracker.stop(); state.postureCamOn = false;
        $('camPip').classList.remove('show'); $('btnPostureCam').classList.remove('btn-active'); $('btnPostureCam').textContent = '📷 姿态';
        return;
      }
      try {
        await postureTracker.start(); state.postureCamOn = true;
        $('camPip').classList.add('show'); $('btnPostureCam').classList.add('btn-active'); $('btnPostureCam').textContent = '📷 姿态：开';
        showToast('已开启本地姿态检测（不上传画面）');
      } catch (_) {
        showToast('未能开启摄像头，请检查浏览器权限');
      }
    });

    $('btnTlPhrase').addEventListener('click', () => { state.timelineScope = 'phrase'; $('btnTlPhrase').classList.add('active'); $('btnTlFull').classList.remove('active'); drawTimeline(); });
    $('btnTlFull').addEventListener('click', () => { state.timelineScope = 'full'; $('btnTlFull').classList.add('active'); $('btnTlPhrase').classList.remove('active'); drawTimeline(); });
    $('btnTlForce').addEventListener('click', () => { state.timelineMode = 'force'; $('btnTlForce').classList.add('active'); $('btnTlPitch').classList.remove('active'); drawTimeline(); });
    $('btnTlPitch').addEventListener('click', () => { state.timelineMode = 'pitch'; $('btnTlPitch').classList.add('active'); $('btnTlForce').classList.remove('active'); drawTimeline(); });

    let draggingTl = false;
    $('timelineWrap').addEventListener('pointerdown', (e) => { draggingTl = true; scrubTimelineFromPointer(e.clientX); });
    window.addEventListener('pointermove', (e) => { if (draggingTl) scrubTimelineFromPointer(e.clientX); });
    window.addEventListener('pointerup', () => { draggingTl = false; });

    // Tab 3 Drills, 6s Contrast Lab & 8-Problem Atlas
    $('btnSubDrills').addEventListener('click', () => setDrillSubView('drills'));
    $('btnSubAtlas').addEventListener('click', () => setDrillSubView('atlas'));
    $('btnContrastDemo').addEventListener('click', () => startContrastLab('demo'));
    $('btnContrastMic').addEventListener('click', () => startContrastLab('mic'));

    $('btnDrillStart').addEventListener('click', toggleDrillTimer);
    $('btnDrillAudioCue').addEventListener('click', () => audioEngine.playDrillCue(getDrill().audioPattern, state.drillSlow));
    $('btnDrillSlow').addEventListener('click', () => { state.drillSlow = !state.drillSlow; renderDrillView(); });
    $('btnDrillScience').addEventListener('click', () => { state.drillShowScience = !state.drillShowScience; renderDrillView(); });
    $('btnDrillLiveMic').addEventListener('click', () => toggleMicSession('drill'));
    document.querySelectorAll('#drillRoundSwitch button').forEach(btn => {
      btn.addEventListener('click', () => {
        stopDrillTimer();
        state.drillRounds = Number(btn.dataset.rounds) || 1;
        state.drillRemaining = getDrill().durationSec * state.drillRounds;
        document.querySelectorAll('#drillRoundSwitch button').forEach(b => b.classList.toggle('active', b === btn));
        renderDrillView();
      });
    });
    $('btnBackToPhrase').addEventListener('click', returnFromDrill);
    $('btnDrillComplete').addEventListener('click', () => { state.drillsDone += 1; savePersisted(); returnFromDrill(); });

    // Tab 4 Library & Import
    $('libSearch').addEventListener('input', (e) => { state.libQuery = e.target.value; renderLibraryGrid(); });
    document.querySelectorAll('.lib-cat').forEach(b => {
      b.addEventListener('click', () => {
        state.libCategory = b.dataset.cat;
        document.querySelectorAll('.lib-cat').forEach(x => x.classList.toggle('btn-active', x === b));
        renderLibraryGrid();
      });
    });
    $('audioFileInput').addEventListener('change', (e) => { if (e.target.files?.[0]) handleAudioUpload(e.target.files[0]); e.target.value = ''; });
    $('btnLoadSampleParsed').addEventListener('click', loadSampleParsedSong);
    $('jsonFileInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const adapted = Data.adaptVocalScoreJson(JSON.parse(await f.text()), `json_${Date.now()}`);
        if (!adapted) throw new Error('JSON 缺少有效 sections');
        state.songs.unshift(adapted);
        selectSong(adapted.id, adapted.defaultPhraseIndex || 0);
        switchTab('teach');
        showToast(`已导入 VocalScore：「${adapted.title}」`);
      } catch (err) { showToast(`JSON 导入失败：${err.message}`); }
      e.target.value = '';
    });
    $('btnPrompterToggle').addEventListener('click', togglePrompter);
    $('btnPrompterClick').addEventListener('click', () => { state.prompterClick = !state.prompterClick; $('btnPrompterClick').classList.toggle('btn-active', state.prompterClick); $('btnPrompterClick').textContent = `节拍音：${state.prompterClick ? '开' : '关'}`; });

    // Tab 5 History & Modals
    $('btnExportHistory').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ clearedStages: state.clearedStages, songStageCleared: state.songStageCleared, mastered: state.mastered, history: state.history, drillsDone: state.drillsDone }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vocalab_practice_records.json'; a.click();
    });
    $('btnClearHistory').addEventListener('click', () => { state.history = []; savePersisted(); renderHistoryTab(); showToast('已清空练习足迹'); });

    $('btnOpenCalib').addEventListener('click', () => { renderVoicePresets(); $('calibModal').classList.add('open'); });
    $('btnCloseCalib').addEventListener('click', () => $('calibModal').classList.remove('open'));
    $('btnCalibMic').addEventListener('click', () => toggleMicSession('calib'));
    $('btnModelInfo').addEventListener('click', () => $('infoModal').classList.add('open'));
    $('btnCloseInfo').addEventListener('click', () => $('infoModal').classList.remove('open'));

    [$('calibModal'), $('infoModal')].forEach(bd => {
      if (!bd) return;
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.remove('open'); });
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeAllFoldDrawers(); hideOrganPopover(); $('calibModal').classList.remove('open'); $('infoModal').classList.remove('open'); }
    });

    if ($('btnMobPlay')) $('btnMobPlay').addEventListener('click', playRealSingerCurrentPhrase);
    if ($('btnMobMic')) $('btnMobMic').addEventListener('click', () => startMicCheckWithCountdown(false));

    window.addEventListener('resize', () => {
      if (state.activeTab === 'studio') drawTimeline();
      if (state.activeTab === 'teach') drawPitchRibbon();
    });
  }

  function bootstrap() {
    loadPersisted();
    state.phraseIdx = Data.pickPhraseIdxForStage ? Data.pickPhraseIdxForStage(getSong(), state.currentStage) : state.phraseIdx;
    applyTheme();
    applyExperienceMode();
    updateVoiceUI();
    updateSpeedUI();
    updateGuideTrackUI();
    updateTabAudioUI();
    updateLoopButtons();
    updateBiliSyncBarUI();
    attachLayersBoardToActiveTab();
    attachRealVocalCardToActiveTab();
    renderSongSelect();
    renderStageBar();
    renderAllSongViews(true);
    syncDrillSubViewUI();
    renderDrillView();
    renderAtlasView();
    renderLibraryGrid();
    renderHistoryTab();
    updateCompareUI();
    bindEvents();
    initOptionalBackend();
    requestAnimationFrame(mainLoop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
})();
