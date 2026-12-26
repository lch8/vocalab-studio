/* ==========================================================================
   声境 · Vocalab Studio 2.0 — Curated Guided Songs, 8 Playable Popular-Style
   Teaching Templates, 6 Symptom-Framed Micro-Drills & VocalScore Adapter
   ========================================================================== */

(function (global) {
  const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

  function midiToName(midi) {
    const m = Math.round(midi);
    const oct = Math.floor(m / 12) - 1;
    return NOTE_NAMES[((m % 12) + 12) % 12] + oct;
  }

  function midiToHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  const VOICE_PRESETS = [
    { id: 'bass', label: '男低音', range: 'G2 – D4', shift: -4, passaggio: 60, desc: '低音浑厚，把高音段降 4 个半音唱最舒服' },
    { id: 'baritone', label: '标准男声', range: 'B2 – F4', shift: -2, passaggio: 64, desc: '最常见男声区间，微降 2 半音避开硬扯' },
    { id: 'tenor', label: '偏高男声 / 原调', range: 'D3 – A4', shift: 0, passaggio: 67, desc: '适合流行男高音原调或偏高抒情曲' },
    { id: 'alto', label: '女中音', range: 'G3 – D5', shift: 2, passaggio: 69, desc: '温润中音域，副歌轻混声极具质感' },
    { id: 'soprano', label: '女高音', range: 'C4 – G5', shift: 5, passaggio: 72, desc: '明亮高音域，高段副歌清澈舒展' }
  ];

  const MARK_MEANINGS = {
    '∨': '轻轻吸气到腰两侧（不耸肩）',
    '☁': '轻柔气声进入，像叹气说话',
    '·': '颗粒轻弹，腹部轻点一下',
    '○': '口型微竖微圆，别横向咧嘴',
    '↗': '轻盈滑上去，别猛撞高音',
    '⚓': '腰腹像泳圈外撑稳住气息',
    '~': '喉咙放松，允许声音自然轻晃'
  };

  function makePhrase(cfg) {
    // cfg: { id, index, part, title, difficulty, cameraView, chord, tSec, chars, midis, durs, marks, oneThing, proNote, targets }
    let t = 0;
    const words = cfg.chars.map((ch, i) => {
      const dur = cfg.durs ? cfg.durs[i] : 0.56;
      const start = t;
      t += dur;
      return {
        ch,
        midi: cfg.midis[i],
        start,
        end: t,
        dur,
        mark: (cfg.marks && cfg.marks[i]) || ''
      };
    });
    return {
      id: cfg.id,
      index: cfg.index,
      part: cfg.part,
      title: cfg.title || cfg.chars.join(''),
      difficulty: cfg.difficulty || '入门',
      cameraView: cfg.cameraView || 'full',
      chord: cfg.chord || [60, 64, 67],
      tSec: typeof cfg.tSec === 'number' ? cfg.tSec : 0,
      biliDurSec: typeof cfg.biliDurSec === 'number' ? cfg.biliDurSec : Math.max(5, Math.round(t + 1.5)),
      duration: t,
      words,
      oneThing: cfg.oneThing,
      proNote: cfg.proNote || '保持双穹顶膈肌离心对抗与低喉位平衡，避免胸锁乳突肌代偿。',
      targets: {
        ribExpansion: 0.64,
        diaphragmHold: 0.66,
        lowerAbs: 0.52,
        ta: 0.56,
        ct: 0.44,
        closure: 0.54,
        larynxHeight: 0.05,
        softPalate: 0.66,
        jawDrop: 0.50,
        lipRound: 0.32,
        lipSpread: 0.04,
        tongueRetraction: 0.08,
        twang: 0.46,
        neckTension: 0.06,
        shoulderLift: 0.05,
        chinLift: 0.04,
        ...(cfg.targets || {})
      }
    };
  }

  function assignGlobalTimes(song) {
    let cursor = 0;
    song.phrases.forEach((p, idx) => {
      p.index = idx + 1;
      p.startSec = cursor;
      p.endSec = cursor + p.duration;
      cursor = p.endSec + 0.35;
    });
    song.totalDuration = Math.max(4, cursor - 0.35);
    return song;
  }

  function extractBvid(input) {
    if (!input) return null;
    const m = String(input).match(/BV[0-9A-Za-z]{10}/);
    return m ? m[0] : null;
  }

  /* ------------------------------------------------------------------------
     10 REAL MANDARIN POP HIT SONGS (Bilibili Real-Human Vocal + KTV Backing!)
     Zero fake synth songs: every built-in song embeds verified B站 real human
     singing + pure KTV backing, plus exact vocal biomechanics & jump seconds!
     ------------------------------------------------------------------------ */
  function buildRealSong(cfg) {
    return assignGlobalTimes({
      id: cfg.id,
      title: cfg.title,
      artist: cfg.artist,
      style: cfg.style,
      category: cfg.category,
      key: cfg.key,
      bpm: cfg.bpm,
      range: cfg.range,
      difficulty: cfg.difficulty,
      isTemplate: false,
      isRealBili: true,
      biliVocal: cfg.biliVocal,
      biliBacking: cfg.biliBacking,
      searchQuery: cfg.searchQuery || `${cfg.title} ${cfg.artist}`,
      defaultPhraseIndex: cfg.defaultPhraseIndex ?? 2,
      phrases: cfg.phrases
    });
  }

  const REAL_HOT_SONGS = [
    // 1. 周杰伦《晴天》
    buildRealSong({
      id: 'real_qingtian',
      title: '晴天',
      artist: '周杰伦',
      style: '校园吉他抒情 · 气息连贯必学',
      category: '入门必唱',
      key: 'G 大调',
      bpm: 74,
      range: 'D3 – G4',
      difficulty: '入门',
      biliVocal:   { bvid: 'BV1BZbSzZEGT', page: 1, label: '周杰伦《晴天》Hi-Res 录音室原唱 (04:30)' },
      biliBacking: { bvid: 'BV11h4y1E7JC', page: 1, label: '周杰伦《晴天》高质量纯伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'qt_01', part: '主歌 · 叙事起句', difficulty: '入门', cameraView: 'torso', tSec: 29, biliDurSec: 7, chord: [55, 59, 62],
          chars: ['故', '事', '的', '小', '黄', '花', '从', '出', '生', '那', '年', '就', '飘', '着'],
          midis: [62, 62, 62, 59, 62, 64, 62, 62, 62, 59, 62, 64, 62, 62],
          durs:  [0.42, 0.42, 0.34, 0.44, 0.48, 0.72, 0.36, 0.40, 0.40, 0.42, 0.46, 0.36, 0.44, 0.78],
          marks: ['∨', '', '', '☁', '', '⚓', '∨', '', '', '', '', '', '', '~'],
          oneThing: {
            tag: '松弛说话感', title: '像抱着吉他轻声聊往事，字头轻巧绝不顶喉咙',
            metaphors: ['想象对着耳边讲校园故事，肩颈像晒太阳一样松软。', '腰侧微微撑开稳住气流，不要每唱两字就猛吸胸口。', '「花」字尾音留三分余气自然落稳。'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
          },
          proNote: '主歌中低音区（B3–E4）以自然胸声说话感为主（TA ≈ 0.62），重点在连续同音字保持稳定声门下压不塌气。',
          targets: { ribExpansion: 0.64, diaphragmHold: 0.66, ta: 0.62, ct: 0.32, closure: 0.50, jawDrop: 0.44 }
        }),
        makePhrase({
          id: 'qt_02', part: '预副歌 · 节奏推进', difficulty: '入门', cameraView: 'tract', tSec: 50, biliDurSec: 7, chord: [52, 55, 59, 64],
          chars: ['吹', '着', '前', '奏', '望', '着', '天', '空', '我', '想', '起'],
          midis: [64, 62, 64, 67, 64, 62, 60, 62, 59, 60, 62],
          durs:  [0.42, 0.38, 0.44, 0.56, 0.44, 0.38, 0.48, 0.62, 0.38, 0.44, 0.64],
          marks: ['∨', '', '', '○', '', '', '↗', '⚓', '', '', ''],
          oneThing: {
            tag: '咬字轻弹蓄力', title: '舌尖轻碰字头一碰就过，把腰侧支点提前踩稳',
            metaphors: ['牙齿间悄悄留一根小指缝，咬字清楚又绝不僵硬。', '「奏、空」微微圆唇，替后面的副歌提前打开后口腔。', '肩膀沉住不动，让旋律像微风顺滑推进。'],
            drillId: 'soft_palate', spotlight: { green: ['tongue_jaw', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.70, diaphragmHold: 0.72, softPalate: 0.72, jawDrop: 0.52, lipRound: 0.48 }
        }),
        makePhrase({
          id: 'qt_03', part: '副歌① · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', tSec: 85, biliDurSec: 6, chord: [48, 55, 60, 64],
          chars: ['刮', '风', '这', '天', '我', '试', '过', '握', '着', '你', '手'],
          midis: [67, 67, 67, 67, 64, 67, 69, 71, 69, 67, 64],
          durs:  [0.44, 0.48, 0.40, 0.52, 0.38, 0.42, 0.44, 0.66, 0.44, 0.48, 0.94],
          marks: ['∨', '⚓', '', '', '', '', '↗', '○', '', '⚓', '~'],
          oneThing: {
            tag: '副歌高音不挤喉', title: '唱到「握」字高点别仰头硬顶！口型微竖圆轻挂上去',
            metaphors: ['「握」字嘴唇天然微嘟圆，顺势把声音往眉心前轻送！', '高音前音量先轻一格、腰两侧像泳圈撑住，喉咙立刻松一半。', '如果原调吃力，先用「3步偷渡」用「呜」顺滑过一遍。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'ribs'], red: ['larynx', 'neck_shoulders'] }
          },
          proNote: '副歌高点 G4/B4 靠近男声换声区（Passaggio），利用「握」字天然圆唇（/o/）维持中低喉位并提升 CT 拉伸占比。',
          targets: { ribExpansion: 0.80, diaphragmHold: 0.82, lowerAbs: 0.68, ta: 0.42, ct: 0.74, closure: 0.60, softPalate: 0.82, jawDrop: 0.68, lipRound: 0.68 }
        }),
        makePhrase({
          id: 'qt_03b', part: '副歌② · 连续高音稳托', difficulty: '高音重点', cameraView: 'larynx', tSec: 90, biliDurSec: 8, chord: [55, 59, 62, 67],
          chars: ['但', '偏', '偏', '雨', '渐', '渐', '大', '到', '我', '看', '你', '不', '见'],
          midis: [64, 67, 67, 67, 67, 64, 67, 69, 71, 69, 67, 64, 62],
          durs:  [0.36, 0.42, 0.44, 0.44, 0.40, 0.42, 0.44, 0.46, 0.56, 0.46, 0.42, 0.44, 0.96],
          marks: ['∨', '', '○', '', '', '', '↗', '○', '○', '', '', '⚓', '~'],
          oneThing: {
            tag: '连续高音不断气', title: '「大到我」二次冲高别再吸大口胸气，靠腰侧惯性轻顺过去',
            metaphors: ['把整段副歌想成在冰面上滑行，而不是每句重新踩油门。', '「雨、我」微收口型不咧嘴，省力一半！', '唱完留 0.2 秒快速无声小偷气接下一句。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'diaphragm'], red: ['larynx'] }
          },
          targets: { ribExpansion: 0.80, diaphragmHold: 0.84, ct: 0.72, ta: 0.44, softPalate: 0.82, lipRound: 0.64 }
        }),
        makePhrase({
          id: 'qt_03c', part: '副歌③ · 情感推高', difficulty: '高音重点', cameraView: 'tract', tSec: 118, biliDurSec: 8, chord: [52, 55, 59, 64],
          chars: ['但', '偏', '偏', '风', '渐', '渐', '把', '距', '离', '吹', '得', '好', '远'],
          midis: [64, 67, 67, 67, 67, 64, 67, 69, 71, 69, 67, 64, 62],
          durs:  [0.36, 0.42, 0.44, 0.44, 0.40, 0.42, 0.40, 0.48, 0.58, 0.46, 0.42, 0.46, 0.96],
          marks: ['∨', '', '○', '', '', '', '', '↗', '○', '', '', '⚓', '~'],
          oneThing: {
            tag: '微笑后口腔亮度', title: '唱到「距离」悄悄抬起软腭笑肌，下巴垂松绝不仰头顶喉',
            metaphors: ['像在雨后微风里远远呼唤，下巴始终自然垂落。', '「好远」稳稳拖满拍子，不要抢拍切掉尾音。', '手放肋骨两侧确认后半句没有突然塌气。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.80, diaphragmHold: 0.82, softPalate: 0.84, ct: 0.72, ta: 0.44 }
        }),
        makePhrase({
          id: 'qt_04', part: '副歌收尾 · 长音稳气', difficulty: '进阶', cameraView: 'torso', tSec: 133, biliDurSec: 8, chord: [50, 54, 57, 62],
          chars: ['但', '故', '事', '的', '最', '后', '你', '好', '像', '还', '是', '说', '了', '拜', '拜'],
          midis: [62, 64, 67, 64, 67, 67, 64, 62, 64, 67, 64, 62, 60, 62, 62],
          durs:  [0.34, 0.38, 0.40, 0.32, 0.42, 0.44, 0.36, 0.38, 0.40, 0.38, 0.36, 0.40, 0.36, 0.46, 0.96],
          marks: ['∨', '', '○', '', '', '⚓', '', '', '', '○', '', '', '', '☁', '~'],
          oneThing: {
            tag: '长句不断气收尾', title: '15 字长句一口气顺到底：前半句省着气、句尾「拜拜」轻柔落稳',
            metaphors: ['前 7 个字像小火慢炖别把气全喷光，留足底气给「说了拜拜」。', '最后「拜拜」下巴自然垂落带一点叹息感，绝不咬紧牙关。', '觉得气不够？点下方「气息稳住」做 30 秒嘶嘶练习立刻见效。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.82, diaphragmHold: 0.84, lowerAbs: 0.76, ta: 0.52, ct: 0.54, softPalate: 0.76 }
        })
      ]
    }),

    // 2. 陈奕迅《十年》
    buildRealSong({
      id: 'real_shinian',
      title: '十年',
      artist: '陈奕迅',
      style: '港风深情抒情 · 胸声稳气典范',
      category: '经典情歌',
      key: 'Ab 大调',
      bpm: 72,
      range: 'C3 – F4',
      difficulty: '入门',
      biliVocal:   { bvid: 'BV1aJ4m1a7jC', page: 1, label: '陈奕迅《十年》录音室完整原唱' },
      biliBacking: { bvid: 'BV1Ha4y1W7SG', page: 2, label: '陈奕迅《十年》无损原版伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'sn_01', part: '主歌 · 低音沉稳', difficulty: '入门', cameraView: 'torso', tSec: 15, biliDurSec: 5, chord: [56, 60, 63],
          chars: ['如', '果', '那', '两', '个', '字', '没', '有', '颤', '抖'],
          midis: [56, 58, 60, 58, 56, 53, 56, 58, 60, 58],
          durs:  [0.44, 0.42, 0.48, 0.40, 0.38, 0.46, 0.40, 0.40, 0.48, 0.82],
          marks: ['∨', '', '⚓', '', '', '☁', '', '', '○', '~'],
          oneThing: {
            tag: '低音不压喉', title: '唱低音别低头压下巴！视线平视，让胸口自然嗡嗡共鸣',
            metaphors: ['低音像轻轻叹气落到胸骨正中，手摸胸口能感到温暖震动。', '低头压下巴反而会让低音发闷发哑，保持脖子修长。', '语气温柔克制，像给老朋友讲一个平静的故事。'],
            drillId: 'larynx', spotlight: { green: ['diaphragm', 'larynx'], red: ['neck_shoulders'] }
          },
          proNote: '低声区（F3–C4）维持舒适中性喉位与稳定 TA 胸声贴合，切忌刻意下压舌根制造虚假厚重感。',
          targets: { ta: 0.74, ct: 0.24, closure: 0.58, larynxHeight: -0.05, jawDrop: 0.48, ribExpansion: 0.66 }
        }),
        makePhrase({
          id: 'sn_02', part: '预副歌 · 渐强推进', difficulty: '入门', cameraView: 'tract', tSec: 47, biliDurSec: 7, chord: [53, 56, 60],
          chars: ['怀', '抱', '既', '然', '不', '能', '逗', '留', '何', '不', '在', '离', '开', '的', '时', '候'],
          midis: [58, 60, 61, 60, 58, 56, 58, 60, 58, 60, 61, 63, 61, 60, 61, 63],
          durs:  [0.40, 0.40, 0.38, 0.38, 0.38, 0.38, 0.44, 0.60, 0.34, 0.34, 0.36, 0.40, 0.42, 0.32, 0.42, 0.72],
          marks: ['∨', '', '○', '', '', '', '', '⚓', '∨', '', '', '↗', '○', '', '', '⚓'],
          oneThing: {
            tag: '声带聚拢不虚', title: '音高渐升时靠腰腹慢慢加力，声音保持聚光不漏风',
            metaphors: ['像慢慢旋亮一盏台灯，不是突然猛地一喊。', '「时候」两字悄悄抬一点笑肌，准备顺滑接进副歌。', '肩颈全程保持松软可随时轻转头。'],
            drillId: 'closure', spotlight: { green: ['closure', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { closure: 0.62, softPalate: 0.72, ribExpansion: 0.72, diaphragmHold: 0.74 }
        }),
        makePhrase({
          id: 'sn_03', part: '副歌① · 建议先唱', difficulty: '入门', cameraView: 'full', tSec: 61, biliDurSec: 6, chord: [56, 60, 63, 68],
          chars: ['十', '年', '之', '前', '我', '不', '认', '识', '你'],
          midis: [63, 65, 63, 60, 58, 60, 63, 65, 63],
          durs:  [0.50, 0.50, 0.46, 0.62, 0.44, 0.46, 0.50, 0.52, 1.05],
          marks: ['∨', '', '', '⚓', '', '', '○', '', '~'],
          oneThing: {
            tag: '饱满磁性中音', title: '全曲最适合新手建立自信的副歌：靠腰腹托力，绝不吼叫',
            metaphors: ['想象声音像温厚的大提琴，有底气但一点不刺耳。', '「认识你」微圆口型往前送，脖子完全不用往前探。', '唱完「你」字自然停 0.2 秒小吸气，衔接下一句。'],
            drillId: 'closure', spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.64, ct: 0.46, closure: 0.64, ribExpansion: 0.76, diaphragmHold: 0.78, softPalate: 0.76 }
        }),
        makePhrase({
          id: 'sn_03b', part: '副歌② · 平稳连贯', difficulty: '入门', cameraView: 'torso', tSec: 65, biliDurSec: 6, chord: [53, 56, 60, 65],
          chars: ['你', '不', '属', '于', '我', '我', '们', '还', '是', '一', '样'],
          midis: [63, 65, 63, 60, 58, 56, 58, 60, 63, 65, 63],
          durs:  [0.42, 0.42, 0.46, 0.42, 0.64, 0.40, 0.40, 0.44, 0.44, 0.48, 0.90],
          marks: ['∨', '', '○', '', '⚓', '∨', '', '', '', '○', '~'],
          oneThing: {
            tag: '句间偷气顺滑', title: '在「不属于我」后轻吸半口气，立刻稳稳接上「我们还是一样」',
            metaphors: ['气息像两节平滑相接的高铁车厢，没有顿挫卡壳。', '保持温厚中音位置，别因为句长而越唱越扁。', '手放肋骨确认气息匀速输出。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.64, ct: 0.44, closure: 0.62, ribExpansion: 0.76, diaphragmHold: 0.78 }
        }),
        makePhrase({
          id: 'sn_03c', part: '副歌③ · 十年之后', difficulty: '进阶', cameraView: 'tract', tSec: 76, biliDurSec: 6, chord: [56, 60, 63, 68],
          chars: ['十', '年', '之', '后', '我', '们', '是', '朋', '友', '还', '可', '以', '问', '候'],
          midis: [63, 65, 63, 60, 58, 60, 63, 65, 63, 61, 60, 61, 63, 61],
          durs:  [0.40, 0.40, 0.38, 0.50, 0.36, 0.36, 0.38, 0.42, 0.54, 0.36, 0.38, 0.38, 0.44, 0.80],
          marks: ['∨', '', '', '⚓', '', '', '', '○', '⚓', '', '', '', '○', '~'],
          oneThing: {
            tag: '柔和转折递进', title: '「还可以问候」音量比前一句微收两分，情绪更显释然克制',
            metaphors: ['强弱对比是陈奕迅唱功的灵魂，这一句要带一丝温柔笑意。', '嘴唇放松微聚圆，不要咬字过重。', '替最后一句最高音留足腰腹底气！'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'closure'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.60, ct: 0.50, softPalate: 0.78, ribExpansion: 0.78, diaphragmHold: 0.80 }
        }),
        makePhrase({
          id: 'sn_04', part: '副歌收尾 · 泣诉长音', difficulty: '进阶', cameraView: 'larynx', tSec: 82, biliDurSec: 7, chord: [51, 55, 58, 63],
          chars: ['只', '是', '那', '种', '温', '柔', '再', '也', '找', '不', '到'],
          midis: [63, 65, 68, 65, 63, 61, 60, 61, 63, 61, 60],
          durs:  [0.44, 0.44, 0.64, 0.46, 0.50, 0.52, 0.46, 0.44, 0.54, 0.48, 1.05],
          marks: ['∨', '', '○', '', '⚓', '', '', '', '○', '', '~'],
          oneThing: {
            tag: '最高音情绪克制', title: '「那」字情绪爆发点先做个半打哈欠空间，音色立刻变立体',
            metaphors: ['越深情越要稳住腰两侧，喉咙放松才唱得出陈奕迅的松弛磁感。', '最后「找不到」慢慢收轻，像叹息一样留白。', '用「6秒错对实验」对比一下松喉与顶喉的巨大差别！'],
            drillId: 'larynx', spotlight: { green: ['larynx', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.80, diaphragmHold: 0.82, ct: 0.64, ta: 0.50, softPalate: 0.82, jawDrop: 0.66 }
        })
      ]
    }),

    // 3. 周深《大鱼》
    buildRealSong({
      id: 'real_dayu',
      title: '大鱼',
      artist: '周深',
      style: '国风空灵 · 气声转轻盈头声',
      category: '气声叙事',
      key: 'F 大调',
      bpm: 68,
      range: 'C4 – G5',
      difficulty: '进阶',
      biliVocal:   { bvid: 'BV1hz42127S8', page: 1, label: '周深《大鱼》Hi-Res 录音室原唱' },
      biliBacking: { bvid: 'BV1JHzVYCEbT', page: 1, label: '周深《大鱼》动态简谱+纯伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'dy_01', part: '主歌 · 空灵气声', difficulty: '入门', cameraView: 'tract', tSec: 42, biliDurSec: 7, chord: [53, 57, 60],
          chars: ['海', '浪', '无', '声', '将', '夜', '幕', '深', '深', '淹', '没'],
          midis: [60, 62, 65, 64, 62, 60, 57, 60, 62, 64, 62],
          durs:  [0.52, 0.52, 0.54, 0.52, 0.46, 0.50, 0.52, 0.48, 0.48, 0.54, 0.98],
          marks: ['∨', '☁', '', '', '', '☁', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '可控柔气声', title: '带三分月光感柔气但绝不大口漏风，焦点聚在眉心',
            metaphors: ['像对着微凉玻璃轻轻哈出一丝细气，省气又干净。', '嘴角微微挂笑，声音轻飘但每一个字都清晰。', '手摸腰两侧确认气息匀速不瞬间泄光。'],
            drillId: 'closure', spotlight: { green: ['closure', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { closure: 0.38, softPalate: 0.78, ct: 0.56, ta: 0.36, ribExpansion: 0.72 }
        }),
        makePhrase({
          id: 'dy_02', part: '预副歌 · 凝望蓄势', difficulty: '入门', cameraView: 'tract', tSec: 63, biliDurSec: 6, chord: [50, 53, 57],
          chars: ['凝', '望', '你', '沉', '睡', '的', '轮', '廓'],
          midis: [62, 65, 64, 65, 69, 67, 65, 67],
          durs:  [0.54, 0.58, 0.46, 0.54, 0.66, 0.46, 0.64, 1.05],
          marks: ['∨', '○', '', '', '↗', '', '○', '⚓'],
          oneThing: {
            tag: '轻换声预备', title: '「沉睡」上行提前把音量降轻一格，像羽毛飘进副歌',
            metaphors: ['绝不要用厚重胸声硬冲，越往上声音越像细长笛声。', '后口腔像闻到清香一样悄悄撑高。', '提前为副歌留足三分余气。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['larynx'] }
          },
          targets: { ct: 0.70, ta: 0.34, softPalate: 0.84, lipRound: 0.62, ribExpansion: 0.78 }
        }),
        makePhrase({
          id: 'dy_03', part: '副歌① · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', tSec: 69, biliDurSec: 7, chord: [46, 53, 58, 62],
          chars: ['看', '海', '天', '一', '色', '听', '风', '起', '雨', '落'],
          midis: [65, 69, 72, 70, 69, 67, 69, 72, 74, 72],
          durs:  [0.48, 0.52, 0.64, 0.48, 0.52, 0.46, 0.50, 0.58, 0.74, 1.06],
          marks: ['∨', '', '↗', '', '', '', '↗', '○', '○', '~'],
          oneThing: {
            tag: '丝滑切头声', title: '「起、雨、落」用委屈轻哼「呜」的通道丝滑挂进头声，零断层',
            metaphors: ['音量先收轻一半！越轻巧气流越流畅，反而最仙气不破音。', '先点「3步偷渡」用纯「呜」滑一遍，立刻摸到周深式轻混通道。', '头顶想象打开一扇小天窗，声音从头顶轻飘出去。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['larynx'] }
          },
          proNote: '高声区轻混/头声（CT ≈ 0.86 / TA ≈ 0.26），高软腭拱起结合圆唇修饰避免挤压。',
          targets: { ct: 0.86, ta: 0.26, closure: 0.48, softPalate: 0.90, lipRound: 0.72, jawDrop: 0.70, ribExpansion: 0.82 }
        }),
        makePhrase({
          id: 'dy_03b', part: '副歌② · 展翅辽阔', difficulty: '进阶', cameraView: 'tract', tSec: 83, biliDurSec: 7, chord: [50, 53, 57, 62],
          chars: ['大', '鱼', '的', '翅', '膀', '已', '经', '太', '辽', '阔'],
          midis: [62, 65, 64, 65, 69, 67, 65, 64, 65, 67],
          durs:  [0.50, 0.54, 0.44, 0.50, 0.66, 0.48, 0.48, 0.52, 0.56, 0.98],
          marks: ['∨', '○', '', '', '↗', '', '', '', '○', '⚓'],
          oneThing: {
            tag: '辽阔头腔延展', title: '「翅膀」柔和撑开后口腔空间，顺滑过渡到后半段高潮',
            metaphors: ['想象展开双臂迎着海风，声道宽敞而松弛。', '不要急着收气，腰侧稳托到「辽阔」落稳。', '为下一句「怕你飞远去」预留轻盈头声支点。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.74, ta: 0.32, softPalate: 0.86, lipRound: 0.64, ribExpansion: 0.80 }
        }),
        makePhrase({
          id: 'dy_03c', part: '副歌③ · 柔美高潮', difficulty: '高音重点', cameraView: 'larynx', tSec: 97, biliDurSec: 7, chord: [53, 57, 60, 65],
          chars: ['怕', '你', '飞', '远', '去', '怕', '你', '离', '我', '而', '去'],
          midis: [72, 74, 72, 69, 67, 69, 72, 74, 72, 69, 67],
          durs:  [0.46, 0.46, 0.54, 0.54, 0.76, 0.46, 0.46, 0.54, 0.48, 0.48, 1.02],
          marks: ['∨', '', '○', '', '⚓', '∨', '', '○', '', '', '~'],
          oneThing: {
            tag: '高音轻柔连音', title: '「怕你飞远去」保持头声轻飘位置不往下掉重，柔韧如丝',
            metaphors: ['像在云层上轻轻滑步，不要每唱一个高音就往下砸回胸口。', '「远、离」微圆嘴唇，保护软腭高位空间。', '两个「怕你」之间轻轻补一口安稳腰侧气。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['larynx'] }
          },
          targets: { ct: 0.86, ta: 0.26, softPalate: 0.90, lipRound: 0.70, ribExpansion: 0.82 }
        }),
        makePhrase({
          id: 'dy_04', part: '副歌收尾 · 留白倾诉', difficulty: '进阶', cameraView: 'torso', tSec: 104, biliDurSec: 6, chord: [50, 53, 57, 62],
          chars: ['更', '怕', '你', '永', '远', '停', '留', '在', '这', '里'],
          midis: [69, 72, 70, 69, 67, 65, 67, 69, 67, 65],
          durs:  [0.46, 0.54, 0.46, 0.52, 0.52, 0.48, 0.52, 0.48, 0.50, 1.15],
          marks: ['∨', '○', '', '', '⚓', '', '', '☁', '', '~'],
          oneThing: {
            tag: '高转中顺滑落位', title: '从头声温柔滑回中音，像落叶轻贴水面毫无生硬卡顿',
            metaphors: ['下行旋律最怕气先散掉！腰侧撑住直到「这里」完全唱完。', '尾音带一丝气声留白，极富画面感。', '确认肩膀全程松沉。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.72, ta: 0.36, softPalate: 0.84, ribExpansion: 0.80, diaphragmHold: 0.82 }
        })
      ]
    }),

    // 4. G.E.M. 邓紫棋《光年之外》
    buildRealSong({
      id: 'real_guangnian',
      title: '光年之外',
      artist: 'G.E.M. 邓紫棋',
      style: '爆发力流行 · 强混高音标杆',
      category: '高音混声',
      key: 'E 大调',
      bpm: 88,
      range: 'B3 – E5',
      difficulty: '挑战',
      biliVocal:   { bvid: 'BV1oM411o72x', page: 1, label: '邓紫棋《光年之外》Hi-Res 录音室动态歌词版' },
      biliBacking: { bvid: 'BV1KfJ1zuEbP', page: 1, label: '邓紫棋《光年之外》高品质和声伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'gn_01', part: '主歌 · 律动低语', difficulty: '入门', cameraView: 'torso', tSec: 12, biliDurSec: 5, chord: [52, 56, 59],
          chars: ['感', '受', '停', '在', '我', '发', '端', '的', '指', '尖'],
          midis: [64, 66, 68, 66, 64, 66, 68, 69, 68, 66],
          durs:  [0.36, 0.36, 0.44, 0.36, 0.34, 0.38, 0.42, 0.36, 0.40, 0.78],
          marks: ['∨', '', '·', '', '', '', '↗', '○', '', '⚓'],
          oneThing: {
            tag: '轻弹节奏踩支点', title: '主歌别把音量推太满，每个重拍小腹轻弹蓄力',
            metaphors: ['像起跳前先轻屈膝盖，留足能量给爆发副歌。', '字头干脆利落，肩颈保持松沉。', '手摸腰侧感受每一次换气的弹性回弹。'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.70, diaphragmHold: 0.72, ta: 0.56, ct: 0.48 }
        }),
        makePhrase({
          id: 'gn_02', part: '副歌① · 乱世相遇', difficulty: '进阶', cameraView: 'tract', tSec: 45, biliDurSec: 5, chord: [57, 61, 64],
          chars: ['缘', '分', '让', '我', '们', '相', '遇', '乱', '世', '以', '外'],
          midis: [66, 68, 69, 68, 66, 68, 71, 69, 68, 69, 71],
          durs:  [0.36, 0.36, 0.40, 0.36, 0.34, 0.42, 0.48, 0.40, 0.40, 0.44, 0.78],
          marks: ['∨', '', '', '', '', '↗', '○', '', '', '↗', '⚓'],
          oneThing: {
            tag: '面罩聚光不咧嘴', title: '爬坡上行时把声音集中到鼻梁后方，千万别横着咧嘴',
            metaphors: ['闻花香挑起口腔后顶，高音就像打出去一束聚光灯。', '下巴自然垂落，别随着爬坡偷偷抬下巴！', '进高潮前做一次快速无声腰侧小吸气。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ct_ta'], red: ['neck_shoulders'] }
          },
          targets: { softPalate: 0.84, twang: 0.68, ct: 0.68, ta: 0.46, lipRound: 0.58 }
        }),
        makePhrase({
          id: 'gn_03', part: '副歌② · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', tSec: 50, biliDurSec: 6, chord: [52, 56, 59, 64],
          chars: ['命', '运', '却', '要', '我', '们', '危', '难', '中', '相', '爱'],
          midis: [68, 71, 73, 71, 68, 68, 71, 73, 75, 73, 71],
          durs:  [0.40, 0.40, 0.46, 0.40, 0.38, 0.38, 0.46, 0.48, 0.56, 0.48, 0.90],
          marks: ['∨', '', '↗', '', '', '', '○', '', '○', '', '⚓'],
          oneThing: {
            tag: '强混高音不撕嗓', title: '「危难中」爆发高音靠腰腹撑稳 + 面罩集中，绝不用嗓子硬喊',
            metaphors: ['想象声音像激光束从眉心射向远方，喉咙反而是空而凉的。', '男生可导入本地录屏/MP3 降 3–4 半音练顺肌肉记忆，绝不硬撕嗓！', '高音卡住了？立刻点「3步偷渡」先用「呜」打通无痛通道。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'diaphragm'], red: ['larynx', 'neck_shoulders'] }
          },
          proNote: '高能量混声（CT 0.84 / TA 0.46 + 高 Twang 0.78），通过面罩聚焦（2.8–3.5 kHz）换取穿透力，降低声门碰撞伤害。',
          targets: { ct: 0.84, ta: 0.46, closure: 0.66, softPalate: 0.88, twang: 0.78, jawDrop: 0.76, lipRound: 0.62, ribExpansion: 0.86, diaphragmHold: 0.88 }
        }),
        makePhrase({
          id: 'gn_03b', part: '副歌③ · 极速爆发', difficulty: '高音重点', cameraView: 'larynx', tSec: 67, biliDurSec: 5, chord: [49, 52, 56, 61],
          chars: ['没', '想', '到', '为', '了', '你', '我', '能', '疯', '狂', '到'],
          midis: [71, 73, 75, 73, 71, 68, 71, 73, 75, 76, 73],
          durs:  [0.36, 0.38, 0.46, 0.38, 0.36, 0.44, 0.36, 0.40, 0.48, 0.60, 0.84],
          marks: ['∨', '', '○', '', '', '⚓', '', '↗', '○', '○', '~'],
          oneThing: {
            tag: '惊喜偷气不耸肩', title: '高密高音前用 0.2 秒「突然看到惊喜」式无声吸气瞬间补满腰侧',
            metaphors: ['「疯狂到」嘴张竖圆两指宽，绝不横向拉扯嘴角。', '边唱边能轻轻点头或转头，就说明脖子没有代偿！', '配下方「肩颈解绑」实验效果立竿见影。'],
            drillId: 'neck_shoulders', spotlight: { green: ['diaphragm', 'ct_ta'], red: ['neck_shoulders', 'larynx'] }
          },
          targets: { ct: 0.88, ta: 0.42, softPalate: 0.90, twang: 0.80, jawDrop: 0.78, ribExpansion: 0.88 }
        }),
        makePhrase({
          id: 'gn_04', part: '副歌高潮 · 山崩海啸', difficulty: '高音重点', cameraView: 'larynx', tSec: 72, biliDurSec: 6, chord: [57, 61, 64, 69],
          chars: ['山', '崩', '海', '啸', '没', '有', '你', '根', '本', '不', '想', '逃'],
          midis: [75, 76, 75, 73, 71, 68, 71, 73, 71, 68, 71, 73],
          durs:  [0.42, 0.52, 0.42, 0.50, 0.36, 0.36, 0.42, 0.38, 0.38, 0.38, 0.44, 0.96],
          marks: ['∨', '○', '', '⚓', '', '', '↗', '○', '', '', '○', '~'],
          oneThing: {
            tag: '高潮爆发小腹托稳', title: '全曲最高「山崩海啸」靠腰腹核心稳顶、喉结绝不上蹿',
            metaphors: ['想象声音穿过头顶向整个体育场扩散，下巴越放松音色越炸！', '最后「逃」字小腹内收稳托，干脆利落收尾。', '录一段练后听听穿透力！'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'diaphragm'], red: ['larynx', 'neck_shoulders'] }
          },
          targets: { ct: 0.90, ta: 0.42, twang: 0.82, softPalate: 0.92, jawDrop: 0.80, ribExpansion: 0.88, diaphragmHold: 0.90 }
        }),
        makePhrase({
          id: 'gn_05', part: '副歌收尾 · 臂弯稳托', difficulty: '进阶', cameraView: 'tract', tSec: 89, biliDurSec: 8, chord: [52, 56, 59, 64],
          chars: ['一', '双', '围', '在', '我', '胸', '口', '的', '臂', '弯'],
          midis: [68, 71, 73, 71, 68, 71, 73, 71, 75, 73],
          durs:  [0.42, 0.42, 0.48, 0.40, 0.38, 0.46, 0.48, 0.38, 0.56, 0.96],
          marks: ['∨', '', '○', '', '', '↗', '○', '', '○', '~'],
          oneThing: {
            tag: '强弱回收稳住', title: '高潮后回落到宽广抒情，保持软腭高位让中音一样饱满透亮',
            metaphors: ['像风暴过后的星空，宽广、沉稳、零紧绷。', '腰侧保持稳撑到「臂弯」完全落稳。', '注意双肩自然下沉。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.78, ta: 0.46, softPalate: 0.86, ribExpansion: 0.82, diaphragmHold: 0.84 }
        })
      ]
    }),

    // 5. 买辣椒也用券《起风了》
    buildRealSong({
      id: 'real_qifengle',
      title: '起风了',
      artist: '买辣椒也用券',
      style: '青春燃系 · 快速换气与密集高音',
      category: '高音混声',
      key: 'Bb 大调',
      bpm: 116,
      range: 'F3 – C5',
      difficulty: '挑战',
      biliVocal:   { bvid: 'BV1MG4y1n7wn', page: 1, label: '买辣椒也用券《起风了》高音质原唱' },
      biliBacking: { bvid: 'BV1iK411Z75Q', page: 1, label: '买辣椒也用券《起风了》纯伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'qf_01', part: '主歌 · 青春轻快', difficulty: '入门', cameraView: 'torso', tSec: 26, biliDurSec: 6, chord: [58, 62, 65],
          chars: ['这', '一', '路', '上', '走', '走', '停', '停', '顺', '着', '少', '年'],
          midis: [62, 65, 65, 62, 65, 67, 65, 62, 60, 62, 65, 67],
          durs:  [0.34, 0.34, 0.40, 0.38, 0.38, 0.38, 0.44, 0.56, 0.36, 0.36, 0.42, 0.62],
          marks: ['∨', '', '·', '', '', '', '⚓', '', '∨', '', '', '○'],
          oneThing: {
            tag: '轻巧弹性咬字', title: '快歌最怕字字用力嚼！下巴垂松，只动嘴唇和舌尖轻轻带过',
            metaphors: ['像骑单车吹着微风，轻快又有弹性，千万别把每个字唱重。', '每个休止缝隙偷吸一小口，绝不憋到没气才大喘。', '手放肋骨两侧感受轻盈律动。'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'tongue_jaw'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.68, diaphragmHold: 0.70, jawDrop: 0.46, ta: 0.54, ct: 0.46 }
        }),
        makePhrase({
          id: 'qf_02', part: '预副歌 · 极速蓄能', difficulty: '进阶', cameraView: 'tract', tSec: 63, biliDurSec: 5, chord: [53, 57, 60],
          chars: ['如', '今', '走', '过', '这', '世', '间', '万', '般', '流', '连'],
          midis: [65, 67, 69, 70, 69, 67, 65, 67, 69, 70, 69],
          durs:  [0.36, 0.36, 0.40, 0.48, 0.36, 0.38, 0.42, 0.42, 0.44, 0.46, 0.72],
          marks: ['∨', '', '', '○', '', '', '', '↗', '○', '', '⚓'],
          oneThing: {
            tag: '气口踩进拍子', title: '把换气提前放进副歌前半拍，双肩纹丝不动',
            metaphors: ['嘴巴微张无声一吸就满，千万别发出刺耳的抽气声。', '「流连」留半口气直接顶进副歌高音！', '导入本地录屏/音频后可用「0.75×」慢速先把快节奏踩稳再加速。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.76, diaphragmHold: 0.78, softPalate: 0.80, ct: 0.66 }
        }),
        makePhrase({
          id: 'qf_03', part: '副歌① · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', tSec: 76, biliDurSec: 5, chord: [58, 62, 65, 70],
          chars: ['我', '曾', '难', '自', '拔', '于', '世', '界', '之', '大'],
          midis: [65, 67, 70, 72, 74, 72, 70, 67, 70, 72],
          durs:  [0.36, 0.38, 0.46, 0.42, 0.58, 0.38, 0.44, 0.46, 0.42, 0.84],
          marks: ['∨', '', '↗', '○', '○', '', '', '', '↗', '⚓'],
          oneThing: {
            tag: '密集高音轻盈挂', title: '「难自拔」连续上冲时音量轻一格、口型聚圆，像滑滑梯挂上去',
            metaphors: ['《起风了》副歌之所以累，是因为大家总想每个高音都使劲喊！', '只给「拔、大」一点重音，其余字轻飘飘一带而过。', '先用「3步偷渡」① 轻哼「呜」跑通一遍，立刻省力一半！'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'ribs'], red: ['larynx', 'neck_shoulders'] }
          },
          proNote: '116 BPM 高密换声段（Bb4–D5），通过轻音量低声门压 + 元音微圆修饰防止连续拉扯外喉肌。',
          targets: { ct: 0.84, ta: 0.36, closure: 0.56, softPalate: 0.86, lipRound: 0.68, jawDrop: 0.66, ribExpansion: 0.84 }
        }),
        makePhrase({
          id: 'qf_03b', part: '副歌② · 飞跃延展', difficulty: '高音重点', cameraView: 'larynx', tSec: 80, biliDurSec: 4, chord: [55, 58, 62, 67],
          chars: ['也', '沉', '溺', '于', '其', '中', '梦', '话'],
          midis: [65, 67, 70, 72, 74, 72, 70, 72],
          durs:  [0.34, 0.38, 0.46, 0.38, 0.46, 0.48, 0.50, 0.88],
          marks: ['∨', '', '↗', '○', '○', '', '⚓', '~'],
          oneThing: {
            tag: '高音不砸回胸口', title: '「沉溺于其中」保持轻盈头混位置，像放风筝一样稳拉着线',
            metaphors: ['腰侧持续外撑，千万别因为连续两句高音而越唱越耸肩。', '「梦话」两字微张竖圆，轻松飘出清亮感。', '趁尾拍极速补一口腰侧小气！'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'diaphragm'], red: ['larynx', 'neck_shoulders'] }
          },
          targets: { ct: 0.84, ta: 0.36, softPalate: 0.88, lipRound: 0.68, ribExpansion: 0.84 }
        }),
        makePhrase({
          id: 'qf_03c', part: '副歌③ · 随缘释怀', difficulty: '进阶', cameraView: 'tract', tSec: 96, biliDurSec: 6, chord: [51, 55, 58, 63],
          chars: ['心', '之', '所', '动', '且', '就', '随', '缘', '去', '吧'],
          midis: [65, 67, 69, 70, 69, 67, 65, 67, 69, 67],
          durs:  [0.40, 0.40, 0.44, 0.52, 0.40, 0.40, 0.44, 0.46, 0.50, 0.90],
          marks: ['∨', '', '', '○', '', '', '', '↗', '○', '~'],
          oneThing: {
            tag: '舒展放松减压', title: '进入洒脱收束句，顺势把喉咙彻底松开，气息流畅呼吸感拉满',
            metaphors: ['像在晚风里深吸一口清爽空气，声音温暖通透。', '「去吧」嘴角微抬微笑收尾，音准绝不往下掉。', '感受高音过后的轻松释怀！'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.72, ta: 0.42, softPalate: 0.84, ribExpansion: 0.80 }
        }),
        makePhrase({
          id: 'qf_04', part: '尾声高潮 · 晚风白发', difficulty: '高音重点', cameraView: 'full', tSec: 220, biliDurSec: 5, chord: [55, 58, 62, 67],
          chars: ['晚', '风', '吹', '起', '你', '鬓', '间', '的', '白', '发'],
          midis: [70, 72, 70, 67, 65, 67, 70, 67, 65, 67],
          durs:  [0.40, 0.42, 0.44, 0.42, 0.36, 0.42, 0.46, 0.34, 0.46, 0.88],
          marks: ['∨', '○', '', '⚓', '', '↗', '○', '', '', '~'],
          oneThing: {
            tag: '笑肌收尾不掉音', title: '尾声主歌回归柔和发问，嘴角微抬微笑收尾音准极稳',
            metaphors: ['像在晚风里温柔诉说，尾音靠小腹轻收拖住。', '放松肩颈，体会高潮之后舒展通透的释放感。', '唱完留 1 秒余韵再松气！'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.78, diaphragmHold: 0.82, lowerAbs: 0.74, softPalate: 0.82, ct: 0.68 }
        })
      ]
    }),

    // 6. 刘若英《后来》
    buildRealSong({
      id: 'real_houlai',
      title: '后来',
      artist: '刘若英',
      style: 'KTV 全民合唱金曲 · 情感递进',
      category: '入门必唱',
      key: 'Eb 大调',
      bpm: 76,
      range: 'Bb3 – Eb5',
      difficulty: '入门',
      biliVocal:   { bvid: 'BV1Tp84z7E5k', page: 1, label: '刘若英《后来》4K Hi-Res 录音室原唱' },
      biliBacking: { bvid: 'BV1Wg4y1m717', page: 1, label: '刘若英《后来》KTV 原版伴奏' },
      defaultPhraseIndex: 0,
      phrases: [
        makePhrase({
          id: 'hl_03', part: '开篇副歌 · 建议先唱', difficulty: '进阶', cameraView: 'larynx', tSec: 12, biliDurSec: 7, chord: [51, 55, 58, 63],
          chars: ['后', '来', '我', '总', '算', '学', '会', '了', '如', '何', '去', '爱'],
          midis: [67, 70, 67, 65, 67, 70, 72, 70, 67, 65, 63, 65],
          durs:  [0.48, 0.58, 0.38, 0.42, 0.44, 0.46, 0.56, 0.38, 0.44, 0.44, 0.48, 0.98],
          marks: ['∨', '○', '', '', '', '↗', '○', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '副歌开口立起来', title: '「后来」第一拍就撑起微笑后口腔，唱「会」字微竖圆不喊白嗓',
            metaphors: ['「后来」像温柔呼唤远处的朋友，声音自然有穿透力。', '「学会了」高点嘴微圆，避免扁白大白嗓！', '这句零基础女生和降调男生都极易唱出动人质感。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ct_ta'], red: ['larynx'] }
          },
          targets: { softPalate: 0.84, lipRound: 0.60, ct: 0.66, ta: 0.48, ribExpansion: 0.78, diaphragmHold: 0.80 }
        }),
        makePhrase({
          id: 'hl_03b', part: '副歌② · 温柔承接', difficulty: '进阶', cameraView: 'tract', tSec: 19, biliDurSec: 6, chord: [48, 51, 55, 60],
          chars: ['可', '惜', '你', '早', '已', '远', '去', '消', '失', '在', '人', '海'],
          midis: [65, 67, 65, 63, 65, 67, 65, 63, 60, 58, 60, 63],
          durs:  [0.38, 0.42, 0.38, 0.44, 0.42, 0.48, 0.58, 0.42, 0.42, 0.38, 0.44, 0.88],
          marks: ['∨', '', '', '○', '', '⚓', '', '∨', '', '', '☁', '~'],
          oneThing: {
            tag: '中音温润连贯', title: '从高点温柔落下来，保持微笑共鸣不塌成闷白声',
            metaphors: ['「远去」后轻吸半口气，再柔柔送出「消失在人海」。', '像隔着时光轻轻挥手，声音柔而有底气。', '肩颈始终放松自然。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { softPalate: 0.78, ribExpansion: 0.76, diaphragmHold: 0.78, ct: 0.54 }
        }),
        makePhrase({
          id: 'hl_03c', part: '副歌③ · 泪光再起', difficulty: '进阶', cameraView: 'larynx', tSec: 25, biliDurSec: 7, chord: [51, 55, 58, 63],
          chars: ['后', '来', '终', '于', '在', '眼', '泪', '中', '明', '白'],
          midis: [67, 70, 67, 65, 67, 70, 72, 70, 67, 65],
          durs:  [0.48, 0.56, 0.42, 0.42, 0.42, 0.48, 0.58, 0.46, 0.50, 0.96],
          marks: ['∨', '○', '', '', '', '↗', '○', '', '⚓', '~'],
          oneThing: {
            tag: '二度高点更从容', title: '「眼泪中」比第一句情绪更深一分，但喉咙反而更松更圆',
            metaphors: ['用腰腹撑出饱满度，绝不要靠掐嗓子挤出哭腔。', '「明白」稳稳托住，无缝接进最后一句副歌高潮。', '提前为下一句留足三分气！'],
            drillId: 'larynx', spotlight: { green: ['larynx', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { softPalate: 0.84, lipRound: 0.62, ct: 0.68, ribExpansion: 0.80, diaphragmHold: 0.82 }
        }),
        makePhrase({
          id: 'hl_04', part: '副歌④ · 眼泪释怀', difficulty: '高音重点', cameraView: 'larynx', tSec: 32, biliDurSec: 6, chord: [56, 60, 63, 68],
          chars: ['有', '些', '人', '一', '旦', '错', '过', '就', '不', '再'],
          midis: [67, 70, 72, 70, 68, 67, 65, 63, 65, 63],
          durs:  [0.42, 0.42, 0.58, 0.42, 0.46, 0.46, 0.46, 0.42, 0.48, 1.05],
          marks: ['∨', '', '○', '', '', '⚓', '', '', '', '~'],
          oneThing: {
            tag: '尾音渐弱稳托', title: '「一旦错过」声音饱满，到「不再」顺滑收轻不抖',
            metaphors: ['像站在台风过后的宁静海边，气托稳、喉咙彻底放松。', '最后一个「再」字小腹微微内收 1 厘米，尾音立刻干净动听。', '试试录一下练前/练后对比，进步非常明显！'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'larynx'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.80, diaphragmHold: 0.84, lowerAbs: 0.74, softPalate: 0.82, ct: 0.68 }
        }),
        makePhrase({
          id: 'hl_01', part: '主歌 · 温柔回忆', difficulty: '入门', cameraView: 'torso', tSec: 40, biliDurSec: 11, chord: [51, 55, 58],
          chars: ['栀', '子', '花', '白', '花', '瓣', '落', '在', '我', '蓝', '色', '百', '褶', '裙', '上'],
          midis: [63, 63, 63, 65, 67, 65, 63, 60, 58, 60, 63, 65, 63, 63, 63],
          durs:  [0.46, 0.42, 0.52, 0.46, 0.48, 0.64, 0.44, 0.44, 0.42, 0.46, 0.46, 0.48, 0.48, 0.48, 0.96],
          marks: ['∨', '', '', '', '○', '⚓', '∨', '', '', '', '', '', '', '', '~'],
          oneThing: {
            tag: '清澈叙事感', title: '像轻声念一封旧信，后槽牙微松，字字清晰又温柔',
            metaphors: ['「花瓣」后悄悄补半口腰侧气，后面 9 个字就会特别从容。', '不用刻意学撕裂或哭腔，自然干净最打动人。', '手放胸口感受平稳放松的起伏。'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.64, diaphragmHold: 0.66, ta: 0.56, ct: 0.38 }
        }),
        makePhrase({
          id: 'hl_02', part: '预副歌 · 情起上扬', difficulty: '入门', cameraView: 'tract', tSec: 91, biliDurSec: 11, chord: [48, 51, 55],
          chars: ['那', '时', '候', '的', '爱', '情', '为', '什', '么', '就', '能', '那', '样', '简', '单'],
          midis: [65, 67, 68, 67, 65, 63, 60, 63, 65, 67, 68, 67, 65, 63, 65],
          durs:  [0.44, 0.44, 0.50, 0.40, 0.52, 0.66, 0.44, 0.44, 0.42, 0.46, 0.48, 0.48, 0.48, 0.50, 0.96],
          marks: ['∨', '', '○', '', '⚓', '', '∨', '', '', '', '○', '', '', '', '⚓'],
          oneThing: {
            tag: '长乐句分段呼吸', title: '在「爱情」后留一个轻巧气口，声音保持明亮微笑感',
            metaphors: ['口型不要扁着笑，像含着一小口温水微笑着往外送。', '气息跟着旋律起伏，越到「简单」越要稳住腰侧。', '肩膀垂沉如水，绝不耸肩吸气。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { softPalate: 0.76, ribExpansion: 0.72, diaphragmHold: 0.74, ct: 0.52 }
        })
      ]
    }),

    // 7. 陈奕迅《孤勇者》
    buildRealSong({
      id: 'real_guyongzhe',
      title: '孤勇者',
      artist: '陈奕迅',
      style: '燃系摇滚流行 · 爆发力混声',
      category: '高音混声',
      key: 'Bb 大调',
      bpm: 84,
      range: 'C3 – A4',
      difficulty: '进阶',
      biliVocal:   { bvid: 'BV1ifUDBREF3', page: 1, label: '陈奕迅《孤勇者》Hi-Res 无损原唱' },
      biliBacking: { bvid: 'BV1K5pge9E8t', page: 1, label: '陈奕迅《孤勇者》KTV 伴奏字幕版' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'gy_01', part: '主歌 · 低沉叙事', difficulty: '入门', cameraView: 'torso', tSec: 18, biliDurSec: 7, chord: [55, 58, 62],
          chars: ['都', '是', '勇', '敢', '的', '你', '额', '头', '的', '伤', '口'],
          midis: [55, 58, 62, 60, 58, 55, 58, 62, 60, 58, 55],
          durs:  [0.44, 0.42, 0.48, 0.46, 0.36, 0.62, 0.44, 0.46, 0.38, 0.48, 0.86],
          marks: ['∨', '', '⚓', '', '', '☁', '∨', '', '', '⚓', ''],
          oneThing: {
            tag: '低沉克制蓄力', title: '低音区保持喉结松稳、下巴平视，蓄出电影开场的张力',
            metaphors: ['低音千万别往喉咙里吞，让胸口稳稳振动就行。', '「都是」带一点沉稳颗粒感，替后面副歌留出巨大反差。', '两肋悄悄外撑，呼吸深而安静。'],
            drillId: 'larynx', spotlight: { green: ['larynx', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.72, ct: 0.28, closure: 0.60, larynxHeight: -0.04, ribExpansion: 0.68 }
        }),
        makePhrase({
          id: 'gy_02', part: '预副歌 · 节奏点燃', difficulty: '进阶', cameraView: 'tract', tSec: 44, biliDurSec: 8, chord: [51, 55, 58],
          chars: ['他', '们', '说', '要', '带', '着', '光', '驯', '服', '每', '一', '头', '怪', '兽'],
          midis: [58, 60, 62, 62, 65, 62, 60, 58, 60, 62, 62, 65, 67, 65],
          durs:  [0.36, 0.36, 0.46, 0.38, 0.42, 0.36, 0.56, 0.38, 0.38, 0.38, 0.36, 0.44, 0.48, 0.78],
          marks: ['∨', '', '·', '', '⚓', '', '○', '∨', '', '', '', '↗', '○', '⚓'],
          oneThing: {
            tag: '短促腹弹蓄势', title: '每个重音字靠小腹轻弹顶出力量，肩膀和脖子绝不僵硬',
            metaphors: ['像战鼓轻敲在肚子上，而不是死掐喉咙。', '「怪兽」把口腔后顶挑起，无缝点火进副歌！', '提前确认脖子还能左右轻松转头。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.76, diaphragmHold: 0.80, lowerAbs: 0.72, twang: 0.62, softPalate: 0.78 }
        }),
        makePhrase({
          id: 'gy_03', part: '副歌① · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', tSec: 74, biliDurSec: 7, chord: [58, 62, 65, 70],
          chars: ['爱', '你', '孤', '身', '走', '暗', '巷', '爱', '你', '不', '跪', '的', '模', '样'],
          midis: [65, 67, 70, 70, 67, 65, 67, 65, 67, 70, 70, 67, 65, 62],
          durs:  [0.42, 0.40, 0.46, 0.46, 0.44, 0.46, 0.68, 0.40, 0.40, 0.44, 0.48, 0.38, 0.46, 0.90],
          marks: ['∨', '', '○', '⚓', '', '', '○', '∨', '', '○', '⚓', '', '', '~'],
          oneThing: {
            tag: '燃系强混不吼嗓', title: '「孤身、不跪」用面罩集中 + 腰腹外撑推出力量，绝不仰头青筋暴起',
            metaphors: ['想象力量 80% 在腰两侧、20% 聚在鼻梁面罩，喉咙只当通畅水管！', '唱「暗巷、模样」口型竖着打开，避免大白嗓撕喊。', '导入本地录屏/音频后可降 2 半音练顺肌肉记忆，再挑战原调！'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'diaphragm'], red: ['neck_shoulders', 'larynx'] }
          },
          proNote: '典型男声强混声区（F4–Bb4），以腰腹支撑与面罩 Twang 替代声门硬撞，保护声带耐力。',
          targets: { ct: 0.76, ta: 0.54, closure: 0.68, twang: 0.74, softPalate: 0.84, jawDrop: 0.72, ribExpansion: 0.86, diaphragmHold: 0.86 }
        }),
        makePhrase({
          id: 'gy_03b', part: '副歌② · 绝望对峙', difficulty: '高音重点', cameraView: 'larynx', tSec: 81, biliDurSec: 7, chord: [55, 58, 62, 67],
          chars: ['爱', '你', '对', '峙', '过', '绝', '望', '不', '肯', '哭', '一', '场'],
          midis: [65, 67, 70, 70, 67, 65, 67, 65, 67, 70, 67, 65],
          durs:  [0.42, 0.40, 0.46, 0.46, 0.42, 0.48, 0.68, 0.42, 0.44, 0.52, 0.46, 0.94],
          marks: ['∨', '', '○', '⚓', '', '', '○', '∨', '', '○', '', '~'],
          oneThing: {
            tag: '连续高音护嗓', title: '「对峙、哭一场」下巴自然垂松，绝不越唱越仰头挤紧喉咙',
            metaphors: ['把力量想象成稳稳往下踩地，而不是往上顶嗓子！', '「绝望」后迅速松肚皮补半口气。', '保持后口腔空间，音色越唱越有英雄气场。'],
            drillId: 'larynx', spotlight: { green: ['larynx', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.76, ta: 0.52, twang: 0.74, softPalate: 0.84, ribExpansion: 0.86, diaphragmHold: 0.86 }
        }),
        makePhrase({
          id: 'gy_03c', part: '副歌③ · 呐喊前行', difficulty: '高音重点', cameraView: 'torso', tSec: 88, biliDurSec: 7, chord: [51, 55, 58, 63],
          chars: ['爱', '你', '破', '烂', '的', '衣', '裳', '却', '敢', '堵', '命', '运', '的', '枪'],
          midis: [65, 67, 70, 70, 67, 65, 67, 65, 67, 70, 72, 70, 67, 65],
          durs:  [0.38, 0.38, 0.44, 0.44, 0.36, 0.44, 0.60, 0.38, 0.42, 0.46, 0.52, 0.44, 0.38, 0.90],
          marks: ['∨', '', '○', '', '', '', '⚓', '∨', '', '↗', '○', '', '', '~'],
          oneThing: {
            tag: '核心稳托冲高', title: '「命运的枪」小腹像踩油门一样均匀推稳，高点顺畅亮出',
            metaphors: ['口型微竖圆，别横着撕扯嘴角。', '肩膀沉住不动，把震撼感留给声音本身！', '蓄满一口腰侧气准备接「去吗？配吗？」。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ct_ta'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.80, ta: 0.50, twang: 0.76, softPalate: 0.86, ribExpansion: 0.86 }
        }),
        makePhrase({
          id: 'gy_04', part: '副歌呐喊 · 终极释放', difficulty: '高音重点', cameraView: 'larynx', tSec: 96, biliDurSec: 7, chord: [53, 57, 60, 65],
          chars: ['去', '吗', '配', '吗', '这', '褴', '褛', '的', '披', '风'],
          midis: [70, 67, 70, 67, 65, 67, 70, 67, 65, 67],
          durs:  [0.46, 0.56, 0.46, 0.56, 0.40, 0.44, 0.48, 0.38, 0.48, 0.96],
          marks: ['∨', '·', '∨', '·', '', '', '○', '', '⚓', '~'],
          oneThing: {
            tag: '短音弹性爆发', title: '「去吗？配吗？」靠肚子瞬间一弹收干净，嗓子一点都不费力',
            metaphors: ['像在空旷山谷里短促有力地喊「嘿！」，发力全在腰腹核心。', '两个问句之间迅速松肚子自然吸进一小口气。', '唱完立刻用慢摇头确认肩颈零紧张！'],
            drillId: 'neck_shoulders', spotlight: { green: ['diaphragm', 'ct_ta'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.84, diaphragmHold: 0.86, lowerAbs: 0.80, ct: 0.74, twang: 0.76 }
        })
      ]
    }),

    // 8. 周杰伦《稻香》
    buildRealSong({
      id: 'real_daoxiang',
      title: '稻香',
      artist: '周杰伦',
      style: '轻快说唱抒情 · 咬字与律动入门',
      category: '入门必唱',
      key: 'A 大调',
      bpm: 92,
      range: 'E3 – A4',
      difficulty: '入门',
      biliVocal:   { bvid: 'BV1Qyt6zQEG9', page: 1, label: '周杰伦《稻香》Hi-Res 录音室原唱 (03:44)' },
      biliBacking: { bvid: 'BV1Qs421g7CF', page: 1, label: '周杰伦《稻香》动态歌词纯伴奏' },
      defaultPhraseIndex: 1,
      phrases: [
        makePhrase({
          id: 'dx_01', part: '主歌 · 轻快说唱', difficulty: '入门', cameraView: 'tract', tSec: 31, biliDurSec: 4, chord: [57, 61, 64],
          chars: ['对', '这', '个', '世', '界', '如', '果', '你', '有', '太', '多', '的', '抱', '怨'],
          midis: [61, 61, 61, 64, 61, 57, 57, 57, 61, 64, 61, 57, 59, 57],
          durs:  [0.24, 0.22, 0.22, 0.28, 0.30, 0.24, 0.24, 0.24, 0.26, 0.28, 0.28, 0.22, 0.32, 0.56],
          marks: ['∨', '', '', '·', '', '', '', '', '', '·', '', '', '', '⚓'],
          oneThing: {
            tag: '快嘴松下巴', title: '快节奏最忌咬牙切齿！下巴垂松，只动嘴唇和舌尖轻轻带过',
            metaphors: ['像跟好朋友边散步边轻松吐槽，嘴里完全不打结。', '每四拍轻踩一下律动，气息稳在肚子上。', '如果嘴跟不上，用本地真歌开「0.75×」慢放练两遍立刻顺溜！'],
            drillId: 'larynx', spotlight: { green: ['tongue_jaw', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { jawDrop: 0.46, tongueRetraction: 0.04, ribExpansion: 0.66, ta: 0.58, ct: 0.34 }
        }),
        makePhrase({
          id: 'dx_03', part: '副歌① · 建议先唱', difficulty: '入门', cameraView: 'full', tSec: 54, biliDurSec: 4, chord: [57, 61, 64, 69],
          chars: ['还', '记', '得', '你', '说', '家', '是', '唯', '一', '的', '城', '堡'],
          midis: [64, 66, 64, 61, 64, 69, 68, 66, 64, 61, 64, 66],
          durs:  [0.26, 0.28, 0.26, 0.28, 0.32, 0.42, 0.28, 0.30, 0.28, 0.26, 0.34, 0.64],
          marks: ['∨', '', '', '', '', '○', '', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '阳光轻混上扬', title: '「家」字跳上去时像抛起一只纸飞机，轻快明亮绝不重砸',
            metaphors: ['嘴巴竖微圆，让「家」字顺着笑肌轻挂出来！', '这首歌音域超级友好，是 KTV 零失误热场神曲。', '保持肩颈松弛摇摆，律动感自然就出来了。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.64, ta: 0.48, softPalate: 0.80, ribExpansion: 0.76, diaphragmHold: 0.78 }
        }),
        makePhrase({
          id: 'dx_03b', part: '副歌② · 轻快奔跑', difficulty: '入门', cameraView: 'torso', tSec: 58, biliDurSec: 3, chord: [54, 57, 61, 66],
          chars: ['随', '着', '稻', '香', '河', '流', '继', '续', '奔', '跑'],
          midis: [64, 64, 66, 64, 61, 64, 66, 64, 61, 59],
          durs:  [0.26, 0.26, 0.30, 0.30, 0.28, 0.30, 0.28, 0.28, 0.32, 0.56],
          marks: ['∨', '', '○', '', '', '', '·', '', '⚓', '~'],
          oneThing: {
            tag: '弹性律动不沉重', title: '字头轻弹像踩着节拍轻跑，气息连成一条欢快的曲线',
            metaphors: ['下巴始终保持松软，不要把「稻香、奔跑」唱得死板生硬。', '尾音顺滑接「微微笑」。', '非常适合用来练轻快流行咬字！'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'tongue_jaw'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.56, ta: 0.50, softPalate: 0.78, ribExpansion: 0.74 }
        }),
        makePhrase({
          id: 'dx_03c', part: '副歌③ · 温暖微笑', difficulty: '入门', cameraView: 'tract', tSec: 61, biliDurSec: 5, chord: [50, 54, 57, 62],
          chars: ['微', '微', '笑', '小', '时', '候', '的', '梦', '我', '知', '道'],
          midis: [61, 64, 66, 64, 61, 64, 61, 64, 61, 59, 57],
          durs:  [0.34, 0.34, 0.50, 0.32, 0.32, 0.38, 0.30, 0.42, 0.34, 0.38, 0.76],
          marks: ['∨', '', '○', '', '', '', '', '⚓', '', '', '~'],
          oneThing: {
            tag: '甜亮微笑位置', title: '「微微笑」嘴角轻扬，把声音稳稳留在温暖明亮的前方共鸣点',
            metaphors: ['像回忆起童年暑假的微风，轻松又治愈。', '最后「我知道」自然收轻，引出「不要哭」。', '手放胸口与腰侧感受轻松自在的呼吸！'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { softPalate: 0.80, ribExpansion: 0.74, diaphragmHold: 0.76 }
        }),
        makePhrase({
          id: 'dx_02', part: '副歌④ · 萤火虫逃跑', difficulty: '入门', cameraView: 'tract', tSec: 66, biliDurSec: 4, chord: [54, 57, 61],
          chars: ['不', '要', '哭', '让', '萤', '火', '虫', '带', '着', '你', '逃', '跑'],
          midis: [64, 61, 59, 57, 59, 61, 64, 61, 59, 57, 59, 61],
          durs:  [0.28, 0.28, 0.42, 0.26, 0.28, 0.28, 0.32, 0.30, 0.26, 0.26, 0.34, 0.62],
          marks: ['∨', '', '⚓', '', '', '○', '', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '带笑明亮共鸣', title: '嘴角微微扬起唱「不要哭」，声音瞬间充满阳光弹性',
            metaphors: ['苹果肌一抬，声音自动跑到前面，不会闷在喉咙里。', '节奏轻快跳跃，绝不拖拍。', '「逃跑」稳住气口准备接最后一句「回家吧」！'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { softPalate: 0.76, twang: 0.56, ribExpansion: 0.72 }
        }),
        makePhrase({
          id: 'dx_04', part: '副歌收尾 · 温暖回归', difficulty: '入门', cameraView: 'torso', tSec: 72, biliDurSec: 5, chord: [52, 56, 59, 64],
          chars: ['回', '家', '吧', '回', '到', '最', '初', '的', '美', '好'],
          midis: [64, 66, 64, 61, 64, 66, 64, 61, 59, 57],
          durs:  [0.36, 0.44, 0.50, 0.36, 0.38, 0.44, 0.42, 0.34, 0.46, 0.92],
          marks: ['∨', '○', '⚓', '∨', '', '○', '', '', '⚓', '~'],
          oneThing: {
            tag: '温暖连贯收尾', title: '「回家吧」温柔一呼，后半句连成一条平滑弧线落稳',
            metaphors: ['像在金色稻田里深呼吸，声音松弛温暖没有一丝紧绷。', '尾音「美好」腰腹稳托住，让音准稳稳停在 A 调根音上。', '恭喜！这首是最适合新手完整拿下全曲的曲目之一。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.72, diaphragmHold: 0.76, softPalate: 0.76 }
        })
      ]
    }),

    // 9. 薛之谦《演员》
    buildRealSong({
      id: 'real_yanyuan',
      title: '演员',
      artist: '薛之谦',
      style: '深情流行情歌 · 强弱对比与气口艺术',
      category: '经典情歌',
      key: 'Bb 大调',
      bpm: 74,
      range: 'D3 – G4',
      difficulty: '进阶',
      biliVocal:   { bvid: 'BV1vP4y1R75b', page: 1, label: '薛之谦《演员》无损录音室完整原唱' },
      biliBacking: { bvid: 'BV1HmHtecExY', page: 1, label: '薛之谦《演员》KARAOKE KTV伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'yy_01', part: '主歌 · 贴耳诉说', difficulty: '入门', cameraView: 'torso', tSec: 21, biliDurSec: 9, chord: [58, 62, 65],
          chars: ['简', '单', '点', '说', '话', '的', '方', '式', '简', '单', '点'],
          midis: [58, 60, 62, 58, 60, 58, 55, 58, 58, 60, 62],
          durs:  [0.48, 0.48, 0.82, 0.44, 0.48, 0.38, 0.48, 0.62, 0.48, 0.48, 0.96],
          marks: ['∨', '', '☁', '∨', '', '', '', '⚓', '∨', '', '~'],
          oneThing: {
            tag: '极低气量贴耳感', title: '用几乎接近悄悄话的轻音量起音，但每个字带清晰气泡焦点',
            metaphors: ['想象麦克风就离嘴 5 厘米，轻轻叹出「简单点」。', '声带像气泡音那样轻巧贴合，温柔却不发虚。', '越克制，后面的副歌爆发才越炸裂！'],
            drillId: 'closure', spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { closure: 0.54, ta: 0.66, ct: 0.28, ribExpansion: 0.64 }
        }),
        makePhrase({
          id: 'yy_02', part: '预副歌 · 情绪堆叠', difficulty: '进阶', cameraView: 'tract', tSec: 42, biliDurSec: 9, chord: [55, 58, 62],
          chars: ['没', '意', '见', '我', '只', '想', '看', '看', '你', '怎', '么', '圆'],
          midis: [62, 65, 67, 62, 60, 62, 65, 62, 60, 58, 60, 62],
          durs:  [0.46, 0.48, 0.72, 0.42, 0.46, 0.48, 0.52, 0.46, 0.46, 0.46, 0.46, 0.96],
          marks: ['∨', '', '⚓', '', '', '', '○', '', '', '', '', '⚓'],
          oneThing: {
            tag: '弱中带韧蓄力', title: '音量从 3 分推到 6 分，靠腰侧扩张而不是收紧喉咙',
            metaphors: ['像慢慢拉满一张弓，力气全蓄在腰腹两侧。', '「怎么圆」字尾保留空间，准备一秒切入副歌！', '确认下巴松弛没有往前伸。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.74, diaphragmHold: 0.76, softPalate: 0.74, ct: 0.48 }
        }),
        makePhrase({
          id: 'yy_03', part: '副歌① · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', tSec: 62, biliDurSec: 6, chord: [51, 55, 58, 63],
          chars: ['该', '配', '合', '你', '演', '出', '的', '我', '演', '视', '而', '不', '见'],
          midis: [62, 65, 67, 65, 67, 70, 67, 65, 67, 70, 67, 65, 62],
          durs:  [0.38, 0.40, 0.38, 0.36, 0.42, 0.50, 0.34, 0.36, 0.42, 0.56, 0.40, 0.42, 0.86],
          marks: ['∨', '', '↗', '', '', '○', '', '', '↗', '○', '', '⚓', '~'],
          oneThing: {
            tag: '重情绪轻喉咙', title: '「演出、视而不见」高点靠腹压与圆口型顶出爆发力，绝不挤破嗓',
            metaphors: ['「演、视」高音口型竖圆，声音往前挂在鼻梁后方。', '情绪越痛心，脖子反而越松——这样才能唱出深情又高级的撕裂感。', '卡在「视而不见」？点「听两字」配合「3步偷渡」一分钟顺通！'],
            drillId: 'larynx', spotlight: { green: ['larynx', 'diaphragm'], red: ['neck_shoulders'] }
          },
          proNote: '副歌在男声核心换声点（F4–Bb4）反复盘旋，维持低喉位半打哈欠空间可大幅缓解连续演唱的咽喉疲劳。',
          targets: { ct: 0.72, ta: 0.50, closure: 0.64, softPalate: 0.84, jawDrop: 0.70, lipRound: 0.60, ribExpansion: 0.82, diaphragmHold: 0.84 }
        }),
        makePhrase({
          id: 'yy_03b', part: '副歌② · 即兴表演', difficulty: '高音重点', cameraView: 'larynx', tSec: 68, biliDurSec: 5, chord: [53, 57, 60, 65],
          chars: ['在', '逼', '一', '个', '最', '爱', '你', '的', '人', '即', '兴', '表', '演'],
          midis: [62, 65, 67, 65, 67, 70, 67, 65, 67, 70, 67, 65, 62],
          durs:  [0.34, 0.38, 0.34, 0.34, 0.40, 0.48, 0.36, 0.32, 0.40, 0.42, 0.38, 0.40, 0.80],
          marks: ['∨', '', '↗', '', '', '○', '', '', '⚓', '↗', '○', '', '~'],
          oneThing: {
            tag: '连续高音腰腹接力', title: '「最爱你、即兴」两次上扬靠腰侧二次弹撑，绝不靠脖子硬扯',
            metaphors: ['唱「逼、爱」时下巴放松下挂，留出后口腔垂直空间。', '情绪充沛但呼吸有节奏，句末「表演」稳托收住。', '趁换气间隙轻轻沉一下肩膀。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'larynx'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.72, ta: 0.50, softPalate: 0.84, ribExpansion: 0.84, diaphragmHold: 0.84 }
        }),
        makePhrase({
          id: 'yy_03c', part: '副歌③ · 痛心发问', difficulty: '进阶', cameraView: 'tract', tSec: 73, biliDurSec: 5, chord: [55, 58, 62, 67],
          chars: ['什', '么', '时', '候', '我', '们', '开', '始', '收', '起', '了', '底', '线'],
          midis: [62, 65, 67, 67, 65, 62, 65, 67, 70, 67, 65, 62, 65],
          durs:  [0.34, 0.34, 0.38, 0.40, 0.34, 0.34, 0.38, 0.40, 0.48, 0.38, 0.34, 0.40, 0.80],
          marks: ['∨', '', '○', '', '', '', '↗', '', '○', '', '', '⚓', '~'],
          oneThing: {
            tag: '克制推进蓄势', title: '「收起了底线」语气真挚带呼吸感，不要每句都用 100% 音量吼',
            metaphors: ['把音量收到 7 分，情感反而更戳人心！', '「底线」稳住气息，准备最后一句由强转弱的叹息杀招。', '注意保持咬字清晰轻巧。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'closure'], red: ['neck_shoulders'] }
          },
          targets: { ct: 0.68, ta: 0.50, softPalate: 0.82, ribExpansion: 0.80 }
        }),
        makePhrase({
          id: 'yy_04', part: '副歌收尾 · 叹息留白', difficulty: '进阶', cameraView: 'torso', tSec: 83, biliDurSec: 6, chord: [53, 57, 60, 65],
          chars: ['可', '你', '曾', '经', '那', '么', '爱', '我', '干', '嘛', '演', '出', '细', '节'],
          midis: [65, 67, 70, 67, 65, 62, 65, 62, 60, 62, 65, 62, 60, 58],
          durs:  [0.34, 0.34, 0.44, 0.38, 0.40, 0.34, 0.46, 0.40, 0.36, 0.38, 0.42, 0.40, 0.42, 0.90],
          marks: ['∨', '', '○', '', '', '', '⚓', '', '☁', '', '', '', '', '~'],
          oneThing: {
            tag: '由强转弱叹息收', title: '前半句饱满、到「干嘛演出细节」瞬间卸力转柔，高级感拉满',
            metaphors: ['强弱反差是情歌最好听的秘密：收轻时腰腹依然稳托，声音细而不断。', '最后一个「节」字像轻轻叹一口气自然淡出。', '用「录练前 / 录练后」听听强弱层次的变化！'],
            drillId: 'closure', spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.76, diaphragmHold: 0.80, closure: 0.50, softPalate: 0.78 }
        })
      ]
    }),

    // 10. 毛不易《消愁》
    buildRealSong({
      id: 'real_xiaochou',
      title: '消愁',
      artist: '毛不易',
      style: '民谣叙事金曲 · 中低音稳气与气声质感',
      category: '气声叙事',
      key: 'F 大调',
      bpm: 70,
      range: 'C3 – F4',
      difficulty: '入门',
      biliVocal:   { bvid: 'BV1c9yKYTEFx', page: 1, label: '毛不易《消愁》Hi-Res 录音室原唱 (04:21)' },
      biliBacking: { bvid: 'BV1kj411n73z', page: 1, label: '毛不易《消愁》立体声纯伴奏' },
      defaultPhraseIndex: 2,
      phrases: [
        makePhrase({
          id: 'xc_01', part: '主歌 · 深夜独白', difficulty: '入门', cameraView: 'torso', tSec: 32, biliDurSec: 8, chord: [53, 57, 60],
          chars: ['当', '你', '走', '进', '这', '欢', '乐', '场', '背', '上', '所', '有', '的', '梦', '与', '想'],
          midis: [53, 55, 57, 57, 55, 57, 60, 57, 53, 55, 57, 57, 55, 57, 55, 53],
          durs:  [0.42, 0.42, 0.46, 0.48, 0.38, 0.46, 0.54, 0.78, 0.42, 0.42, 0.44, 0.46, 0.36, 0.48, 0.44, 0.92],
          marks: ['∨', '', '', '⚓', '', '', '☁', '⚓', '∨', '', '', '', '', '☁', '', '~'],
          oneThing: {
            tag: '低沉松弛讲故事', title: '零炫技、零紧绷！像深夜和自己喝一杯聊天，声音自然落在胸口',
            metaphors: ['低音千万别硬压喉结，下巴平着、胸口温热共鸣就对了。', '「欢乐场」后温柔补一口腰侧气，不急不躁。', '每个字像轻轻放下去，质朴反而最动人。'],
            drillId: 'larynx', spotlight: { green: ['larynx', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.74, ct: 0.22, closure: 0.54, larynxHeight: -0.04, ribExpansion: 0.66 }
        }),
        makePhrase({
          id: 'xc_02', part: '预副歌 · 举杯起势', difficulty: '入门', cameraView: 'torso', tSec: 40, biliDurSec: 9, chord: [50, 53, 57],
          chars: ['各', '色', '的', '脸', '上', '各', '色', '的', '妆', '没', '人', '记', '得', '你', '的', '模', '样'],
          midis: [57, 60, 57, 62, 60, 57, 60, 57, 62, 57, 60, 62, 60, 57, 55, 57, 55],
          durs:  [0.40, 0.40, 0.34, 0.48, 0.46, 0.40, 0.40, 0.34, 0.66, 0.40, 0.42, 0.44, 0.38, 0.40, 0.38, 0.46, 0.90],
          marks: ['∨', '', '', '○', '⚓', '', '', '', '⚓', '∨', '', '○', '', '', '', '', '~'],
          oneThing: {
            tag: '平稳呼吸不断句', title: '长叙事句用均匀慢气拖到底，像一条缓慢流动的河',
            metaphors: ['不要第一字用力太猛，把气均匀分给每一个字。', '后口腔微微保持空感，声音圆润不干瘪。', '准备进入全曲最经典的「八杯酒」副歌！'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.72, diaphragmHold: 0.74, ta: 0.64, ct: 0.34 }
        }),
        makePhrase({
          id: 'xc_03', part: '副歌① · 建议先唱', difficulty: '入门', cameraView: 'full', tSec: 68, biliDurSec: 5, chord: [46, 53, 58, 62],
          chars: ['一', '杯', '敬', '朝', '阳', '一', '杯', '敬', '月', '光'],
          midis: [60, 62, 65, 62, 60, 60, 62, 65, 62, 60],
          durs:  [0.40, 0.42, 0.50, 0.46, 0.72, 0.40, 0.42, 0.50, 0.46, 0.80],
          marks: ['∨', '', '○', '', '⚓', '∨', '', '○', '', '~'],
          oneThing: {
            tag: '醇厚中音共鸣', title: '「敬朝阳、敬月光」微圆口型 + 轻抬后口腔，中音立刻浑厚立体',
            metaphors: ['想象嘴里含着一口温热清茶，声音既有温度又不闷。', '不需要飙高音也能唱出震撼人心的厚度，男低音/标准男声天菜！', '第二句「月光」比「朝阳」更温柔三分，画面感立刻出来。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'diaphragm'], red: ['neck_shoulders'] }
          },
          proNote: '中声区黄金共鸣段（C4–F4），适度软腭抬升与圆唇修饰使厚实胸声同时具备清晰通透度。',
          targets: { ta: 0.66, ct: 0.42, closure: 0.60, softPalate: 0.78, lipRound: 0.56, ribExpansion: 0.76, diaphragmHold: 0.78 }
        }),
        makePhrase({
          id: 'xc_03b', part: '副歌② · 故乡远方', difficulty: '入门', cameraView: 'torso', tSec: 85, biliDurSec: 5, chord: [50, 53, 57, 62],
          chars: ['一', '杯', '敬', '故', '乡', '一', '杯', '敬', '远', '方'],
          midis: [60, 62, 65, 62, 60, 60, 62, 65, 62, 60],
          durs:  [0.40, 0.42, 0.50, 0.46, 0.72, 0.40, 0.42, 0.50, 0.46, 0.80],
          marks: ['∨', '', '○', '', '⚓', '∨', '', '○', '', '~'],
          oneThing: {
            tag: '两杯递进层次', title: '「故乡」温柔近距离、「远方」悄悄把后口腔撑宽更有辽阔感',
            metaphors: ['相同的旋律，靠声音轻重与远近感唱出故事层次。', '腰侧保持像泳圈一样的沉稳托力。', '两句之间无声补气，绝不急躁！'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.66, ct: 0.42, softPalate: 0.80, ribExpansion: 0.76, diaphragmHold: 0.78 }
        }),
        makePhrase({
          id: 'xc_03c', part: '副歌③ · 明天过往', difficulty: '入门', cameraView: 'full', tSec: 181, biliDurSec: 5, chord: [46, 53, 58, 62],
          chars: ['一', '杯', '敬', '明', '天', '一', '杯', '敬', '过', '往'],
          midis: [60, 62, 65, 62, 60, 60, 62, 65, 62, 60],
          durs:  [0.40, 0.42, 0.50, 0.46, 0.72, 0.40, 0.42, 0.50, 0.46, 0.80],
          marks: ['∨', '', '○', '', '⚓', '∨', '', '○', '', '~'],
          oneThing: {
            tag: '饱满抒情托起', title: '全曲情感最饱满的一段：腰腹稳托、下巴松垂，唱出沉稳共鸣',
            metaphors: ['「明天」略带希望感微微明亮，「过往」松弛深沉。', '千万别因为情绪激动就收紧喉咙，越稳越高级。', '替最后一句「清醒的人最荒唐」做好呼吸准备！'],
            drillId: 'closure', spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.68, ct: 0.44, closure: 0.62, softPalate: 0.80, ribExpansion: 0.78, diaphragmHold: 0.80 }
        }),
        makePhrase({
          id: 'xc_04', part: '副歌尾句 · 深情长音', difficulty: '入门', cameraView: 'torso', tSec: 211, biliDurSec: 6, chord: [53, 57, 60, 65],
          chars: ['清', '醒', '的', '人', '最', '荒', '唐'],
          midis: [62, 65, 62, 60, 57, 60, 53],
          durs:  [0.48, 0.54, 0.42, 0.54, 0.50, 0.58, 1.35],
          marks: ['∨', '○', '', '⚓', '', '☁', '~'],
          oneThing: {
            tag: '长尾音稳稳收官', title: '最后「荒唐」低落拖长时小腹轻托、下巴别压，余韵绵长',
            metaphors: ['尾音慢慢变轻但不泄气，像余音在房间里轻轻散开。', '唱完停一秒再放下气息，完成一整段走心演唱！', '切换「KTV纯伴奏」独立清唱一遍试试吧！'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'larynx'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.74, diaphragmHold: 0.80, lowerAbs: 0.72, ta: 0.68, ct: 0.30, closure: 0.54 }
        })
      ]
    })
  ];

  // Backward-compatible aliases so existing hooks & server adapters never break
  const SONG_SHANHAI = REAL_HOT_SONGS[0];
  const HOT_TEMPLATES = REAL_HOT_SONGS;

  /* ------------------------------------------------------------------------
     6 SYMPTOM-FRAMED MICRO-DRILLS (Zero External Video Dependency!)
     ------------------------------------------------------------------------ */
  const DRILLS = [
    {
      id: 'diaphragm',
      pill: '💨 气息稳住',
      symptom: '唱长句气不够 / 尾音发抖',
      title: '30 秒「嘶嘶」抗回弹稳气练习',
      durationSec: 30,
      cameraView: 'torso',
      audioPattern: 'hiss',
      tactileCue: '双手虎口卡在最下方两根肋骨外侧（腰两侧），发「嘶——」时手掌要感觉到肋骨被微微向外顶着，不要立刻塌回去。',
      contrast: {
        wrongCue: '耸肩抬胸吸一大口气，开口瞬间猛吐出去（3 秒就瘪气）',
        rightCue: '只吸 7 分满到腰两侧（轻咳定位），牙齿轻合匀速发「嘶——」延迟腰侧塌回',
        takeaway: '原来「稳气」不是死憋肚子，而是让腰两侧像慢放气的轮胎一样拖住！',
        wrongPose: { ribExpansion: 0.24, diaphragmHold: 0.20, shoulderLift: 0.78, neckTension: 0.56, larynxHeight: 0.42, closure: 0.30, voiced: true, amp: 0.45 }
      },
      selfChecks: [
        '✋ 双手卡最下方两根肋骨：轻咳两声找到了手掌被往外顶的点',
        '📄 嘴前 10cm 想象放一张纸：吐气像细线匀速吹斜 45° 不乱抖',
        '🧘 吸气全程双肩没有往上抬起'
      ],
      steps: [
        { num: '01', name: '放好手', desc: '双手轻扶腰两侧最下方的肋骨' },
        { num: '02', name: '无声深吸', desc: '像闻花香一样吸气 2 秒，肩不动、腰鼓起' },
        { num: '03', name: '匀速发嘶', desc: '牙齿轻合发细而匀的「嘶——」，持续 8 秒' },
        { num: '04', name: '保持外撑', desc: '越到后半段，腰两侧越稳住别塌腰' },
        { num: '05', name: '彻底松气', desc: '停 2 秒自然回弹吸气，重复 2 轮' }
      ],
      science: '原理：通过窄齿缝阻力建立稳定声门下压，激活双穹顶膈肌的「离心对抗」与肋间外肌维持（Appoggio），避免肺弹性回缩过快导致尾音坍塌。',
      pose: { ribExpansion: 0.88, diaphragmHold: 0.90, lowerAbs: 0.72, ta: 0.35, ct: 0.30, closure: 0.50, softPalate: 0.68, jawDrop: 0.36, neckTension: 0.03, shoulderLift: 0.02, voiced: true, amp: 0.7 }
    },
    {
      id: 'larynx',
      pill: '🫧 放松喉咙',
      symptom: '唱高音掐脖子 / 喉咙发紧发干',
      title: '20 秒「半打哈欠」喉位复位',
      durationSec: 20,
      cameraView: 'larynx',
      audioPattern: 'yawn',
      tactileCue: '食指非常轻地贴在喉结上方（绝不要按压），吸气模仿「悄悄憋住一个哈欠」，感受喉结自然往下微沉 1 厘米，发「呜—哦」时保持它不往上蹿。',
      contrast: {
        wrongCue: '故意仰头看天花板、咧大嘴喊一声「哎——」（立刻感到脖子发硬、喉结猛顶下巴）',
        rightCue: '立刻平视微收下巴、假装悄悄忍住哈欠轻叹「呜——」（喉咙后壁瞬间变凉变空）',
        takeaway: '记住刚刚那 2 秒的凉爽空感！高音绝不是靠喉结往上顶出来的。',
        wrongPose: { ribExpansion: 0.40, diaphragmHold: 0.32, larynxHeight: 0.85, neckTension: 0.82, chinLift: 0.72, tongueRetraction: 0.68, closure: 0.86, softPalate: 0.30, voiced: true, amp: 0.82 }
      },
      selfChecks: [
        '✋ 食指极轻贴喉结：发「呜—哦」时喉结没有猛冲向天花板',
        '❄️ 闭嘴悄悄憋哈欠时，能明确摸到/感到喉咙后壁凉凉变宽',
        '↔️ 边发声边极慢左右微摇头，脖子全程松软不卡壳'
      ],
      steps: [
        { num: '01', name: '轻触喉位', desc: '食指轻贴喉前，记住平时位置' },
        { num: '02', name: '悄悄哈欠', desc: '闭嘴微吸气，体会喉咙后壁变凉变宽' },
        { num: '03', name: '滑唱呜哦', desc: '从高往低轻轻叹出「呜——哦——」' },
        { num: '04', name: '检查稳定', desc: '确认手指下的喉结没有突然向上顶' },
        { num: '05', name: '带回原句', desc: '留住这份凉爽空间回到副歌再唱一遍' }
      ],
      science: '原理：模拟初始哈欠反射可温和抑制舌骨上肌群过度收缩，使甲状软骨回到中低稳定位（ΔF3/F4 下降、声道拉长），消除挤压式发声。',
      pose: { ribExpansion: 0.68, diaphragmHold: 0.70, larynxHeight: -0.10, ta: 0.42, ct: 0.52, closure: 0.52, softPalate: 0.84, jawDrop: 0.66, lipRound: 0.68, tongueRetraction: 0.03, neckTension: 0.02, voiced: true, amp: 0.65 }
    },
    {
      id: 'ct_ta',
      pill: '🚀 唱高音',
      symptom: '高音上不去 / 怕破音断层',
      title: '15 秒「委屈轻哼 + 唇颤音」轻盈挂高音',
      durationSec: 15,
      cameraView: 'larynx',
      audioPattern: 'siren',
      tactileCue: '模仿小奶狗委屈轻哼「呜～？」从低滑到高，或两指轻托嘴角吹「噗噜噜」唇颤（有吸管也可插半杯水吹均匀泡泡滑音），高音零破音！',
      contrast: {
        wrongCue: '大音量平着嘴硬喊高音（像撞到一堵墙，声带直接发僵或破音）',
        rightCue: '音量收轻一半，模仿委屈轻哼「呜～？」或吹唇颤音丝滑爬上去（顺滑过坎）',
        takeaway: '高音是「音量先轻一格 + 唇微圆滑上去」挂住的，绝不是大嗓门撞上去的！',
        wrongPose: { ribExpansion: 0.45, diaphragmHold: 0.35, ta: 0.88, ct: 0.25, closure: 0.88, larynxHeight: 0.80, neckTension: 0.78, lipSpread: 0.80, voiced: true, amp: 0.90 }
      },
      selfChecks: [
        '🐶 试着委屈轻哼「呜～？」滑到高音：一次都没破音',
        '🥤 嘴唇微嘟圆（或含吸管吹水泡），气流全程连贯没突然断掉',
        '📉 确认自己把高音音量先放轻了一格，反而轻松唱上去了'
      ],
      steps: [
        { num: '01', name: '轻托脸颊', desc: '两指轻扶嘴角外侧，嘴唇彻底放松' },
        { num: '02', name: '委屈起滑', desc: '用小奶狗委屈轻哼「呜～？」或唇颤滑音' },
        { num: '03', name: '丝滑登顶', desc: '跟着过山车轨道顺滑上到高音点再回落' },
        { num: '04', name: '高点不挤', desc: '如果高处颤动断了，说明气不够或音量太猛' },
        { num: '05', name: '三步贴词', desc: '立刻回歌曲用「3步偷渡过关」把歌词贴上去' }
      ],
      science: '原理：唇颤音/吸管吹水/轻哼呜属于半封闭声道训练（SOVT），声门上方良性回压大幅降低起振阈值（PTP），让环甲肌（CT）顺利前倾拉伸声带完成无断层换声。',
      pose: { ribExpansion: 0.80, diaphragmHold: 0.82, ta: 0.36, ct: 0.84, closure: 0.54, larynxHeight: 0.02, softPalate: 0.82, jawDrop: 0.44, lipRound: 0.78, twang: 0.62, neckTension: 0.03, voiced: true, amp: 0.75 }
    },
    {
      id: 'soft_palate',
      pill: '🔔 打开共鸣',
      symptom: '声音发扁发闷 / 像含在嘴里',
      title: '20 秒「闻烤红薯/花香 + 轻哼」面罩共鸣',
      durationSec: 20,
      cameraView: 'tract',
      audioPattern: 'hum',
      tactileCue: '闭嘴想象刚闻到烤红薯/桂花香深吸一口停住（口腔后顶自动抬起），两指轻搭鼻翼两侧发「嗯——妈——」，摸到鼻翼和上唇微微酥麻震动就找对了！',
      contrast: {
        wrongCue: '嘴角横向咧开、口腔塌着唱「哎——」（声音扁白像大白嗓喊麦）',
        rightCue: '像闻花香一样挑起口腔后顶、微露上牙笑肌竖圆唱「嗯——哦——」（瞬间变立体通透）',
        takeaway: '摸到鼻梁两侧微微酥麻震动，就说明声音「挂进立体共鸣腔」了！',
        wrongPose: { ribExpansion: 0.52, diaphragmHold: 0.48, softPalate: 0.16, jawDrop: 0.24, lipSpread: 0.84, tongueRetraction: 0.62, twang: 0.18, voiced: true, amp: 0.68 }
      },
      selfChecks: [
        '🌸 闭嘴假装闻到超香的食物停住 1 秒：感到上颚后部悄悄撑高了',
        '✋ 指腹轻搭鼻翼两侧哼「嗯——」：摸到了清晰微微发麻的震动',
        '⭕ 张嘴转「哦/妈」时保持竖圆口型，没有横向咧嘴'
      ],
      steps: [
        { num: '01', name: '轻触面罩', desc: '指腹轻搭鼻梁两侧苹果肌位置' },
        { num: '02', name: '闻香抬顶', desc: '像闻到花香一样微微挑起口腔后顶并停住' },
        { num: '03', name: '轻哼聚点', desc: '嘴唇轻合发出「嗯——」，摸到鼻翼微麻' },
        { num: '04', name: '打开转妈', desc: '保持酥麻位置不变，顺势张嘴转出「妈——」' },
        { num: '05', name: '带入歌词', desc: '把这种明亮又立体的共鸣带进副歌长音' }
      ],
      science: '原理：适度抬升软腭与悬雍垂、配合咽腔舒展与轻微面罩 Twang，强化 2.5–3.8 kHz 歌手共振峰区间，使声音在不增大声门压力下显著更通透。',
      pose: { ribExpansion: 0.72, diaphragmHold: 0.74, softPalate: 0.92, jawDrop: 0.68, lipRound: 0.56, tongueRetraction: 0.04, twang: 0.78, ct: 0.58, ta: 0.48, closure: 0.58, voiced: true, amp: 0.72 }
    },
    {
      id: 'closure',
      pill: '✨ 轻松发声',
      symptom: '声音发虚、发飘、漏气没底气',
      title: '18 秒「气泡音接轻叹」声带聚拢',
      durationSec: 18,
      cameraView: 'larynx',
      audioPattern: 'bubble',
      tactileCue: '完全放松像早上刚醒懒洋洋地发出颗粒感「哒哒哒」气泡音，不加任何力气自然过渡到清晰小声「啊——」，感受漏风声瞬间消失、声音变集中！',
      contrast: {
        wrongCue: '像对着冷玻璃哈热气一样唱「哈啊——」（全是沙沙漏风声，两秒就没气）',
        rightCue: '先 1 秒懒洋洋气泡音「哒哒」再不加力滑入清晰「啊——」（省气又聚光）',
        takeaway: '声带聚拢根本不用使劲夹嗓子，极小气流就能发出干净清亮的声音！',
        wrongPose: { ribExpansion: 0.42, diaphragmHold: 0.30, closure: 0.18, ta: 0.24, ct: 0.35, softPalate: 0.45, voiced: true, amp: 0.36 }
      },
      selfChecks: [
        '🫧 用极小气流顺利发出了像开水轻冒的颗粒气泡声',
        '🎯 滑进清晰「啊——」时沙沙的漏风杂音明显变少',
        '🪶 全程喉咙和脖子完全没有使劲硬夹的感觉'
      ],
      steps: [
        { num: '01', name: '彻底放松', desc: '耸肩再猛地放下，下巴松弛微张' },
        { num: '02', name: '找气泡感', desc: '用极小气流发出像开水轻冒的「哒哒」声' },
        { num: '03', name: '滑入清音', desc: '保持轻松不加力，自然连到清晰「啊——」' },
        { num: '04', name: '听清焦点', desc: '对比前后：沙沙漏气声消失，声音变实了' },
        { num: '05', name: '回句验证', desc: '用这种轻柔却有焦点的质感重唱主歌' }
      ],
      science: '原理：气泡音（Vocal Fry）以极低气压引导双侧声带内缘自然靠拢（降低过高的 H1*−H2* 并提升 CPP 谐波周期性），快速修复声门闭合不全导致的漏气发虚。',
      pose: { ribExpansion: 0.66, diaphragmHold: 0.68, ta: 0.62, ct: 0.40, closure: 0.62, larynxHeight: 0.0, softPalate: 0.72, jawDrop: 0.52, voiced: true, amp: 0.65 }
    },
    {
      id: 'neck_shoulders',
      pill: '🧘 肩颈解绑',
      symptom: '一唱高音就耸肩、仰头、青筋暴起',
      title: '20 秒「慢摇头轻哼」肩颈代偿解除',
      durationSec: 20,
      cameraView: 'full',
      audioPattern: 'relax',
      tactileCue: '边轻声哼唱高音，边非常缓慢地左右微微摇头（像温柔说「没有没有」），只要你能轻松转头，就证明脖子外侧肌肉没有在偷偷帮倒忙！',
      contrast: {
        wrongCue: '双肩耸起、下巴往前上方伸直喊高音（立刻感到脖子两侧硬邦邦、转不动头）',
        rightCue: '双肩像铅块落下、平视前方边极慢左右摇头边轻哼「呜——」（脖子彻底解绑）',
        takeaway: '以后只要唱高音觉得吃力，立刻试着轻轻转一下头——转不动就抓到现行了！',
        wrongPose: { ribExpansion: 0.42, diaphragmHold: 0.36, shoulderLift: 0.88, neckTension: 0.90, chinLift: 0.82, larynxHeight: 0.72, voiced: true, amp: 0.76 }
      },
      selfChecks: [
        '⬇️ 吸气耸肩 1 秒后猛然彻底放落，记住双肩垂沉的感觉',
        '↔️ 唱高音瞬间左右微转头 15°，脖子没有任何僵硬拉扯感',
        '👀 全程目光平视前方，下巴没有偷偷往上抬'
      ],
      steps: [
        { num: '01', name: '沉肩拉长', desc: '吸气耸肩 1 秒，呼气让双肩像铅块落下' },
        { num: '02', name: '微收下巴', desc: '后脑勺轻向上拔高，视线平视前方' },
        { num: '03', name: '慢摇轻哼', desc: '边发「呜——」边极慢地左右轻转头 15 度' },
        { num: '04', name: '查紧绷点', desc: '如果高音瞬间转不动头，说明脖子在代偿' },
        { num: '05', name: '松颈回唱', desc: '保持可随时轻松转头的状态再唱高音句' }
      ],
      science: '原理：高音时胸锁乳突肌（SCM）与上斜方肌的联动紧绷会机械性上拉喉器并锁死呼吸肋廓；低幅动态转头利用神经交互抑制阻断外喉代偿反射。',
      pose: { ribExpansion: 0.74, diaphragmHold: 0.76, neckTension: 0.02, shoulderLift: 0.01, chinLift: 0.0, larynxHeight: -0.04, ct: 0.62, ta: 0.44, closure: 0.56, softPalate: 0.76, voiced: true, amp: 0.66 }
    }
  ];

  /* ------------------------------------------------------------------------
     8 EVERYDAY VOCAL MISCONCEPTIONS INTERACTIVE ATLAS ("为什么听了建议还是不会？")
     ------------------------------------------------------------------------ */
  const MISCONCEPTIONS_8 = [
    {
      id: 'm1_throat',
      num: '01',
      tag: '最常见 · 高音痛点',
      title: '高音卡嗓子、脖子酸紧、唱两句就累',
      commonTrap: '常见建议：「打开喉咙！把喉结往下压！」',
      whyFail: '普通人一听「压喉结」，就会用舌根往后硬按（像憋着吞口水），反而把咽喉通道堵死、声音更挤更闷。',
      reflexCue: '假装开会困极了「悄悄闭嘴忍住一个哈欠」——那一秒喉结自动自然下沉、喉咙后壁变凉变宽，完全不需要主动去压！',
      physicalProp: '✋ 食指极轻贴喉结 + 边唱边极慢左右摇头（能轻松转头 = 脖子没代偿）。',
      wrongAction: '仰头看天花板、咧嘴喊「哎——」→ 喉结猛冲上去、脖子发硬。',
      rightAction: '平视微收下巴、悄悄哈欠轻叹「呜——」→ 喉咙立刻空出一半。',
      transferTip: '进歌曲高音句先启动「3步偷渡过关」：先用「呜」滑一遍锁定凉爽通道，再贴歌词。',
      drillId: 'larynx'
    },
    {
      id: 'm2_breath',
      num: '02',
      tag: '气息核心',
      title: '唱长句气不够、后半句发抖或音高掉下来',
      commonTrap: '常见建议：「用丹田发力！腹式呼吸把肚子鼓起来！」',
      whyFail: '新手听到「用力」就会把肚子憋成铁板或猛吸一大口撑爆胸口，开口第一秒气全喷光，越憋越没气。',
      reflexCue: '双手虎口卡在最下方两根肋骨外侧，轻咳两声「咳、咳」——手掌瞬间被往外顶开的那圈肌肉，才是真正的稳气支点！',
      physicalProp: '📄 嘴前 10cm 拿一张纸巾发「嘶——」，让纸片稳稳斜 45° 不乱抖、同时腰两侧延迟回缩。',
      wrongAction: '耸肩抬胸吸爆气，开口像泄气气球瞬间喷光。',
      rightAction: '只吸 7 分满到腰侧，像慢放气轮胎一样把气匀到最后一个字。',
      transferTip: '把歌里每个 `∨` 标成无声小吸气，最后 2 个字用小腹微微向里收稳托住。',
      drillId: 'diaphragm'
    },
    {
      id: 'm3_crack',
      num: '03',
      tag: '换声破音',
      title: '一到副歌高音就破音、卡壳或突然断成假声',
      commonTrap: '常见建议：「用混声！让环甲肌拉长声带！」',
      whyFail: '大脑根本没有「环甲肌」的位置感；硬推厚重胸声冲到换声点就会直接撞墙破音。',
      reflexCue: '模仿小奶狗委屈轻哼「呜～？」从低滑到高——委屈反射天然关闭挤压喉肌，几乎 100% 的普通人一次就能无破音滑上高音！',
      physicalProp: '🥤 拿一根普通吸管插进半杯水里吹均匀连续泡泡并滑唱旋律，水的回压在物理上自动帮你无断层换挡！',
      wrongAction: '大嗓门平嘴猛撞高音 → 撞墙破音或嗓子瞬间锁死。',
      rightAction: '先把音量降一格、嘴唇微嘟圆轻滑上去 → 丝滑过坎毫无压力。',
      transferTip: '先点「听两字」精听最难的 2 个高音字，再用「3步偷渡过关」从「呜」偷渡到原词。',
      drillId: 'ct_ta'
    },
    {
      id: 'm4_breathy',
      num: '04',
      tag: '质感单薄',
      title: '声音发虚、漏气、像白开水没有抓耳质感',
      commonTrap: '常见建议：「加强声带闭合！唱实一点！」',
      whyFail: '普通人以为「闭合」就是猛夹嗓子大声喊，结果一改就变成卡喉咙、嗓子疼。',
      reflexCue: '像刚起床懒洋洋叹气那样发出极轻的颗粒「哒哒哒」气泡音，不加任何力气顺势滑出清亮小声「啊——」。',
      physicalProp: '🪞 手机录 3 秒干声对比：沙沙的漏风杂音消失了，声音省力却像聚光灯一样集中。',
      wrongAction: '对着玻璃哈热气式唱「哈啊——」→ 全漏风、两秒没气。',
      rightAction: '1 秒气泡音轻搭桥再滑出「啊——」→ 声带轻巧贴合、清亮不费力。',
      transferTip: '主歌轻声段找「近距离对朋友清晰说话」的轻焦点，不靠大喊也能很有质感。',
      drillId: 'closure'
    },
    {
      id: 'm5_flat',
      num: '05',
      tag: '大白嗓克星',
      title: '声音发扁、发白、闷在嘴里像喊麦不好听',
      commonTrap: '常见建议：「抬起软腭！把声音送到眉心面罩里！」',
      whyFail: '声音又不是气球，普通人不知道怎么「送」；硬往鼻子里挤反而唱出浓重鼻音。',
      reflexCue: '闭嘴假装刚推开门闻到超香的烤红薯/桂花香深闻一下停住——软腭后顶已经完美撑起！',
      physicalProp: '✋ 两指轻搭鼻翼两侧苹果肌哼「嗯——妈——」，指尖摸到明显酥麻震动就找对了立体共鸣点！',
      wrongAction: '横向咧大嘴唱「哎——」→ 音色又扁又白又刺耳。',
      rightAction: '微露上牙笑肌、竖圆口型发「嗯—哦—」→ 音色瞬间立体有磁感。',
      transferTip: '唱「大、爱、海、光」等开口大高音时，悄悄带三分「哦」的竖圆口型。',
      drillId: 'soft_palate'
    },
    {
      id: 'm6_jaw',
      num: '06',
      tag: '咬字僵硬',
      title: '咬字僵硬、像含着东西吞音、下巴跟着每个字乱敲',
      commonTrap: '常见建议：「放松下巴和舌头！」',
      whyFail: '越被提醒「放松」，注意力越死盯下巴，反而越僵硬；说话习惯让声母咬得太死太久。',
      reflexCue: '上下后槽牙之间始终悄悄留出一根小指宽的空隙，下巴像挂坠自然垂着，只靠舌尖和嘴唇像羽毛一样轻碰字头。',
      physicalProp: '✋ 两指轻扶耳垂前方的下颌关节，唱「啊—哦—啊」检查下巴是否顺滑垂落、不往前伸。',
      wrongAction: '咬紧牙关、每个字用力嚼动下巴且舌根往后缩 → 声音闷在嗓子眼。',
      rightAction: '10% 轻声母一碰就过 + 90% 留给顺滑长元音 → 咬字清晰又松弛。',
      transferTip: '用「3步偷渡过关」的第 2 步纯母音先唱通顺，第 3 步把字头轻轻贴上去。',
      drillId: 'larynx'
    },
    {
      id: 'm7_pitch',
      num: '07',
      tag: '音准与调性',
      title: '总觉得自己跑调、录下来比伴奏偏低或发飘',
      commonTrap: '常见建议：「多听伴奏跟着唱准！」',
      whyFail: '颅骨传导会欺骗自己的耳朵；而且 80% 所谓「跑调」其实是**硬唱了超出自己音域的歌手原调**，高音够不到被迫唱低！',
      reflexCue: '先点击右上角「音域校准」找到自己的舒适区并一键降 2–4 个半音，再听「人声哼唱」单音找到声音融为一体的感觉。',
      physicalProp: '📈 打开「3拍倒计时跟唱」，直接盯着歌词上的**实时音准光带**（绿=准、黄=偏高/偏低），肉眼校准最直观！',
      wrongAction: '死磕歌手原调，高音硬够不到自动唱平/偏低，误以为自己五音不全。',
      rightAction: '降到舒适调性 + 看着实时音高光轨微调 → 一遍就能唱准 80% 以上。',
      transferTip: '永远先降调到舒服区间、开「0.75×」慢速唱准，再逐步调回原速。',
      drillId: 'ct_ta'
    },
    {
      id: 'm8_rhythm',
      num: '08',
      tag: '节奏与气口',
      title: '一开口就抢拍或慢半拍、一紧张就彻底忘了换气',
      commonTrap: '常见建议：「跟着节拍稳住、别紧张！」',
      whyFail: '普通人只把「唱歌词」算进节奏，忘了把「吸气」提前放进拍子里——唱完才慌张大喘气，下一句必然慢半拍！',
      reflexCue: '把吸气当成音乐里的「隐形第 4 拍后半拍」：提前半拍像看到惊喜一样无声小吸气，双脚微宽站稳、膝盖别锁死。',
      physicalProp: '🥁 开启「3拍倒计时跟唱」或「伴奏外放同步提词器」，看着 4 个节拍光点把吸气踩进节奏里！',
      wrongAction: '等下一句歌词亮了才慌张大口吸气 → 必抢拍或拖拍、肩颈紧绷。',
      rightAction: '听完「3·2·1」第 3 拍轻轻腰侧吸气，准时松弛吐出第一字。',
      transferTip: '新学一首热门歌，先用 `0.75×` 慢速 + `A-B` 单句循环踩稳气口，再连成整段。',
      drillId: 'diaphragm'
    }
  ];

  function getStepVowel(ch, mark) {
    if (mark === '○') return '哦';
    if (!ch) return '哦';
    if ('呜五无雾路书珠突如都'.includes(ch)) return '呜';
    if ('一你里起底迷泥气微飞'.includes(ch)) return '衣';
    if ('大爱海来开白在再改'.includes(ch)) return '啊';
    return '哦';
  }

  /* ------------------------------------------------------------------------
     VocalScore v1.0 Adapter (Converts server /api/songs or parsed JSON -> Studio Song)
     ------------------------------------------------------------------------ */
  function adaptVocalScoreJson(score, fallbackId = 'custom_song') {
    if (!score || !Array.isArray(score.sections) || !score.sections.length) return null;
    const meta = score.songMeta || {};
    const rng = meta.originalVocalRange || {};
    const phrases = score.sections.map((sec, idx) => {
      const notes = Array.isArray(sec.notes) && sec.notes.length ? sec.notes : [];
      const chars = notes.length
        ? notes.map(n => (n.lyric || n.syllable || '啦').slice(0, 1))
        : (sec.lyrics || '啦啦啦啦啦啦').replace(/\s+/g, '').split('').slice(0, 12);
      const midis = notes.length
        ? notes.map(n => Math.round(n.midi || 64))
        : chars.map((_, i) => 60 + ((i * 2) % 7));
      const durs = notes.length
        ? notes.map(n => Math.max(0.28, Math.min(1.6, Number(n.dur || n.durationSec || 0.52))))
        : chars.map(() => 0.52);
      const marks = notes.length
        ? notes.map(n => n.mark || (n.breathBefore ? '∨' : ''))
        : chars.map((_, i) => (i === 0 ? '∨' : ''));

      const maxMidi = Math.max(...midis);
      const isHigh = maxMidi >= 68;
      const focusCue = (sec.beginnerCue && sec.beginnerCue.oneThing) || sec.focusTip || (isHigh ? '高音前腰侧稳住，口型竖圆轻挂上去' : '气息平稳像说话，肩颈保持松弛');
      const drillId = (sec.beginnerCue && sec.beginnerCue.drillId) || (isHigh ? 'ct_ta' : 'diaphragm');
      return makePhrase({
        id: sec.sectionId || `sec_${idx + 1}`,
        index: idx + 1,
        part: sec.label || (isHigh ? '副歌 · 建议先唱' : '主歌'),
        difficulty: isHigh ? '高音重点' : '入门',
        cameraView: (sec.directorCamera && sec.directorCamera.view) || (isHigh ? 'larynx' : 'torso'),
        chord: [Math.max(40, Math.min(...midis) - 12), Math.max(44, Math.min(...midis) - 8), Math.max(47, Math.min(...midis) - 5)],
        chars,
        midis,
        durs,
        marks,
        oneThing: {
          tag: isHigh ? '解析高音段' : '解析稳气段',
          title: focusCue,
          metaphors: [
            focusCue,
            isHigh ? '嘴唇微圆像轻说「哦」，喉结稳在原地不往上蹿。' : '吸气时腰侧像泳圈撑开，句尾小腹轻轻托住。',
            '如果感觉吃力，点右上角降 2 个半音再练效果立竿见影。'
          ],
          drillId,
          spotlight: isHigh ? { green: ['ct_ta', 'ribs'], red: ['neck_shoulders', 'larynx'] } : { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
        },
        proNote: sec.proNote || `自动声学拆解乐句：音域 ${midiToName(Math.min(...midis))}–${midiToName(maxMidi)}，已按音高与气息窗口生成 3D 联动曲线。`,
        targets: {
          ribExpansion: isHigh ? 0.80 : 0.66,
          diaphragmHold: isHigh ? 0.82 : 0.68,
          ct: isHigh ? 0.76 : 0.42,
          ta: isHigh ? 0.42 : 0.58,
          softPalate: isHigh ? 0.84 : 0.66,
          jawDrop: isHigh ? 0.70 : 0.50,
          lipRound: isHigh ? 0.62 : 0.36
        }
      });
    });

    // Attach real uploaded audio timestamps if present
    phrases.forEach((p, idx) => {
      const sec = score.sections[idx];
      if (sec && typeof sec.audioStartSec === 'number') {
        p.audioStartSec = sec.audioStartSec;
        p.audioEndSec = sec.audioEndSec;
      }
    });

    const chorusIdx = phrases.findIndex(p => p.part.includes('副歌') || p.difficulty === '高音重点');
    const adapted = assignGlobalTimes({
      id: score.songId || fallbackId,
      title: meta.title || '自定义解析歌曲',
      artist: meta.source === 'real_audio_upload' ? '原曲音频（支持伴奏模式与变速）' : 'VocalScore 自动解析曲目',
      style: meta.style || '自定义解析',
      key: meta.originalKey || 'C 大调',
      bpm: meta.bpm || 80,
      range: rng.lowestNote && rng.highestNote ? `${rng.lowestNote} – ${rng.highestNote}` : `${midiToName(Math.min(...phrases.flatMap(p => p.words.map(w => w.midi))))} – ${midiToName(Math.max(...phrases.flatMap(p => p.words.map(w => w.midi))))}`,
      difficulty: '原曲定制',
      isTemplate: false,
      hasRealAudio: !!score.audioBuffer,
      audioBuffer: score.audioBuffer || null,
      audioTrackFrames: score.audioTrackFrames || null,
      audioTrackHopSec: score.audioTrackHopSec || 0.045,
      waveformBins: score.waveformBins || null,
      defaultPhraseIndex: chorusIdx >= 0 ? chorusIdx : 0,
      phrases
    });
    return adapted;
  }

  /* ------------------------------------------------------------------------
     In-Place 3D Organ Quick-Inspect Cards (Non-disruptive popover!)
     ------------------------------------------------------------------------ */
  const ORGAN_CARDS = {
    ribs: {
      title: '下肋扩张（气息引擎）',
      badge: '吸气撑开 · 发声慢收',
      feel: '双手卡在最下方两根肋骨外侧，吸气时感觉手掌被横向撑开，唱歌时尽量延迟它回缩。',
      mistake: '常见误区：吸气时拼命抬胸口和肩膀，唱两个字就没气了。',
      view: 'torso',
      drillId: 'diaphragm'
    },
    diaphragm: {
      title: '双穹顶膈肌（稳气底盘）',
      badge: '下降吸气 · 弹性托气',
      feel: '想象腰腹像一圈充气泳圈稳稳托着声音，长音尾段小腹微微向里收稳。',
      mistake: '常见误区：一唱高音就把肚子猛往里硬憋，反而顶紧嗓子。',
      view: 'torso',
      drillId: 'diaphragm'
    },
    closure: {
      title: '双侧声带（声音源头）',
      badge: '轻柔靠拢 · 弹性振动',
      feel: '像轻松叹气说话一样起音，声带轻巧贴合不漏气也不撞击。',
      mistake: '常见误区：害怕声音小而用力挤压声带，导致嗓子发干发哑。',
      view: 'larynx',
      drillId: 'closure'
    },
    ct_ta: {
      title: '高音拉伸肌 / 环甲肌',
      badge: '拉长变薄 · 轻盈挂高音',
      feel: '唱高音时音量先收轻一格、口型微竖圆，像坐电梯一样轻滑挂上去。',
      mistake: '常见误区：硬用低音的厚重胸声往上喊，到换声点直接破音。',
      view: 'larynx',
      drillId: 'ct_ta'
    },
    larynx: {
      title: '喉结位置（松弛通道）',
      badge: '稳居中低 · 零紧绷',
      feel: '高音前偷偷做个「半打哈欠」动作，感受喉咙后壁变凉变宽。',
      mistake: '常见误区：音越高喉结越往上蹿，声音立刻变尖变挤。',
      view: 'larynx',
      drillId: 'larynx'
    },
    soft_palate: {
      title: '软腭与口腔后共鸣',
      badge: '微笑微抬 · 立体通透',
      feel: '像闻到一阵清甜花香一样轻轻挑起口腔后顶，声音瞬间变立体明亮。',
      mistake: '常见误区：口腔后部塌陷、横着咧嘴唱，声音又扁又白。',
      view: 'tract',
      drillId: 'soft_palate'
    },
    tongue_jaw: {
      title: '舌体与下颌（咬字出口）',
      badge: '下巴垂落 · 舌尖轻巧',
      feel: '舌尖轻轻靠在下排门牙内侧，下巴自然往下挂，绝不往前伸或僵硬咬牙。',
      mistake: '常见误区：唱高音时舌根往喉咙里回缩（吞音/压喉）。',
      view: 'tract',
      drillId: 'larynx'
    },
    neck_shoulders: {
      title: '肩颈防代偿警戒区',
      badge: '双肩下沉 · 视线平视',
      feel: '唱歌时脖子应能随时轻松左右微转；只要转不动头就是脖子在偷偷帮倒忙。',
      mistake: '常见误区：仰头瞪眼、耸肩绷青筋去够高音。',
      view: 'full',
      drillId: 'neck_shoulders'
    }
  };

  function getHardestTwoWordIndex(phrase) {
    if (!phrase || !phrase.words || phrase.words.length < 2) return 0;
    let bestIdx = 0, bestScore = -1;
    for (let i = 0; i < phrase.words.length - 1; i++) {
      const score = phrase.words[i].midi + phrase.words[i + 1].midi + (phrase.words[i].mark === '○' || phrase.words[i + 1].mark === '○' ? 3 : 0);
      if (score > bestScore) { bestScore = score; bestIdx = i; }
    }
    return bestIdx;
  }

  /* ------------------------------------------------------------------------
     Evaluate continuous 3D biomechanical state at any time inside a phrase
     ------------------------------------------------------------------------ */
  function sampleAnatomyState(phrase, localTimeSec, transposeShift, liveOverride) {
    const base = {
      ribExpansion: 0.42,
      diaphragmHold: 0.44,
      lowerAbs: 0.32,
      ta: 0.48,
      ct: 0.36,
      closure: 0.50,
      larynxHeight: 0.02,
      softPalate: 0.58,
      jawDrop: 0.36,
      lipRound: 0.24,
      lipSpread: 0.04,
      tongueRetraction: 0.06,
      twang: 0.38,
      neckTension: 0.05,
      shoulderLift: 0.04,
      chinLift: 0.03,
      voiced: false,
      inhaling: false,
      amp: 0.0,
      midi: 60
    };
    if (!phrase) return base;

    const tgt = phrase.targets;
    const words = phrase.words;
    let activeIdx = -1;
    for (let i = 0; i < words.length; i++) {
      if (localTimeSec >= words[i].start && localTimeSec <= words[i].end) {
        activeIdx = i;
        break;
      }
    }
    const activeWord = activeIdx >= 0 ? words[activeIdx] : null;
    const progress = Math.max(0, Math.min(1, localTimeSec / Math.max(0.1, phrase.duration)));
    const isInhaleWindow = localTimeSec < 0.24 || (activeWord && activeWord.mark === '∨' && (localTimeSec - activeWord.start) < 0.20);

    let smoothMidi = (words[0] ? words[0].midi : 62) + transposeShift;
    if (activeWord) {
      const wFrac = Math.max(0, Math.min(1, (localTimeSec - activeWord.start) / Math.max(0.05, activeWord.dur)));
      const prevM = (activeIdx > 0 ? words[activeIdx - 1].midi : activeWord.midi) + transposeShift;
      const curM = activeWord.midi + transposeShift;
      const nextM = (activeIdx < words.length - 1 ? words[activeIdx + 1].midi : activeWord.midi) + transposeShift;
      if (wFrac < 0.22) {
        const k = wFrac / 0.22;
        smoothMidi = prevM + (curM - prevM) * (k * k * (3 - 2 * k));
      } else if (wFrac > 0.82) {
        const k = (wFrac - 0.82) / 0.18;
        smoothMidi = curM + (nextM - curM) * (k * k * (3 - 2 * k) * 0.45);
      } else {
        smoothMidi = curM;
      }
    }

    const midi = smoothMidi;
    const highFactor = Math.max(0, Math.min(1, (midi - 56) / 16));
    const roundBoost = activeWord && activeWord.mark === '○' ? 0.26 : 0;
    const breathBoost = activeWord && activeWord.mark === '☁' ? -0.18 : 0;
    const inhaleRise = Math.min(1, localTimeSec / 0.35);
    const supportArch = 0.72 + 0.28 * Math.sin(progress * Math.PI * 0.85 + 0.18) + highFactor * 0.12;
    const palateArch = 0.70 + 0.26 * highFactor + (activeWord && activeWord.mark === '○' ? 0.12 : 0);

    const st = {
      ...base,
      ...tgt,
      ribExpansion: Math.max(0.28, Math.min(0.96, tgt.ribExpansion * (isInhaleWindow ? (0.72 + 0.38 * inhaleRise) : (1.02 - progress * 0.18)))),
      diaphragmHold: Math.max(0.30, Math.min(0.96, tgt.diaphragmHold * supportArch * (0.68 + 0.32 * inhaleRise))),
      lowerAbs: Math.max(0.22, Math.min(0.94, tgt.lowerAbs * 0.75 + progress * 0.32 + highFactor * 0.10)),
      ct: Math.max(0.14, Math.min(0.96, tgt.ct * 0.32 + highFactor * 0.68)),
      ta: Math.max(0.20, Math.min(0.88, tgt.ta * 0.55 + (1 - highFactor) * 0.45)),
      closure: Math.max(0.24, Math.min(0.80, tgt.closure + breathBoost)),
      softPalate: Math.max(0.32, Math.min(0.96, tgt.softPalate * palateArch)),
      lipRound: Math.min(0.95, (tgt.lipRound || 0.32) + roundBoost + highFactor * 0.16),
      jawDrop: Math.min(0.92, (tgt.jawDrop || 0.48) + highFactor * 0.18),
      voiced: !!activeWord && !isInhaleWindow,
      inhaling: isInhaleWindow,
      amp: activeWord ? (activeWord.mark === '☁' ? 0.48 : 0.78) : 0.0,
      midi
    };

    if (liveOverride && liveOverride.active) {
      st.voiced = liveOverride.voiced;
      st.amp = liveOverride.amp;
      st.closure = liveOverride.closure;
      st.larynxHeight = liveOverride.larynxHeight;
      st.neckTension = Math.max(st.neckTension, liveOverride.neckTension);
      st.shoulderLift = Math.max(st.shoulderLift, liveOverride.shoulderLift);
      st.chinLift = Math.max(st.chinLift, liveOverride.chinLift);
      st.lipSpread = Math.max(st.lipSpread, liveOverride.lipSpread || 0);
      st.diaphragmHold = liveOverride.diaphragmHold;
      st.ct = liveOverride.ct;
      st.ta = liveOverride.ta;
    }
    return st;
  }

  /* ------------------------------------------------------------------------
     Frame-Exact Real-Audio 3D Biomechanics Sampler (for uploaded MP3/MP4/WAV)
     Interpolates precomputed YIN F0 + RMS envelope at exact song second so
     3D ribs, diaphragm, vocal folds & palate move in 100% sync with singer!
     ------------------------------------------------------------------------ */
  function sampleRealAudioAnatomy(song, phrase, localTimeSec, transposeShift) {
    const base = sampleAnatomyState(phrase, localTimeSec, transposeShift, null);
    if (!song || !song.audioTrackFrames || !song.audioTrackFrames.length || typeof phrase.audioStartSec !== 'number') {
      return base;
    }
    const hop = song.audioTrackHopSec || 0.045;
    const absSec = Math.max(0, phrase.audioStartSec + localTimeSec);
    const fIdx = absSec / hop;
    const i0 = Math.max(0, Math.min(song.audioTrackFrames.length - 1, Math.floor(fIdx)));
    const i1 = Math.max(0, Math.min(song.audioTrackFrames.length - 1, i0 + 1));
    const frac = Math.max(0, Math.min(1, fIdx - i0));
    const a = song.audioTrackFrames[i0];
    const b = song.audioTrackFrames[i1];

    const amp = a.amp + (b.amp - a.amp) * frac;
    const voiced = (a.voiced || b.voiced) && amp > 0.08;
    const rawMidi = a.voiced && b.voiced
      ? a.midi + (b.midi - a.midi) * frac
      : (a.voiced ? a.midi : (b.voiced ? b.midi : base.midi));
    const midi = rawMidi + (transposeShift || 0);
    const highFrac = Math.max(0, Math.min(1, (midi - 55) / 18));
    const inhaling = !voiced && amp < 0.09;

    return {
      ...base,
      voiced,
      inhaling,
      amp: voiced ? Math.max(0.28, amp) : amp * 0.35,
      midi,
      ribExpansion: Math.max(0.32, Math.min(0.96, inhaling ? 0.80 : (0.44 + amp * 0.36 + highFrac * 0.14))),
      diaphragmHold: Math.max(0.34, Math.min(0.96, 0.44 + amp * 0.38 + highFrac * 0.14)),
      lowerAbs: Math.max(0.26, Math.min(0.94, 0.34 + amp * 0.42 + highFrac * 0.12)),
      ct: Math.max(0.16, Math.min(0.96, 0.22 + highFrac * 0.70)),
      ta: Math.max(0.22, Math.min(0.88, 0.74 - highFrac * 0.44)),
      closure: Math.max(0.28, Math.min(0.82, 0.40 + amp * 0.32)),
      softPalate: Math.max(0.42, Math.min(0.96, 0.56 + highFrac * 0.34)),
      jawDrop: Math.max(0.28, Math.min(0.92, 0.32 + amp * 0.34 + highFrac * 0.24)),
      lipRound: Math.max(0.22, Math.min(0.90, 0.26 + highFrac * 0.48)),
      larynxHeight: Math.max(-0.04, Math.min(0.14, highFrac * 0.08)),
      neckTension: 0.03,
      shoulderLift: 0.02,
      chinLift: 0.02
    };
  }

  /* ------------------------------------------------------------------------
     Vocalab 7.0: 5-Stage Progressive Singing Mastery Ladder
     (All 5 stages freely selectable with recommended order & zero hard locks!)
     ------------------------------------------------------------------------ */
  const STAGE_LADDER = [
    {
      id: 1,
      num: '①',
      short: '顺耳起步',
      title: '第 1 关 · 顺耳起步',
      badge: '不跑调 · 不绷颈',
      goal: '中音稳准、肩颈放松，唱出来顺耳不难听',
      passText: '中音命中 ≥ 70% 且无绷颈红灯',
      focusLayer: 'posture',
      activeLayers: ['posture'],
      animPlate: './assets/layer_posture.webp',
      animTitle: '🎯 音准光球轨道 · 贴线稳滑',
      animCaption: '开麦跟唱把光球稳在绿色轨道里，跑偏立刻看得见',
      gameId: 'aero_stage1',
      gameTitle: '🌌 星轨穿环 · 维度 ①',
      gameBadge: '音高 3D 滑翔',
      gameIdleHint: '点「🎙 开麦试玩」或「▶ 演一遍」：用歌声操控 3D 声核穿过前方旋律星环！',
      mirrorCue: '平视看镜头 · 下巴别冲过绿线、双肩沉住不动',
      mouthCue: '自然微张 · 说话口型',
      demoWrong: '❌ 错误示范：音高偏低乱晃，错失旋律星环无连击',
      demoRight: '✅ 正确示范：放松平视轻唱，声核连穿星环爆裂星尘！',
      tipHeadline: '像平时聊天一样轻松开口，绝不耸肩抬下巴',
      tipPoints: [
        '先点「▶ 演一遍」看 3D 声核怎么穿星环，再开麦把第一个字踩准',
        '全程双肩自然垂沉，可点「🪞 照镜子」检查自己有没有仰头耸肩',
        '中音区音量放轻到平时说话大小，嗓子完全不使劲'
      ],
      tactileCheck: '手感自检：边唱边能极慢左右微微转头，说明脖子没帮倒忙',
      drillId: 'neck_shoulders',
      recommendedSongIds: ['real_shinian', 'real_xiaochou'],
      preferBacking: false,
      suggestBridge: false
    },
    {
      id: 2,
      num: '②',
      short: '稳气连贯',
      title: '第 2 关 · 稳气连贯',
      badge: '不断气 · 尾音稳',
      goal: '腰侧撑气，长句不断气、尾音不发抖',
      passText: '气息稳度 ≥ 75% 且尾音不塌',
      focusLayer: 'breath',
      activeLayers: ['posture', 'breath'],
      animPlate: './assets/layer_breath.webp',
      animTitle: '🌀 层流风洞 · 维度 ②',
      animCaption: '解锁 GPU 气动层流护盾：均匀送气锁出青金涡环，猛吐炸裂湍流',
      gameId: 'aero_stage2',
      gameTitle: '🌀 层流风洞 · 维度 ②',
      gameBadge: '稳气层流护盾',
      gameIdleHint: '开麦发「嘶——」或唱本句：均匀送气锁出青金层流护盾，猛吐会掀翻湍流！',
      mirrorCue: '吸气只看腰侧撑开 · 镜子里双肩绝不往上耸',
      mouthCue: '小缝匀速送气 · 别猛吐',
      demoWrong: '❌ 错误示范：猛吐炸出红橙激波湍流撞顶，句尾塌气失速下坠',
      demoRight: '✅ 正确示范：腰侧稳撑，数百条气流瞬间锁成青金层流涡环！',
      tipHeadline: '吸气只吸 7 分满到腰两侧，越到句尾越要撑住不塌腰',
      tipPoints: [
        '看到绿色「∨」气口标记，无声轻吸到腰两侧（照镜子确认肩膀不动）',
        '把气息送进 3D 风洞：猛吐会炸出红色乱流，塌气会失速下坠',
        '最后两个字小腹微微向里收托，稳稳维持青金层流护盾'
      ],
      tactileCheck: '手感自检：双手卡在最下方两根肋骨外侧，句尾仍感觉向外微顶',
      drillId: 'diaphragm',
      recommendedSongIds: ['real_daoxiang', 'real_qingtian'],
      preferBacking: false,
      suggestBridge: false
    },
    {
      id: 3,
      num: '③',
      short: '高音不破',
      title: '第 3 关 · 跨换声点',
      badge: '不挤嗓 · 不破音',
      goal: '喉位稳中低，用「3步偷渡」轻挂副歌高点',
      passText: '高音准度 ≥ 72% 且喉位稳（或完成 3 步偷渡）',
      focusLayer: 'larynx',
      activeLayers: ['posture', 'breath', 'larynx'],
      animPlate: './assets/layer_larynx.webp',
      animTitle: '🔮 磁流体核 · 维度 ③',
      animCaption: '解锁液态磁流体变形：挤嗓瞬间爆出赤红熔岩尖刺，轻挂融化回珍珠液态球',
      gameId: 'aero_stage3',
      gameTitle: '🔮 磁流体核 · 维度 ③',
      gameBadge: '液态磁流体防挤',
      gameIdleHint: '开麦唱橙色高音字：挤嗓会让 3D 磁流体瞬间爆出赤红尖刺；收轻嘟圆即刻丝滑！',
      mirrorCue: '唱高音绝不仰头！下巴稳在绿线下方，嘴唇聚成竖圆「O」',
      mouthCue: '❌ 别横咧「—」 · ✅ 微竖圆「O」',
      demoWrong: '❌ 错误示范：仰头硬喊高音 → 液态声核瞬间炸出赤红熔岩尖刺！',
      demoRight: '✅ 正确示范：下巴微收 + 嘴嘟竖圆「O」→ 尖刺融化回珍珠玻璃球穿金门！',
      tipHeadline: '遇到橙色高音字先轻一格音量，绝不仰头硬喊',
      tipPoints: [
        '先点「🔊 听难点两字」，再开麦盯紧 3D 声核别让它长出赤红尖刺',
        '一长尖刺就点「🪄 3步偷渡」：先轻哼「呜」→ 纯母音 → 贴原词',
        '开「🪞 照镜子」抓仰头：越往高音走，下巴越微收、嘴唇越微竖圆'
      ],
      tactileCheck: '手感自检：食指极轻贴喉结，唱最高字时喉结不猛冲向天花板',
      drillId: 'ct_ta',
      recommendedSongIds: ['real_houlai', 'real_yanyuan'],
      preferBacking: false,
      suggestBridge: true
    },
    {
      id: 4,
      num: '④',
      short: '立体音色',
      title: '第 4 关 · 立体音色',
      badge: '告别大白嗓',
      goal: '软腭微抬、竖圆口型，声音立体通透',
      passText: '共鸣通透 ≥ 70%、不横咧嘴且喉位放松',
      focusLayer: 'tract',
      activeLayers: ['posture', 'breath', 'larynx', 'tract'],
      animPlate: './assets/layer_tract.webp',
      animTitle: '💎 克拉尼场 · 维度 ④',
      animCaption: '解锁 GLSL 克拉尼声学曼陀罗 + 体积聚光棱镜，找到面罩共鸣瞬间锁定几何驻波',
      gameId: 'aero_stage4',
      gameTitle: '💎 克拉尼场 · 维度 ④',
      gameBadge: '声学曼陀罗棱镜',
      gameIdleHint: '轻哼「嗯——」再张口唱长音：把灰暗噪点震荡收束成金青克拉尼曼陀罗 + 聚光束！',
      mirrorCue: '像闻花香轻提笑肌 · 嘴唇别向两侧咧扁，保持立体竖圆',
      mouthCue: '微竖圆含温水 · 声往鼻梁送',
      demoWrong: '❌ 错误示范：压在喉咙闷唱/大白嗓 → 声场灰暗散乱无驻波光束',
      demoRight: '✅ 正确示范：找到鼻翼微麻 → 瞬间锁出对称金青克拉尼曼陀罗与立体光束！',
      tipHeadline: '把嘴唇往中间微聚竖圆，像含半口温水把声音送进面罩',
      tipPoints: [
        '唱「大、爱、海」等开口字别横向咧嘴，悄悄带三分「哦」的竖圆',
        '先轻哼「嗯——」点亮 3D 金青克拉尼曼陀罗与前射光束，再带进原词',
        '声母一碰就过（占 10%），90% 时长留给圆润稳定的元音共鸣'
      ],
      tactileCheck: '手感自检：指腹轻搭鼻翼两侧，唱长音时能摸到微微酥麻震动',
      drillId: 'soft_palate',
      recommendedSongIds: ['real_dayu', 'real_guyongzhe'],
      preferBacking: false,
      suggestBridge: false
    },
    {
      id: 5,
      num: '⑤',
      short: '伴奏全曲',
      title: '第 5 关 · 实战完整唱',
      badge: '纯伴奏 · 四维全开',
      goal: '脱原唱切纯伴奏，强弱起伏唱完整首',
      passText: '纯伴奏综合达标 ≥ 80%（或本歌学会 ≥ 4 句）',
      focusLayer: 'all',
      activeLayers: ['breath', 'larynx', 'tract', 'posture'],
      animPlate: './assets/layer_breath.webp',
      animTitle: '🏆 极光舞台 · 全维度',
      animCaption: '星环 × 层流 × 液态核 × 克拉尼 × 3D 环形频谱全开，≥80% 触发超新星极光',
      gameId: 'aero_stage5',
      gameTitle: '🏆 极光舞台 · 全维度',
      gameBadge: '四维全开实战',
      gameIdleHint: '已切纯伴奏：四维物理全开！综合达标 ≥ 80% 将点亮全场金色超新星极光！',
      mirrorCue: '全身自然松弛 · 主歌轻叙事，进副歌只加腰侧支撑不仰头',
      mouthCue: '松弛自然 · 强弱有层次',
      demoWrong: '❌ 错误示范：副歌猛喊导致磁流体炸刺、层流崩散',
      demoRight: '✅ 正确示范：四维同步锁绿 ≥ 80%，触发全场金色超新星极光爆发！',
      tipHeadline: '关掉原唱人声，用主歌轻叙事、副歌稳推进唱出情绪层次',
      tipPoints: [
        '已自动切到纯伴奏：听准伴奏节奏，用「∨」提前半拍无声吸气',
        '主歌像近距离轻声说话，进副歌靠腰侧加稳撑保持声核光滑无刺',
        '点顶部「🗺 第 X/6 句」从第 01 句顺唱到尾句，触发极光通关全曲'
      ],
      tactileCheck: '手感自检：整首唱完喉咙轻松不发干，回听干声有自然强弱起伏',
      drillId: 'diaphragm',
      recommendedSongIds: ['real_guangnian', 'real_qifengle'],
      preferBacking: true,
      suggestBridge: false
    }
  ];

  const SONG_STAGE_MAP = {
    real_shinian: 1,
    real_xiaochou: 1,
    real_daoxiang: 2,
    real_qingtian: 2,
    real_houlai: 3,
    real_yanyuan: 3,
    real_dayu: 4,
    real_guyongzhe: 4,
    real_guangnian: 5,
    real_qifengle: 5
  };

  REAL_HOT_SONGS.forEach((s) => {
    s.stageLevel = SONG_STAGE_MAP[s.id] || 2;
  });

  function getStageById(stageId) {
    const id = Number(stageId) || 1;
    return STAGE_LADDER.find(s => s.id === id) || STAGE_LADDER[0];
  }

  function pickPhraseIdxForStage(song, stageId) {
    if (!song || !Array.isArray(song.phrases) || !song.phrases.length) return 0;
    const phrases = song.phrases;
    if (phrases.length === 1) return 0;

    const stats = phrases.map((p, idx) => {
      const midis = (p.words || []).map(w => w.midi || 64);
      const maxMidi = midis.length ? Math.max(...midis) : 64;
      const isVerse = (p.part || '').includes('主歌');
      const isPre = (p.part || '').includes('预副歌');
      const isChorus = (p.part || '').includes('副歌');
      const isRec = (p.part || '').includes('建议先唱');
      const resScore = ((p.targets && p.targets.softPalate) || 0.7) + ((p.targets && p.targets.lipRound) || 0.4);
      return { idx, maxMidi, dur: p.duration || 5, isVerse, isPre, isChorus, isRec, resScore };
    });

    const sid = Number(stageId) || 1;
    if (sid === 1) {
      // Easiest comfortable verse/lowest-peak phrase
      const sorted = stats.slice().sort((a, b) => (a.maxMidi - b.maxMidi) || (b.isVerse - a.isVerse) || (a.idx - b.idx));
      return sorted[0].idx;
    }
    if (sid === 2) {
      // Pre-chorus or longest steady mid-range phrase
      const pre = stats.find(s => s.isPre);
      if (pre) return pre.idx;
      const sorted = stats.slice().sort((a, b) => (b.dur - a.dur) || (a.maxMidi - b.maxMidi));
      return sorted[0].idx;
    }
    if (sid === 3) {
      // Highest-peak chorus phrase (prefer 建议先唱 on tie)
      const sorted = stats.slice().sort((a, b) => (b.maxMidi - a.maxMidi) || (b.isRec - a.isRec) || (b.isChorus - a.isChorus));
      return sorted[0].idx;
    }
    if (sid === 4) {
      // High-resonance chorus phrase distinct from Stage 3 when possible
      const peakIdx = pickPhraseIdxForStage(song, 3);
      const candidates = stats.filter(s => s.idx !== peakIdx && (s.isChorus || s.maxMidi >= stats[peakIdx].maxMidi - 4));
      const pool = candidates.length ? candidates : stats;
      const sorted = pool.slice().sort((a, b) => (b.resScore - a.resScore) || (b.maxMidi - a.maxMidi));
      return sorted[0].idx;
    }
    // Stage 5: signature chorus / full backing track run
    return typeof song.defaultPhraseIndex === 'number'
      ? Math.max(0, Math.min(phrases.length - 1, song.defaultPhraseIndex))
      : 0;
  }

  global.VocalabData = {
    VOICE_PRESETS,
    MARK_MEANINGS,
    DRILLS,
    MISCONCEPTIONS_8,
    ORGAN_CARDS,
    STAGE_LADDER,
    SONG_STAGE_MAP,
    REAL_HOT_SONGS,
    CURATED_SONGS: [SONG_SHANHAI],
    HOT_TEMPLATES,
    midiToName,
    midiToHz,
    extractBvid,
    getStepVowel,
    getStageById,
    pickPhraseIdxForStage,
    adaptVocalScoreJson,
    getHardestTwoWordIndex,
    sampleAnatomyState,
    sampleRealAudioAnatomy
  };
})(window);
