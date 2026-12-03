// 족보 장 나누기·갈래 정하기 (convert·questions 가 같이 쓴다)
//
// 장 제목: 1행 2열 표 `| Ⅰ | 제목 |` (없으면 본문 문단 "Ⅰ. 제목" 을 쓴다).
// 갈래: 제목 글자 → 안 맞으면 내용(문항 표 비율)으로.
//   summary  급분바·앞분바·끕분바·X분바·쁀뺘 같은 변형, 요약·정리·Summary
//   exam     문족·기출
//   practice 확인·자작·예상·연습 문제, 퀴즈
//   body     그 밖 (필족 본문)
//   prelude  첫 장 제목 앞 (표지·목차·족원 말·출제 경향)

import { anchorOf, tableUnits } from './anchor.mjs';

export const ROMAN = /^(Ⅰ|Ⅱ|Ⅲ|Ⅳ|Ⅴ|Ⅵ|Ⅶ|Ⅷ|Ⅸ|Ⅹ|Ⅺ|Ⅻ|X{0,1}(?:IX|IV|V?I{0,3}))\.?$/;
export const cleanTitle = t => t.split('\n')[0].replace(/\s+(\d{2})?(교수님|족원|족장|족|교)\)\s.*$/, '').trim();

// 장 제목 표: 1행 2열 `| Ⅰ | 제목 |` 이 기본. 1행 3열(`| Ⅰ | 제목 | 쪽 |`)·1칸 표 `Ⅰ. 제목` 도 받는다
export function hdr(b) {
  if (b.type !== 'table' || b.table.rows !== 1) return null;
  const cs = b.table.cells[0].map(c => (c.text || '').trim());
  if (b.table.cols === 2 || b.table.cols === 3) { const [a, t] = cs; return a && ROMAN.test(a) && t && !/^[\d\s.]+$/.test(t) ? { num: a.replace(/\.$/, ''), title: cleanTitle(t) } : null; }
  if (b.table.cols === 1) { const m = PARA_HDR.exec(cs[0]?.split('\n')[0] || ''); return m ? { num: m[1], title: cleanTitle(m[2]) } : null; }
  return null;
}
const PARA_HDR = /^\s*(Ⅰ|Ⅱ|Ⅲ|Ⅳ|Ⅴ|Ⅵ|Ⅶ|Ⅷ|Ⅸ|Ⅹ|Ⅺ|Ⅻ|X{0,1}(?:IX|IV|V?I{1,3}|V))\.\s+(\S.{0,60})$/;
function paraHdr(b) {
  if (b.type !== 'paragraph' && b.type !== 'heading') return null;
  const m = PARA_HDR.exec(b.text || ''); return m ? { num: m[1], title: cleanTitle(m[2]) } : null;
}

// ---- "분바" 변형: 분바·쁀뺘·뿐빠·폰본바… (첫 자: ㅂㅃㅍ + ㅜ·ㅗ계열 모음 + ㄴ받침, 둘째 자: ㅂㅃㅍ + ㅏ계열 모음, 받침 없음)
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const jamo = ch => { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) return null; return { cho: CHO[Math.floor(c / 588)], jung: JUNG[Math.floor((c % 588) / 28)], jong: c % 28 }; };
const B = new Set(['ㅂ', 'ㅃ', 'ㅍ']), U = new Set(['ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅗ', 'ㅛ']), A = new Set(['ㅏ', 'ㅑ', 'ㅘ']);
export function hasBunba(t) {
  const s = [...(t || '')];
  for (let i = 0; i + 1 < s.length; i++) {
    const a = jamo(s[i]), b = jamo(s[i + 1]);
    if (a && b && B.has(a.cho) && U.has(a.jung) && a.jong === 4 /* ㄴ */ && B.has(b.cho) && A.has(b.jung) && b.jong === 0) return true;
  }
  return false;
}

