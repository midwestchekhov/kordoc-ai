// 문제은행: 정답 칸으로 문항 나누기·묶음·연도·교수님·정답 번호·중복 (kordoc 없이 블록 모양만으로)
import test from 'node:test'; import assert from 'node:assert/strict';
import { splitTable, splitParagraphs, parseStem, groupOf, sourceOf, buildBank, countAnswerMarks, anchorOf } from '../lib/bank.mjs';
import { answerKey, normCircled } from '../lib/answer.mjs';
import { yr, profIn, fileMeta } from '../lib/meta.mjs';
import { splitSections } from '../lib/sections.mjs';

const c = (text, extra = {}) => ({ text, colSpan: 1, rowSpan: 1, ...extra });
const T = rows => ({ type: 'table', table: { rows: rows.length, cols: Math.max(...rows.map(r => r.length)), cells: rows.map(r => r.map(x => typeof x === 'string' ? c(x) : x)) } });
const H = (num, title) => T([[num, title]]);
const P = text => ({ type: 'paragraph', text });
const nested = (ans, expl) => c(`정답\n${ans}\n${expl}`, { blocks: [{ type: 'table', table: { rows: 1, cols: 2, cells: [[c('정답'), c(ans)]] } }, P(expl)] });
const fm = { subject: '소화와 흡수', lecture: '소아 소화기질환의 증상', professor: '홍길동', date: '2026-11-20', period: '3' };

test('정답 칸 알아보기', () => {
  for (const t of ['정답 / ③', '정답', '[정답] 2', '정답: O', '<정답>\n③', '정답 ③']) assert.ok(anchorOf(t), t);
  for (const t of ['정답률 높은 약', '정답을 가르는 조건', '정답이 갈린다', '정답 가르는 조건은 병변 위치와 나이']) assert.equal(anchorOf(t), null, t);
});

test('표준 꼴: 한 줄 = 한 문항, 정답은 칸 안 작은 표', () => {
  const qs = splitTable(T([['25년 1차 3번\n다음 중 옳은 것은?\n① 가\n② 나\n③ 다', nested('③', '<해설> 다가 맞다')], ['Q2\n무엇인가?', nested('위샘창자동맥', '<해설> GDA')]]).table);
  assert.equal(qs.length, 2); assert.equal(qs[0].answer, '③'); assert.equal(qs[0].explanation, '다가 맞다'); assert.match(qs[1].stemText, /^Q2/);
});

test('한 표에 여러 문항: 정답 칸마다 나눈다 (발문 줄·정답 줄·해설 줄이 따로)', () => {
  const rows = []; for (let i = 1; i <= 16; i++) rows.push([`${i}. 소아 증상 ${i} 에 맞는 것은?\n① 가\n② 나`], ['정답', `${(i % 2) + 1}`], [`해설: 설명 ${i}`]);
  const qs = splitTable(T(rows).table);
  assert.equal(qs.length, 16);
  assert.match(qs[15].stemText, /^16\./); assert.equal(qs[15].answer, '1'); assert.equal(qs[15].explanation, '설명 16');
  assert.ok(qs.every(q => !/해설|설명/.test(q.stemText)), '해설이 다음 발문에 섞이지 않는다');
});

test('한 칸에 정답이 바로 붙은 꼴과 4칸 줄', () => {
  const qs = splitTable(T([['1. 가는?\n① a\n② b', '정답 / ②', '2. 나는?\n① c\n② d', '정답 / ①']]).table);
  assert.deepEqual(qs.map(q => q.answer), ['②', '①']); assert.match(qs[1].stemText, /^2\./);
});

test('표 밖 문단의 예상 문제', () => {
  const ps = ['예상문제', 'Q1. 가장 흔한 원인은?', '① 가', '② 나', '정답: ②', '해설: 나가 흔하다', 'Q2. 다음 중 틀린 것은?', '① 다', '② 라', '정답 ①', '교수님 말씀은 여기까지'].map(text => ({ text }));
  const qs = splitParagraphs(ps);
  assert.equal(qs.length, 2); assert.equal(qs[0].answer, '②'); assert.match(qs[0].explanation, /나가 흔하다/); assert.match(qs[1].stemText, /^Q2/);
});

