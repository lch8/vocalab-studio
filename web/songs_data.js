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
    // cfg: { id, index, part, title, difficulty, cameraView, chord, chars, midis, durs, marks, oneThing, proNote, targets }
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

  /* ------------------------------------------------------------------------
     FLAGSHIP 16-PHRASE GUIDED SONG: 山海之间 (Default start: Phrase 05 Chorus)
     ------------------------------------------------------------------------ */
  const SONG_SHANHAI = assignGlobalTimes({
    id: 'shanhai',
    title: '山海之间',
    artist: '声境原创教学示范曲',
    style: '华语流行抒情 · 16 句全拆解',
    key: 'C 大调',
    bpm: 76,
    range: 'G3 – G4',
    difficulty: '入门推荐',
    isTemplate: false,
    defaultPhraseIndex: 4, // Starts right at Phrase 05 (副歌 · 建议先唱)!
    phrases: [
      // 主歌 01-04
      makePhrase({
        id: 'sh_01', part: '主歌', difficulty: '入门', cameraView: 'torso', chord: [48, 55, 60, 64],
        chars: ['晚', '风', '吹', '过', '安', '静', '的', '街'],
        midis: [60, 62, 64, 62, 60, 57, 55, 60],
        durs:  [0.52, 0.52, 0.58, 0.48, 0.52, 0.52, 0.42, 0.96],
        marks: ['∨', '', '☁', '', '', '', '', '⚓'],
        oneThing: {
          tag: '稳气起音', title: '像对耳边轻声说话一样开口，腰侧微微撑开',
          metaphors: [
            '吸气时别抬胸口，想象腰上套了一圈充气泳圈轻轻鼓起。',
            '第一个「晚」字像微微叹气带出声音，不要用力顶嗓子。',
            '唱完「街」字时肚子别瞬间瘪掉，像慢松橡皮筋一样收尾。'
          ],
          drillId: 'diaphragm',
          spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
        },
        proNote: '低中音区以适度 TA 主导（约 62%），保持吸气后下肋外扩与膈肌弹性对抗，避免起音过重声门爆破。',
        targets: { ribExpansion: 0.62, diaphragmHold: 0.64, ta: 0.64, ct: 0.28, closure: 0.48, jawDrop: 0.42, softPalate: 0.58 }
      }),
      makePhrase({
        id: 'sh_02', part: '主歌', difficulty: '入门', cameraView: 'torso', chord: [45, 52, 57, 60],
        chars: ['路', '灯', '把', '影', '子', '拉', '得', '很', '长'],
        midis: [62, 64, 62, 60, 57, 55, 57, 60, 62],
        durs:  [0.48, 0.48, 0.44, 0.50, 0.44, 0.54, 0.42, 0.48, 0.96],
        marks: ['∨', '', '', '·', '', '⚓', '', '', '~'],
        oneThing: {
          tag: '长句匀速', title: '把九个字连成一条平缓小溪，尾音别掉气',
          metaphors: [
            '想象嘴前立着一根蜡烛，吹出的气流让火苗斜着稳稳不灭。',
            '唱到「很长」时两肋稍微再向外顶一点，声音就不会发抖。',
            '肩膀沉下去像提着两袋轻菜，脖子完全不用使劲。'
          ],
          drillId: 'diaphragm',
          spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
        },
        proNote: '连续 9 字中速乐句重点维持恒定声门下压（Subglottal Pressure），后半句通过腹横肌渐进收束补偿肺容积下降。',
        targets: { ribExpansion: 0.66, diaphragmHold: 0.70, lowerAbs: 0.58, ta: 0.62, ct: 0.34, closure: 0.52 }
      }),
      makePhrase({
        id: 'sh_03', part: '主歌', difficulty: '入门', cameraView: 'tract', chord: [41, 48, 53, 57],
        chars: ['曾', '经', '藏', '在', '心', '底', '的', '梦'],
        midis: [64, 65, 64, 62, 60, 62, 64, 65],
        durs:  [0.50, 0.50, 0.56, 0.48, 0.50, 0.48, 0.42, 0.98],
        marks: ['∨', '', '○', '', '', '', '↗', '⚓'],
        oneThing: {
          tag: '圆口松下巴', title: '「藏」和「梦」让下巴自然垂落，别咧着嘴唱',
          metaphors: [
            '下巴像刚睡醒打了个小哈欠那样自然挂下来，别往前伸。',
            '嘴里像含了一小口温水，后口腔轻轻撑出一点圆空间。',
            '「梦」字上行时轻轻挂住，不要突然加大嗓门撞上去。'
          ],
          drillId: 'soft_palate',
          spotlight: { green: ['soft_palate', 'tongue_jaw'], red: ['larynx'] }
        },
        proNote: '从 E4 向 F4 上行，适度增大下颌垂直开度与微抬软腭，稳定 F1 共振并避免舌根后缩。',
        targets: { jawDrop: 0.60, lipRound: 0.45, softPalate: 0.72, ta: 0.55, ct: 0.46, closure: 0.55 }
      }),
      makePhrase({
        id: 'sh_04', part: '主歌', difficulty: '进阶', cameraView: 'larynx', chord: [43, 50, 55, 59],
        chars: ['正', '在', '黑', '夜', '里', '微', '微', '发', '光'],
        midis: [65, 64, 62, 64, 65, 67, 65, 64, 67],
        durs:  [0.48, 0.46, 0.50, 0.48, 0.44, 0.52, 0.46, 0.48, 1.05],
        marks: ['∨', '', '', '', '', '↗', '', '○', '⚓'],
        oneThing: {
          tag: '预备进副歌', title: '「微、发、光」喉咙别往上跑，用轻滑音过渡',
          metaphors: [
            '音高往上走时，喉结反着想「沉在原地」，像坐电梯稳稳上升。',
            '最后「光」字嘴唇微微向前嘟成小圆，声音会立刻变亮变稳。',
            '别在这一句把气全吐光，留三分余力直接接进副歌。'
          ],
          drillId: 'larynx',
          spotlight: { green: ['larynx', 'ct_ta'], red: ['neck_shoulders'] }
        },
        proNote: '进副歌桥接句触及 G4 换声点前缘，CT 开始前倾拉长声带（CT ≈ 0.58），同步维持中低喉位防止挤压。',
        targets: { ribExpansion: 0.70, diaphragmHold: 0.72, ta: 0.48, ct: 0.58, closure: 0.58, softPalate: 0.74, lipRound: 0.52, jawDrop: 0.62 }
      }),

      // 副歌 · 建议先唱 05-08 (Default landing phrase = sh_05!)
      makePhrase({
        id: 'sh_05', part: '副歌 · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', chord: [48, 55, 60, 64],
        chars: ['越', '过', '山', '海', '去', '拥', '抱', '那', '束', '光'],
        midis: [64, 67, 69, 67, 64, 67, 69, 71, 69, 67],
        durs:  [0.44, 0.44, 0.62, 0.52, 0.44, 0.46, 0.56, 0.74, 0.52, 1.02],
        marks: ['∨', '', '○', '', '☁', '', '↗', '○', '⚓', '~'],
        oneThing: {
          tag: '副歌核心 · 松喉挂高音', title: '唱到「那」字别仰头使劲！腰侧稳住，口型竖圆轻挂上去',
          metaphors: [
            '想像高音不是从嗓子「挤上去」，而是像叹气一样从眉心前面轻飘出去。',
            '唱「山、抱、那」时嘴唇微微向中间聚圆（像说「哦」），喉咙立刻松一半！',
            '音越高，下巴越放松垂落、腰两侧像泳圈一样越稳稳往外撑住。'
          ],
          drillId: 'ct_ta',
          spotlight: { green: ['ct_ta', 'ribs'], red: ['neck_shoulders', 'larynx'] }
        },
        proNote: '副歌高点 B4/A4 处于换声区（Passaggio）：CT 前倾显著拉伸声带（CT 0.74 / TA 0.42），同步微圆唇做元音修饰（/a/→/ɔ/）以对齐 F1-2F0 共振，零喉位抬升。',
        targets: { ribExpansion: 0.80, diaphragmHold: 0.82, lowerAbs: 0.68, ta: 0.42, ct: 0.74, closure: 0.62, larynxHeight: 0.04, softPalate: 0.84, jawDrop: 0.72, lipRound: 0.66, twang: 0.64 }
      }),
      makePhrase({
        id: 'sh_06', part: '副歌 · 建议先唱', difficulty: '高音重点', cameraView: 'tract', chord: [45, 52, 57, 60],
        chars: ['就', '算', '风', '浪', '再', '大', '也', '不', '慌'],
        midis: [67, 69, 72, 71, 69, 67, 64, 67, 69],
        durs:  [0.46, 0.46, 0.78, 0.52, 0.48, 0.52, 0.44, 0.48, 1.00],
        marks: ['∨', '', '↗', '○', '', '⚓', '', '', '~'],
        oneThing: {
          tag: '最高音释放', title: '「风」字最高音前先微吸气，后口腔像闻花香一样轻轻挑起',
          metaphors: [
            '在「风」字前 0.2 秒偷偷做个微笑闻花香的表情，高音会自然挂到面罩上。',
            '别怕破音而憋气！气流顺畅通过声带反而更不容易破音。',
            '肩膀放松下沉，把力气全部交给腰腹两侧的稳住感。'
          ],
          drillId: 'soft_palate',
          spotlight: { green: ['soft_palate', 'diaphragm'], red: ['larynx'] }
        },
        proNote: '全曲高点 C5（经移调后适配个人音域）：高软腭抬升（0.88）+ 轻面罩 Twang（0.68）增强 2.8–3.5 kHz 穿透力，降低喉部挤压力。',
        targets: { ribExpansion: 0.84, diaphragmHold: 0.86, lowerAbs: 0.72, ta: 0.36, ct: 0.82, closure: 0.60, larynxHeight: 0.05, softPalate: 0.88, jawDrop: 0.76, lipRound: 0.68, twang: 0.70 }
      }),
      makePhrase({
        id: 'sh_07', part: '副歌 · 建议先唱', difficulty: '进阶', cameraView: 'full', chord: [41, 48, 53, 57],
        chars: ['把', '所', '有', '迷', '茫', '化', '作', '翅', '膀'],
        midis: [65, 67, 69, 67, 65, 64, 62, 64, 65],
        durs:  [0.46, 0.46, 0.56, 0.48, 0.54, 0.48, 0.46, 0.50, 0.96],
        marks: ['∨', '', '○', '', '⚓', '', '☁', '', '⚓'],
        oneThing: {
          tag: '高低顺滑回收', title: '音高慢慢落回中音时，声音保持聚拢别突然散掉',
          metaphors: [
            '从高音往下走像顺着滑梯滑下来，保持微笑感别一下塌腰。',
            '「翅膀」两字轻巧清晰，像说话一样松弛但腰腹还留着支撑。',
            '这一句最适合找「又稳又轻松」的平衡感。'
          ],
          drillId: 'closure',
          spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
        },
        proNote: '下行换声过渡期（A4→F4）：平滑增加 TA 占比（0.40→0.58）防止声带闭合骤降产生虚气断层。',
        targets: { ribExpansion: 0.72, diaphragmHold: 0.74, ta: 0.54, ct: 0.52, closure: 0.58, softPalate: 0.74, jawDrop: 0.58 }
      }),
      makePhrase({
        id: 'sh_08', part: '副歌 · 建议先唱', difficulty: '进阶', cameraView: 'torso', chord: [43, 50, 55, 59],
        chars: ['向', '着', '远', '方', '自', '由', '地', '飞', '翔'],
        midis: [64, 65, 67, 69, 67, 64, 62, 64, 60],
        durs:  [0.46, 0.44, 0.54, 0.58, 0.48, 0.48, 0.44, 0.54, 1.15],
        marks: ['∨', '', '↗', '○', '', '', '', '⚓', '~'],
        oneThing: {
          tag: '副歌收尾长音', title: '最后一个「翔」字拖长时，小腹微微向内收稳，尾音不虚',
          metaphors: [
            '长音最后 1 秒最容易泄气，想象肚脐下方轻轻往里拉紧 1 厘米。',
            '喉咙像喝水后一样清亮打开，让尾音自然微微颤动。',
            '唱完后再缓缓呼出剩余气体，完成一次完整呼吸闭环。'
          ],
          drillId: 'diaphragm',
          spotlight: { green: ['diaphragm', 'ribs'], red: ['larynx'] }
        },
        proNote: '长时值收尾音（1.15s）：腹横肌渐进收紧维持稳定气流，尾段允许自然 5–6 Hz 喉部微颤。',
        targets: { ribExpansion: 0.76, diaphragmHold: 0.80, lowerAbs: 0.74, ta: 0.56, ct: 0.48, closure: 0.56, softPalate: 0.76, jawDrop: 0.60 }
      }),

      // 主歌二 09-12
      makePhrase({
        id: 'sh_09', part: '主歌二', difficulty: '入门', cameraView: 'torso', chord: [48, 55, 60, 64],
        chars: ['晨', '雾', '散', '开', '山', '谷', '的', '窗'],
        midis: [60, 62, 64, 60, 57, 60, 62, 64],
        durs:  [0.50, 0.50, 0.56, 0.48, 0.52, 0.48, 0.42, 0.94],
        marks: ['∨', '☁', '', '', '⚓', '', '', ''],
        oneThing: {
          tag: '收放自如', title: '从副歌回到轻柔主歌，瞬间卸掉力气，声音变亲近',
          metaphors: [
            '就像刚刚喊完远方，现在转头对身边的朋友轻声讲故事。',
            '肩颈完全松下来，体会「轻轻发声也能很清晰」的省力感。',
            '气声只需一点点点缀，别把整句唱得太漏气。'
          ],
          drillId: 'closure',
          spotlight: { green: ['closure', 'ribs'], red: ['neck_shoulders'] }
        },
        targets: { ribExpansion: 0.58, diaphragmHold: 0.60, ta: 0.58, ct: 0.34, closure: 0.46, jawDrop: 0.44 }
      }),
      makePhrase({
        id: 'sh_10', part: '主歌二', difficulty: '入门', cameraView: 'tract', chord: [45, 52, 57, 60],
        chars: ['每', '一', '步', '脚', '印', '都', '有', '回', '响'],
        midis: [64, 62, 60, 57, 60, 62, 64, 62, 60],
        durs:  [0.46, 0.44, 0.48, 0.48, 0.50, 0.46, 0.44, 0.50, 0.96],
        marks: ['∨', '', '·', '', '', '', '', '⚓', ''],
        oneThing: {
          tag: '咬字轻巧', title: '「每一步」舌尖轻弹一下就松开，别咬死牙关',
          metaphors: [
            '牙齿之间始终留出一根小指宽的缝，咬字自然又清楚。',
            '把注意力放在元音拉长上，声母一碰就过。',
            '下巴不要随着每个字上下乱敲，保持稳稳松弛。'
          ],
          drillId: 'larynx',
          spotlight: { green: ['tongue_jaw', 'soft_palate'], red: ['larynx'] }
        },
        targets: { jawDrop: 0.50, tongueRetraction: 0.05, softPalate: 0.66, ta: 0.60, ct: 0.36 }
      }),
      makePhrase({
        id: 'sh_11', part: '主歌二', difficulty: '进阶', cameraView: 'tract', chord: [41, 48, 53, 57],
        chars: ['原', '来', '勇', '气', '就', '在', '胸', '膛'],
        midis: [62, 64, 65, 64, 62, 64, 65, 67],
        durs:  [0.48, 0.48, 0.54, 0.48, 0.46, 0.48, 0.52, 0.96],
        marks: ['∨', '', '○', '', '', '', '↗', '⚓'],
        oneThing: {
          tag: '中声区蓄力', title: '声音慢慢推亮，靠胸口与面罩共振，不靠吼',
          metaphors: [
            '手轻轻贴在胸口，感受声音自带温热震动，而不是嗓子发紧。',
            '「胸膛」两字微微打开笑肌，声音马上变立体。',
            '吸气吸深一点，给后面的高潮留足底气。'
          ],
          drillId: 'soft_palate',
          spotlight: { green: ['soft_palate', 'ribs'], red: ['neck_shoulders'] }
        },
        targets: { ribExpansion: 0.72, diaphragmHold: 0.72, softPalate: 0.76, twang: 0.56, ta: 0.56, ct: 0.50 }
      }),
      makePhrase({
        id: 'sh_12', part: '主歌二', difficulty: '进阶', cameraView: 'larynx', chord: [43, 50, 55, 59],
        chars: ['让', '心', '跳', '跟', '着', '旋', '律', '飞', '扬'],
        midis: [65, 67, 69, 67, 65, 67, 69, 67, 69],
        durs:  [0.44, 0.46, 0.54, 0.46, 0.44, 0.48, 0.50, 0.50, 1.00],
        marks: ['∨', '', '↗', '', '', '', '○', '', '⚓'],
        oneThing: {
          tag: '爬坡防抬头', title: '音高连续往上走时，下巴微收，视线保持平视',
          metaphors: [
            '千万别看着天花板唱高音！眼睛平视前方，脖子才不会拉紧。',
            '把「飞扬」想象成向前扔出一只纸飞机，轻快又有弧线。',
            '腰两侧撑稳，像给高音搭好蹦床。'
          ],
          drillId: 'neck_shoulders',
          spotlight: { green: ['ct_ta', 'ribs'], red: ['neck_shoulders'] }
        },
        targets: { ribExpansion: 0.76, diaphragmHold: 0.78, ct: 0.66, ta: 0.46, chinLift: 0.02, neckTension: 0.04, softPalate: 0.80 }
      }),

      // 终段副歌 13-16
      makePhrase({
        id: 'sh_13', part: '终段副歌', difficulty: '高音重点', cameraView: 'larynx', chord: [48, 55, 60, 64],
        chars: ['穿', '过', '云', '海', '点', '亮', '整', '片', '星', '光'],
        midis: [64, 67, 69, 67, 69, 71, 72, 71, 69, 67],
        durs:  [0.44, 0.44, 0.56, 0.48, 0.48, 0.54, 0.74, 0.50, 0.50, 1.02],
        marks: ['∨', '', '○', '', '↗', '', '○', '', '⚓', '~'],
        oneThing: {
          tag: '终段高潮爆发', title: '「整」字最高音时腰腹发力，脖子零紧绷',
          metaphors: [
            '把这句当成最爽的释放：吸满腰侧气，像站在山顶对着远山轻松喊出回音。',
            '「整」字嘴巴竖着打开两指宽，别横着拉开。',
            '如果觉得顶嗓子，先回退半格音量，把音色挂亮再慢慢加量。'
          ],
          drillId: 'ct_ta',
          spotlight: { green: ['ct_ta', 'diaphragm'], red: ['neck_shoulders', 'larynx'] }
        },
        targets: { ribExpansion: 0.86, diaphragmHold: 0.86, lowerAbs: 0.76, ta: 0.40, ct: 0.84, closure: 0.64, softPalate: 0.88, jawDrop: 0.78, lipRound: 0.68, twang: 0.72 }
      }),
      makePhrase({
        id: 'sh_14', part: '终段副歌', difficulty: '高音重点', cameraView: 'tract', chord: [45, 52, 57, 60],
        chars: ['不', '再', '害', '怕', '黑', '夜', '多', '漫', '长'],
        midis: [67, 69, 71, 69, 67, 64, 67, 69, 67],
        durs:  [0.46, 0.46, 0.64, 0.50, 0.48, 0.48, 0.48, 0.54, 0.96],
        marks: ['∨', '', '○', '', '', '☁', '', '↗', '⚓'],
        oneThing: {
          tag: '高音续航稳住', title: '连续第二句高段，用更快更深的小口换气补足气息',
          metaphors: [
            '换气不用发出很大的吸气声，嘴微张像突然看到惊喜一样一秒吸满腰侧。',
            '「害怕」口型圆润，声音送进鼻梁后方共鸣腔。',
            '保持微笑颧骨微抬，声音就不容易发闷。'
          ],
          drillId: 'soft_palate',
          spotlight: { green: ['soft_palate', 'ribs'], red: ['larynx'] }
        },
        targets: { ribExpansion: 0.82, diaphragmHold: 0.82, ct: 0.74, ta: 0.44, softPalate: 0.86, jawDrop: 0.70, lipRound: 0.60 }
      }),
      makePhrase({
        id: 'sh_15', part: '终段副歌', difficulty: '进阶', cameraView: 'full', chord: [41, 48, 53, 57],
        chars: ['每', '一', '次', '呼', '吸', '都', '有', '力', '量'],
        midis: [65, 67, 69, 67, 65, 64, 62, 64, 65],
        durs:  [0.46, 0.44, 0.54, 0.48, 0.50, 0.48, 0.46, 0.52, 0.98],
        marks: ['∨', '', '⚓', '', '', '', '', '○', '~'],
        oneThing: {
          tag: '情绪渐收', title: '力度从饱满慢慢变得温柔，气息依然托着声音',
          metaphors: [
            '音量收小不等于松懈，像轻轻放下一杯装满的水，稳稳托住。',
            '「力量」两字柔和却不发虚，声带轻轻靠拢。',
            '感受整个上半身是通透、舒展、完全不酸痛的。'
          ],
          drillId: 'closure',
          spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
        },
        targets: { ribExpansion: 0.72, diaphragmHold: 0.74, ta: 0.52, ct: 0.52, closure: 0.56, softPalate: 0.74 }
      }),
      makePhrase({
        id: 'sh_16', part: '终段副歌', difficulty: '入门', cameraView: 'torso', chord: [48, 55, 60, 64],
        chars: ['终', '会', '遇', '见', '属', '于', '你', '的', '光'],
        midis: [64, 62, 60, 62, 64, 62, 60, 57, 60],
        durs:  [0.50, 0.48, 0.52, 0.50, 0.54, 0.48, 0.52, 0.50, 1.35],
        marks: ['∨', '', '☁', '', '', '', '⚓', '', '~'],
        oneThing: {
          tag: '温柔渐弱尾音', title: '最后一个「光」字慢慢收轻，像余晖缓缓淡出',
          metaphors: [
            '尾音渐弱时反而要更稳住腰侧，这样声音像丝线一样细却不断。',
            '嘴角挂着一点笑意，音准就不会在收尾时往下掉。',
            '唱完停 1 秒再完全呼气，恭喜完成整首歌！'
          ],
          drillId: 'diaphragm',
          spotlight: { green: ['diaphragm', 'ribs'], red: ['larynx'] }
        },
        targets: { ribExpansion: 0.70, diaphragmHold: 0.76, lowerAbs: 0.68, ta: 0.54, ct: 0.40, closure: 0.50, softPalate: 0.72 }
      })
    ]
  });

  /* ------------------------------------------------------------------------
     8 PLAYABLE POPULAR-STYLE TEACHING TEMPLATES (No Dead-Ends!)
     Explicitly labeled: 教学导音版（钢琴旋律+和弦，不含原唱）
     ------------------------------------------------------------------------ */
  function buildTemplateSong(cfg) {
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
      isTemplate: true,
      templateNote: '教学导音版（钢琴旋律+和弦，不含原唱）',
      defaultPhraseIndex: cfg.defaultPhraseIndex ?? 1,
      phrases: cfg.phrases
    });
  }

  const HOT_TEMPLATES = [
    buildTemplateSong({
      id: 'tpl_qingtian',
      title: '晴天风味 · 校园吉他抒情',
      artist: 'G大调 · 经典流行走句模板',
      style: '校园抒情 · 气息连贯',
      category: '入门必唱',
      key: 'G 大调',
      bpm: 74,
      range: 'D3 – G4',
      difficulty: '入门',
      defaultPhraseIndex: 1,
      phrases: [
        makePhrase({
          id: 'qt_1', part: '主歌 · 叙事起句', difficulty: '入门', cameraView: 'torso', chord: [55, 59, 62],
          chars: ['故', '事', '从', '微', '风', '轻', '轻', '开', '始'],
          midis: [62, 64, 62, 59, 57, 59, 62, 64, 62],
          durs:  [0.48, 0.46, 0.48, 0.52, 0.52, 0.46, 0.46, 0.52, 0.92],
          marks: ['∨', '', '☁', '', '', '·', '', '', '⚓'],
          oneThing: {
            tag: '松弛说话感', title: '像抱着吉他轻声聊天，字头轻巧别顶喉咙',
            metaphors: ['想象对着麦克风低语讲校园故事，肩颈像晒太阳一样松软。', '腰侧稳住微胀，气息像细细的水流不断开。', '「开始」尾音稳住别往下塌。'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
          }
        }),
        makePhrase({
          id: 'qt_2', part: '副歌 · 建议先唱', difficulty: '进阶', cameraView: 'larynx', chord: [52, 55, 59, 64],
          chars: ['刮', '风', '这', '天', '我', '试', '过', '握', '紧', '你', '手'],
          midis: [64, 67, 69, 67, 64, 67, 69, 71, 69, 67, 64],
          durs:  [0.44, 0.48, 0.44, 0.52, 0.42, 0.44, 0.46, 0.62, 0.48, 0.48, 0.96],
          marks: ['∨', '', '', '○', '', '', '↗', '○', '', '⚓', '~'],
          oneThing: {
            tag: '副歌自然上扬', title: '「握紧」高音轻轻往前送，别瞪眼抬头使劲',
            metaphors: ['「握」字嘴唇微圆像吹蒲公英，高音立刻轻巧通透。', '腰腹像泳圈撑住，把劲儿从脖子移到腰两侧。', '高音不用很大声，清晰轻挂最动听。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'ribs'], red: ['neck_shoulders', 'larynx'] }
          },
          targets: { ribExpansion: 0.78, diaphragmHold: 0.80, ct: 0.72, ta: 0.44, softPalate: 0.82, lipRound: 0.62, jawDrop: 0.68 }
        }),
        makePhrase({
          id: 'qt_3', part: '副歌收句', difficulty: '入门', cameraView: 'tract', chord: [48, 52, 55, 60],
          chars: ['但', '偏', '偏', '雨', '渐', '渐', '停', '在', '晴', '空'],
          midis: [62, 64, 67, 64, 62, 60, 62, 64, 62, 60],
          durs:  [0.44, 0.46, 0.52, 0.48, 0.46, 0.46, 0.50, 0.46, 0.52, 1.05],
          marks: ['∨', '', '○', '', '', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '尾音留气', title: '收尾「晴空」口型微圆，小腹微收托住最后两拍',
            metaphors: ['最后一个字像在空中画一条平滑弧线慢慢降落。', '下巴自然松垂，别咬牙收尾。', '留一丝余气，听起来就会特别温柔。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'diaphragm'], red: ['larynx'] }
          }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_dayu',
      title: '大鱼风味 · 空灵气声与头声',
      artist: 'F大调 · 气声转头声示范模板',
      style: '国风空灵 · 轻混头声',
      category: '气声叙事',
      key: 'F 大调',
      bpm: 68,
      range: 'C4 – G5',
      difficulty: '进阶',
      defaultPhraseIndex: 1,
      phrases: [
        makePhrase({
          id: 'dy_1', part: '主歌 · 空灵气声', difficulty: '入门', cameraView: 'tract', chord: [53, 57, 60],
          chars: ['海', '浪', '无', '声', '将', '夜', '幕', '轻', '轻', '淹', '没'],
          midis: [60, 62, 65, 64, 62, 60, 57, 60, 62, 64, 62],
          durs:  [0.52, 0.52, 0.54, 0.52, 0.46, 0.50, 0.52, 0.46, 0.46, 0.54, 0.98],
          marks: ['∨', '☁', '', '', '', '☁', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '可控气声', title: '带三分柔气但别散掉，像对着玻璃轻哈温气',
            metaphors: ['声音像漂在海面上的月光，轻、亮、有焦点，不要大口漏风。', '嘴角微微带笑，眉心感觉有轻微震动。', '每句气留到最后一个字依然够用。'],
            drillId: 'closure', spotlight: { green: ['closure', 'soft_palate'], red: ['neck_shoulders'] }
          },
          targets: { closure: 0.36, softPalate: 0.78, ct: 0.56, ta: 0.36, ribExpansion: 0.72 }
        }),
        makePhrase({
          id: 'dy_2', part: '副歌 · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', chord: [50, 53, 57, 62],
          chars: ['看', '海', '天', '一', '色', '听', '风', '起', '浪', '涌'],
          midis: [65, 69, 72, 70, 69, 67, 69, 72, 74, 72],
          durs:  [0.48, 0.52, 0.64, 0.48, 0.52, 0.46, 0.50, 0.58, 0.74, 1.06],
          marks: ['∨', '', '↗', '', '', '', '↗', '○', '○', '~'],
          oneThing: {
            tag: '丝滑切头声', title: '「听风起浪涌」顺滑过渡到轻盈头声，完全不硬顶',
            metaphors: ['高音像吹长笛一样轻柔细亮，越往高处气息越流畅。', '后口腔像闻到桂花香一样悄悄撑高，头顶像打开一扇小窗。', '音量轻三分，质感立刻仙气十足。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['larynx'] }
          },
          targets: { ct: 0.86, ta: 0.26, closure: 0.48, softPalate: 0.90, lipRound: 0.70, jawDrop: 0.72, ribExpansion: 0.82 }
        }),
        makePhrase({
          id: 'dy_3', part: '吟唱长音', difficulty: '进阶', cameraView: 'torso', chord: [46, 53, 58, 62],
          chars: ['啊', '—', '—', '飘', '向', '遥', '远', '天', '空'],
          midis: [72, 70, 69, 67, 69, 65, 64, 62, 65],
          durs:  [0.76, 0.62, 0.62, 0.50, 0.50, 0.52, 0.50, 0.52, 1.15],
          marks: ['∨', '○', '~', '', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '绵长吟唱', title: '长吟唱靠腰侧慢放气，别一口气全冲出去',
            metaphors: ['想象用一根细吸管匀速吐气，把长音拉成丝绸。', '嘴唇保持小圆口型，音色前后统一不发散。', '收尾温柔带一点自然余韵。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_shinian',
      title: '十年风味 · 叙事中低音稳气',
      artist: 'Ab大调 · 深情低中音共鸣模板',
      style: '港风抒情 · 胸声稳气',
      category: '入门必唱',
      key: 'Ab 大调',
      bpm: 72,
      range: 'C3 – F4',
      difficulty: '入门',
      defaultPhraseIndex: 1,
      phrases: [
        makePhrase({
          id: 'sn_1', part: '主歌 · 低音沉稳', difficulty: '入门', cameraView: 'torso', chord: [56, 60, 63],
          chars: ['如', '果', '那', '两', '个', '字', '没', '有', '颤', '抖'],
          midis: [56, 58, 60, 58, 56, 53, 56, 58, 60, 58],
          durs:  [0.48, 0.48, 0.52, 0.46, 0.46, 0.56, 0.48, 0.48, 0.54, 0.96],
          marks: ['∨', '', '⚓', '', '', '', '', '', '○', '~'],
          oneThing: {
            tag: '低音不压喉', title: '唱低音别低头压下巴，让胸口自然共鸣',
            metaphors: ['低音像轻轻叹气落到胸口，手摸胸骨能感到温暖嗡嗡震动。', '下巴保持水平，压下巴反而会让低音发闷发哑。', '气息稳稳送出，每个字都像说给老朋友听。'],
            drillId: 'larynx', spotlight: { green: ['diaphragm', 'larynx'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.74, ct: 0.24, closure: 0.58, larynxHeight: -0.05, jawDrop: 0.48 }
        }),
        makePhrase({
          id: 'sn_2', part: '副歌 · 建议先唱', difficulty: '入门', cameraView: 'full', chord: [53, 56, 60, 65],
          chars: ['十', '年', '之', '前', '我', '不', '认', '识', '你'],
          midis: [63, 65, 63, 60, 58, 60, 63, 65, 63],
          durs:  [0.50, 0.50, 0.48, 0.60, 0.46, 0.46, 0.50, 0.50, 1.05],
          marks: ['∨', '', '', '⚓', '', '', '○', '', '~'],
          oneThing: {
            tag: '副歌饱满厚实', title: '情感推进靠腰腹托力，声带稳定贴合不喊叫',
            metaphors: ['想象声音像温热的大提琴，厚实但一点不刺耳。', '「认识你」稳稳推出去，别用脖子往前探。', '这首歌是建立中音自信的最佳练习曲！'],
            drillId: 'closure', spotlight: { green: ['closure', 'diaphragm'], red: ['neck_shoulders'] }
          },
          targets: { ta: 0.64, ct: 0.44, closure: 0.62, ribExpansion: 0.74, diaphragmHold: 0.76 }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_guangnian',
      title: '光年风味 · 副歌强混声推高',
      artist: 'E大调 · 高能量混声训练模板',
      style: '热血流行 · 强混高音',
      category: '高音混声',
      key: 'E 大调',
      bpm: 88,
      range: 'B3 – E5',
      difficulty: '挑战',
      defaultPhraseIndex: 1,
      phrases: [
        makePhrase({
          id: 'gn_1', part: '预副歌 · 能量爬坡', difficulty: '进阶', cameraView: 'torso', chord: [52, 56, 59],
          chars: ['感', '受', '停', '在', '我', '发', '端', '的', '指', '尖'],
          midis: [64, 66, 68, 66, 64, 66, 68, 69, 68, 66],
          durs:  [0.42, 0.42, 0.48, 0.42, 0.40, 0.42, 0.46, 0.42, 0.46, 0.88],
          marks: ['∨', '', '·', '', '', '', '↗', '○', '', '⚓'],
          oneThing: {
            tag: '节奏蓄压', title: '每个重拍小腹轻轻一弹，提前把气息支点踩实',
            metaphors: ['像起跳前先轻屈膝盖，腰侧提前撑住为高潮做准备。', '不要提前把音量推满，留三成空间给下一句副歌。', '肩颈松沉，眼神定在正前方。'],
            drillId: 'diaphragm', spotlight: { green: ['ribs', 'diaphragm'], red: ['neck_shoulders'] }
          }
        }),
        makePhrase({
          id: 'gn_2', part: '副歌 · 建议先唱', difficulty: '高音重点', cameraView: 'larynx', chord: [57, 61, 64, 69],
          chars: ['缘', '分', '让', '我', '们', '慢', '慢', '紧', '靠'],
          midis: [68, 71, 73, 71, 68, 71, 73, 75, 73],
          durs:  [0.44, 0.44, 0.58, 0.44, 0.42, 0.48, 0.48, 0.72, 1.00],
          marks: ['∨', '', '↗', '', '', '○', '', '○', '⚓'],
          oneThing: {
            tag: '强混不撕嗓', title: '高音像往前射出聚光灯（面罩集中），绝不横向咧嘴扯',
            metaphors: ['唱「紧靠」时先做个微微惊讶的竖口型，别咧开嘴角。', '力量来自下腹稳稳托住，声带像拉紧的小提琴弦轻巧振动。', '如果觉得喉咙发紧，立刻点下方降 2 个半音再练！'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['neck_shoulders', 'larynx'] }
          },
          targets: { ribExpansion: 0.88, diaphragmHold: 0.88, lowerAbs: 0.80, ct: 0.84, ta: 0.46, closure: 0.66, softPalate: 0.88, lipRound: 0.66, jawDrop: 0.76, twang: 0.78 }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_yongqi',
      title: '勇气风味 · 换声区柔顺过渡',
      artist: 'C大调 · 零门槛换声桥接模板',
      style: '温暖流行 · 换声入门',
      category: '入门必唱',
      key: 'C 大调',
      bpm: 78,
      range: 'G3 – C5',
      difficulty: '入门',
      defaultPhraseIndex: 0,
      phrases: [
        makePhrase({
          id: 'yq_1', part: '副歌 · 建议先唱', difficulty: '入门', cameraView: 'larynx', chord: [48, 55, 60, 64],
          chars: ['爱', '真', '的', '需', '要', '勇', '气', '来', '面', '对'],
          midis: [64, 67, 67, 69, 67, 64, 62, 64, 67, 64],
          durs:  [0.50, 0.46, 0.42, 0.56, 0.50, 0.52, 0.52, 0.44, 0.52, 0.96],
          marks: ['∨', '', '', '↗', '○', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '柔顺跨换声', title: '「需要」往上轻滑时，音量轻一格，过渡丝滑不断层',
            metaphors: ['想象开自动挡汽车平稳升档，别在「需」字猛踩油门。', '嘴里含一点微笑空间，高音自然亮起来。', '是最适合新手建立唱高音信心的乐句。'],
            drillId: 'ct_ta', spotlight: { green: ['ct_ta', 'soft_palate'], red: ['larynx'] }
          },
          targets: { ct: 0.64, ta: 0.48, softPalate: 0.78, jawDrop: 0.60, lipRound: 0.48 }
        }),
        makePhrase({
          id: 'yq_2', part: '副歌二句', difficulty: '入门', cameraView: 'tract', chord: [41, 48, 53, 57],
          chars: ['只', '要', '你', '一', '个', '眼', '神', '肯', '定'],
          midis: [65, 67, 69, 67, 65, 64, 62, 64, 60],
          durs:  [0.46, 0.46, 0.56, 0.44, 0.44, 0.50, 0.48, 0.52, 1.02],
          marks: ['∨', '', '○', '', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '微笑共鸣', title: '抬起一点苹果肌微笑唱，声音清澈不发扁',
            metaphors: ['对着镜子露出一点点上排牙齿的微笑，音色立刻变甜变亮。', '尾音「定」稳稳落在气息上。', '下巴放松，像轻点水面一样干净。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'diaphragm'], red: ['neck_shoulders'] }
          }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_qinghuaci',
      title: '青花瓷风味 · 细腻咬字与弱混',
      artist: 'A大调 · 中国风颗粒感模板',
      style: '国风流行 · 灵动咬字',
      category: '气声叙事',
      key: 'A 大调',
      bpm: 76,
      range: 'E3 – E4',
      difficulty: '进阶',
      defaultPhraseIndex: 0,
      phrases: [
        makePhrase({
          id: 'qh_1', part: '副歌 · 建议先唱', difficulty: '进阶', cameraView: 'tract', chord: [57, 61, 64],
          chars: ['天', '青', '色', '等', '烟', '雨', '而', '我', '在', '等', '你'],
          midis: [64, 66, 68, 66, 64, 61, 64, 66, 68, 66, 64],
          durs:  [0.44, 0.44, 0.48, 0.44, 0.52, 0.56, 0.40, 0.42, 0.44, 0.50, 0.96],
          marks: ['∨', '·', '', '', '☁', '', '', '', '↗', '○', '~'],
          oneThing: {
            tag: '轻盈弱混', title: '「色、等、你」嘴唇灵活微动，音量轻巧但字字清晰',
            metaphors: ['想象用毛笔细细勾勒线条，轻而不飘、柔而不闷。', '舌尖灵巧点过，舌根始终放松不往后缩。', '尾音「你」带一点轻柔鼻腔共鸣，国风味道立现。'],
            drillId: 'soft_palate', spotlight: { green: ['soft_palate', 'tongue_jaw'], red: ['larynx'] }
          },
          targets: { softPalate: 0.78, tongueRetraction: 0.04, ct: 0.62, ta: 0.42, closure: 0.52, twang: 0.58 }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_pingfan',
      title: '平凡之路风味 · 说话感与爆发',
      artist: 'A小调 · 节奏推进训练模板',
      style: '民谣摇滚 · 节奏气口',
      category: '高音混声',
      key: 'A 小调',
      bpm: 102,
      range: 'E3 – G4',
      difficulty: '进阶',
      defaultPhraseIndex: 0,
      phrases: [
        makePhrase({
          id: 'pf_1', part: '副歌 · 建议先唱', difficulty: '进阶', cameraView: 'torso', chord: [45, 52, 57, 60],
          chars: ['我', '曾', '经', '跨', '过', '山', '和', '大', '海'],
          midis: [60, 62, 64, 67, 64, 67, 64, 62, 64],
          durs:  [0.36, 0.36, 0.38, 0.48, 0.38, 0.52, 0.38, 0.44, 0.88],
          marks: ['∨', '·', '', '⚓', '', '○', '', '', '⚓'],
          oneThing: {
            tag: '弹性腹部节拍', title: '快节奏别靠嗓子硬怼！每拍重音用小腹轻轻弹送出来',
            metaphors: ['想象腰腹像有弹性的鼓面，每到「跨、山、海」轻弹一下送气。', '咬字干脆利落，嗓子像水管只负责畅通通过。', '肩膀放平，越有节奏感越要放松脖子。'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['neck_shoulders'] }
          },
          targets: { ribExpansion: 0.76, diaphragmHold: 0.78, lowerAbs: 0.72, ta: 0.62, ct: 0.48, closure: 0.62 }
        })
      ]
    }),

    buildTemplateSong({
      id: 'tpl_xueluo',
      title: '雪落风味 · 长乐句气息续航',
      artist: 'Eb大调 · 超长慢板耐力模板',
      style: '影视慢板 · 长气控制',
      category: '气声叙事',
      key: 'Eb 大调',
      bpm: 66,
      range: 'Bb3 – Eb5',
      difficulty: '进阶',
      defaultPhraseIndex: 0,
      phrases: [
        makePhrase({
          id: 'xl_1', part: '副歌 · 建议先唱', difficulty: '进阶', cameraView: 'torso', chord: [51, 55, 58, 63],
          chars: ['我', '慢', '慢', '地', '听', '雪', '落', '下', '的', '声', '音'],
          midis: [63, 65, 67, 65, 67, 70, 67, 65, 63, 65, 63],
          durs:  [0.48, 0.52, 0.52, 0.46, 0.56, 0.68, 0.52, 0.50, 0.46, 0.56, 1.12],
          marks: ['∨', '☁', '', '', '↗', '○', '', '', '', '⚓', '~'],
          oneThing: {
            tag: '11字超长句省气', title: '开头千万别一下吐太多气！像省着花零花钱一样匀到最后',
            metaphors: ['前四个字轻轻省着气唱，腰两侧撑住不立刻塌下来。', '到「雪」字高点轻轻圆口型，气流细而稳。', '最后「声音」小腹温柔托住，整句一气呵成！'],
            drillId: 'diaphragm', spotlight: { green: ['diaphragm', 'ribs'], red: ['larynx'] }
          },
          targets: { ribExpansion: 0.84, diaphragmHold: 0.86, lowerAbs: 0.74, ct: 0.68, ta: 0.42, softPalate: 0.82 }
        })
      ]
    })
  ];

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

  global.VocalabData = {
    VOICE_PRESETS,
    MARK_MEANINGS,
    DRILLS,
    MISCONCEPTIONS_8,
    ORGAN_CARDS,
    CURATED_SONGS: [SONG_SHANHAI],
    HOT_TEMPLATES,
    midiToName,
    midiToHz,
    getStepVowel,
    adaptVocalScoreJson,
    getHardestTwoWordIndex,
    sampleAnatomyState
  };
})(window);
