const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const api = require('../../backend/src/services/examScoring');
const source = fs.readFileSync(require.resolve('../src/pages/exams/reviewPreview.ts'),'utf8');
const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}});
const preview = {};
require('node:vm').runInNewContext(compiled.outputText,{exports:preview});
for(const [t1,t2,expected] of [[5,8,7],[5,5,6.5],[0,0,5.5],[10,10,8]]) {
  test('UI/API VSTEP '+t1+' / '+t2,()=>{
    const q = [t1,t2,6,7,8].map((score,id)=>({id,score,part:'Task '+(id+1),skill:id<2?'Writing':'Speaking'}));
    const skills = {Listening:{score10:8}, Reading:{score10:6}};
    const writing=api.calculateWritingScore(q.slice(0,2));
    const speaking=api.calculateSpeakingScore(q.slice(2));
    const result=preview.reviewPreview(q,q.map(x=>x.score),{skill_score_breakdown:skills});
    assert.equal(result.skillScores.Writing.score10,writing.score10);
    assert.equal(result.skillScores.Speaking.score10,speaking.score10);
    assert.equal(result.overallScore,api.calculateVstepOverall({...skills,Writing:writing,Speaking:speaking}));
    assert.equal(result.overallScore,expected);
    assert.equal(preview.reviewPreview(q,[],{skill_score_breakdown:skills}).overallScore,null);
  });
}
