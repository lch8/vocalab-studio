/* ==========================================================================
   声境 · Vocalab Studio 2.0 — Main 5-Tab Application Controller
   ========================================================================== */

(function () {
  'use strict';

  const Data = window.VocalabData;
  const DSP = window.VocalabDSP;

  const STORAGE_KEY = 'vocalab_studio_v2_state';
  const IS_LOCAL_SERVER = (location.hostname === '127.0.0.1' || location.hostname === 'localhost') && location.protocol.startsWith('http');

  const audioEngine = new DSP.GuideAudioEngine();
  const micEngine = new DSP.MicDspRecorder();
  let postureTracker = null;
  let studio3D = null;

  // Persistent + Runtime State
  const state = {
    activeTab: 'teach',
    theme: 'dark',
    experienceMode: 'beginner', // 'beginner' | 'pro'
    voicePresetIdx: 1,
    transposeShift: -2,
    speed: 1.0,
    loopPhrase: true,
    autoCam: true,
    showLabels: true,
    showShell: true,
    coachMode: 'single',        // 'single' | 'all'
    timelineScope: 'phrase',    // 'phrase' | 'full'
    timelineMode: 'force',      // 'force' | 'pitch'
    reverbOn: true,
    postureCamOn: false,
    lightboxOpen: false,
    backendAvailable: false,

    songs: [...Data.CURATED_SONGS, ...Data.HOT_TEMPLATES],
    songId: Data.CURATED_SONGS[0].id,
    phraseIdx: Data.CURATED_SONGS[0].defaultPhraseIndex || 4,
    metaphorIdx: 0,

    // Playback state
    playing: false,
    playLocalTime: 0,
    lastTriggeredWordIdx: -1,

    // Recording & Before/After WAV blobs (in-memory for current session)
    micMode: null,              // null | 'check' | 'before' | 'after' | 'calib'
    beforeBlob: null,
    afterBlob: null,
    lastDiagnosis: null,

    // Drill state
    drillId: Data.DRILLS[0].id,
    drillReturnContext: null,   // { tab, songId, phraseIdx }
    drillSlow: false,
    drillShowScience: false,
    drillRunning: false,
    drillRemaining: Data.DRILLS[0].durationSec,
    drillStepIdx: 0,
    drillInterval: null,

    // Teleprompter state
    prompterRunning: false,
    prompterClick: true,
    prompterBeat: 0,
    prompterTimer: null,

    // Library filter
    libCategory: '全部',
    libQuery: '',

    // Persistent records
    mastered: {},               // { "songId:phraseId": true }
    history: [],                // [{ time, type, songId, songTitle, phraseIdx, phraseTitle, note }]
    drillsDone: 0
  };

  /* ------------------------------------------------------------------------
     Helpers & Persistence
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function showToast(msg, ms = 2400) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  function getSong() {
    return state.songs.find(s => s.id === state.songId) || state.songs[0];
  }

  function getPhrase() {
    const song = getSong();
    const idx = Math.max(0, Math.min(song.phrases.length - 1, state.phraseIdx));
    state.phraseIdx = idx;
    return song.phrases[idx];
  }

  function getDrill() {
    return Data.DRILLS.find(d => d.id === state.drillId) || Data.DRILLS[0];
  }

  function getThemeObj() {
    const isLight = state.theme === 'light';
    return {
      isLight,
      card: isLight ? '#ffffff' : '#101a2c',
      fg: isLight ? '#0f172a' : '#edf4fc',
      primary: isLight ? '#0284c7' : '#22d3ee',
      border: isLight ? 'rgba(15,23,42,0.16)' : 'rgba(125,168,218,0.28)'
    };
  }

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved.voicePresetIdx === 'number') state.voicePresetIdx = saved.voicePresetIdx;
      if (typeof saved.transposeShift === 'number') state.transposeShift = saved.transposeShift;
      if (saved.theme === 'light' || saved.theme === 'dark') state.theme = saved.theme;
      if (saved.experienceMode === 'pro' || saved.experienceMode === 'beginner') state.experienceMode = saved.experienceMode;
      if (saved.mastered && typeof saved.mastered === 'object') state.mastered = saved.mastered;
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
        mastered: state.mastered,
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

  /* ------------------------------------------------------------------------
     Optional Local Full-Stack Backend Sync (Zero 404s on GitHub Pages!)
     ------------------------------------------------------------------------ */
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
        const badge = $('parserEngineBadge');
        if (badge) badge.textContent = '全栈后端 + 浏览器双引擎就绪';

        // Fetch server curated songs if present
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
              if (adapted) {
                adapted.id = item.id;
                state.songs.splice(1, 0, adapted);
              }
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
     Theme & Global Beginner / Pro Mode Switch
     ------------------------------------------------------------------------ */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const btn = $('btnThemeToggle');
    if (btn) btn.textContent = state.theme === 'dark' ? '☀️' : '🌙';
    if (studio3D) studio3D.setTheme(getThemeObj());
  }

  function applyExperienceMode() {
    const isPro = state.experienceMode === 'pro';
    document.body.classList.toggle('mode-pro', isPro);
    $('btnModeBeg').classList.toggle('active', !isPro);
    $('btnModePro').classList.toggle('active', isPro);
    if (studio3D) studio3D.setExperienceMode(state.experienceMode);
    renderStudioCoach();
    renderTeachPhrase();
  }

  function updateVoiceUI() {
    const preset = Data.VOICE_PRESETS[state.voicePresetIdx] || Data.VOICE_PRESETS[1];
    const shiftStr = state.transposeShift === 0 ? '原调' : (state.transposeShift > 0 ? `+${state.transposeShift}` : `${state.transposeShift}`);
    $('headerVoiceLabel').textContent = `${preset.label} · ${shiftStr}`;
    const desc = state.transposeShift === 0
      ? '已适配：原调'
      : (state.transposeShift < 0 ? `已适配：降 ${Math.abs(state.transposeShift)} 半音` : `已适配：升 ${state.transposeShift} 半音`);
    $('keyShiftReadout').textContent = desc;
    $('statVoiceRange').textContent = `${preset.label} (${shiftStr})`;
  }

  /* ------------------------------------------------------------------------
     Single WebGL 3D Stage Mounting (Studio <-> Drills <-> Fullscreen Lightbox)
     ------------------------------------------------------------------------ */
  function attach3DToActiveHost() {
    if (!studio3D) return;
    if (state.lightboxOpen) {
      studio3D.attachTo($('lightbox3DHost'));
    } else if (state.activeTab === 'drills') {
      studio3D.attachTo($('drill3DHost'));
      const drill = getDrill();
      studio3D.setView(drill.cameraView, true);
    } else if (state.activeTab === 'studio') {
      studio3D.attachTo($('studio3DHost'));
    }
  }

  function setViewButtons(viewId) {
    document.querySelectorAll('.view-btn, .lb-view-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.view === viewId);
    });
  }

  function init3DEngine() {
    if (typeof window.VocalGLTFStudio !== 'function') return;
    studio3D = new window.VocalGLTFStudio({
      webglCanvas: $('webglCanvas'),
      overlayCanvas: $('overlayCanvas'),
      glbUrl: './assets/vocal_anatomy.glb',
      onSelectOrgan: (drillId) => {
        if (state.lightboxOpen) closeLightbox();
        jumpToDrill(drillId, true);
      },
      onReady: ({ meshCount, morphCount }) => {
        const meta = $('stageModelMeta');
        if (meta) meta.textContent = `${meshCount} 网格 · ${morphCount} 变形`;
        studio3D.setTheme(getThemeObj());
        studio3D.setExperienceMode(state.experienceMode);
        attach3DToActiveHost();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Navigation Between 5 Tabs
     ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll('.nav-tab').forEach(btn => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach(sec => {
      sec.classList.toggle('active', sec.id === `tab-${tabId}`);
    });

    if (tabId === 'studio' || tabId === 'drills') {
      requestAnimationFrame(() => {
        attach3DToActiveHost();
        if (tabId === 'studio') drawTimeline();
      });
    }
    if (tabId === 'history') renderHistoryTab();
    if (tabId === 'library') renderLibraryGrid();
    if (tabId === 'drills') renderDrillView();
  }

  function jumpToDrill(drillId, recordReturn = true) {
    if (recordReturn && state.activeTab !== 'drills') {
      state.drillReturnContext = {
        tab: state.activeTab,
        songId: state.songId,
        phraseIdx: state.phraseIdx
      };
    }
    stopPlayback();
    stopDrillTimer();
    const exists = Data.DRILLS.some(d => d.id === drillId);
    state.drillId = exists ? drillId : Data.DRILLS[0].id;
    state.drillRemaining = getDrill().durationSec;
    state.drillStepIdx = 0;
    switchTab('drills');
    showToast(`已打开专项训练：${getDrill().pill}`);
  }

  /* ------------------------------------------------------------------------
     TAB 1: 歌曲教学 Rendering
     ------------------------------------------------------------------------ */
  function renderSongSelect() {
    const sel = $('songSelect');
    sel.innerHTML = '';
    state.songs.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.isTemplate ? `${s.title}（导音模板）` : s.title;
      if (s.id === state.songId) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function selectSong(songId, phraseIdxOverride = null) {
    stopPlayback();
    state.songId = songId;
    const song = getSong();
    state.phraseIdx = phraseIdxOverride !== null ? phraseIdxOverride : (song.defaultPhraseIndex || 0);
    state.metaphorIdx = 0;
    state.playLocalTime = 0;
    state.beforeBlob = null;
    state.afterBlob = null;
    updateCompareUI();
    renderSongSelect();
    renderAllSongViews();
  }

  function selectPhrase(idx) {
    stopPlayback();
    const song = getSong();
    state.phraseIdx = Math.max(0, Math.min(song.phrases.length - 1, idx));
    state.metaphorIdx = 0;
    state.playLocalTime = 0;
    hideDiagBanners();
    renderAllSongViews();
    if (studio3D && state.autoCam && state.activeTab === 'studio') {
      const p = getPhrase();
      studio3D.applyDirectorCamera(p.cameraView, true);
      setViewButtons(p.cameraView);
    }
  }

  function renderAllSongViews() {
    const song = getSong();
    $('songMetaBadge').textContent = `${song.key} · ${song.range}`;
    $('songTemplateBadge').style.display = song.isTemplate ? 'inline-flex' : 'none';
    renderTeachPhrase();
    renderSongMap();
    renderStudioPhrase();
    renderStudioCoach();
    drawTimeline();
    updateStats();
  }

  function renderTeachPhrase() {
    const song = getSong();
    const p = getPhrase();
    const numStr = String(p.index).padStart(2, '0');
    $('teachPhraseBadge').textContent = `第 ${numStr} 句 · ${p.part}`;
    $('teachDiffBadge').textContent = p.difficulty;
    $('teachDiffBadge').className = `badge ${p.difficulty === '高音重点' ? 'badge-amber' : 'badge-green'}`;
    $('teachWordTip').textContent = '点任意一个字可试听单音与发力要点';

    const mKey = `${song.id}:${p.id}`;
    const isMastered = !!state.mastered[mKey];
    const mBtn = $('btnToggleMastered');
    mBtn.textContent = isMastered ? '✓ 已掌握这句' : '○ 标记这句已学会';
    mBtn.className = isMastered ? 'btn-xs btn-green' : 'btn-xs btn-ghost';

    // Pitch Contour Words
    const container = $('contourWords');
    container.innerHTML = '';
    const midis = p.words.map(w => w.midi + state.transposeShift);
    const minM = Math.min(...midis);
    const maxM = Math.max(...midis);
    const span = Math.max(4, maxM - minM);
    const passMidi = (Data.VOICE_PRESETS[state.voicePresetIdx] || Data.VOICE_PRESETS[1]).passaggio;

    p.words.forEach((w, i) => {
      const adjMidi = w.midi + state.transposeShift;
      const pct = ((adjMidi - minM) / span) * 28; // 0..28px vertical contour lift
      const isHigh = adjMidi >= passMidi;
      const cell = document.createElement('div');
      cell.className = `c-word${isHigh ? ' is-high' : ''}`;
      cell.dataset.idx = String(i);
      const markCls = w.mark === '∨' ? 'mark-breath' : (w.mark === '○' || w.mark === '↗' ? 'mark-warn' : '');
      cell.innerHTML = `
        <div class="c-pitch-bar-wrap">
          <div class="c-mark ${markCls}" style="margin-bottom:${pct.toFixed(1)}px;">${w.mark || ''}</div>
          <div class="c-pill" style="margin-bottom:${Math.max(0, pct * 0.12).toFixed(1)}px;"></div>
        </div>
        <div class="c-char">${w.ch}</div>
        <div class="c-note">${Data.midiToName(adjMidi)}</div>
      `;
      cell.addEventListener('click', () => {
        audioEngine.playPianoNote(adjMidi, Math.max(0.45, w.dur), 0.45, w.mark === '☁');
        state.playLocalTime = w.start + 0.05;
        highlightWordIndex(i);
        const meaning = w.mark && Data.MARK_MEANINGS[w.mark]
          ? `「${w.ch}」${Data.midiToName(adjMidi)} · 符号 ${w.mark}：${Data.MARK_MEANINGS[w.mark]}`
          : `「${w.ch}」音高 ${Data.midiToName(adjMidi)}${isHigh ? '（高音区：腰侧撑稳、微圆口型）' : '（中音区：放松说话感）'}`;
        $('teachWordTip').textContent = meaning;
      });
      container.appendChild(cell);
    });

    // Focused "这一句只练一件事"
    const ot = p.oneThing;
    const totalMeta = ot.metaphors.length;
    const mIdx = state.metaphorIdx % totalMeta;
    $('oneThingTag').textContent = ot.tag;
    $('oneThingTitle').textContent = ot.title;
    $('oneThingMetaphor').textContent = `💡 体感比喻：${ot.metaphors[mIdx]}`;
    $('btnSwapMetaphor').textContent = `换个说法 (${mIdx + 1}/${totalMeta})`;
    $('oneThingProNote').textContent = `🔬 专业声学与肌群解析：${p.proNote}`;

    if (studio3D) {
      studio3D.setSpotlightFocus(ot.spotlight || null);
    }
  }

  function renderSongMap() {
    const song = getSong();
    const list = $('songMapList');
    list.innerHTML = '';

    // Group phrases preserving order, but pin "副歌 · 建议先唱" first for zero-friction onboarding on 16-phrase songs!
    const groups = [];
    const byPart = new Map();
    song.phrases.forEach((p, idx) => {
      if (!byPart.has(p.part)) {
        const arr = [];
        byPart.set(p.part, arr);
        groups.push({ part: p.part, items: arr });
      }
      byPart.get(p.part).push({ phrase: p, idx });
    });

    // Reorder so '副歌 · 建议先唱' appears at the top of the map sidebar
    groups.sort((a, b) => (b.part.includes('建议先唱') ? 1 : 0) - (a.part.includes('建议先唱') ? 1 : 0));

    let masteredCount = 0;
    song.phrases.forEach(p => { if (state.mastered[`${song.id}:${p.id}`]) masteredCount++; });
    $('mapProgressBadge').textContent = `已掌握 ${masteredCount} / ${song.phrases.length} 句`;

    groups.forEach(g => {
      const hdr = document.createElement('div');
      hdr.className = 'map-group-title';
      hdr.innerHTML = `<span>${g.part}</span><span>${g.items.length} 句</span>`;
      list.appendChild(hdr);

      g.items.forEach(({ phrase, idx }) => {
        const isMastered = !!state.mastered[`${song.id}:${phrase.id}`];
        const btn = document.createElement('button');
        btn.className = `map-item${idx === state.phraseIdx ? ' active' : ''}${isMastered ? ' mastered' : ''}`;
        btn.innerHTML = `
          <span class="map-item-left">
            <span class="map-num">${String(phrase.index).padStart(2, '0')}</span>
            <span class="map-lyric">${phrase.title}</span>
          </span>
          <span class="badge ${isMastered ? 'badge-green' : (phrase.difficulty === '高音重点' ? 'badge-amber' : '')}">
            ${isMastered ? '✓ 已会' : phrase.difficulty}
          </span>
        `;
        btn.addEventListener('click', () => selectPhrase(idx));
        list.appendChild(btn);
      });
    });
  }

  /* ------------------------------------------------------------------------
     TAB 2: 3D 自由精修 Rendering
     ------------------------------------------------------------------------ */
  function renderStudioPhrase() {
    const p = getPhrase();
    $('studioPhraseLabel').textContent = `第 ${String(p.index).padStart(2, '0')} 句 · ${p.part}`;
    const line = $('studioLyricLine');
    line.innerHTML = '';
    p.words.forEach((w, i) => {
      const el = document.createElement('div');
      el.className = 's-word';
      el.dataset.idx = String(i);
      el.innerHTML = `<span class="s-word-mark">${w.mark || ''}</span><span class="s-word-ch">${w.ch}</span>`;
      el.title = `${Data.midiToName(w.midi + state.transposeShift)} ${w.mark ? '· ' + (Data.MARK_MEANINGS[w.mark] || '') : ''}`;
      el.addEventListener('click', () => {
        audioEngine.playPianoNote(w.midi + state.transposeShift, Math.max(0.45, w.dur), 0.44);
        state.playLocalTime = w.start + 0.04;
        highlightWordIndex(i);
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
            <strong>${isPro ? '呼吸支撑 (膈肌 / 下肋)' : '1. 气息与腰腹'}</strong>
            腰侧撑开 ${Math.round(t.ribExpansion * 100)}%，句尾小腹微托
          </div>
          <div class="action-chip">
            <strong>${isPro ? '声带配比 (CT / TA)' : '2. 喉咙与高音挂档'}</strong>
            ${t.ct > 0.62 ? '轻盈挂上高音，喉结稳在原地' : '中音放松说话感，声带自然聚拢'}
          </div>
          <div class="action-chip good">
            <strong>${isPro ? '共鸣腔 (软腭 / 唇圆)' : '3. 口腔与口型'}</strong>
            后口腔微抬 ${Math.round(t.softPalate * 100)}%，${t.lipRound > 0.5 ? '嘴唇微聚圆' : '下巴自然垂落'}
          </div>
          <div class="action-chip warn">
            <strong>${isPro ? '防代偿警戒 (SCM / 斜方肌)' : '4. 绝对别使劲的地方'}</strong>
            双肩下沉、平视前方、脖子保持能随时轻转
          </div>
        </div>
      `;
    }
  }

  function highlightWordIndex(wordIdx) {
    document.querySelectorAll('#contourWords .c-word').forEach((el, i) => {
      el.classList.toggle('active', i === wordIdx);
    });
    document.querySelectorAll('#studioLyricLine .s-word').forEach((el, i) => {
      el.classList.toggle('active', i === wordIdx);
    });
  }

  /* ------------------------------------------------------------------------
     Playback Loop (Synced Piano Guide + Progress + Auto-Director Camera)
     ------------------------------------------------------------------------ */
  function startPlayback() {
    if (state.playing) return;
    audioEngine.ensureContext();
    const p = getPhrase();
    state.playing = true;
    state.lastTriggeredWordIdx = -1;
    if (state.playLocalTime >= p.duration - 0.08) state.playLocalTime = 0;

    // Play lush chord pad at start of phrase
    audioEngine.playChord(p.chord.map(m => m + state.transposeShift), Math.min(3.5, p.duration / state.speed), 0.16);

    updatePlayButtons();
    if (studio3D && state.autoCam) {
      studio3D.applyDirectorCamera(p.cameraView, true);
      setViewButtons(p.cameraView);
    }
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

  function updatePlayButtons() {
    const lbl = state.playing ? '⏸ 暂停示范' : '▶ 听示范导音';
    $('btnTeachPlay').textContent = lbl;
    $('btnStudioPlay').textContent = state.playing ? '⏸ 暂停' : '▶ 播放示范';
    $('btnMobPlay').textContent = state.playing ? '⏸ 暂停' : '▶ 听示范';
    $('btnLbPlay').textContent = state.playing ? '⏸ 暂停动作' : '▶ 同步播放动作';
  }

  /* ------------------------------------------------------------------------
     Unified Mic Check & Before/After Real WAV Recorder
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
      if (diag.drillId) {
        btn.style.display = 'inline-flex';
        btn.dataset.drill = diag.drillId;
      } else {
        btn.style.display = 'none';
      }
    });
    const proEl = $('teachDiagPro');
    if (proEl) proEl.textContent = diag.proDetail || '';
  }

  async function toggleMicSession(mode) {
    if (state.micMode === mode) {
      // Stop active session
      const result = micEngine.stopAndExportWav();
      const finishedMode = state.micMode;
      state.micMode = null;
      updateMicButtons();

      const song = getSong();
      const p = getPhrase();

      if (finishedMode === 'before') {
        if (result.wavBlob) {
          state.beforeBlob = result.wavBlob;
          updateCompareUI();
          showToast(`已录好「练前」版本（${result.durationSec.toFixed(1)}s），现在去练一下再录「练后」！`);
        }
      } else if (finishedMode === 'after') {
        if (result.wavBlob) {
          state.afterBlob = result.wavBlob;
          updateCompareUI();
          showToast(`已录好「练后」版本（${result.durationSec.toFixed(1)}s），点对比播放听听变化！`);
          addHistory({
            type: '对比录制',
            songId: song.id,
            songTitle: song.title,
            phraseIdx: state.phraseIdx,
            phraseTitle: p.title,
            note: '完成了练前/练后真实干声录制对比'
          });
        }
      } else if (finishedMode === 'check') {
        const targetMidis = p.words.map(w => w.midi + state.transposeShift);
        const diag = micEngine.diagnoseSession(result.frames, targetMidis);
        showDiagnosis(diag);
        addHistory({
          type: diag.pass ? '跟唱通过' : '跟唱体检',
          songId: song.id,
          songTitle: song.title,
          phraseIdx: state.phraseIdx,
          phraseTitle: p.title,
          note: diag.headline
        });
      } else if (finishedMode === 'calib') {
        if (result.frames.length >= 4) {
          const avgMidi = result.frames.reduce((a, f) => a + f.midi, 0) / result.frames.length;
          let bestIdx = 1;
          if (avgMidi < 50) bestIdx = 0;
          else if (avgMidi < 55) bestIdx = 1;
          else if (avgMidi < 60) bestIdx = 2;
          else if (avgMidi < 64) bestIdx = 3;
          else bestIdx = 4;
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

    // Stop any previous recording first
    if (state.micMode) {
      micEngine.stopAndExportWav();
      state.micMode = null;
    }

    try {
      await micEngine.start();
      state.micMode = mode;
      hideDiagBanners();
      updateMicButtons();
      if (mode === 'check') showToast('正在实时跟唱体检… 唱完这句后点击停止看建议');
      else if (mode === 'before') showToast('正在录制「练前」原声… 唱完点击停止');
      else if (mode === 'after') showToast('正在录制「练后」原声… 唱完点击停止');
      else if (mode === 'calib') $('calibLiveReadout').textContent = '正在采集… 请用最自然的音量哼「啊——」2 秒，然后点击停止';
    } catch (err) {
      showToast(err && err.message ? err.message : '无法开启麦克风，请检查浏览器权限');
    }
  }

  function updateMicButtons() {
    const isCheck = state.micMode === 'check';
    $('btnTeachMic').classList.toggle('active-rec', isCheck);
    $('btnTeachMic').textContent = isCheck ? '⏹ 停止看体检' : '🎙 跟唱体检';
    $('btnStudioMic').classList.toggle('active-rec', isCheck);
    $('btnStudioMic').textContent = isCheck ? '⏹ 停止看体检' : '🎙 开始跟唱体检';
    $('btnMobMic').classList.toggle('active-rec', isCheck);
    $('btnMobMic').textContent = isCheck ? '⏹ 停止体检' : '🎙 跟唱体检';

    $('btnRecBefore').classList.toggle('active-rec', state.micMode === 'before');
    $('btnRecBefore').textContent = state.micMode === 'before' ? '⏹ 停止练前' : '⏺ 录练前';
    $('btnRecAfter').classList.toggle('active-rec', state.micMode === 'after');
    $('btnRecAfter').textContent = state.micMode === 'after' ? '⏹ 停止练后' : '⏺ 录练后';

    $('btnCalibMic').textContent = state.micMode === 'calib' ? '⏹ 停止并计算' : '开始实测';
  }

  function updateCompareUI() {
    const hasB = !!state.beforeBlob;
    const hasA = !!state.afterBlob;
    $('btnPlayBefore').disabled = !hasB;
    $('btnPlayAfter').disabled = !hasA;
    const badge = $('compareStatusBadge');
    if (hasB && hasA) {
      badge.textContent = '练前 / 练后已就绪';
      badge.className = 'badge badge-green';
    } else if (hasB) {
      badge.textContent = '已录练前，待录练后';
      badge.className = 'badge badge-cyan';
    } else if (hasA) {
      badge.textContent = '已录练后';
      badge.className = 'badge badge-cyan';
    } else {
      badge.textContent = '待录制';
      badge.className = 'badge';
    }
  }

  /* ------------------------------------------------------------------------
     Timeline Canvas (Defaults to Zoomed Current Phrase + Click/Drag Scrub!)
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

    // Horizontal subtle gridlines
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75].forEach(frac => {
      const y = H * frac;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    });

    if (isPhrase) {
      // Draw syllable slots + lyrics at top strip of zoomed phrase timeline!
      p.words.forEach(w => {
        const x0 = (w.start / totalDur) * W;
        const x1 = (w.end / totalDur) * W;
        const active = state.playLocalTime >= w.start && state.playLocalTime <= w.end;
        ctx.fillStyle = active
          ? (isLight ? 'rgba(2,132,199,0.16)' : 'rgba(34,211,238,0.15)')
          : (isLight ? 'rgba(15,23,42,0.03)' : 'rgba(255,255,255,0.02)');
        ctx.fillRect(x0 + 1, 2, Math.max(4, x1 - x0 - 2), H - 4);

        ctx.fillStyle = active ? (isLight ? '#0284c7' : '#22d3ee') : (isLight ? '#334155' : '#cbd5e1');
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${w.mark ? w.mark + ' ' : ''}${w.ch}`, (x0 + x1) * 0.5, 16);
      });
    } else {
      // Full-song phrase dividers
      song.phrases.forEach((ph, idx) => {
        const x0 = (ph.startSec / totalDur) * W;
        const x1 = (ph.endSec / totalDur) * W;
        if (idx === state.phraseIdx) {
          ctx.fillStyle = isLight ? 'rgba(2,132,199,0.12)' : 'rgba(34,211,238,0.12)';
          ctx.fillRect(x0, 0, Math.max(4, x1 - x0), H);
        }
        ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.10)' : 'rgba(148,163,184,0.14)';
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0, H);
        ctx.stroke();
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

    if (state.timelineMode === 'pitch') {
      // Pitch step contour bars
      const allWords = isPhrase
        ? p.words.map(w => ({ ...w, gStart: w.start, gEnd: w.end }))
        : song.phrases.flatMap(ph => ph.words.map(w => ({ ...w, gStart: ph.startSec + w.start, gEnd: ph.startSec + w.end })));
      const mids = allWords.map(w => w.midi + state.transposeShift);
      const lo = Math.min(...mids) - 2;
      const hi = Math.max(...mids) + 2;
      allWords.forEach(w => {
        const adj = w.midi + state.transposeShift;
        const x0 = (w.gStart / totalDur) * W;
        const x1 = (w.gEnd / totalDur) * W;
        const y = plotTop + (1 - (adj - lo) / Math.max(4, hi - lo)) * plotH;
        ctx.fillStyle = adj >= 67 ? '#f59e0b' : '#22d3ee';
        ctx.beginPath();
        ctx.roundRect(x0 + 2, y - 5, Math.max(4, x1 - x0 - 4), 10, 5);
        ctx.fill();
      });
    } else {
      // 4 synchronized biomechanical curves
      const samples = 96;
      const curves = [
        { key: 'diaphragmHold', color: '#10b981', width: 2.2 },
        { key: 'ct', color: '#22d3ee', width: 2.2 },
        { key: 'softPalate', color: '#f59e0b', width: 1.8 },
        { key: 'neckTension', color: '#ef4444', width: 1.5, dash: [4, 3] }
      ];
      const sampledStates = [];
      for (let i = 0; i <= samples; i++) {
        const t = (i / samples) * totalDur;
        let ph = p;
        let lt = t;
        if (!isPhrase) {
          ph = song.phrases.find(x => t >= x.startSec && t <= x.endSec + 0.35) || song.phrases[song.phrases.length - 1];
          lt = Math.max(0, Math.min(ph.duration, t - ph.startSec));
        }
        sampledStates.push(Data.sampleAnatomyState(ph, lt, state.transposeShift, null));
      }

      curves.forEach(c => {
        ctx.save();
        ctx.strokeStyle = c.color;
        ctx.lineWidth = c.width;
        if (c.dash) ctx.setLineDash(c.dash);
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const x = (i / samples) * W;
          const v = sampledStates[i][c.key] || 0;
          const y = plotTop + (1 - Math.max(0, Math.min(1, v))) * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    // Playhead needle
    const px = Math.max(1, Math.min(W - 1, (curT / Math.max(0.1, totalDur)) * W));
    ctx.strokeStyle = isLight ? '#0f172a' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, H);
    ctx.stroke();
  }

  function scrubTimelineFromPointer(clientX) {
    const wrap = $('timelineWrap');
    const rect = wrap.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const song = getSong();
    if (state.timelineScope === 'phrase') {
      const p = getPhrase();
      state.playLocalTime = frac * p.duration;
    } else {
      const tGlobal = frac * song.totalDuration;
      const foundIdx = song.phrases.findIndex(ph => tGlobal <= ph.endSec + 0.35);
      const targetIdx = foundIdx >= 0 ? foundIdx : song.phrases.length - 1;
      if (targetIdx !== state.phraseIdx) {
        state.phraseIdx = targetIdx;
        renderAllSongViews();
      }
      const p = getPhrase();
      state.playLocalTime = Math.max(0, Math.min(p.duration, tGlobal - p.startSec));
    }
    drawTimeline();
  }

  /* ------------------------------------------------------------------------
     Pro FFT Spectrum Renderer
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
        // Clean synthetic harmonic preview matching current phrase note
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
     TAB 3: 专项训练 Rendering & Guided Countdown
     ------------------------------------------------------------------------ */
  function renderDrillView() {
    const drill = getDrill();

    // 6 Symptom Pills
    const pillWrap = $('drillPills');
    pillWrap.innerHTML = '';
    Data.DRILLS.forEach(d => {
      const btn = document.createElement('button');
      btn.className = `btn-sm btn-pill${d.id === drill.id ? ' btn-primary' : ''}`;
      btn.textContent = d.pill;
      btn.addEventListener('click', () => {
        stopDrillTimer();
        state.drillId = d.id;
        state.drillRemaining = d.durationSec;
        state.drillStepIdx = 0;
        renderDrillView();
        if (studio3D) studio3D.setView(d.cameraView, true);
      });
      pillWrap.appendChild(btn);
    });

    // Return-to-phrase shortcut
    const backBtn = $('btnBackToPhrase');
    if (state.drillReturnContext) {
      const retSong = state.songs.find(s => s.id === state.drillReturnContext.songId) || getSong();
      const retP = retSong.phrases[state.drillReturnContext.phraseIdx] || retSong.phrases[0];
      backBtn.style.display = 'inline-flex';
      backBtn.textContent = `← 回到第 ${String(retP.index).padStart(2, '0')} 句「${retP.title.slice(0, 6)}…」`;
    } else {
      backBtn.style.display = 'none';
    }

    $('drill3DTitle').textContent = `3D 重点透视 · ${drill.pill}`;
    $('drillTactileText').textContent = drill.tactileCue;
    $('drillSymptomBadge').textContent = `针对：${drill.symptom}`;
    $('drillTitle').textContent = drill.title;

    const stepsEl = $('drillSteps');
    stepsEl.innerHTML = '';
    drill.steps.forEach((st, idx) => {
      const cell = document.createElement('div');
      cell.className = `step-cell${idx === state.drillStepIdx ? ' active' : ''}`;
      cell.innerHTML = `<span>${st.num}</span>${st.name}`;
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', () => {
        state.drillStepIdx = idx;
        renderDrillView();
      });
      stepsEl.appendChild(cell);
    });

    const curStep = drill.steps[state.drillStepIdx] || drill.steps[0];
    $('drillStepDetail').innerHTML = `<strong>步骤 ${curStep.num} · ${curStep.name}：</strong>${curStep.desc}`;

    const sec = Math.max(0, Math.ceil(state.drillRemaining));
    $('drillTimerReadout').textContent = `00:${String(sec).padStart(2, '0')}`;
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
    if (state.drillInterval) {
      clearInterval(state.drillInterval);
      state.drillInterval = null;
    }
    audioEngine.stopAll();
  }

  function toggleDrillTimer() {
    const drill = getDrill();
    if (state.drillRunning) {
      stopDrillTimer();
      renderDrillView();
      return;
    }
    if (state.drillRemaining <= 0) state.drillRemaining = drill.durationSec;
    state.drillRunning = true;
    audioEngine.playDrillCue(drill.audioPattern, state.drillSlow);

    const tickMs = state.drillSlow ? 1500 : 1000;
    state.drillInterval = setInterval(() => {
      state.drillRemaining -= 1;
      const elapsed = drill.durationSec - state.drillRemaining;
      const stepIdx = Math.min(drill.steps.length - 1, Math.floor((elapsed / drill.durationSec) * drill.steps.length));
      if (stepIdx !== state.drillStepIdx) {
        state.drillStepIdx = stepIdx;
        if (stepIdx === 2) audioEngine.playDrillCue(drill.audioPattern, state.drillSlow);
      }
      if (state.drillRemaining <= 0) {
        stopDrillTimer();
        state.drillsDone += 1;
        addHistory({
          type: '专项完成',
          songId: state.songId,
          songTitle: getSong().title,
          phraseIdx: state.phraseIdx,
          phraseTitle: drill.title,
          note: `完成了「${drill.pill}」引导练习`
        });
        showToast(`太棒了！已完成「${drill.pill}」，回原句试试是不是更轻松！`);
      }
      renderDrillView();
    }, tickMs);
    renderDrillView();
  }

  function returnFromDrill() {
    stopDrillTimer();
    const ctx = state.drillReturnContext;
    if (ctx) {
      state.songId = ctx.songId;
      state.phraseIdx = ctx.phraseIdx;
      renderAllSongViews();
      switchTab(ctx.tab || 'teach');
    } else {
      switchTab('teach');
    }
    showToast('已回到原句！立刻再试唱一遍对比手感');
  }

  /* ------------------------------------------------------------------------
     TAB 4: 热门歌曲 & 导入 Rendering + Real Local Audio Parsing + Teleprompter
     ------------------------------------------------------------------------ */
  function renderLibraryGrid() {
    const grid = $('hotSongsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const q = state.libQuery.trim().toLowerCase();
    const templates = Data.HOT_TEMPLATES.filter(t => {
      const catOk = state.libCategory === '全部' || t.category === state.libCategory;
      const qOk = !q || `${t.title} ${t.style} ${t.key} ${t.artist}`.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!templates.length) {
      grid.innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;color:var(--muted);">没有找到匹配的模板，试试清空关键词或直接下方上传任意本地歌曲！</div>';
      return;
    }

    templates.forEach(t => {
      const card = document.createElement('div');
      card.className = 'hot-card';
      card.innerHTML = `
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px;">
            <span class="badge badge-cyan">${t.category}</span>
            <span class="badge ${t.difficulty === '挑战' ? 'badge-amber' : 'badge-green'}">${t.difficulty}</span>
          </div>
          <h3 class="hot-card-title">${t.title}</h3>
          <div class="hot-card-meta">${t.key} · ${t.range} · ${t.bpm} BPM</div>
          <div style="margin-top:6px;">
            <span class="badge badge-amber" style="font-size:10.5px;">教学导音版（不含原唱）</span>
          </div>
        </div>
        <div style="display:flex;gap:6px;margin-top:4px;">
          <button class="btn-primary btn-sm" style="flex:1;" data-open-teach="${t.id}">开始跟练 →</button>
          <button class="btn-xs" data-open-3d="${t.id}">3D</button>
        </div>
      `;
      card.querySelector(`[data-open-teach="${t.id}"]`).addEventListener('click', () => {
        selectSong(t.id, t.defaultPhraseIndex || 0);
        switchTab('teach');
        showToast(`已载入「${t.title}」教学导音版，点播放立刻跟唱！`);
      });
      card.querySelector(`[data-open-3d="${t.id}"]`).addEventListener('click', () => {
        selectSong(t.id, t.defaultPhraseIndex || 0);
        switchTab('studio');
      });
      grid.appendChild(card);
    });
  }

  async function handleAudioUpload(file) {
    if (!file) return;
    const status = $('importStatusText');
    const lyricsText = $('importLyricsInput').value || '';
    status.textContent = `正在拆解「${file.name}」的音高与气口…`;

    try {
      let vocalScore = null;
      // If running with local Python server and file is WAV, use Python FFT-YIN backend!
      if (state.backendAvailable && file.name.toLowerCase().endsWith('.wav')) {
        const arr = new Uint8Array(await file.arrayBuffer());
        let bin = '';
        for (let i = 0; i < arr.length; i += 8192) {
          bin += String.fromCharCode.apply(null, arr.subarray(i, i + 8192));
        }
        const res = await fetch('/api/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            title: file.name.replace(/\.[^.]+$/, ''),
            lyrics: lyricsText,
            audioBase64: btoa(bin)
          })
        });
        if (res.ok) {
          const data = await res.json();
          vocalScore = data.score;
        }
      }

      // Universal browser-native parser (works on GitHub Pages HTTPS for MP3/M4A/WAV!)
      if (!vocalScore) {
        vocalScore = await DSP.parseAudioFileInBrowser(file, lyricsText);
      }

      const adapted = Data.adaptVocalScoreJson(vocalScore, `parsed_${Date.now()}`);
      if (!adapted) throw new Error('未检测到有效乐句，请换一段包含人声的音频');
      state.songs.unshift(adapted);
      selectSong(adapted.id, adapted.defaultPhraseIndex || 0);
      status.textContent = `✓ 已拆解「${adapted.title}」（共 ${adapted.phrases.length} 句，音域 ${adapted.range}）`;
      addHistory({
        type: '音频拆解',
        songId: adapted.id,
        songTitle: adapted.title,
        phraseIdx: 0,
        phraseTitle: adapted.phrases[0].title,
        note: `本地自动拆解 ${adapted.phrases.length} 个乐句`
      });
      switchTab('teach');
      showToast(`解析成功！已生成「${adapted.title}」的 3D 发力谱`);
    } catch (err) {
      status.textContent = `解析提示：${err && err.message ? err.message : '音频格式不支持'}`;
      showToast('解析失败，请确认选择的是标准音频文件');
    }
  }

  function loadSampleParsedSong() {
    const sampleScore = {
      songId: 'sample_autoparsed_demo',
      songMeta: {
        title: '星河清唱 · 示例自动拆解曲',
        source: 'browser_parsed',
        style: '自动音高与气口解析演示',
        originalKey: 'D 大调',
        bpm: 78,
        originalVocalRange: { lowestNote: 'A3', highestNote: 'A4' }
      },
      sections: [
        {
          sectionId: 'sp_1',
          label: '主歌 · 第 1 句',
          notes: [
            { lyric: '夜', midi: 62, dur: 0.48, mark: '∨' },
            { lyric: '空', midi: 64, dur: 0.48, mark: '' },
            { lyric: '闪', midi: 66, dur: 0.54, mark: '☁' },
            { lyric: '烁', midi: 64, dur: 0.48, mark: '' },
            { lyric: '着', midi: 62, dur: 0.44, mark: '' },
            { lyric: '微', midi: 64, dur: 0.52, mark: '' },
            { lyric: '光', midi: 66, dur: 0.92, mark: '⚓' }
          ],
          beginnerCue: { oneThing: '解析气口在「夜」前：轻吸到腰两侧，中音保持平稳说话感', drillId: 'diaphragm' },
          directorCamera: { view: 'torso' }
        },
        {
          sectionId: 'sp_2',
          label: '副歌 · 建议先唱',
          notes: [
            { lyric: '奔', midi: 66, dur: 0.46, mark: '∨' },
            { lyric: '向', midi: 69, dur: 0.54, mark: '↗' },
            { lyric: '星', midi: 71, dur: 0.68, mark: '○' },
            { lyric: '河', midi: 69, dur: 0.50, mark: '' },
            { lyric: '不', midi: 66, dur: 0.46, mark: '' },
            { lyric: '再', midi: 69, dur: 0.52, mark: '○' },
            { lyric: '迷', midi: 66, dur: 0.50, mark: '' },
            { lyric: '茫', midi: 62, dur: 1.02, mark: '~' }
          ],
          beginnerCue: { oneThing: '检测到「星」字高音峰值：下巴自然垂落，嘴唇微聚圆轻挂上去', drillId: 'ct_ta' },
          directorCamera: { view: 'larynx' }
        }
      ]
    };

    const existing = state.songs.find(s => s.id === sampleScore.songId);
    if (!existing) {
      const adapted = Data.adaptVocalScoreJson(sampleScore, sampleScore.songId);
      state.songs.unshift(adapted);
    }
    selectSong(sampleScore.songId, 1);
    switchTab('teach');
    showToast('已载入示例自动拆解曲（已自动定位到副歌段）');
  }

  // Teleprompter Loop
  const PROMPTER_CUES = [
    { cue: '∨ 轻吸气到腰两侧', sub: '肩膀保持下沉不动，想象腰部套着泳圈微微撑开' },
    { cue: '⚓ 稳住腰腹均匀送气', sub: '像对着耳边说话一样轻松开口，喉咙零紧绷' },
    { cue: '○ 高音微竖圆口型', sub: '别横向咧嘴、别抬头！把声音轻送到眉心前方' },
    { cue: '~ 尾音小腹轻收托住', sub: '保留三分余气顺畅收尾，准备下一句无声换气' }
  ];

  function togglePrompter() {
    if (state.prompterRunning) {
      state.prompterRunning = false;
      clearInterval(state.prompterTimer);
      state.prompterTimer = null;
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
     TAB 5: 练习记录 Rendering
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
        if (state.songs.some(s => s.id === item.songId)) {
          selectSong(item.songId, item.phraseIdx || 0);
        }
        switchTab('teach');
      });
      list.appendChild(row);
    });
  }

  /* ------------------------------------------------------------------------
     Modals: Fullscreen Lightbox, Voice Calibration, Model Info
     ------------------------------------------------------------------------ */
  function openLightbox() {
    state.lightboxOpen = true;
    $('modelLightbox').classList.add('open');
    requestAnimationFrame(() => attach3DToActiveHost());
  }

  function closeLightbox() {
    if (!state.lightboxOpen) return;
    state.lightboxOpen = false;
    $('modelLightbox').classList.remove('open');
    requestAnimationFrame(() => attach3DToActiveHost());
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
        renderAllSongViews();
        showToast(`已切换为「${p.label}」（自动移调 ${p.shift === 0 ? '原调' : (p.shift > 0 ? '+' + p.shift : p.shift)}）`);
      });
      grid.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     Main 60fps Animation Loop (Playback + Live DSP + Posture + 3D Render)
     ------------------------------------------------------------------------ */
  let lastFrameMs = performance.now();

  function mainLoop(nowMs) {
    try {
      const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
      lastFrameMs = nowMs;
      const nowSec = nowMs / 1000;
      const p = getPhrase();

      // Advance phrase playback
      if (state.playing && p) {
        state.playLocalTime += dt * state.speed;
        if (state.playLocalTime >= p.duration) {
          if (state.loopPhrase) {
            state.playLocalTime = 0;
            state.lastTriggeredWordIdx = -1;
            audioEngine.playChord(p.chord.map(m => m + state.transposeShift), Math.min(3.5, p.duration / state.speed), 0.15);
          } else {
            stopPlayback();
            state.playLocalTime = p.duration;
          }
        }

        // Trigger guide piano notes at word boundaries
        let activeIdx = -1;
        for (let i = 0; i < p.words.length; i++) {
          const w = p.words[i];
          if (state.playLocalTime >= w.start && state.playLocalTime < w.end) {
            activeIdx = i;
            break;
          }
        }
        if (activeIdx >= 0 && activeIdx !== state.lastTriggeredWordIdx) {
          state.lastTriggeredWordIdx = activeIdx;
          const w = p.words[activeIdx];
          audioEngine.playPianoNote(w.midi + state.transposeShift, Math.max(0.32, w.dur / state.speed), 0.42, w.mark === '☁');
          highlightWordIndex(activeIdx);
        }
        const pct = Math.max(0, Math.min(100, (state.playLocalTime / Math.max(0.1, p.duration)) * 100));
        $('teachProgressFill').style.width = `${pct.toFixed(1)}%`;
        if (state.activeTab === 'studio') drawTimeline();
      }

      // Live posture & acoustic DSP sampling
      const posture = (postureTracker && postureTracker.active) ? postureTracker.sample() : null;
      const live = micEngine.active ? micEngine.sample(posture) : micEngine.latest;
      if (state.micMode === 'calib' && live.voiced) {
        $('calibLiveReadout').textContent = `实时检测音高：${Data.midiToName(live.midi)}（${live.f0.toFixed(0)} Hz）`;
      }

      // Compute current 3D biomechanical state
      let anatomyState;
      if (state.activeTab === 'drills' && !state.lightboxOpen) {
        const d = getDrill();
        const wave = 0.5 + 0.5 * Math.sin(nowSec * (state.drillSlow ? 1.4 : 2.4));
        anatomyState = {
          ...Data.sampleAnatomyState(p, 0, state.transposeShift, null),
          ...d.pose,
          ribExpansion: Math.min(1, (d.pose.ribExpansion || 0.7) * (0.86 + 0.14 * wave)),
          diaphragmHold: Math.min(1, (d.pose.diaphragmHold || 0.7) * (0.88 + 0.12 * wave)),
          ct: Math.min(1, (d.pose.ct || 0.5) * (0.85 + 0.15 * wave))
        };
      } else {
        anatomyState = Data.sampleAnatomyState(p, state.playLocalTime, state.transposeShift, micEngine.active ? live : null);
      }

      // Render Three.js Fresnel X-Ray Engine when visible
      if (studio3D && (state.lightboxOpen || state.activeTab === 'studio' || state.activeTab === 'drills')) {
        studio3D.render(anatomyState, dt, nowSec, getThemeObj());
      }

      // Render Pro FFT Spectrum when in Studio + Pro Mode
      drawProSpectrum(live, nowSec);
    } catch (err) {
      console.error('Main loop error:', err);
    } finally {
      requestAnimationFrame(mainLoop);
    }
  }

  /* ------------------------------------------------------------------------
     Bind All DOM Events
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // 5-tab navigation
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Global mode & theme
    $('btnModeBeg').addEventListener('click', () => {
      state.experienceMode = 'beginner';
      savePersisted();
      applyExperienceMode();
      showToast('已切换为「简明模式」：大白话指引，隐藏专业缩写');
    });
    $('btnModePro').addEventListener('click', () => {
      state.experienceMode = 'pro';
      savePersisted();
      applyExperienceMode();
      showToast('已切换为「专业原理」：已解锁解剖术语与实时频谱遥测');
    });
    $('btnThemeToggle').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      savePersisted();
      applyTheme();
      drawTimeline();
    });

    // Song & Key controls
    $('songSelect').addEventListener('change', (e) => selectSong(e.target.value));
    $('btnKeyDown').addEventListener('click', () => {
      state.transposeShift = Math.max(-8, state.transposeShift - 1);
      savePersisted();
      updateVoiceUI();
      renderAllSongViews();
    });
    $('btnKeyUp').addEventListener('click', () => {
      state.transposeShift = Math.min(8, state.transposeShift + 1);
      savePersisted();
      updateVoiceUI();
      renderAllSongViews();
    });
    $('btnSpeedToggle').addEventListener('click', () => {
      state.speed = state.speed === 1.0 ? 0.75 : 1.0;
      $('btnSpeedToggle').textContent = `速度 ${state.speed === 1.0 ? '1.0×' : '0.75×'}`;
    });
    $('btnJumpStudio').addEventListener('click', () => switchTab('studio'));
    $('btnGotoLibrary').addEventListener('click', () => switchTab('library'));

    // Tab 1 Phrase controls
    $('btnTeachPlay').addEventListener('click', togglePlayback);
    $('btnTeachMic').addEventListener('click', () => toggleMicSession('check'));
    $('btnTeachLoop').addEventListener('click', () => {
      state.loopPhrase = !state.loopPhrase;
      $('btnTeachLoop').classList.toggle('btn-active', state.loopPhrase);
      $('btnStudioLoop').classList.toggle('btn-active', state.loopPhrase);
    });
    $('btnPrevPhrase').addEventListener('click', () => selectPhrase(state.phraseIdx - 1));
    $('btnNextPhrase').addEventListener('click', () => selectPhrase(state.phraseIdx + 1));

    $('btnToggleMastered').addEventListener('click', () => {
      const song = getSong();
      const p = getPhrase();
      const key = `${song.id}:${p.id}`;
      state.mastered[key] = !state.mastered[key];
      savePersisted();
      renderTeachPhrase();
      renderSongMap();
      updateStats();
      if (state.mastered[key]) {
        addHistory({
          type: '已掌握',
          songId: song.id,
          songTitle: song.title,
          phraseIdx: state.phraseIdx,
          phraseTitle: p.title,
          note: `已拿下第 ${String(p.index).padStart(2, '0')} 句！`
        });
        showToast(`太棒了！已标记第 ${String(p.index).padStart(2, '0')} 句为已掌握`);
      }
    });

    // Metaphor rotation & rescue shortcuts
    $('btnSwapMetaphor').addEventListener('click', () => {
      state.metaphorIdx += 1;
      renderTeachPhrase();
      renderStudioCoach();
    });
    $('btnOpenFocusedDrill').addEventListener('click', () => jumpToDrill(getPhrase().oneThing.drillId, true));
    document.querySelectorAll('.rescue-btn').forEach(b => {
      b.addEventListener('click', () => jumpToDrill(b.dataset.drill, true));
    });
    $('btnTeachDiagDrill').addEventListener('click', (e) => jumpToDrill(e.currentTarget.dataset.drill || 'diaphragm', true));
    $('btnStudioDiagDrill').addEventListener('click', (e) => jumpToDrill(e.currentTarget.dataset.drill || 'diaphragm', true));

    // Before / After Real Mic Recording + Reverb Toggle + Demo Compare
    $('btnRecBefore').addEventListener('click', () => toggleMicSession('before'));
    $('btnRecAfter').addEventListener('click', () => toggleMicSession('after'));
    $('btnPlayBefore').addEventListener('click', () => {
      if (state.beforeBlob) {
        audioEngine.stopAll();
        audioEngine.playAudioBlob(state.beforeBlob, state.reverbOn);
        showToast(`正在播放「练前」录音（${state.reverbOn ? '轻混响' : '纯干声'}）`);
      }
    });
    $('btnPlayAfter').addEventListener('click', () => {
      if (state.afterBlob) {
        audioEngine.stopAll();
        audioEngine.playAudioBlob(state.afterBlob, state.reverbOn);
        showToast(`正在播放「练后」录音（${state.reverbOn ? '轻混响' : '纯干声'}）`);
      }
    });
    $('btnReverbToggle').addEventListener('click', () => {
      state.reverbOn = !state.reverbOn;
      $('btnReverbToggle').classList.toggle('btn-active', state.reverbOn);
      $('btnReverbToggle').textContent = `✨ 轻混响：${state.reverbOn ? '开' : '关'}`;
    });
    $('btnDemoCompare').addEventListener('click', () => {
      audioEngine.stopAll();
      showToast('先听「练前」挤卡紧绷示范 → 2.8 秒后自动播「练后」松弛混声！', 5200);
      audioEngine.playDemoCompare('before', false);
      setTimeout(() => audioEngine.playDemoCompare('after', state.reverbOn), 2800);
    });

    // Tab 2 3D Studio controls
    document.querySelectorAll('.view-btn, .lb-view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.view;
        setViewButtons(v);
        if (studio3D) studio3D.setView(v, true);
      });
    });
    $('btnAutoCam').addEventListener('click', () => {
      state.autoCam = !state.autoCam;
      $('btnAutoCam').classList.toggle('btn-active', state.autoCam);
      $('btnAutoCam').textContent = `自动跟拍：${state.autoCam ? '开' : '关'}`;
    });
    $('btnToggleLabels').addEventListener('click', () => {
      state.showLabels = !state.showLabels;
      $('btnToggleLabels').classList.toggle('btn-active', state.showLabels);
      if (studio3D) studio3D.setShowLabels(state.showLabels);
    });
    $('btnToggleShell').addEventListener('click', () => {
      state.showShell = !state.showShell;
      $('btnToggleShell').classList.toggle('btn-active', state.showShell);
      if (studio3D) studio3D.setShowShell(state.showShell);
    });
    $('btnResetOrbit').addEventListener('click', () => { if (studio3D) studio3D.resetOrbit(); });
    $('btnExpandModel').addEventListener('click', openLightbox);
    $('btnDrillExpand').addEventListener('click', openLightbox);
    $('btnCloseLightbox').addEventListener('click', closeLightbox);
    $('btnLbPlay').addEventListener('click', togglePlayback);

    $('btnStudioPlay').addEventListener('click', togglePlayback);
    $('btnStudioMic').addEventListener('click', () => toggleMicSession('check'));
    $('btnStudioLoop').addEventListener('click', () => {
      state.loopPhrase = !state.loopPhrase;
      $('btnTeachLoop').classList.toggle('btn-active', state.loopPhrase);
      $('btnStudioLoop').classList.toggle('btn-active', state.loopPhrase);
    });
    $('btnStudioPrev').addEventListener('click', () => selectPhrase(state.phraseIdx - 1));
    $('btnStudioNext').addEventListener('click', () => selectPhrase(state.phraseIdx + 1));

    $('btnCoachSingle').addEventListener('click', () => { state.coachMode = 'single'; renderStudioCoach(); });
    $('btnCoachAll').addEventListener('click', () => { state.coachMode = 'all'; renderStudioCoach(); });
    $('btnStudioMetaphor').addEventListener('click', () => { state.metaphorIdx += 1; renderTeachPhrase(); renderStudioCoach(); });
    $('btnStudioStuck').addEventListener('click', () => jumpToDrill(getPhrase().oneThing.drillId, true));

    // Optional local posture webcam toggle
    $('btnPostureCam').addEventListener('click', async () => {
      if (!postureTracker) postureTracker = new DSP.LocalPostureTracker($('postureVideo'));
      if (state.postureCamOn) {
        postureTracker.stop();
        state.postureCamOn = false;
        $('camPip').classList.remove('show');
        $('btnPostureCam').classList.remove('btn-active');
        $('btnPostureCam').textContent = '📷 姿态辅助：关';
        return;
      }
      try {
        await postureTracker.start();
        state.postureCamOn = true;
        $('camPip').classList.add('show');
        $('btnPostureCam').classList.add('btn-active');
        $('btnPostureCam').textContent = '📷 姿态辅助：开';
        showToast('已开启本地摄像头姿态辅助（实时检测耸肩/抬头，不上传画面）');
      } catch (_) {
        showToast('未能开启摄像头，请检查浏览器权限或仅使用麦克风体检');
      }
    });

    // Timeline zoom & mode toggles + scrubbing
    $('btnTlPhrase').addEventListener('click', () => {
      state.timelineScope = 'phrase';
      $('btnTlPhrase').classList.add('active');
      $('btnTlFull').classList.remove('active');
      drawTimeline();
    });
    $('btnTlFull').addEventListener('click', () => {
      state.timelineScope = 'full';
      $('btnTlFull').classList.add('active');
      $('btnTlPhrase').classList.remove('active');
      drawTimeline();
    });
    $('btnTlForce').addEventListener('click', () => {
      state.timelineMode = 'force';
      $('btnTlForce').classList.add('active');
      $('btnTlPitch').classList.remove('active');
      drawTimeline();
    });
    $('btnTlPitch').addEventListener('click', () => {
      state.timelineMode = 'pitch';
      $('btnTlPitch').classList.add('active');
      $('btnTlForce').classList.remove('active');
      drawTimeline();
    });

    let draggingTl = false;
    $('timelineWrap').addEventListener('pointerdown', (e) => { draggingTl = true; scrubTimelineFromPointer(e.clientX); });
    window.addEventListener('pointermove', (e) => { if (draggingTl) scrubTimelineFromPointer(e.clientX); });
    window.addEventListener('pointerup', () => { draggingTl = false; });

    // Tab 3 Drills
    $('btnDrillStart').addEventListener('click', toggleDrillTimer);
    $('btnDrillAudioCue').addEventListener('click', () => audioEngine.playDrillCue(getDrill().audioPattern, state.drillSlow));
    $('btnDrillSlow').addEventListener('click', () => {
      state.drillSlow = !state.drillSlow;
      renderDrillView();
    });
    $('btnDrillScience').addEventListener('click', () => {
      state.drillShowScience = !state.drillShowScience;
      renderDrillView();
    });
    $('btnBackToPhrase').addEventListener('click', returnFromDrill);
    $('btnDrillComplete').addEventListener('click', () => {
      state.drillsDone += 1;
      savePersisted();
      returnFromDrill();
    });

    // Tab 4 Library & Import
    $('libSearch').addEventListener('input', (e) => { state.libQuery = e.target.value; renderLibraryGrid(); });
    document.querySelectorAll('.lib-cat').forEach(b => {
      b.addEventListener('click', () => {
        state.libCategory = b.dataset.cat;
        document.querySelectorAll('.lib-cat').forEach(x => x.classList.toggle('btn-active', x === b));
        renderLibraryGrid();
      });
    });
    $('audioFileInput').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) handleAudioUpload(e.target.files[0]);
      e.target.value = '';
    });
    $('btnLoadSampleParsed').addEventListener('click', loadSampleParsedSong);
    $('jsonFileInput').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const score = JSON.parse(await f.text());
        const adapted = Data.adaptVocalScoreJson(score, `json_${Date.now()}`);
        if (!adapted) throw new Error('JSON 缺少有效 sections 字段');
        state.songs.unshift(adapted);
        selectSong(adapted.id, adapted.defaultPhraseIndex || 0);
        switchTab('teach');
        showToast(`已导入 VocalScore：「${adapted.title}」`);
      } catch (err) {
        showToast(`JSON 导入失败：${err.message}`);
      }
      e.target.value = '';
    });

    $('btnPrompterToggle').addEventListener('click', togglePrompter);
    $('btnPrompterClick').addEventListener('click', () => {
      state.prompterClick = !state.prompterClick;
      $('btnPrompterClick').classList.toggle('btn-active', state.prompterClick);
      $('btnPrompterClick').textContent = `节拍音：${state.prompterClick ? '开' : '关'}`;
    });

    // Tab 5 History
    $('btnRecalibFromHistory').addEventListener('click', () => { renderVoicePresets(); $('calibModal').classList.add('open'); });
    $('btnExportHistory').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ mastered: state.mastered, history: state.history, drillsDone: state.drillsDone }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'vocalab_practice_records.json';
      a.click();
    });
    $('btnClearHistory').addEventListener('click', () => {
      state.history = [];
      savePersisted();
      renderHistoryTab();
      showToast('已清空练习足迹');
    });

    // Modals & Esc key
    $('btnOpenCalib').addEventListener('click', () => { renderVoicePresets(); $('calibModal').classList.add('open'); });
    $('btnCloseCalib').addEventListener('click', () => $('calibModal').classList.remove('open'));
    $('btnCalibMic').addEventListener('click', () => toggleMicSession('calib'));

    $('btnModelInfo').addEventListener('click', () => $('infoModal').classList.add('open'));
    $('btnCloseInfo').addEventListener('click', () => $('infoModal').classList.remove('open'));

    [$('modelLightbox'), $('calibModal'), $('infoModal')].forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          if (backdrop === $('modelLightbox')) closeLightbox();
          else backdrop.classList.remove('open');
        }
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
        $('calibModal').classList.remove('open');
        $('infoModal').classList.remove('open');
      }
    });

    // Mobile transport bar
    $('btnMobPlay').addEventListener('click', togglePlayback);
    $('btnMobMic').addEventListener('click', () => toggleMicSession('check'));
    $('btnMob3D').addEventListener('click', () => switchTab(state.activeTab === 'studio' ? 'teach' : 'studio'));

    window.addEventListener('resize', () => {
      if (studio3D) studio3D.forceResize();
      if (state.activeTab === 'studio') drawTimeline();
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  function bootstrap() {
    loadPersisted();
    applyTheme();
    applyExperienceMode();
    updateVoiceUI();
    renderSongSelect();
    renderAllSongViews();
    renderDrillView();
    renderLibraryGrid();
    renderHistoryTab();
    updateCompareUI();
    bindEvents();
    init3DEngine();
    initOptionalBackend();
    requestAnimationFrame(mainLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