export function classifyTitle(t) {
  // 요약 꼴 이름(급분바 등)이 있으면 "급분바 + 확인 문제" 처럼 문제 말이 같이 있어도 요약 장이다(안의 문항은 그대로 뽑힌다)
  if (hasBunba(t) || /요약|핵심\s*정리|정리본|^\s*정리|summary/i.test(t)) return { kind: 'summary', reason: 'title' };
  if (/(확인|자작|예상|연습|모의|복습)\s*문[제항]|퀴즈|quiz/i.test(t)) return { kind: 'practice', reason: 'title' };
  if (/문족|기출|족보\s*문제|past\s*exam/i.test(t)) return { kind: 'exam', reason: 'title' };
  return { kind: 'body', reason: 'title' };
}

// 문항 줄: 2칸 표의 한 줄, 오른칸이 "정답" 으로 시작하고 그 뒤에 답이 있다 (급분바 표의 "정답률"·"정답을 가르는 조건" 같은 칸은 아님)
export const isQuestionRow = row => row.length === 2 && (row[0]?.text || '').trim().length >= 2 && /^\s*정답\s*([\/:|\n]|\s)\s*\S/.test(row[1]?.text || '');
// 표 하나의 문항 수 = 정답 칸 수 (한 표에 문항이 여러 개, 정답이 작은 표 안·옆 칸에 있어도)
export const qRowsOf = b => b.type === 'table' && !hdr(b) ? tableUnits(b.table).filter(u => anchorOf(u.text)).length : 0;
export function questionRows(blocks) {
  let q = 0, tables = 0;
  for (const b of blocks) if (b.type === 'table' && !hdr(b)) { tables++; q += qRowsOf(b); }
  return { q, tables };
}

const GROUP_HEAD = /문족|기출|족보\s*문제|\d{2,4}\s*년|^\s*[A-Z]\.\s|평가|교수님|Part\s*\d/i;
// 장 안에서 문족이 시작하는 블록 번호 (없으면 -1): 첫 문항 표부터 끝까지 문항 표가 2줄 이상이고 다른 표보다 많을 때.
// 첫 문항 표 바로 앞의 짧은 묶음 제목 문단("2025년 문족", "A. …")도 같이 가져간다
export function nestedExamStart(bs) {
  const qi = bs.findIndex(b => qRowsOf(b) > 0); if (qi < 0) return -1;
  let q = 0, other = 0; for (const b of bs.slice(qi)) if (b.type === 'table' && !hdr(b)) { const n = qRowsOf(b); if (n) q += n; else other++; }
  if (q < 2 || q < other) return -1;
  let at = qi; for (let j = qi - 1; j >= 0 && j >= qi - 3; j--) { const b = bs[j]; const t = (b.text || '').trim();
    if ((b.type === 'paragraph' || b.type === 'heading') && t.length <= 80 && GROUP_HEAD.test(t)) at = j; else if (b.type === 'paragraph' && !t) continue; else break; }
  return at;
}

const textLen = bs => bs.reduce((a, b) => a + (b.type === 'table' ? b.table.cells.flat().reduce((x, c) => x + (c.text || '').length, 0) : (b.text || '').length), 0);
function cut(blocks, find) {
  const secs = [{ num: '0', title: '머리말', kind: 'prelude', reason: 'position', blocks: [] }];
  const secOf = [];
  for (const b of blocks) {
    const h = find(b);
    if (h) { secs.push({ ...h, ...classifyTitle(h.title), head: b, blocks: [] }); secOf.push(null); }
    else { secs.at(-1).blocks.push(b); secOf.push(secs.at(-1)); }
  }
  return { secs, secOf };
}
// 장 제목 꼴(표·문단·둘 다) 중 머리말이 가장 짧고 내용 있는 장이 많은 쪽. 목차의 "Ⅰ. …" 문단처럼 사이에 내용이 없는 제목은 장으로 치지 않는다
function bestCut(blocks) {
  const both = b => hdr(b) || paraHdr(b);
  const tries = [['table', hdr], ['paragraph', paraHdr], ['mixed', both]].map(([style, f]) => {
    const c = cut(blocks, f); const total = textLen(blocks) || 1;
    // 목차: 내용 없는 장은 앞 장에 붙인다
    for (let k = c.secs.length - 1; k >= 1; k--) if (textLen(c.secs[k].blocks) === 0 && k + 1 < c.secs.length && style !== 'table') {
      const prev = c.secs[k - 1], moved = [c.secs[k].head, ...c.secs[k].blocks]; prev.blocks.push(...moved); for (const b of moved) c.secOf[blocks.indexOf(b)] = prev; c.secs.splice(k, 1);
    }
    const good = c.secs.slice(1).filter(s => textLen(s.blocks) >= 300).length, pre = textLen(c.secs[0].blocks) / total;
    return { style, ...c, pre, score: good - (pre > 0.4 ? 5 : 0) };
  });
  // 표 제목으로 잘 나뉘면 그대로(장 안 "Ⅱ. 소제목" 문단을 장으로 잘못 떼지 않게). 표 제목이 없거나 머리말이 문서의 40% 를 넘으면 셋 중 나은 것
  if (tries[0].secs.length > 1 && tries[0].pre <= 0.4) return tries[0];
  return tries.sort((a, b) => b.score - a.score || b.secs.length - a.secs.length || (a.style === 'table' ? -1 : b.style === 'table' ? 1 : 0))[0];
}

