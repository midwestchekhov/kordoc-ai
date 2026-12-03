import { parse } from 'kordoc'; import fs from 'fs'; import path from 'path';
// 사용: node lib/questions.mjs <출력폴더> <족보 파일…>
const OUT=process.argv[2], FILES=process.argv.slice(3);
import { splitSections } from './sections.mjs';
import { fileMeta } from './meta.mjs';
import { buildBank, countAnswerMarks, imgsIn } from './bank.mjs';
const IMG=/!\[[^\]]*\]\(([^)]+)\)/g, noImg=s=>(s||'').replace(IMG,'').replace(/\n{2,}/g,'\n').trim();

// ---- image notes
const EMPH=/王|★|강조|중요|꼭|외우|외워|시험|출제|문족|만년|기억/; const PASS=/언급\s*(없|X|안)|넘어가|넘기|참고(만|용)|알\s*필요(는|가)?\s*없|중요하지\s*않|설명\s*X|안\s*하셨|스킵|skip/i;
function judge(ctx){ const e=EMPH.test(ctx), p=PASS.test(ctx); return p&&!e?'passed':e&&!p?'emphasized':e&&p?'mixed':'neutral'; }
function collectImages(blocks, secOf){
  const out=[]; const seen=new Set();
  const add=(name,sec,ctx,where)=>{ const key=name+'|'+where; if(seen.has(key)) return; seen.add(key);
    const c=ctx.replace(/\s+\n/g,'\n').slice(0,500); out.push({file:name, section:sec.kind, section_title:`${sec.num}. ${sec.title}`, where, context:c, signal:judge(c),
      reasons:[...new Set([...(c.match(new RegExp(EMPH.source,'g'))||[]),...(c.match(new RegExp(PASS.source,'gi'))||[])])], professor_said: /교수님\)|교\)/.test(c)}); };
  blocks.forEach((b,j)=>{ const sec=secOf[j]; if(!sec) return;
    if(b.type==='image'){ const name=b.text?.match(/\(([^)]+)\)/)?.[1]||b.imageData?.filename||b.filename||`img@${j}`;
      const ctx=[blocks[j-1],blocks[j+1],blocks[j+2]].filter(x=>x&&x.type==='paragraph').map(x=>x.text).join('\n'); add(name,sec,ctx,'본문'); }
    if(b.type==='table'){ const cells=b.table.cells; cells.forEach((row,ri)=>row.forEach((cell,ci)=>{ for(const name of imgsIn(cell.text)){
        let ctx=noImg(cell.text); if(ctx.length<15){ ctx=[ctx,...row.filter((_,k)=>k!==ci).map(c=>noImg(c.text)), ...(cells[ri+1]||[]).map(c=>noImg(c.text)), ...(cells[ri-1]||[]).map(c=>noImg(c.text))].filter(Boolean).join('\n'); }
        add(name,sec,ctx,'표 칸'); } })); }
  });
  return out;
}
const summary=[];
for(const fp of FILES){
  const f=path.basename(fp).normalize('NFC');
  const r=await parse(fs.readFileSync(fp),{imageFormat:'webp'});
  if(!r?.blocks) throw new Error(`kordoc 이 읽지 못함: ${r?.error||r?.code||'까닭 모름'}${/unzip|압축|size|크기|limit|한도/i.test(String(r?.error))?' (압축 해제 한도: KORDOC_MAX_UNZIP_MB 를 더 크게)':''}`);
  const fm=fileMeta(fp,r.blocks); const base=f.replace(/\.hwpx?$/i,''), od=path.join(OUT,base); fs.mkdirSync(od,{recursive:true});
  const { secOf, warnings } = splitSections(r.blocks);
  const { bank, dropped, extracted } = buildBank({ blocks:r.blocks, secOf, fm, base });
  // 검증: 문서의 정답 칸 수와 뽑힌 문항 수 (상태.json 에도 옮겨 적는다)
  const marks=countAnswerMarks(r.blocks);
  const check={ answer_marks:marks, extracted, duplicates_merged:dropped, questions:bank.length, missing:Math.max(0,marks-extracted),
    by_section:Object.entries(bank.reduce((a,q)=>{ const k=`${q.section.num}. ${q.section.title}`; a[k]=(a[k]||0)+1; return a; },{})).map(([section,n])=>({section,n})),
    warnings:[...warnings, ...(marks>extracted?[`정답 칸 ${marks}개 중 ${extracted}개만 문항으로 뽑혔습니다: ${marks-extracted}개가 빠졌을 수 있습니다`]:[])] };
  let images=collectImages(r.blocks, secOf);
  // tag images that belong to questions
  const qImgs=new Map(bank.flatMap(q=>q.images.map(n=>[n,q.id]))); for(const im of images) if(qImgs.has(im.file)){ im.question_id=qImgs.get(im.file); im.signal='question'; }
  fs.writeFileSync(`${od}/문제은행.json`, JSON.stringify({source:f, document:fm, check, questions:bank},null,1));
  fs.writeFileSync(`${od}/그림목록.json`, JSON.stringify({source:f, images},null,1));
  const c=(a,k,v)=>a.filter(x=>x[k]===v).length;
  summary.push({lecture:(fm.lecture||'').slice(0,20), marks, q:bank.length, withYear:bank.filter(q=>q.meta.year).length, withProf:bank.filter(q=>q.meta.professor).length, dup:dropped, imgs:images.length, emph:c(images,'signal','emphasized'), passed:c(images,'signal','passed'), mixed:c(images,'signal','mixed'), neutral:c(images,'signal','neutral'), inQ:c(images,'signal','question')});
}
if(summary.length) console.table(summary);
