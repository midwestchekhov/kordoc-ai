// 문제은행 만들기 (kordoc 블록 → 문항). questions.mjs 가 쓰고, 시험은 kordoc 없이 블록 모양만으로 돈다.
//
// 문항 경계는 "정답" 칸이다. 표 하나에 문항이 몇 개 들었든, 칸을 읽는 차례대로 훑어
//   정답 칸 앞(앞 문항의 해설 뒤)까지 = 발문·선지, 정답 칸 = 답, 그 줄의 나머지·"해설" 로 시작하는 칸 = 해설
// 로 자른다. 표 밖 문단에 "정답: ③" 이 있는 꼴도 같은 규칙으로(발문 시작은 "Q1"·"1." 같은 번호로 찾는다).
import { hdr } from './sections.mjs';
import { yr, profIn, otherProf, qid } from './meta.mjs';
import { normCircled, answerKey } from './answer.mjs';

const CHOICE = /[①-⑳]/;
const IMG = /!\[[^\]]*\]\(([^)]+)\)|<img\b[^>]*\bsrc="([^"]+)"/g;
export const imgsIn = s => [...(s || '').matchAll(IMG)].map(m => (m[1] || m[2]).replace(/^images\//, ''));

import { anchorOf, tableUnits, blockText, EXPL_HEAD, QSTART } from './anchor.mjs';
export { anchorOf, tableUnits };
// 표 하나 → 문항 조각들 [{stemText, answer, explanation}]
// 두 정답 칸 사이의 칸들은 앞 문항의 해설 + 다음 문항의 발문이다. 가르는 법:
//   정답 칸과 같은 줄의 칸·"해설" 로 시작하는 칸은 해설, 그 뒤 첫 번호 줄("Q3", "3.", "[25년 1차]")부터 발문.
//   번호 줄이 없으면 남은 칸은 모두 발문. 마지막 정답 칸 뒤는 모두 해설.
export function splitTable(t) {
  const U = tableUnits(t).filter(u => u.text.trim()), A = U.map(u => anchorOf(u.text));
  const idx = []; for (let i = 0; i < U.length; i++) if (A[i]) { idx.push(i); if (!A[i].inline && U[i + 1] && U[i + 1].line === U[i].line && !A[i + 1]) U[i + 1].answerOf = i, i++; }
  if (!idx.length) return [];
  const qs = idx.map(i => { const a = A[i], nx = U[i + 1]?.answerOf === i ? U[i + 1].text.split('\n') : null;
    return { answer: (a.inline || nx?.[0] || '').trim() || null, expl: [a.after, nx?.slice(1).join('\n')].filter(Boolean), row: U[i].row, stem: [] }; });
  // 첫 정답 앞은 모두 첫 문항의 발문
  const firstEnd = idx[0]; qs[0].stem = U.slice(0, firstEnd);
  for (let k = 0; k < idx.length; k++) {
    const from = idx[k] + (U[idx[k] + 1]?.answerOf === idx[k] ? 2 : 1), to = k + 1 < idx.length ? idx[k + 1] : U.length;
    const between = U.slice(from, to);
    if (k + 1 >= idx.length) { qs[k].expl.push(...between.map(u => u.text)); break; }
    let i0 = 0; while (i0 < between.length && (between[i0].row === qs[k].row || EXPL_HEAD.test(between[i0].text)) && !(between[i0].row === qs[k].row && QSTART.test(between[i0].text) && CHOICE.test(between[i0].text))) i0++;
    const rest = between.slice(i0); let f = rest.findIndex(u => QSTART.test(u.text) && !/^\s*[①-⑳]/.test(u.text));
    if (f < 0) f = 0;
    qs[k].expl.push(...between.slice(0, i0).map(u => u.text), ...rest.slice(0, f).map(u => u.text));
    qs[k + 1].stem = rest.slice(f);
  }
  return qs.map(q => ({ stemText: q.stem.map(u => u.text).join('\n').trim(), answer: q.answer, explanation: q.expl.join('\n').replace(EXPL_HEAD, '').trim() }));
}

// 표 밖 문단: [{text}] 차례에서 "정답 …" 문단마다 문항 하나
export function splitParagraphs(paras) {
  const qs = []; let lastEnd = 0;
  for (let i = 0; i < paras.length; i++) {
    const a = anchorOf(paras[i].text); if (!a || !a.inline) continue;
    // 발문 시작: 위로 올라가며 번호 줄(QSTART)을 찾는다 (앞 문항 끝·12문단까지)
    let s = -1; for (let j = i - 1; j >= lastEnd && j >= i - 12; j--) if (QSTART.test(paras[j].text)) { s = j; break; }
    const body = s >= 0 ? paras.slice(s, i) : [];
    const stemText = body.map(p => p.text).join('\n').trim();
    // 번호 줄도 선지도 없으면 문항으로 보지 않는다(지어내지 않는다)
    if (!stemText || !(CHOICE.test(stemText) || /[?？]|것은|고르시오|쓰시오/.test(stemText))) { lastEnd = i + 1; continue; }
    const expl = a.after ? [a.after] : []; let k = i + 1;
    for (; k < paras.length && k <= i + 8; k++) { const t = paras[k].text; if (anchorOf(t) || QSTART.test(t) || paras[k].stop) break; expl.push(t); }
    qs.push({ stemText, answer: a.inline, explanation: expl.join('\n').replace(EXPL_HEAD, '').trim(), at: s });
    lastEnd = k; i = k - 1;
  }
  return qs;
}

// 발문 글 → 머리(있으면)·발문·선지
const HEADER_TAG = /^\s*(\[[^\]]{1,40}\]|\([^)]{1,40}\)|Q\s*\.?\s*\d+\.?|문제\s*\d+\.?|\d{1,3}\s*번\.?|\d{1,3}\s*[.)]|(?:20)?\d{2}\s*(년|학년도)(?!\s*(전|후|간|동안|째|이상|이내|된|만))|['’]\d{2}|(확인|자작|예상|연습|기출)\s*(문[제항]|\d+)|.{0,24}\d+\s*번)/;
const ASKS = /[?？]\s*$|것은\s*\.?$|고르시오|쓰시오|맞히시오|옳은|옳지/;
export function parseStem(text) {
  const lines = normCircled(text).split('\n'); const first = (lines[0] || '').trim();
  const isTag = first.length <= 40 && HEADER_TAG.test(first) && !ASKS.test(first) && lines.length > 1;
  const header = isTag ? first : null, rest = isTag ? lines.slice(1) : lines;
  const ci = rest.findIndex(l => /^\s*[①-⑳]/.test(l));
  const choices = ci < 0 ? [] : rest.slice(ci).join('\n').split(/(?=[①-⑳])/).map(s => s.trim()).filter(Boolean);
  const stem = (ci < 0 ? rest : rest.slice(0, ci)).join('\n').trim();
  return { header, stem: stem || first, choices };
}

// 같은 문항 여러 해: "25년 1차 76번 = 24년 1차 75번"
export const examIn = s => (/(1차|2차|중간평가|분기말평가|재시험|기말|본1|본2|CDP\d{4})/.exec(s || '') || [])[0] || null;
export const appearances = (h, max) => { const parts = (h || '').split(/\s*=\s*/); if (parts.length < 2) return null; return parts.map(p => ({ year: yr(p, max), exam: examIn(p), number: (/(\d+)\s*번/.exec(p) || [])[1] || null, raw: p.trim() })); };

// ---- 묶음 제목 ("A. 2019년 문족", "A-1. 족장 자작 문항", "Part 2", "2025년 문족", "예상 문제")
// 짧고, 문장으로 끝나지 않고, ①로 시작하지 않을 때만
export function groupOf(text) {
  const t = (text || '').trim().split('\n')[0].replace(/[-]/g, '').trim();
  if (!t || t.length > 45 || /^[①-⑳]/.test(normCircled(t))) return null;
  if (/(니다|어요|에요|해요|세요|습니다|었다|였다|한다|이다|하다|된다|있다|없다|시는|하는|ㅠ|ㅋ)[.!…~]*\s*$/.test(t)) return null;
  let m;
  if ((m = /^([A-Z])\s*-\s*(\d+)\s*[.)]?\s*\S/.exec(t))) return { text: t, level: 2 };
  if ((m = /^([A-Z])\s*[.)]\s*\S/.exec(t))) return { text: t, level: 1 };
  if (/^(Part|PART|파트)\s*\d/.test(t)) return { text: t, level: 1 };
  if (/^\s*[<\[【]?\s*(?:20)?\d{2}\s*(년|학년도)[^?？]*(문족|기출|문제|평가|시험|족보|\d차)/.test(t)) return { text: t, level: 1 };
  if (/(자작|확인|예상|연습|기출|복습)\s*문[제항]|문족\s*$|기출\s*$/.test(t)) return { text: t, level: 1 };
  return null;
}
const SELF = /자작|예상\s*문[제항]|만든\s*문[제항]|족장\s*문[제항]/;
const CHECK = /확인\s*문[제항]|강의안\s*(퀴즈|문[제항])|퀴즈/;

