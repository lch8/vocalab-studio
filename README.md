# 声境 · Vocalab Studio 4.0

**让普通人用喜欢的真人热门歌曲练唱、真正摸到正确发力** — **10 首热门华语金曲（B站真人原唱 + KTV纯伴奏双源直连）** + **QQ音乐/网易云/B站 网页标签页音频实时驱动 3D 解剖** + **本地 MP3 实时独立升降调（±6 半音不变速）与伴奏消人声** + 医学级全息 3D 发声解剖 + 体感顿悟引擎（三步偷渡 / 6 秒错对反差 / 8 大误区图谱）。

- **在线体验（免费公开 HTTPS，国内直连免梯子，手机/电脑直接开麦）**：https://lch8.github.io/vocalab-studio/
- **完全自主可控**：零第三方平台锁定、零外部 CSS/JS CDN 依赖、100% 本地隐私计算（麦克风、网页标签页音频分析、可选摄像头姿态辅助与本地 MP3 升降调消音均在浏览器内实时运算，不上传服务器）。

---

## 4.0 核心突破亮点

1. **真人热门歌曲引擎（彻底告别「只有哼唱模板」）**
   - **内置 10 首热门华语金曲双源直连**：周杰伦《晴天》《稻香》、陈奕迅《十年》《孤勇者》、周深《大鱼》、邓紫棋《光年之外》、买辣椒也用券《起风了》、刘若英《后来》、薛之谦《演员》、毛不易《消愁》。每首内置已验证的 **B站真人原唱/MV** 与 **B站 KTV 纯伴奏** 一键切换、当前乐句秒数一键跳转（`⏩ 跳本句`），并支持**粘贴任意 B站视频链接 / BV号** 即刻载入你想练的任何流行歌。
   - **网页音乐直连（QQ音乐 / 网易云 / B站实时驱动 3D）**：电脑端一键开启 `Tab Audio Live Capture`（需勾选「同时分享标签页音频」），纯本地人声带通滤波（135–3200 Hz）+ YIN 实时基频提取，直接用原唱真人歌声实时驱动左侧 3D 全息呼吸、声带拉伸与软腭抬升动画（零回声重音）。
   - **本地 MP3/M4A 真歌引擎全面升级**：导入本地任意流行歌音频 + 粘贴 LRC 歌词，基于 Web Audio Dual-Delay Doppler 移调器实现 **实时独立升降调（±6 半音不改变速度）**、**`0.75×` 不变调慢放** 以及 **立体声中置人声消音（伴奏模式）**。

2. **体感顿悟引擎（解决「听了建议还是摸不到发力」）**
   - **三步偷渡过关模式（歌曲教学）**：屏蔽普通人一看到汉字就触发的「朗读肌肉反射」，依次完成 `① 去字轻哼「呜」` → `② 纯母音（呜/哦/啊/衣）保通道` → `③ 羽毛贴原词 + 录练后对比`，直接把松弛通道带进热门歌副歌高音。
   - **6 秒「先错后对」反差实验室 + 体表物理自检（专项训练）**：0–2 秒故意做错（3D 全息模型实时变红呈现喉位顶高/肩颈紧绷）→ 2–3 秒松肩停顿 → 3–5 秒用日常反射做对（3D 切回青绿松弛），支持**无麦 3D 声音演示**与**开麦实测红绿对比条**，配合 3 项可勾选体表物理自检。
   - **普通人 8 大常见发声误区互动自检图谱**：逐一拆解「高音卡嗓子、长句气不够、副歌破音断层、声音发虚漏气、大白嗓发扁、咬字僵硬、跑调、抢拍忘换气」为什么传统术语没用，给出 10 秒日常反射唤醒 + 0 成本物理道具验证 + 一键直达 6 秒实验与 3 步偷渡实战。

3. **医学级全息 3D 人体模型与相位联动动画（CC BY 4.0）**
   - 基于真实医学/开源人体数据集 `BodyParts3D` © DBCLS (CC BY 4.0)、`Human Reference Atlas 3D Reference Organs, HuBMAP` (CC BY 4.0) 与 `MakeHuman` (CC0)（经 `open-anatomy-3d` 整合及 Blender 4.0 裁切绑定 **19 组实时 Shape Keys**，共 35 网格 / 80,017 面）。
   - 自定义双层全息 X-Ray GLSL 着色器（腰部雾化渐隐、器官辉光叠加、下肋发光扩张箭头、口唇白色气流粒子、极简双行实时动词标注 `吸气准备 / 轻柔起音 / 延音维持 / 换声过渡 / 收尾减压`）与点击器官不打断练唱的**「3 秒速查卡」**。

### 3D 解剖模型开源署名（Attribution）
> Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0); Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0); female body: MakeHuman (CC0). Modified by open-anatomy-3d (https://github.com/MervinR07/open-anatomy-3d), CC BY 4.0. Further cropped, decimated, and rigged with vocal Shape Keys in Blender 4.0 for Vocalab Studio 4.0. See `assets/ATTRIBUTION.md`.

4. **全链路辅助与练习记录**
   - **实时音准轨迹光带（Pitch Ribbon）+ 3 拍起唱倒计时 + 练前/练后对比录音**：开麦跟唱时将实时音高直接画在目标歌词音高阶梯上（绿=准、黄=偏低/偏高、红=喉位挤高），配合 `听两字难点` 精听与轻混响对比回放。
   - **伴奏外放节拍提词器 & 练习记录**：支持手机/音箱外放伴奏按 BPM 实时提示换气与发力，自动保存已掌握乐句、体检足迹与专项完成记录并支持导出 JSON。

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
