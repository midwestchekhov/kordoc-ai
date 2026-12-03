// 마크다운 다듬기 (convert 가 쓴다)

// 그림 자리("![](image_064.png)", <img src="…">) 안에는 강조 표시를 넣지 않는다:
// 빨강 글씨 "4." 가 파일 이름 image_064.png 에 걸려 <img src="image_06<r>4.</r>png"> 로 깨졌다
const IMGREF = /!\[[^\]]*\]\([^)]*\)|<img\b[^>]*>/g;
export function findFree(txt, t, from = 0) {
  const rs = [...txt.matchAll(IMGREF)].map(m => [m.index, m.index + m[0].length]);
  for (let at = txt.indexOf(t, from); at >= 0; at = txt.indexOf(t, at + 1)) if (!rs.some(([a, b]) => at < b && at + t.length > a)) return at;
  return -1;
}
// 그래도 그림 자리 안에 들어간 강조 표지(쓰기 전 사용 영역 글자)는 뺀다
const PUA = /[\uE000-\uF8FF]/g;
export const cleanImgRefs = md => md
  .replace(/(!\[[^\]]*\]\()([^)]*)(\))/g, (_, a, b, c) => a + b.replace(PUA, '') + c)
  .replace(/<img\b[^>]*>/g, m => m.replace(PUA, ''));
// 그림 링크는 결과 폴더 기준 images/ 아래 (md 를 그대로 열어도 그림이 뜨게)
export const imagesDir = md => md.replace(/(\]\(|src=")(image_\d+\.[a-z0-9]+)/g, '$1images/$2');