// 문항의 출처: student-made(자작·예상) / lecture-check(강의안 확인 문제) / past-exam(기출)
// 가까운 묶음부터 본다: "A. 2019년 문족" 아래 "A-1. 족장 자작 문항" 은 자작
export function sourceOf(path, secTitle, header) {
  for (const t of [header, ...[...path].reverse(), secTitle]) {
    if (!t) continue;
    if (SELF.test(t)) return 'student-made';
    if (CHECK.test(t)) return 'lecture-check';
    if (/문족|기출|\d{2}\s*년\s*\d차|중간|기말|평가|시험/.test(t)) return 'past-exam';
  }
  return 'past-exam';
}

const qText = q => (q.stem + ' ' + q.choices.join(' ')).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[①-⑳\s\d.,()\-:·/?]/g, '').toLowerCase();
const grams = s => { const g = new Set(); for (let i = 0; i < s.length - 2; i++) g.add(s.slice(i, i + 3)); return g; };
const jac = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n || 1); };
// 같은 족보 안에서 거의 같은 문항(발문·선지 3글자 조각 90% 이상, 정답 같음)은 하나만. 기출·연습 장에 있는 쪽을 남긴다
export function dedupe(bank) {
  const pref = q => ({ exam: 0, practice: 1, body: 2, summary: 3, prelude: 4 }[q.section.kind] ?? 5);
  const G = bank.map(q => grams(qText(q))); const drop = new Set();
  for (let a = 0; a < bank.length; a++) for (let b = a + 1; b < bank.length; b++) {
    if (drop.has(a) || drop.has(b)) continue;
    if (G[a].size < 5 || G[b].size < 5) continue;
    const sameAns = (bank[a].answer || '').replace(/\s/g, '') === (bank[b].answer || '').replace(/\s/g, '');
    if (!sameAns || jac(G[a], G[b]) < 0.9) continue;
    const [keep, gone] = pref(bank[a]) <= pref(bank[b]) ? [a, b] : [b, a];
    drop.add(gone); (bank[keep].meta.also_in ??= []).push({ section: `${bank[gone].section.num}. ${bank[gone].section.title}`, kind: bank[gone].section.kind, header: bank[gone].header });
  }
  return { kept: bank.filter((_, i) => !drop.has(i)), dropped: drop.size };
}

