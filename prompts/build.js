const fs=require('fs');
const src=fs.readFileSync(process.argv[2],'utf8');
const py=fs.readFileSync(process.argv[3],'utf8');
const ARC=py.match(/ARC = \(([\s\S]*?)\)\n/)[1].match(/"([^"]*)"/g).map(s=>s.slice(1,-1)).join('');
const STYLE=py.match(/STYLE = \(([\s\S]*?)\)\n/)[1].match(/"([^"]*)"/g).map(s=>s.slice(1,-1)).join('');
const out=["# 南昌圆弧宣传片 · Flow 静帧提示词","","每条已拼好：主体描述 + 弧线构图锁定 + 统一风格。整段复制到 Flow 的图像生成，比例选 16:9。","","- 参考图：① 构图模板 composition_template_clean.png（双色无线无点版；旧的纯示意版带白线和白点，容易被照搬成光圈和闪光）。不再用风格参考图：每个镜头的光线和色调按主体自然来，全片靠弧线统一。地标、文物、美食镜头再加一张实拍照片作物体参考。","- 弧度方案 B：成片统一下沉约 12%～15%。配模板后生成图通常在 11%～18%，代码放大 1.0～1.2 倍即达标；超过 22% 或弧顶偏离画面中线明显的重新生成。","- 挑图优先看三点：弧顶在水平正中、离顶部 45%～50%；弧线清晰、和两侧有足够对比（上下谁亮谁暗不限）。","- 如果画面里出现两层弧形（模板被照搬成一层灰色圆顶，套在主体外面），这条就去掉模板重新生成。","- 用最高分辨率下载，放大到 4K 后再交给代码对齐。","","## 通用块（要改构图或风格，只改这两段）","","**弧线构图锁定**","","```",ARC,"```","","**统一风格**","","```",STYLE,"```",""];
let n=0;
for(const line of src.split('\n')){const f=[...line.matchAll(/"([^"]*)"/g)].map(m=>m[1]); if(!f.length) continue;
 if(/None/.test(line)){out.push("## "+f[0],"");continue;}
 n++; out.push(`### ${f[0]} ${f[1]}`,"","```",(f[1].includes("不用模板")?`${f[2]} ${STYLE}`:`${f[2]} ${ARC} ${STYLE}`),"```","");}
fs.writeFileSync(process.argv[4],out.join('\n'));console.log(n);
