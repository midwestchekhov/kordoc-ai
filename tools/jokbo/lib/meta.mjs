// 족보 파일 이름·머리 표에서 과목·수업·교수님·날짜·교시 (questions·tiro 가 같이 쓴다)
import path from 'node:path';
export const SUBJECT_BY_FOLDER={'소흡':'소화와 흡수'};

// 연도: 묶음 제목·문항 머리 같은 "표지 글"에서만 읽는다(발문 속 "10년 전", "30년 흡연" 은 연도가 아니다).
// 네 자리는 2000~max, 두 자리는 "19년", "'19", "19학년도" 꼴이고 뒤에 전·후·간·동안 같은 말이 없을 때만.
export const yr=(s, max=new Date().getFullYear()+1)=>{
  const t=s||''; let m;
  const ok=y=>y>=2000&&y<=max?y:null;
  for(const m of t.matchAll(/(?<!\d)(20\d\d)(?!\d)/g)){ const y=ok(+m[1]); if(y) return y; }
  for(const m of t.matchAll(/(?<![\d.])['’]?(\d\d)\s*(?:년|학년도)(?!\s*(?:전|후|간|동안|째|이상|이내|된|만에|만|마다|이후|이전|생))/g)){ const y=ok(2000+ +m[1]); if(y) return y; }
  if((m=/(?:^|[\s(\[])['’](\d\d)(?!\d)/.exec(t))) { const y=ok(2000+ +m[1]); if(y) return y; }
  return null; };

// "○○○ 교수님" 의 이름. "다른 교수님", "담당 교수님" 같은 말은 이름이 아니다
export const NOT_NAME=new Set(['다른','담당','해당','우리','이번','같은','모든','여러','원래','다음','기존','어느','각','두','세','외부','타','전','신규','새','새로운','기타','현','전임','은퇴','명예','초빙','외래','교실','본','그','이','저','그분','이분','첫','바뀐','모름','미상','불명','아무','어떤','옛','예전','이전','올해','작년','기초','임상']);
export const profIn=s=>{ if(/모름/.test(s||'')) return null;
  for(const m of (s||'').matchAll(/([가-힣]{2,4})\s*교수님/g)){ const n=m[1]; if(NOT_NAME.has(n)||/^(다른|담당|해당|원래|기존|예전|이전)/.test(n)) continue; return n; } return null; };
// 이 글이 "다른 교수님" 같은 다른 출제자를 가리키나
export const otherProf=s=>/(다른|타|前|전임|이전|예전)\s*교수님/.test(s||'');

// ---- metadata from file
export function fileMeta(fp, blocks=[]){
  const f=path.basename(fp).normalize('NFC');
  const folder=fp.includes(path.sep)? path.basename(path.dirname(path.dirname(path.resolve(fp)))).normalize('NFC') : '';
  // 정해진 꼴 "날짜_N교시_강의_교수님_작성자" 가 아니어도 조각마다 따로 찾는다
  const m=/^(\d{8})\s*_\s*([\d,\s]+?)\s*교시\s*_\s*(.+?)_\s*([가-힣]{2,4})\s*교수님(?:\s*_\s*([가-힣]{2,4}))?/.exec(f);
  const d=m?.[1] ?? /(?:^|\D)(20\d{6})(?:\D|$)/.exec(f)?.[1];
  const period=(m?.[2] ?? /(\d[\d,\s]*?)\s*교시/.exec(f)?.[1])?.replace(/\s/g,'');
  // 수업 이름: 꼴이 맞으면 그 칸, 아니면 "_" 로 나눈 조각 중 날짜·교시·교수님·작성자·수정 표시가 아닌 가장 긴 것
  let lecture=m?.[3].trim() || null;
  if(!lecture){ const parts=f.replace(/\.hwpx?$/i,'').split('_').map(s=>s.trim()).filter(Boolean)
      .filter(p=>!/^\d{8}$/.test(p) && !/교시$/.test(p) && !/교수님/.test(p) && !/^수정|^[가-힣]{2,4}(\(\d+\))?$/.test(p));
    lecture=parts.sort((a,b)=>b.length-a.length)[0] || null; }
  const meta={ subject: SUBJECT_BY_FOLDER[folder]||folder||null, lecture, professor: m?.[4] ?? profIn(f), date: d? `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}`:null, period: period||null, author: m?.[5] ?? null, first_year: null };
  for(const b of blocks.slice(0,5)) if(b.type==='table'){ const t=b.table.cells.flat().map(c=>c.text).join('\n'); const s=/<([^>]+)>\s*([가-힣]{2,4})\s*교수님/.exec(t);
    if(s && !NOT_NAME.has(s[2])){ meta.subject=s[1].trim(); meta.professor=s[2]; const l=b.table.cells[1]?.[0]?.text.split('\n')[0].trim(); if(l) meta.lecture=l; break; } }
  for(const b of blocks.slice(0,40)) if(b.type==='table'){ const t=b.table.cells.flat().map(c=>c.text).join(' '); const y=/처음\s*들어오신\s*연도\s*(20\d\d)/.exec(t); if(y){ meta.first_year=+y[1]; break; } }
  return meta;
}
// 문항 id: 날짜8자리-교시-번호. 날짜·교시를 못 읽으면 x
export const qid=(fm,base,n)=>`${fm.date?fm.date.replace(/-/g,''):(/^\d{8}/.exec(base)?.[0]||'x')}-${(fm.period||'x').replace(/,/g,'_')}-${String(n).padStart(3,'0')}`;
