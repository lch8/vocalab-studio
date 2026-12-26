# 声境 · Vocalab Studio 5.0

**让普通人边听真人热门歌曲原唱、边实时看 3D 发力动画、真正学会唱完整副歌** — **统一 3D + 真人原唱同屏主舞台** + **真·单句循环与实时同步（B站定时循环微调 + 手机录屏/MP3 0 延迟逐帧 3D 同步）** + **10 首热门华语金曲完整 6 段副歌** + **一键「一带一跟练」与自动停录干声对比** + 医学级全息 3D 发声解剖 + 体感顿悟引擎。

- **在线体验（免费公开 HTTPS，国内直连免梯子，手机/电脑直接开麦）**：https://lch8.github.io/vocalab-studio/
- **完全自主可控**：零第三方平台锁定、零外部 CSS/JS CDN 依赖、100% 本地隐私计算（麦克风、网页标签页音频分析、手机录屏/MP3 抽音轨与实时升降调消音均在浏览器内本地运算，不上传服务器）。

---

## 5.0 核心重构亮点（从真实练歌视角逐项解决痛点）

1. **统一 3D + 真人原唱同屏主舞台（彻底消灭 Tab 1 / Tab 2 割裂）**
   - **打开首页直接同屏练唱**：左侧上方实时运行 **医学级全息 3D 发声解剖**（`整体 / 呼吸 / 喉部 / 声道` + 5 处双行动作标注），左侧下方固定停靠 **真人原唱 / KTV 伴奏播放器**，右侧直接呈现 **6 段完整副歌导航条 + 音高阶梯歌词 + 一句话点拨 + 练前练后干声对比**，桌面端 `1360×900` 一屏零滚动直达。
   - **切到「3D 自由精修」不断歌**：全站仅维护唯一一个 `#realVocalCard` 真人播放器与 `#threeStageMount` 3D 舞台，在 Tab 1 与 Tab 2 之间无缝迁移挂载，精修看 3D 曲线时依然可以随时听/循环真人原唱。

2. **真·单句循环 + 3D/歌词同步 + 诚实升降调机制**
   - **显性循环开关（`↻ 单句循环：开/关`）**：点击即刻切换状态并给出清晰 Toast 反馈。
   - **B站真人原唱定时单句循环与实时微调**：点击 `▶ 播本句真人原唱` 或 `⏩ 定位循环`，自动按当前乐句 `起始秒数` 播放并同步驱动歌词高亮 + 3D 呼吸/喉位动画，到句尾自动回跳本句开头；底部提供 **`起始 -1s/+1s`** 与 **`循环时长 -1s/+1s`** 实时校准不同 MV 前奏偏差。
   - **手机/电脑录屏（`.mp4/.mov/.webm`）与 MP3 一键解锁完全体**：没 MP3 也没关系，录屏 30 秒 QQ音乐/网易云/抖音直接拖入，浏览器本地自动抽音轨 + YIN 22fps 基频包络提取，立刻解锁 **0 延迟无缝单句循环**、**句首/句尾 `±0.5s` 精确微调**、**真升降调 `±6` 半音不变速**、**`0.75×` 慢放**、**伴奏消人声** 以及 **60fps 真声逐帧驱动 3D 解剖动画（`🟢 真歌音轨逐帧同步`）**。
   - **诚实调性对齐**：在 B站外链视频模式下自动按原唱原调（`原调(B站)`）标音与打分，杜绝外链视频无法变调导致的降 2 半音评分错位；拖入本地录屏/MP3 后立即解除锁定，开启真升降调与慢放。

3. **10 首华语金曲扩充至「完整 6 段副歌」+ 一键「一带一跟练」**
   - 周杰伦《晴天》《稻香》、陈奕迅《十年》《孤勇者》、周深《大鱼》、邓紫棋《光年之外》、买辣椒也用券《起风了》、刘若英《后来》、薛之谦《演员》、毛不易《消愁》全部扩充为 **6 句连贯完整副歌结构**（主歌 → 预副歌 → 副歌①★ → 副歌② → 副歌③ → 副歌收尾/高潮）。
   - **自动停录体检 & 一键 `🔄 一带一跟练`**：跟唱体检唱完当前乐句自动停止、立刻生成音准/喉位诊断并自动保存至「练前 / 练后干声对比」；点击 `🔄 一带一跟练` 自动执行「① 听 1 遍真人原唱 → ② 3 拍倒计时 → ③ 自动切伴奏开麦跟唱 1 遍自动停 → ④ 秒出体检与对比录音」。

4. **体感顿悟引擎 & 医学级全息 3D 人体模型（CC BY 4.0）**
   - **三步偷渡过关**（`① 去字轻哼「呜」` → `② 纯母音保通道` → `③ 羽毛贴原词`）、**6 秒「先错后对」反差实验室** 与 **普通人 8 大常见发声误区图谱**，让零基础用户真正靠体表反射摸到正确发力。
   - 基于真实开源医学数据集 `BodyParts3D` © DBCLS (CC BY 4.0)、`Human Reference Atlas 3D Reference Organs, HuBMAP` (CC BY 4.0) 与 `MakeHuman` (CC0)（经 `open-anatomy-3d` 整合及 Blender 4.0 裁切绑定 **19 组实时 Shape Keys**，共 35 网格 / 80,017 面），支持点击器官不打断练唱的「3 秒速查卡」。

### 3D 解剖模型开源署名（Attribution）
> Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0); Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0); female body: MakeHuman (CC0). Modified by open-anatomy-3d (https://github.com/MervinR07/open-anatomy-3d), CC BY 4.0. Further cropped, decimated, and rigged with vocal Shape Keys in Blender 4.0 for Vocalab Studio 5.0. See `assets/ATTRIBUTION.md`.

---

## 项目结构

```text
vocalab-studio/
├── assets/
│   ├── build_vocal_anatomy.py     # Blender 4.0 参数化 3D 人体模型生成脚本 (35 网格, 20 Shape Keys)
│   ├── vocal_anatomy.blend        # 原生 Blender 工程文件
│   └── vocal_anatomy.glb          # 导出的二进制 glTF 2.0 模型 (574 KB)
├── src/
│   └── vocal_three_engine.js      # Three.js WebGL 2.0 + Fresnel X-Ray 渲染引擎源码
├── web/                           # GitHub Pages 静态发布根目录（零外部 CDN）
│   ├── index.html
│   ├── styles.css
│   ├── songs_data.js
│   ├── dsp_engine.js
│   ├── app.js
│   └── assets/
│       ├── vocal_anatomy.glb
│       └── vocal_three_bundle.min.js
├── server/
│   ├── app.py                     # 零依赖 Python 全栈开发服务（静态托管 + /api/parse + /api/profile）
│   └── audio_to_vocalscore.py     # Python FFT-YIN 音频自动拆解 VocalScore v1.0 流水线
├── shared/songs/                  # Curated VocalScore v1.0 JSON 示范曲库
├── scripts/verify_stack.sh        # 全栈端到端自动化验证脚本
└── .github/workflows/pages.yml    # GitHub Pages 自动部署工作流
```

---

## 本地运行与二次开发

```bash
# 启动本地全栈服务（支持 /api/parse 与 /api/profile）
npm start

# 运行全栈端到端自动化校验
npm run verify

# 修改 src/vocal_three_engine.js 后重新打包 Three.js 引擎
npm run build:3d

# 修改 assets/build_vocal_anatomy.py 后使用 Blender 4.0 重新编译 3D 模型
npm run build:glb
```
