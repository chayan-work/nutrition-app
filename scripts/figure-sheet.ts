/** Renders each animation's keyframes (and a mid frame) into one HTML contact sheet for visual checking. */
import { writeFileSync } from 'node:fs';
import { frameShapes, VIEWBOX, type Shape } from '../src/core/figure';
import { ANIMATIONS } from '../src/data/animations';
import { EXERCISES } from '../src/data/exercises';

const col = { far: '#9be0b4', body: '#5b6b61', near: '#22a55b', head: '#5b6b61', floor: '#c9d3cc', db: '#14201a', prop: '#8aa093', joint: '#fff' };
function svg(shapes: Shape[]) {
  const body = shapes.map((s) => {
    if (s.t === 'line') return `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${col[s.role]}" stroke-width="${s.w}" stroke-linecap="round"/>`;
    if (s.t === 'circle') return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${col[s.role]}"/>`;
    return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="2" fill="${s.role === 'db' ? col.db : 'none'}" stroke="${col.prop}" stroke-width="${s.role === 'db' ? 0 : 2}"/>`;
  }).join('');
  return `<svg viewBox="0 0 ${VIEWBOX.w} ${VIEWBOX.h}" width="150" height="110" style="background:#f6f8f5;border-radius:8px">${body}</svg>`;
}
const cells = EXERCISES.filter((e) => ANIMATIONS[e.id]).map((e) => {
  const a = ANIMATIONS[e.id];
  const phases = a.fn ? [0, 0.25, 0.5, 0.75] : [0, 0.5];
  return `<div class="row"><b>${e.name}</b><div>${phases.map((p) => svg(frameShapes(a, p))).join('')}</div></div>`;
});
const missing = EXERCISES.filter((e) => !ANIMATIONS[e.id]).map((e) => e.id);
writeFileSync(process.argv[2] ?? 'sheet.html', `<html><body style="font-family:sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:10px">${cells.join('')}</body></html>`);
console.log(`rendered ${cells.length}, missing: ${missing.join(', ') || 'none'}`);
