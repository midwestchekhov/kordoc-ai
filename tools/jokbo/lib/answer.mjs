// 정답 칸 글 → 선지 번호·O/X (앱 채점용). 원래 글은 answer 에 그대로 둔다.
//
// 동그라미 숫자는 모양이 여럿이다: ①(2460) ➀(2780) ➊(278A) ❶(2776) ⓵(24F5) ⑴(2474) …
// 모두 ①~⑳ 으로 맞춘 뒤 번호를 읽는다.
const RANGES = [[0x2460, 20], [0x2780, 10], [0x278A, 10], [0x2776, 10], [0x24F5, 10], [0x2474, 20], [0x24EB, 10]];
const START = { 0x24EB: 11 }; // ⓫~⓴ 은 11 부터
export function circledNum(ch) {
  const c = ch.codePointAt(0);
  for (const [s, n] of RANGES) if (c >= s && c < s + n) return (START[s] || 1) + c - s;
  return null;
}
// 글 안의 동그라미 숫자를 모두 ①~⑳ 으로
export const normCircled = t => (t || '').replace(/[①-⑳➀-➓❶-❿⓵-⓾⑴-⒇⓫-⓴]/gu, ch => {
  const n = circledNum(ch); return n && n <= 20 ? String.fromCodePoint(0x2460 + n - 1) : ch;
});

const OX = { O: 'O', o: 'O', '○': 'O', '⭕': 'O', 'ㅇ': 'O', '◯': 'O', X: 'X', x: 'X', '×': 'X', '✕': 'X', '✖': 'X', '❌': 'X', 'ㅌ': null };

// 반환: { choices: [번호…], ox: 'O'|'X'|null }  (못 읽으면 choices 빈 배열·ox null)
// nChoices 를 주면 그보다 큰 맨숫자는 선지 번호로 보지 않는다(주관식 "8, 13, 15" 는 선지가 15개 이상일 때만)
export function answerKey(answer, nChoices = 0) {
  const a = normCircled(answer || '').split('\n')[0].trim();
  const out = { choices: [], ox: null };
  if (!a) return out;
  const circ = [...a].map(ch => { const c = ch.codePointAt(0); return c >= 0x2460 && c <= 0x2473 ? c - 0x2460 + 1 : null; }).filter(Boolean);
  if (circ.length) out.choices = [...new Set(circ)];
  else {
    // 맨숫자 목록: "3", "1, 4", "2,5번", "8, 13, 15" (다른 글이 섞이면 O/X 낱자만 허용)
    const m = /^\s*(\d{1,2}(?:\s*(?:,|，|、|및|and|&|\/|\s)\s*\d{1,2})*)\s*번?\s*(?:[,，]?\s*([OoXx○×✕◯⭕❌]))?\s*\.?$/.exec(a);
    if (m) { const ns = m[1].split(/[^\d]+/).filter(Boolean).map(Number); if (ns.every(n => n >= 1 && (!nChoices || n <= nChoices))) out.choices = [...new Set(ns)]; }
  }
  // O/X: 따로 떨어진 낱자 (choices 와 같이 올 수 있다: "② X", "1, O")
  const t = /(?:^|[\s,，(:\/])([OoXx○×✕✖◯⭕❌])(?=$|[\s,，).\/])/u.exec(a);
  if (t) out.ox = OX[t[1]] ?? null;
  return out;
}