test('머리(표지)와 발문: 표지 아닌 첫 줄은 발문에 남긴다', () => {
  assert.deepEqual(parseStem('25년 1차 76번\n다음 중?\n① a\n② b'), { header: '25년 1차 76번', stem: '다음 중?', choices: ['① a', '② b'] });
  const p = parseStem('10년 전 위절제술을 받은 환자가\n빈혈로 왔다. 원인은?\n① B12\n② 철');
  assert.equal(p.header, null); assert.match(p.stem, /^10년 전/);
});

test('연도: 발문 숫자·범위 밖 값은 연도가 아니다', () => {
  assert.equal(yr('19년 문족'), 2019); assert.equal(yr("'21 기출"), 2021); assert.equal(yr('2019년 문족'), 2019);
  assert.equal(yr('10년 전 수술'), null); assert.equal(yr('30년간 흡연'), null); assert.equal(yr('2030', 2027), null);
});

test('교수님: "다른 교수님" 의 "다른" 은 이름이 아니다', () => {
  assert.equal(profIn('다른 교수님 문족'), null); assert.equal(profIn('B. 김철수 교수님 2024'), '김철수'); assert.equal(profIn('담당 교수님'), null);
});

test('묶음 제목: A-1. 하위 묶음, 문장은 묶음이 아니다', () => {
  assert.deepEqual(groupOf('A-1. 족장 자작 문항'), { text: 'A-1. 족장 자작 문항', level: 2 });
  assert.equal(groupOf('A. 2019년 문족').level, 1); assert.equal(groupOf('2025년 문족').level, 1);
  assert.equal(groupOf('① 교수님은 원래는 문족을 타시는 편입니다.'), null);
  assert.equal(groupOf('올해는 2024년 문족과 비슷하게 나올 것 같습니다'), null);
  assert.equal(sourceOf(['A. 2019년 문족', 'A-1. 족장 자작 문항'], '문족', null), 'student-made');
  assert.equal(sourceOf(['A. 2019년 문족'], '문족', null), 'past-exam');
});

test('정답 번호 칸', () => {
  assert.deepEqual(answerKey('①'), { choices: [1], ox: null });
  assert.deepEqual(answerKey('➂'), { choices: [3], ox: null });
  assert.deepEqual(answerKey('⓸'), { choices: [4], ox: null });
  assert.deepEqual(answerKey('② X'), { choices: [2], ox: 'X' });
  assert.deepEqual(answerKey('1, O'), { choices: [1], ox: 'O' });
  assert.deepEqual(answerKey('8, 13, 15', 5), { choices: [], ox: null });
  assert.deepEqual(answerKey('8, 13, 15', 15), { choices: [8, 13, 15], ox: null });
  assert.deepEqual(answerKey('O'), { choices: [], ox: 'O' });
  assert.deepEqual(answerKey('위샘창자동맥'), { choices: [], ox: null });
  assert.equal(normCircled('➀➁⓵❸'), '①②①③');
});

