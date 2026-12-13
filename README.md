# 南昌 · 弧线宣传片（nanchang-arc-promo）

一支 19 秒的南昌城市宣传短片，画面全部由 AI 生成。

形式上致敬 Claude Opus 5.5 官方宣传片 “There's more to discover” 的弧线美学：
- **一道弧线贯穿全片**，在每个镜头里都停在屏幕上的同一个位置；
- **切点卡在节拍上**，节奏先慢、再快切，最后骤停。

内容全部换成南昌：赣鄱山水、海昏侯文物、赣剧、瓦罐汤、南昌之星、秋水广场、南昌东站，最后落在滕王阁与红谷滩古今同框的满月上。

这个仓库收录了完整的制作流程、提示词、脚本和定稿素材。

![弧线对齐质检总览](media/qc/弧线对齐质检_总览.jpg)

> 上图是剪辑用的 30 张静帧，每张都叠了一条红色虚线，就是统一的基准弧线。

## 成片

| 文件 | 说明 |
|---|---|
| [`media/final/成片_小字幕版.mp4`](media/final/成片_小字幕版.mp4) | 每个镜头配中英双语的小地名字幕 |
| [`media/final/成片_大字幕版.mp4`](media/final/成片_大字幕版.mp4) | 另加三段大字幕：“这里 / 还有更多 / 等你发现” |
| [`media/final/封面.jpg`](media/final/封面.jpg) | 封面 |

本片画面由 AI 生成，片头有 AI 角标，片尾有“本片画面由 AI 生成”的声明。

## 制作流程

```
拆解原片 ─▶ 定弧线规范 ─▶ 写提示词 ─▶ Flow 生成静帧 ─▶ 逐张审图与重抽
                                                     │
   成片 ◀─ 剪映精修 ◀─ 脚本粗剪卡点 ◀─ 图生视频 ◀─ 代码对齐弧线 ◀─┘
```

1. **拆解原片**：用 ffmpeg 场景检测数镜头、量时长，见 [docs/01_原片拆解.md](docs/01_原片拆解.md)。
2. **定弧线规范（方案 B）**：弧顶在水平正中、离顶部 48%，两端下沉 12%～15%，见 [docs/02_弧线规范与提示词策略.md](docs/02_弧线规范与提示词策略.md)。
3. **写提示词**：每个镜头写一段主体描述，拼上统一的“弧线构图块”和“风格块”，见 [prompts/](prompts/)。
4. **生成静帧**：在 Google Flow 里用“双色弧线构图模板 + 实拍参考图 + 提示词”生成 16:9 静帧。
5. **审图与重抽**：逐张量弧顶位置和下沉幅度，核对南昌辨识度，不合格的改提示词重抽，实在做不出来的镜头删掉。过程见 [docs/03_镜头清单.md](docs/03_镜头清单.md)。
6. **代码对齐**：用脚本拟合每张图的弧线，再放大、平移，对齐到基准线。拉远揭示镜头（08、26）用代码做合成和运镜，见 [docs/04_后期管线.md](docs/04_后期管线.md)。
7. **图生视频**：8 个停留较久的镜头转成锁机位的微动视频。
8. **卡点粗剪**：用起音检测找出配乐的节奏点，把切点吸附上去，脚本生成 v4～v15 十多版粗剪，并加字幕和 AI 标识。
9. **精修导出**：在剪映专业版里精修，导出 1080p 成片。

## 工具与分工

| 环节 | 工具 / Agent | 负责的工作 |
|---|---|---|
| 策划、质检与剪辑指导 | Gemini（Antigravity） | 拆解原片结构与差距；批量叠弧线参考线质检静帧；撰写锁机位 I2V 提示词；排定 19 秒波浪踩点时间轴；成片逐秒质检；写发布文案 |
| 静帧提示词与逐镜审图 | Claude（Claude Code） | 拆解原片节奏；制定方案 B 弧线规范和双色构图模板；编写并迭代全部 Flow 静帧提示词；逐张审图，测量弧顶和下沉幅度，核对南昌辨识度 |
| 弧线对齐与揭示镜头 | Claude（Claude Code）+ Node.js / FFmpeg 脚本 | 拟合弧线、放大平移对齐到基准线；08、26 的拉远揭示合成与运镜；南昌东站等镜头的弧线比对 |
| 静帧生图（T2I） | Google Flow | 用双色弧线构图模板加实拍参考图，生成 16:9 高清静帧 |
| 图生视频（I2V） | HappyWan（前期测试过 Gemini Omni 1.2 Flash） | 把 8 个核心镜头转成锁机位微动视频：落霞孤鹜、渔民撒网、南矶白鹤、赣剧水袖、瓦罐汤、摩天轮、秋水喷泉、滕王阁巨月 |
| 配乐 | Suno | 生成现代室内乐风格的推进配乐 |
| 配乐剪辑与自动化粗剪 | Claude（Claude Code）+ FFmpeg / Node.js 脚本 | 起音检测，把切点吸附到节拍上（重击落在 15.80 秒）；截取高潮段并接上原曲的自然收尾；批量生成 v4～v15 粗剪；遮盖素材自带角标，统一成“开头小角标 + 片尾声明”；中英双语地名字幕，字色按底色亮度自动切换 |
| 精修与导出 | 剪映专业版 | 在粗剪基础上精修，导出 1080p 成片 |

