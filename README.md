# 声境 · Vocalab Studio 3.5

**让普通人真正摸到正确发力、轻松学会唱喜欢的热门歌曲** — 真实医学级全息 3D 人体发声解剖 + **体感顿悟引擎（三步偷渡过关 / 6 秒错对反差实验室 / 8 大常见发声误区自检图谱）** + 实时音准轨迹光带 + 三共振峰人声哼唱导唱 + 真歌伴奏人声减弱拆解。

- **在线体验（免费公开 HTTPS，手机/电脑直接开麦）**：https://lch8.github.io/vocalab-studio/
- **完全自主可控**：零第三方平台锁定、零外部 CSS/JS CDN 依赖、100% 本地隐私计算（麦克风、可选摄像头姿态辅助与本地原曲拆解均在浏览器内运行，不上传服务器）。

---

## 3.5 核心突破亮点

1. **体感顿悟引擎（彻底解决「听了建议还是摸不到发力」）**
   - **三步偷渡过关模式（歌曲教学）**：屏蔽普通人一看到汉字就触发的「朗读肌肉反射」，依次完成 `① 去字轻哼「呜」` → `② 纯母音（呜/哦/啊/衣）保通道` → `③ 羽毛贴原词 + 录练后对比`，直接把松弛通道带进热门歌高音。
   - **6 秒「先错后对」反差实验室 + 体表物理自检（专项训练）**：0–2 秒故意做错（3D 全息模型实时变红呈现喉位顶高/肩颈紧绷）→ 2–3 秒松肩停顿 → 3–5 秒用日常反射做对（3D 切回青绿松弛），支持**无麦 3D 声音演示**与**开麦实测红绿对比条**，配合 3 项可勾选体表物理自检。
   - **普通人 8 大常见发声误区互动自检图谱**：逐一拆解「高音卡嗓子、长句气不够、副歌破音断层、声音发虚漏气、大白嗓发扁、咬字僵硬、跑调、抢拍忘换气」为什么传统术语没用，给出 10 秒日常反射唤醒 + 0 成本物理道具验证 + 一键直达 6 秒实验与 3 步偷渡实战。

2. **医学级全息 3D 人体模型与相位联动动画（CC BY 4.0）**
   - 基于真实医学/开源人体数据集 `BodyParts3D` © DBCLS (CC BY 4.0)、`Human Reference Atlas 3D Reference Organs, HuBMAP` (CC BY 4.0) 与 `MakeHuman` (CC0)（经 `open-anatomy-3d` 整合及 Blender 4.0 裁切绑定 **19 组实时 Shape Keys**，共 35 网格 / 80,017 面）。
   - 自定义双层全息 X-Ray GLSL 着色器（腰部雾化渐隐、器官辉光叠加、下肋发光扩张箭头、口唇白色气流粒子、极简双行实时动词标注 `吸气准备 / 轻柔起音 / 延音维持 / 换声过渡 / 收尾减压`）与点击器官不打断练唱的**「3 秒速查卡」**。

3. **真歌高效学唱闭环**
   - **真歌学习引擎**：导入本地任意 `.mp3 / .m4a / .wav` 歌曲 + 粘贴 LRC/文本歌词，保留原曲直接播，支持实时**立体声中置人声减弱（伴奏模式 Karaoke）** + `0.75×` 变速 + `A-B` 区间循环 + 音高气口自动标红。
   - **实时音准轨迹光带（Pitch Ribbon）+ 3 拍起唱倒计时**：开麦跟唱时将你的实时音高直接画在目标歌词音高阶梯上（绿=准、黄=偏低/偏高、红=喉位挤高），配合 `人声哼唱 / 钢琴 / 纯伴奏` 三音色切换与 `听两字难点` 精听。
   - **互动声音过山车专项训练**：6 项症状导向训练均配备 3D 特写 + 实时跟随麦克风升降的互动轨道 + 轮次控制。

### 3D 解剖模型开源署名（Attribution）
> Anatomy: BodyParts3D © The Database Center for Life Science (CC BY 4.0); Human Reference Atlas 3D Reference Organs, HuBMAP (CC BY 4.0); female body: MakeHuman (CC0). Modified by open-anatomy-3d (https://github.com/MervinR07/open-anatomy-3d), CC BY 4.0. Further cropped, decimated, and rigged with vocal Shape Keys in Blender 4.0 for Vocalab Studio 3.5. See `assets/ATTRIBUTION.md`.

4. **热门歌曲 & 导入（零死胡同）**
   - 内置 **8 首热门曲风教学导音模板**（钢琴旋律+和弦，版权合规不含原唱），支持搜索筛选与一键开练。
   - **本地音频上传自动拆解**：在静态 GitHub Pages 上直接使用纯浏览器 Web Audio + YIN 音高/气口算法拆解 `.mp3 / .m4a / .wav`；在本地运行后端时自动调用 Python FFT-YIN 流水线（`POST /api/parse`）。
   - **伴奏外放 · 同步发力提词器**：配合任意音乐 App 外放伴奏按 BPM 实时提示换气与发力。

5. **练习记录**
   - 自动记录已掌握乐句、体检足迹与专项训练完成数，支持导出 JSON 与一键回到原句继续练。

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