// 문서 전체의 정답 칸 수 (검증용: 뽑힌 문항 수와 견준다)
export function countAnswerMarks(blocks) {
  let n = 0;
  for (const b of blocks) {
    if (b.type === 'table' && !hdr(b)) n += tableUnits(b.table).filter(u => anchorOf(u.text)).length;
    else if (b.type === 'paragraph' && anchorOf(b.text)?.inline) n++;
  }
  return n;
}

// 이 조각을 문항으로 받나: 기출·연습 장은 정답 칸만 있으면, 다른 장(머리말·앞분바·본문)은 문항 꼴(선지·물음·번호)일 때만
const looksLikeQuestion = p => CHOICE.test(p.stemText) || /[?？]|것은|고르시오|쓰시오|O\s*\/\s*X|OX/.test(p.stemText) || QSTART.test(p.stemText);

// 블록·장 → 문항 목록
export function buildBank({ blocks, secOf, fm, base }) {
  const maxYear = fm.date ? +fm.date.slice(0, 4) + 1 : new Date().getFullYear() + 1;
  const bank = []; let path = [], curSec = null, lastProf = null, paraRun = [];
  const flushParas = () => {
    if (!paraRun.length) return; const run = paraRun; paraRun = [];
    for (const p of splitParagraphs(run)) push(p, run[0].sec, run[Math.max(0, p.at)].path, run[Math.max(0, p.at)].lastProf);
  };
  const push = (p, s, gpath, carriedProf) => {
    if (!looksLikeQuestion(p) && s.kind !== 'exam' && s.kind !== 'practice') return;
    const q = parseStem(p.stemText); const ex = p.explanation;
    const app = appearances(q.header, maxYear);
    const gText = gpath.join(' > ');
    const source = sourceOf(gpath, s.title, q.header);
    // 자작·확인 문제는 자기 묶음의 연도만(바깥 "2019년 문족" 의 연도를 물려받지 않는다), 기출은 가까운 묶음부터
    const gYear = (source === 'past-exam' ? [...gpath].reverse() : gpath.slice(-1)).map(g => yr(g, maxYear)).find(Boolean) ?? null;
    const hYear = app?.[0].year ?? yr(q.header, maxYear);
    let year = hYear ?? gYear, yearSrc = hYear ? 'header' : gYear ? 'group' : null;
    if (!year && source !== 'past-exam' && fm.date) { year = +fm.date.slice(0, 4); yearSrc = 'file'; }
    // 교수님: 묶음 → 앞 묶음에서 이어짐 → (자작·확인 문제·올해 것이면) 파일
    let prof = null, profSrc = 'unstated';
    const gp = [...gpath].reverse().map(profIn).find(Boolean);
    if (gp) { prof = gp; profSrc = 'group'; }
    else if (gpath.some(otherProf)) { profSrc = 'other-professor'; }
    else if (carriedProf) { prof = carriedProf; profSrc = 'carried'; }
    else if (source !== 'past-exam' || (year && fm.date && year === +fm.date.slice(0, 4))) { prof = fm.professor; profSrc = 'file'; }
    else if (fm.first_year && year && year >= fm.first_year) { prof = fm.professor; profSrc = 'first-year-rule'; }
    else if (/모름/.test(gText)) profSrc = 'unknown';
    const key = answerKey(p.answer, q.choices.length);
    const type = q.choices.length >= 2 ? 'mcq' : /OX|O\s*,\s*X|O\s*\/\s*X/i.test((q.header || '') + q.stem) || (key.ox && !key.choices.length) ? 'ox' : /해설\s*참조/.test(p.answer || '') ? 'recall' : 'short';
    const head = (q.header || '') + ' ' + gText;
    bank.push({
      id: null, section: { num: s.num, title: s.title, kind: s.kind },
      meta: { subject: fm.subject, lecture: fm.lecture, professor: prof, professor_source: profSrc, year, year_source: yearSrc, exam: examIn(q.header) || examIn(gText), source,
        group: gpath.at(-1) ?? null, group_path: gpath.length ? [...gpath] : null, appearances: app,
        flags: { in_scope_this_year: /★/.test(q.header || '') ? true : /✘|범위\s*밖/.test(q.header || '') ? false : null, recalled: /복기/.test(head), uncertain: /불확실|추정/.test(head) } },
      header: q.header, stem: q.stem, choices: q.choices, answer: p.answer, answer_choices: key.choices, answer_ox: key.ox,
      explanation: ex, type, images: [...new Set([...imgsIn(p.stemText), ...imgsIn(p.answer), ...imgsIn(ex)])],
    });
  };
  blocks.forEach((b, j) => {
    const s = secOf[j]; if (!s) return;
    if (s !== curSec) { flushParas(); curSec = s; path = []; lastProf = null; }
    const txt = b.type === 'table' && b.table.rows === 1 && b.table.cols === 1 ? b.table.cells[0][0]?.text : (b.type === 'paragraph' || b.type === 'heading') ? b.text : null;
    const g = txt != null && !anchorOf(txt) ? groupOf(txt) : null;
    if (g) {
      flushParas();
      if (g.level === 2) path = [path.find(x => groupOf(x)?.level === 1), g.text].filter(Boolean); else path = [g.text];
      if (/^(Part|PART)\s*\d/.test(g.text)) lastProf = null;
      const p = profIn(g.text); if (p) lastProf = p; else if (g.level === 1) lastProf = null;
      return;
    }
    if (b.type === 'table') { flushParas(); if (hdr(b)) return; for (const p of splitTable(b.table)) push(p, s, path, lastProf); return; }
    if (b.type === 'paragraph' || b.type === 'list') { paraRun.push({ text: normCircled(blockText(b)), sec: s, path, lastProf }); return; }
    if (b.type === 'heading') paraRun.push({ text: b.text || '', sec: s, path, lastProf, stop: true });
  });
  flushParas();
  const { kept, dropped } = dedupe(bank);
  kept.forEach((q, i) => { q.id = qid(fm, base, i + 1); });
  return { bank: kept, dropped, extracted: bank.length };
}