test('문제은행: 머리말 예상 문제도 찾고, 앞분바에 다시 실린 문항은 하나로', () => {
  const q1 = ['20년 문족 1번\n위궤양 출혈 동맥은 무엇인가?\n① 좌위동맥\n② 위샘창자동맥\n③ 비장동맥', nested('②', '<해설> GDA')];
  const blocks = [
    P('족장의 말'), P('예상문제'), P('Q1. 영아 구토의 가장 흔한 원인은?'), P('① 역류'), P('② 협착'), P('정답: ①'),
    H('Ⅰ', '앞분바'), P('요약'), T([q1]),
    H('Ⅱ', '본문'), P('x'.repeat(400)),
    H('Ⅲ', '문족'), P('A. 2019년 문족'), T([q1]), P('A-1. 족장 자작 문항'), T([['자작 1\n다음 중 옳은 것은?\n① a\n② b', nested('➁', '')]]),
    P('B. 다른 교수님 문족'), T([['21년 2번\n무엇인가?\n① a\n② b', nested('①', '')]]),
  ];
  const { secOf } = splitSections(blocks);
  const r = buildBank({ blocks, secOf, fm, base: 'x' });
  assert.equal(r.extracted, 5); assert.equal(r.dropped, 1); assert.equal(r.bank.length, 4);
  const [pre, past, self, other] = r.bank;
  assert.equal(pre.section.kind, 'prelude'); assert.equal(pre.meta.source, 'student-made'); assert.deepEqual(pre.answer_choices, [1]);
  assert.equal(past.section.title, '문족'); assert.equal(past.meta.also_in.length, 1); assert.equal(past.meta.year, 2020);
  assert.equal(self.meta.source, 'student-made'); assert.deepEqual(self.meta.group_path, ['A. 2019년 문족', 'A-1. 족장 자작 문항']); assert.deepEqual(self.answer_choices, [2]);
  assert.equal(other.meta.professor, null); assert.equal(other.meta.professor_source, 'other-professor'); assert.equal(other.meta.year, 2021);
  assert.equal(countAnswerMarks(blocks), 5);
});

test('장 나누기 경고: 장 제목을 못 찾아 머리말이 너무 길면', () => {
  const r = splitSections([P('가'.repeat(30000)), H('Ⅰ', '문족'), T([['1. 무엇?\n① a\n② b', '정답 / ①']])]);
  assert.ok(r.warnings.some(w => /머리말이/.test(w)));
});

test('급분바 + 확인 문제 제목은 요약 장 (안의 문항은 그대로 뽑힌다)', () => {
  const blocks = [H('Ⅰ', '샘창자'), P('x'.repeat(400)), H('Ⅱ', '급분바 & 강의안 확인 문제'), P('요약'), T([['Q1. 무엇인가?', '정답 / GDA']])];
  const { secs, secOf } = splitSections(blocks);
  assert.equal(secs[2].kind, 'summary');
  assert.equal(buildBank({ blocks, secOf, fm, base: 'x' }).bank[0].meta.source, 'lecture-check');
});

test('장 제목이 문단 꼴과 표 꼴로 섞여 있으면 둘 다 쓴다', () => {
  const r = splitSections([P('표지'), P('Ⅰ. 샘창자'), P('x'.repeat(500)), P('Ⅱ. 지라'), P('y'.repeat(500)), H('Ⅲ', '문족'), T([['1. 무엇?\n① a\n② b', '정답 / ①']])]);
  assert.deepEqual(r.secs.map(s => s.kind), ['prelude', 'body', 'body', 'exam']); assert.equal(r.headerStyle, 'mixed');
});

test('수업 이름은 늘 있다(못 읽으면 null)', () => {
  assert.equal(fileMeta('20261120_6교시_흡수 및 소화 장애_ 천재영 교수님_정수은_수정(0).hwpx').lecture, '흡수 및 소화 장애');
  assert.equal(fileMeta('소아 소화기질환의 증상_김철수교수님.hwpx').lecture, '소아 소화기질환의 증상');
  assert.ok('lecture' in fileMeta('x.hwpx'));
});

import { findFree, cleanImgRefs, imagesDir } from '../lib/mdfix.mjs';
test('그림 자리: 강조가 파일 이름에 걸리지 않고, 링크는 images/ 아래', () => {
  const t = '<img src="image_064.png"> 표 4. 설명';
  assert.equal(findFree(t, '4.'), t.indexOf('표 4.') + 2);
  assert.equal(cleanImgRefs('<img src="image_064.png">'), '<img src="image_064.png">');
  assert.equal(imagesDir('![](image_058.webp) <img src="image_001.webp">'), '![](images/image_058.webp) <img src="images/image_001.webp">');
  assert.equal(imagesDir('![](images/image_058.webp)'), '![](images/image_058.webp)');
});
