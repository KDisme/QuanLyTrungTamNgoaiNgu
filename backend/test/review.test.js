const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCriteria, validateReviews } = require('../src/services/gradingValidation');
const { calculateVstepOverall } = require('../src/services/examScoring');
const criteria = ['task_fulfillment', 'organization', 'vocabulary', 'grammar']
  .map((code,i) => ({code, weight: [0.5,0.1,0.15,0.25][i], score: i ? 0 : 10}));
const review = (items) => validateReviews(items,[{id: 9, skill: 'Writing'}],{Writing:{criteria}});
const entry = {questionId:9, score:0, criteria};
test('incomplete and invalid skills cannot produce an overall', () => {
  for (const score10 of [null,undefined,'', ' ',11,-1,true,NaN,Infinity,0,'0']) {
    assert.equal(calculateVstepOverall({Listening:{score10},Reading:{score10:8},Writing:{score10:8},Speaking:{score10:8}}),
      score10 === 0 || score10 === '0' ? 6 : null);
  }
});
test('invalid provider criteria are rejected before scoring', () => {
  for (const items of [[],null,criteria.slice(1),[criteria[1],...criteria.slice(1)],
    ...[11,-1,null,Infinity,'6'].map(score=>[{...criteria[0],score},...criteria.slice(1)])]) {
    assert.throws(()=>normalizeCriteria(items,criteria,true),{status:502});
  }
});
test('review must cover exactly the assigned questions', () => {
  for(const items of [[],[entry,entry],[{...entry,score:null}],[{...entry,questionId:7}],[{...entry,criteria:[]}]]) {
    assert.throws(()=>review(items),{status:400});
  }
});
test('server weights survive edits, including a deliberate zero override', () => {
  const [saved]=review([{...entry,criteria:criteria.map(c=>({...c,weight:0.25}))}]);
  assert.equal(saved.score,5);
  assert.equal(review([saved])[0].score,5);
  assert.equal(review([{...saved,override:true,score:0}])[0].score,0);
});
test('trial comparison reports both thresholds and excludes unpaired rows', () => {
  const compare = require('../src/services/compareScores');
  const rows = [[6,6],[7,6],[5,7],[6,null]].map(([ai_score, teacher_score]) => ({ai_score,teacher_score}));
  assert.equal(compare(rows).totalCompared,3);
  assert.equal(compare(rows).avgDiff,1);
  assert.equal(compare(rows).avgSignedDiff,-0.33);
  assert.equal(compare(rows).matchRate,33.3);
  assert.equal(compare(rows,1).matchRate,66.7);
});
