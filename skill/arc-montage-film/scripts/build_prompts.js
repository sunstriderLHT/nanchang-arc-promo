// 拼提示词：读 shots.json，把每个镜头的主体描述 + 弧线构图块 ARC + 风格块 STYLE 拼成一份 Markdown。
// 用法: node build_prompts.js <shots.json> <out.md>
// shots.json 格式见 references/prompting.md；镜头设 "noTemplate": true 时不拼 ARC（主体本身是圆形等情况）
const fs = require('fs');
const [inF, outF] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(inF, 'utf8'));
const out = [`# ${cfg.title || '弧线短片 · 静帧提示词'}`, '', ...(cfg.notes || []).map(s => '- ' + s), '',
  '## 通用块', '', '**弧线构图块 ARC**', '', '```', cfg.arc, '```', '', '**风格块 STYLE**', '', '```', cfg.style, '```', ''];
let n = 0;
for (const s of cfg.shots) {
  if (s.section) { out.push('## ' + s.section, ''); continue; }
  n++;
  const status = s.status ? `（${s.status}）` : '';
  const parts = [s.subject, s.noTemplate ? null : cfg.arc, s.noStyle ? null : cfg.style].filter(Boolean);
  out.push(`### ${s.id} ${s.title}${status}${s.noTemplate ? ' · 不用模板' : ''}`, '');
  if (s.reference) out.push(`参考图：${s.reference}`, '');
  out.push('```', parts.join(' '), '```', '');
  if (s.post) out.push(`后期：${s.post}`, '');
}
fs.writeFileSync(outF, out.join('\n'));
console.log(n, '条提示词 →', outF);