## 仓库结构

```
docs/                      流程文档
  01_原片拆解.md
  02_弧线规范与提示词策略.md
  03_镜头清单.md
  04_后期管线.md
prompts/
  nanchang_flow_prompts.md  全部 Flow 提示词（由 build.js 生成）
  shots.txt                 每个镜头的主体描述（提示词的源文件）
  build.py                  统一的弧线构图块 ARC 和风格块 STYLE
  build.js                  把 shots.txt 拼成 nanchang_flow_prompts.md
  已删除镜头.txt            被删除或替换的旧提示词
  templates/                双色弧线构图模板及其生成脚本
tools/                      对齐、合成、粗剪、配乐等脚本（Node.js + FFmpeg）
media/
  stills/                   Flow 生成的定稿静帧
  i2v/                      8 段图生视频
  reveal/                   08、26 拉远揭示的预览和关键帧；27 南昌东站的弧线比对
  music/                    配乐（Suno 生成）
  qc/                       弧线对齐质检总览
  final/                    成片和封面
```

## 可复用的 skill：arc-montage-film

这套流程已经打包成通用的 Claude skill，可以用来给任何城市或主题做“一道弧线贯穿全片”的短片：

- **安装**：下载 [`skill/arc-montage-film.skill`](skill/arc-montage-film.skill)，在 Claude 里管理 skill 的地方上传；或者把 [`skill/arc-montage-film/`](skill/arc-montage-film/) 文件夹复制到 `~/.claude/skills/`。
- **内容**：
  - 拆解参考片、定基准弧线、写提示词、审图、代码对齐和揭示、加入图生视频、卡点粗剪的完整工作流；
  - 不限定生图工具：Google Flow、Midjourney、ChatGPT、即梦、可灵、本地 Stable Diffusion/Flux 都有对应的用法；
  - 14 个脚本，包括时间轴粗剪 `rough_cut.js` 和图生视频的弧线漂移检查 `video_drift.js`；
  - 提示词写法和失败模式速查；
  - 南昌案例。

## 运行环境

- Node.js 18 及以上，不依赖任何 npm 包；
- FFmpeg 和 FFprobe 要在 PATH 里。

常用命令：

```bash
# 重新生成提示词文件
cd prompts && node build.js shots.txt build.py nanchang_flow_prompts.md

# 生成双色弧线构图模板
node prompts/templates/template.js prompts/templates

# 在图里检测月亮的圆心和半径
node tools/detect.js media/reveal/26/wide.jpg 800 120 1200 480

# 渲染 26 片尾拉远（高清月亮合成 + 22.7 倍拉远到全景）
cd tools && node pullback26.js ../media/reveal/26/wide.jpg ../media/reveal/26/moon_hd.jpg out.mp4 --stills stills
```

粗剪脚本（`tools/build_v*.js`）是在制作时的本地目录结构下写的，素材路径写死在脚本里，比如 `D:/视频/video/`、`frames/`。想复现的话，要先按脚本开头的路径放好素材。

## 版权与说明

- **代码**（`tools/`、`prompts/` 里的脚本）采用 [MIT License](LICENSE)。
- **画面素材**由 Google Flow 和 HappyWan 生成，**配乐**由 Suno 生成，作者保留所有权利，未经许可请勿商用。
- 本片是对 Claude 宣传片弧线美学的**致敬和学习**，与 Anthropic 无关，也没有得到它的认可。仓库里不包含原片画面。
- 文中的史实和地理信息，比如海昏侯文物、绳金塔、文港毛笔、洪都航空，都是制作时查证过的，但不是权威来源，引用前请自行核实。
