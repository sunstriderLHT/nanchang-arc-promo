# 提示词写法

## 结构

每条提示词 = **主体描述** + **ARC** + **STYLE**，三段都用英文写，Flow 对英文的理解更稳定。

### ARC（弧线构图块，经过实测的版本）

```
Composition: one long, gentle curve that crosses the whole frame and extends beyond both the left and right edges. The curve is extremely subtle, almost straight, dipping by only about 5% of the frame height at the edges. Its highest point sits at the horizontal center, right at the vertical middle of the frame. The curved edge is natural and organic, with slight irregularities and varying thickness, not a perfect geometric ring or a computer-graphic line. The curve reads clearly, with good contrast along its edge; the areas above and below it keep their natural brightness. Nothing else competes with it. Use the layout reference only for the position and shape of the curve; do not copy its flat colors or make it look like a planet.
```

每句话都有它的作用：
- “5%”是故意压低的，因为模型总会画得更弯；
- “natural and organic … not a perfect geometric ring”是为了防止弧线被画成行星环或 CG 光带，早期写过 “like the curvature of the Earth's horizon”，结果就画成了行星；
- 最后一句告诉模型，模板只管构图，不要照搬模板的配色。

### STYLE（风格块）

```
Cinematic still photograph, 16:9, natural lighting that suits the subject and the time of day, true-to-life colors, soft film grain, calm and minimalist composition, photorealistic, high detail. No text, no letters, no watermark, no logo.
```

全片的统一感靠弧线，不靠色调。所以光线按每个主体的实际情况来写，不强求统一的暖色或冷色。

水墨、粉笔线稿这类非写实的镜头，要去掉 STYLE 里的 “photorealistic”（设 `"noStyle": true`，再在主体描述里自己写风格）。

## 主体描述怎么写

- **先写视角和镜头**：“Telephoto view of …”“Low, close view of …”“Top-down view of …”。长焦能压缩透视，让弧线更平。
- **点明弧线从哪来**：“the upper edge of X forms one broad, gently rounded arch …”。
- **写清弧线上下的明暗**：比如白色拱壳衬深蓝天空，深色格栅压在发光的玻璃上面。
- **写清两端出画**：“sweeps across the frame and continues beyond the left and right edges”。
- **控制尺寸**：模型总想把整个物体画完整。写 “the X is about two/three times wider than the frame, only its top is visible” 有时管用，但对圆形主体基本无效。
- **保证地标和器物的结构正确**：照着真实的东西写清细节，比如马蹄金要写“椭圆面板、马蹄形缺口、底部的花丝纹”，桥要写清“桥面从拱的三分之一高度穿过”。不写清楚，模型就会编。
- **避免文字**：写 “No signs, no text, no letters on the facade”。正确的字留到后期用代码贴。
- **人物**：写得小、写得远（“one or two tiny distant figures”），不抢弧线。

## 什么时候不用模板（`noTemplate`）

模板是一张“上下双色 + 一道弧”的构图图。模型有时会把这道弧画成一个实物，套在主体外面或者后面，这就是模板“漏”进了画面。下面这些情况不要用模板：

- **主体本身是圆的**：月亮、太阳、摩天轮、团扇、伞。模板会和主体的圆争夺位置，结果要么画出两层弧，要么在背后多出一个巨大的弧形物体（比如 C919 机头背后的白色圆壳）。
- **建筑本身就是多层拱**：比如南昌东站室内，模板容易被画成额外的山丘或横梁。
- **用了下摇或拉远揭示的镜头**：构图本来就要靠代码调整。

不用模板时，就在主体描述里写清楚弧线的位置。

## 参考图

- **构图参考**：`assets/composition_template_clean.png`。早期的示意版带白线和白点，模型会把它们照搬成光圈和闪光点，所以换成了无线无点的双色版。
- **主体参考**：地标、文物、美食、建筑一定要加一张实拍照片，而且**先裁剪**，只留要拍的那部分。模型非常容易照搬参考图的构图和取景。
- 如果某次出图的色调、结构都对，只是需要“拉近一点”，可以直接拿它当下一轮的参考图。

## 失败模式速查

| 现象 | 原因 | 对策 |
|---|---|---|
| 画面里多出一个凭空的弧形实物 | 模板漏进画面 | 去掉模板 |
| 弧线两端下沉 30% 以上 | 模型把整个物体画完整了 | 裁剪参考图、写明尺寸，或者交给代码放大或揭示 |
| 弧顶太高（20%～35%） | 照搬了参考图的构图 | 裁剪参考图；或者补背景、下摇 |
| 结构上不可能的东西（悬空的拱、垂到水里的吊杆） | 只要求“画顶部”，没交代下面的结构 | 把完整结构写清楚，再用构图限制画面范围 |
| 物理方向错了（从伞下往上看，伞沿是 ∪ 形） | 视角选错 | 换视角，比如改成俯视伞顶 |
| 镂空结构画成了实心 | “dark silhouette below” 之类的措辞 | 写明 “open, see-through structure, sky visible through it” |
| 器物画成了别的东西（马蹄金画成碗） | 结构描述不准 | 对照真实文物逐项描述 |
| 招牌或楼面上出现错字 | 模型写不好中文 | 要求不出现文字，后期贴字 |
| 弧线像行星环或 CG 光带 | 用了 “horizon”“planet” 之类的比喻 | 用 ARC 里 “natural and organic” 的写法 |
| 同类镜头太像（几个墨色镜头、几个食物镜头） | 镜头清单规划的问题 | 删掉或合并，快切时隔开放 |

## Flow 小技巧

- **局部编辑**：框选要改的区域，用一句话描述改成什么，比如 “remove the small fixture, continue the dark vent grille”。适合去杂物、改材质、抹掉错字。改完要检查没改的地方有没有被连带改动。
- **向上扩图**：补出弧顶上方的空间，代替代码补背景。
- **下载最高分辨率**，先放大到 4K，再交给代码对齐。
