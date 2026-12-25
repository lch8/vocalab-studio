# 声境 · Vocalab Studio 2.0

**不止看音准的 3D 唱歌发力指导与练唱室** — 原生 Blender 4.0 参数化人体解剖模型 + Three.js Fresnel X-Ray 光透渲染 + 实时干声声学体检 DSP + 纯浏览器音频拆解流水线。

- **在线体验（免费公开 HTTPS，手机/电脑直接开麦）**：https://lch8.github.io/vocalab-studio/
- **完全自主可控**：零第三方托管、零外部 CSS/JS CDN 依赖、100% 本地隐私计算（麦克风与可选摄像头姿态辅助均在浏览器内运行，不上传服务器）。

---

## 核心功能亮点

1. **歌曲教学（首屏免滚动闭环）**
   - 默认从《山海之间》**副歌第 05 句**切入，16 句完整歌曲地图分组导航。
   - **音高阶梯 + 7 符号发力标记**（`∨ 换气` / `☁ 气声` / `· 颗粒` / `○ 圆口型` / `↗ 滑音` / `⚓ 稳气` / `~ 颤音`），点任意字试听单音。
   - **「这一句只练一件事」+ 3 组可切换体感比喻** + 4 个卡点一键急救。
   - **真实干声 Before / After 录制与对比回放**：声学分析严格使用原汁干声（关闭浏览器回声消除与自动增益），回放支持开启/关闭**轻混响听感**，另内置无麦示范对比。
   - **智能音域校准与一键移调**：支持 5 种常见男女声部或实时开口哼唱校准。

2. **3D 自由精修（Fresnel X-Ray 光透人体 + 局部放大时间轴）**
   - **Blender 4.0 参数化人体模型 v2.0**（`assets/vocal_anatomy.glb`，574 KB）：35 个独立网格（高细分半透明躯干与头壳、10 对肋弓、肺与支气管树 `Bronchi_Tree`、双穹顶膈肌、腹横肌、盆底肌、胸锁乳突肌/斜方肌、喉软骨与声带、软腭、舌肌、以及带 `Lip_Open/Round/Spread` 变形目标的唇部 `Lips_Mesh`），共 **20 组实时 Shape Keys**。
   - 自定义 **GLSL Fresnel X-Ray 透视着色器**、发光底座圆环、自动跟拍导演镜头（防眩晕冷却）、点击 3D 器官直达专项训练，以及带清晰 `退出放大 (Esc)` 的**真全屏灯箱**。
   - **发力时间轴默认聚焦「当前句（局部放大）」**，支持 `当前句 / 整首` 与 `发力曲线 / 音高走向` 切换及拖动逐帧观察。
   - 全局 **`简明模式 / 专业原理`** 开关：默认零英文术语；开启专业原理后解锁完整解剖标注与实时声学遥测（`F0`, `H1*−H2*`, `CPP`, `ΔF3/F4`, `Twang`, FFT 频谱）。

3. **专项训练（6 项症状导向微训练）**
   - 气息稳住 / 放松喉咙 / 唱高音 / 打开共鸣 / 轻松发声 / 肩颈解绑。
   - 实时联动 3D 特写模型、手部触觉放置指引、5 步跟练倒计时、`0.5×` 慢速导音、科学原理展开及一键回到原句验证。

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