// 블록을 장으로 나눈다. secOf[i] = blocks[i] 가 속한 장 (장 제목 블록은 null)
export function splitSections(blocks) {
  const { secs, secOf, style } = bestCut(blocks);
  const useTables = style === 'table';
  // 요약·본문 장 안에 문족이 통째로 들어 있으면(장 뒷부분이 문항 표 위주) 그 부분을 따로 기출 장으로 뗀다
  for (let k = secs.length - 1; k >= 1; k--) { const s = secs[k]; if (s.kind !== 'summary' && s.kind !== 'body') continue;
    const at = nestedExamStart(s.blocks); if (at < 0) continue;
    // 앞에 내용이 없으면 장 전체가 문항: 떼지 않고 장째 기출로
    if (!s.blocks.slice(0, at).some(b => b.type !== 'paragraph' || (b.text || '').trim().length > 3)) { s.kind = 'exam'; s.reason = 'content'; continue; }
    const sub = { num: s.num + '-문족', title: s.title + ' 안의 문족', kind: 'exam', reason: 'nested', blocks: s.blocks.slice(at) };
    s.blocks = s.blocks.slice(0, at); secs.splice(k + 1, 0, sub); for (const b of sub.blocks) secOf[blocks.indexOf(b)] = sub; }
  // 내용으로 고치기: 제목으로 본문인데 문항 표가 대부분이면 기출
  for (const s of secs) {
    const { q, tables } = questionRows(s.blocks); s.questionRows = q;
    if (s.kind === 'body' && q >= 2 && q >= tables * 0.5) { s.kind = 'exam'; s.reason = 'content'; }
  }
  return { secs, secOf, headerStyle: style, hasSummary: secs.some(s => s.kind === 'summary'), warnings: sectionWarnings(secs, blocks) };
}

// 장 나누기가 무너진 듯하면 사람이 보도록 알린다 (고치지는 않는다)
export function sectionWarnings(secs, blocks) {
  const w = [], total = textLen(blocks) || 1, pre = textLen(secs[0].blocks);
  if (pre > 20000 || (pre > 5000 && pre / total > 0.4)) w.push(`머리말이 ${pre.toLocaleString()}자(문서의 ${Math.round(pre / total * 100)}%)로 너무 깁니다: 장 제목(| Ⅰ | 제목 | 표)을 못 찾았을 수 있으니 구성.json 의 sections 를 확인하세요`);
  if (secs.length <= 1) w.push('장 제목을 하나도 못 찾았습니다: 문서 전체가 머리말로 들어갔습니다');
  for (const s of secs.slice(1)) if ((s.kind === 'exam' || s.kind === 'practice') && !s.questionRows && textLen(s.blocks) > 3000) w.push(`"${s.num}. ${s.title}" 은 문제 장으로 분류됐는데 정답 칸이 없습니다: 갈래가 맞는지 확인하세요`);
  if (!secs.some(s => s.kind === 'exam' || s.kind === 'practice') && !secs.some(s => s.questionRows)) w.push('문제 장(문족·확인 문제)을 못 찾았습니다');
  return w;
}

export const KIND_KO = { prelude: '머리말', body: '본문(필족)', summary: '요약(급분바 등)', exam: '기출(문족)', practice: '연습 문제' };
