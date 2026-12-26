# 声境 · Vocalab Studio 6.0

**把医学级发声解剖的不同层次同屏静态铺开，让普通人边听录音室真人原唱、边一眼看清每个高音字的气息/喉部/声道/体态配合** — **4 层静态医学发力图谱同屏并排展示（零动画干扰、零 WebGL 卡顿、首屏体积缩减 7×）** + **10 首华语金曲录音室时间轴全面校准 + B站缓冲等待与一键「🎯 听到第1字点我对齐」** + **手机录屏/MP3 毫秒真同步与真升降调 ±6** + **体感顿悟引擎**。

- **在线体验（免费公开 HTTPS，国内直连免梯子，手机/电脑秒开）**：https://lch8.github.io/vocalab-studio/
- **完全自主可控**：零第三方平台锁定、零外部 CSS/JS CDN 依赖、零运行时 WebGL 负担、100% 本地隐私计算（麦克风、手机录屏/MP3 抽音轨与实时升降调消音均在浏览器内本地运算，不上传服务器）。

---

## 6.0 核心升级（直击「歌词没同步」与「静态多层铺开更高效」）

1. **4 层静态医学发力图谱同屏铺开（告别分散注意力的 3D 动画，有效利用屏幕空间）**
   - 由 CC BY 4.0 真实医学解剖工程（`BodyParts3D` + `HuBMAP` + `MakeHuman`）在 Blender 4.0 Cycles 离线分层渲染为 4 张高清全息 WebP 图谱（总计仅 **423 KB**，相比 Three.js + GLB 的 2.9 MB 减重 **7×**）：
     - **① 气息底盘**（`web/assets/layer_breath.webp`）— 膈肌、下肋外扩与肺叶支撑
     - **② 喉部声带**（`web/assets/layer_larynx.webp`）— 喉结位置与环甲肌拉长比例
     - **③ 共鸣声道**（`web/assets/layer_tract.webp`）— 矢状切面软腭抬起、咽腔空间与口型通道
     - **④ 肩颈体态**（`web/assets/layer_posture.webp`）— 下颌垂落、胸锁乳突肌与双肩下沉松弛度
   - **桌面 4 列一屏零滚动（`1360×900` 实测总高 `854px`），手机紧凑 2×2 网格**：4 层同时平铺、绝不 60fps 乱晃抢眼；点歌词任意单字或拖动「全曲发力谱」时间轴即可静态切换该字的 4 层发力比例，点任意图层弹出 3 秒体表触感自检卡。
   - **专项训练改为静态「❌ 常见错误 vs ✅ 正确反射」双图对照**：6 秒反差实验按阶段点亮红/绿对照卡片，一眼看清差异。

2. **彻底修复「歌词和歌没同步」的三重根因**
   - **① 全曲库换装 0:00 录音室对齐 Hi-Res B站原唱并重校全 60 句官方 LRC 时间轴**：替换掉带 48 秒剧情前奏的 MV 视频（如《晴天》由 `05:17` MV 替换为 `04:30` 录音室版 `BV1BZbSzZEGT`，`01:25` 精确落位「刮风这天我试过握着你手」，`01:30` 精确落位「但偏偏雨渐渐大到我看你不见」），10 首金曲共 60 句起止时间与歌词逐句核对。
   - **② 消除 iframe 缓冲抢跑**：点击播放后自动等待 `#biliPlayerIframe` 完成 `load` 事件与设备网络缓冲时间（`⏳ 视频缓冲校准中…`）后再启动走字，彻底告别“视频还在加载、歌词已经跑完半句”。
   - **③ 一键「🎯 听到第1字点我对齐」自动记忆延迟 + 「滚字：开/静」切换**：听到歌手唱出第 1 个字瞬间轻点一下（桌面与手机底部常驻栏均支持），歌词立即锁回第 1 字并自动测量记住你当前设备/网络的真实缓冲秒数，后续单句循环自动卡准；若你在 B站播放器内手动点播放，轻点对齐即可直接锁拍不重载视频！也可一键切到「滚字：静」安心听唱。
   - **④ 本地手机录屏（`.mp4/.mov/.webm`）与 MP3 毫秒级真同步**：拖入手机录屏或 MP3 即可在浏览器本地自动抽音轨，解锁 **0 延迟无缝单句循环**、**句首/句尾 `±0.5s` 微调**、**真升降调 `±6` 半音不变速**、**`0.75×` 慢放** 与 **中置伴奏消人声**。

3. **体感顿悟引擎 & 一键「一带一跟练」**
   - **三步偷渡过关**（`① 去字轻哼「呜」` → `② 纯母音保通道` → `③ 羽毛贴原词`）、**6 秒「先错后对」反差实验室** 与 **普通人 8 大常见发声误区图谱**，让零基础用户用体表反射真正摸到发力感。
   - **自动停录体检 & 一键 `🔄 一带一跟练`**：跟唱完当前句自动停止并生成音准/喉位诊断，干声录音自动保存至「练前 / 练后对比」。

### 医学分层解剖图谱开源署名（Attribution）
> Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0); Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0); female body: MakeHuman (CC0). Modified by open-anatomy-3d (https://github.com/MervinR07/open-anatomy-3d), CC BY 4.0. Rendered offline into 4 layered static holographic plates in Blender 4.0 Cycles for Vocalab Studio 6.0. See `assets/ATTRIBUTION.md`.

---

## 项目结构

```text
vocalab-studio/
├── assets/
│   ├── build_medical_vocal_anatomy.py # Blender 4.0 医学级人体解剖整合脚本
│   ├── vocal_anatomy.blend            # 原生 Blender 工程文件
│   └── ATTRIBUTION.md                 # CC BY 4.0 完整署名声明
├── scripts/
│   ├── render_anatomy_layers.py       # Blender 4.0 Cycles 离线分层静图渲染脚本
│   └── verify_stack.sh                # 全栈端到端自动化验证脚本
├── web/                               # GitHub Pages 静态发布根目录（零外部 CDN）
│   ├── index.html
│   ├── styles.css
│   ├── songs_data.js                  # 10 首华语金曲录音室时间轴与发力配置
│   ├── dsp_engine.js                  # 纯本地 Web Audio 音高/声学分析与变调引擎
│   ├── app.js                         # 4 层静图联动与一键对拍同步控制器
│   └── assets/
│       ├── layer_breath.webp          # ① 气息底盘层 (157 KB)
│       ├── layer_larynx.webp          # ② 喉部声带层 (44 KB)
│       ├── layer_tract.webp           # ③ 共鸣声道层 (119 KB)
│       └── layer_posture.webp         # ④ 肩颈体态层 (103 KB)
├── server/
│   ├── app.py                         # 零依赖 Python 本地开发服务
│   └── audio_to_vocalscore.py         # Python FFT-YIN 音频自动拆解流水线
└── .github/workflows/pages.yml        # GitHub Pages 自动部署工作流
```

---

## 本地运行与二次开发

```bash
# 启动本地服务（支持 /api/parse 与 /api/profile）
npm start

# 运行全栈端到端自动化校验
npm run verify

# 使用 Blender 4.0 重新离线渲染 4 张分层医学静图
npm run build:layers
```
