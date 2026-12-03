// 정답 칸 찾기·표 칸 펼치기 (sections·bank 가 같이 쓴다)
import { normCircled } from './answer.mjs';

// ---- 정답 칸
// "정답", "정답 / ③", "[정답] 2", "정답: O", "<정답>\n③" 은 정답 칸. "정답률", "정답을 가르는 조건" 은 아님
export function anchorOf(text) {
  const t = text || '';
  const m = /^\s*[\[<(【]?\s*정\s?답\s*[\]>)】]?/.exec(t); if (!m) return null;
  let rest = t.slice(m[0].length);
  if (/^(률|율|을|이|은|는|과|와|에|의|인|으로|지|만|도|처럼|보다|자)/.test(rest)) return null;
  const sep = /^\s*[:：\/|=\-–]\s*/.exec(rest); if (sep) rest = rest.slice(sep[0].length);
  const lines = rest.split('\n'); const inline = lines[0].trim();
  // 구분 기호 없이 긴 글이 바로 붙으면 문장("정답 가르는 조건은…")이다
  if (!sep && inline && !/^[①-⑳\dOX○×]/.test(normCircled(inline)) && (inline.length > 25 || inline.split(/\s+/).length >= 3 || /[은는을를]$|[다요]\.?$/.test(inline))) return null;
  return { inline, after: lines.slice(1).join('\n').trim() };
}
export const EXPL_HEAD = /^\s*[<\[(【]?\s*(해설|풀이|설명|해석|족보\s*해설|comment|explanation)\s*[>\])】:]?/i;
// 발문 시작처럼 보이는 줄: "Q1", "1.", "3)", "문제 2", "[25년 1차]", "25년 1차 76번"
export const QSTART = /^\s*(Q\s*\.?\s*\d+|문제\s*\d+|\d{1,3}\s*[.)]\s*\S|\d{1,3}\s*번[.)\s]|\[[^\]]{1,30}\]|\(\s*\d{2,4}\s*년[^)]{0,20}\)|['’]?\d{2,4}\s*년\s*\S{0,10}\s*\d+\s*번)/;

// ---- 칸을 읽는 차례로 펼치기. 칸 안 표(정답|③ 작은 표)는 그 칸들을 따로 꺼낸다
export const blockText = b => b.type === 'image' ? (b.text && /!\[|<img/.test(b.text) ? b.text : `![](${b.imageData?.filename || b.filename || ''})`)
  : b.type === 'list' ? (b.children || []).map(blockText).join('\n') : (b.text ?? '');
function cellUnits(cell, row, line, out) {
  const bs = cell.blocks || [];
  if (!bs.some(b => b.type === 'table')) { out.push({ text: normCircled(cell.text || ''), row, line }); return out; }
  let buf = []; const flush = () => { if (buf.length) { out.push({ text: normCircled(buf.join('\n')), row, line }); buf = []; } };
  bs.forEach((b, k) => { if (b.type === 'table') { flush(); b.table.cells.forEach((r, ri) => r.forEach(c => cellUnits(c, row, `${line}/${k}.${ri}`, out))); } else buf.push(blockText(b)); });
  flush(); return out;
}
export const tableUnits = t => { const out = []; t.cells.forEach((r, ri) => r.forEach(c => cellUnits(c, ri, String(ri), out))); return out; };

