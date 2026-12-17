// Dedicated empty local QA database only. Never uses a project .env as the target.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
assert.equal(process.env.DB_HOST, '127.0.0.1');
assert.match(process.env.DB_NAME || '', /^qa_center_[0-9]+$/);
assert.ok(process.env.DB_USER && process.env.DB_PORT);
const random = () => crypto.randomBytes(24).toString('hex');
const password = process.env.QA_EPHEMERAL_PASSWORD || random();
Object.assign(process.env, {
  JWT_SECRET: random(), AI_WRITING_ONLY:'true', GEMINI_API_KEY:random(),
  GEMINI_API_BASE_URL:'https://provider.invalid', FRONTEND_URL:'http://localhost:5173',
  SENDGRID_API_KEY:'', PAYOS_API_KEY:'', GOOGLE_CLIENT_ID:''
});
const pool = require('../src/config/database');
const migrate = require('../src/config/migrate');
const demo = require('../src/config/demo');

const exam = require('../src/services/exam.service');
const ai = require('../src/services/aiGrading.service');
const schedules = require('../src/services/schedule.service');
const query = async (sql, values=[]) => (await pool.query(sql,values)).rows;
const id = async (sql,values=[]) => (await query(sql+' RETURNING id',values))[0].id;
let server;
async function main(){
  assert.equal((await query("SELECT count(*)::int n FROM pg_tables WHERE schemaname='public'"))[0].n,0);
  await pool.query(fs.readFileSync(path.join(__dirname,'../src/config/baseline.sql'),'utf8'));
  for(let i=0;i<2;i++){await migrate();await demo(pool,password);}
  assert.equal((await query('SELECT id FROM users')).length,4);
  const app=require('../src/app');
  await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve);});
  const root='http://127.0.0.1:'+server.address().port+'/api/demo';
  const tokens={}, users={};
  async function call(role,route,body,method=body?'POST':'GET',status=200){
    const r=await fetch(root+route,{method,headers:{Origin:process.env.FRONTEND_URL,'Content-Type':'application/json',
      ...(tokens[role]?{Authorization:'Bearer '+tokens[role]}:{})},body:body?JSON.stringify(body):undefined});
    assert.equal(r.headers.get('access-control-allow-origin'),process.env.FRONTEND_URL);
    const data=await r.json();
    assert.equal(r.status,status,route+' HTTP '+r.status);
    return data;
  }
  for(const role of ['admin','staff','teacher','student']){
    const login=await call(null,'/auth/login',{identifier:role+'@demo.test',password});
    users[role]=login.user.id;
    tokens[role]=login.token;
    await call(role,'/auth/me');
    await call(role,'/dashboard');
  }
  await call(null,'/auth/me',null,'GET',401);
  tokens.expired=require('jsonwebtoken').sign({userId:users.student,tenantId:1},process.env.JWT_SECRET,{expiresIn:-10});
  await call('expired','/auth/me',null,'GET',401);
  const before = await query('SELECT count(*)::int n FROM users');
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("INSERT INTO tenants(name,slug) VALUES ('Temporary','rollback-test')");
    await assert.rejects(client.query("INSERT INTO tenants(name,slug) VALUES ('Duplicate','demo')"),{code:'23505'});
    await client.query('ROLLBACK');
  } finally { client.release(); }
  assert.equal((await query("SELECT id FROM tenants WHERE slug='rollback-test'")).length,0);
  assert.deepEqual(await query('SELECT count(*)::int n FROM users'),before);
  console.log('PASS expired JWT and transaction rollback');
  console.log('PASS baseline, migrations x2, auth and dashboard x4');
  const realQuery=pool.query;
  try {
    pool.query=function(sql,...params){
      if (typeof sql==='string' && sql.includes('COUNT(*) FROM homework_submissions hs')) {
        return Promise.reject(Object.assign(new Error('QA'),{code:'SIMULATED_COUNT_ERROR'}));
      }
      return realQuery.call(this,sql,...params);
    };
    assert.equal((await call('admin','/dashboard')).pendingHomeworkGrading,null);
  } finally { pool.query=realQuery; }
  assert.equal((await call('admin','/dashboard')).pendingHomeworkGrading,0);
  console.log('PASS dashboard distinguishes unavailable from zero');
  const tenant=(await query("SELECT id FROM tenants WHERE slug='demo'"))[0].id;
  const branch=await id("INSERT INTO branches(tenant_id,name) VALUES ($1,'QA')",[tenant]);
  const cls=await id("INSERT INTO classes(tenant_id,branch_id,name) VALUES ($1,$2,'QA')",[tenant,branch]);
  await query('INSERT INTO class_teachers(tenant_id,class_id,teacher_id) VALUES($1,$2,$3)',[tenant,cls,users.teacher]);
  await query('INSERT INTO class_students(tenant_id,class_id,student_id) VALUES($1,$2,$3)',[tenant,cls,users.student]);
  const session={session_date:'2026-12-12',start_time:'08:00',end_time:'09:00',teacher_id:users.teacher,room_id:null,session_number:1};
  const build=schedules._buildSessions;
  schedules._buildSessions=async()=>[session,{...session,session_number:2,session_date:'2026-12-13'}];
  const created=await schedules.generate(tenant,cls,{});
  assert.equal(created.length,2);
  const preview=await schedules.preview(tenant,cls,{});
  assert.equal(preview.conflictCount,2);
  assert.equal(preview.items[0].conflicts[0].conflict_type,'class_teacher');
  schedules._buildSessions=async()=>[{...session,start_time:'09:00',end_time:'10:00'}];
  assert.equal((await schedules.preview(tenant,cls,{})).conflictCount,0);
  schedules._buildSessions=build;
  console.log('PASS schedule insert, conflicts, adjacent time');
  const set=await id("INSERT INTO exam_sets(tenant_id,title,exam_type,format_code) VALUES ($1,'QA','VSTEP','VSTEP_4_SKILLS')",[tenant]);
  const manual=[],answers=[];
  for(const [skill,count] of Object.entries({Listening:5,Reading:5,Writing:2,Speaking:3})){
    for(let n=1;n<=count;n++){
      const q=await id("INSERT INTO exam_questions(tenant_id,exam_type,format_code,skill,part,question_text) VALUES ($1,'VSTEP','VSTEP_4_SKILLS',$2,$3,'QA')",[tenant,skill,skill+(skill==='Writing'?' Task ':' Part ')+n]);
      await query('INSERT INTO exam_set_questions(tenant_id,exam_set_id,question_id,order_number) VALUES ($1,$2,$3,$4)',[tenant,set,q,answers.length+1]);
      if(ai.RUBRIC[skill]){
        const score=[5,8,6,7,8][manual.length];
        manual.push({questionId:q,score,criteria:ai.RUBRIC[skill].criteria.map(c=>({...c,score}))});
        answers.push(skill==='Writing'?{questionId:q,answerText:'QA writing sample'}:{questionId:q,recordingUrl:'/uploads/recordings/qa.webm',durationSeconds:5});
      }else{
        const opt=await id("INSERT INTO exam_question_options(question_id,option_label,option_text,is_correct) VALUES ($1,'A','QA',$2)",[q,n<=(skill==='Listening'?4:3)]);
        answers.push({questionId:q,selectedOptionId:opt});
      }
    }
  }
  const m=await id("INSERT INTO mock_exams(tenant_id,exam_set_id,class_id,title,status,show_result) VALUES ($1,$2,$3,'QA','active',true)",[tenant,set,cls]);
  const ms=await id('INSERT INTO mock_exam_students(tenant_id,mock_exam_id,student_id) VALUES ($1,$2,$3)',[tenant,m,users.student]);
  const route='/mock-exam-students/'+ms;
  await query("UPDATE exam_sets SET settings=$1 WHERE id=$2",[JSON.stringify({oneWayNavigation:true}),set]);
  const begin = await call('student',route+'/start',{});
  const attemptId = begin.attempt.id;
  assert.equal(begin.skill,'Listening');
  await query("UPDATE student_exam_attempts SET clock_started_at=clock_started_at-interval '10 minutes' WHERE id=$1",[attemptId]);
  const resumed = await call('student',route+'/start',{});
  assert.equal(resumed.attempt.id,attemptId);
  assert.ok(resumed.skill_remaining_ms<=1800000 && resumed.skill_remaining_ms>1790000);
  await call('student',route+'/start',{attemptId:-1,nextSkill:'Reading'},'POST',409);
  const early = await call('student',route+'/start',{attemptId,nextSkill:'Reading'});
  const again = await call('student',route+'/start',{});
  assert.equal(again.skill,'Reading');
  assert.equal(early.attempt.clock_started_at,again.attempt.clock_started_at);
  console.log('PASS resume timer, early transition and stale attempt');
  await call('student',route+'/save-answer',{answer:{...answers[0],attemptId:-1}},'POST',409);
  const bytes=Buffer.alloc(1644);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(8000,24);bytes.writeUInt32LE(16000,28);bytes.writeUInt16LE(2,32);
  bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40);
  const form=new FormData();
  form.append('file',new Blob([bytes],{type:'audio/wav'}),'sample.wav');
  const upload=await fetch(root+route+'/recording',{method:'POST',body:form,headers:{Authorization:'Bearer '+tokens.student}});
  assert.equal(upload.status,201);
  const audio=(await upload.json()).url;
  for(const answer of answers.slice(12))answer.recordingUrl=audio;
  for(const answer of [answers[10],{...answers[10],answerText:''},answers[12],{questionId:answers[12].questionId,clearRecording:true}]){
    const saved=await call('student',route+'/save-answer',{answer});
    if(answer.clearRecording)assert.equal(saved.recording_url,null);
    else if(answer.recordingUrl)assert.equal(saved.recording_url,answer.recordingUrl);
    else assert.equal(saved.answer_text,answer.answerText||null);
  }
  console.log('PASS save/reset audio and Writing');
  const original=global.fetch;
  let requests=0;
  global.fetch=async(url,options)=>{
    if(!String(url).startsWith('https://provider.invalid/'))return original(url,options);
    const body=JSON.parse(options.body);
    assert.deepEqual(body.input.map(i=>i.type),['text']);
    requests++;
    return Response.json({output_text:JSON.stringify({skill:'Writing',feedback:'QA',criteria:ai.RUBRIC.Writing.criteria.map(c=>({...c,score:6}))})});
  };
  const submit = await call('student',route+'/submit',{answers});
  assert.equal(submit.grading_status,'pending_ai');
  assert.equal((await query('SELECT id FROM exam_grading_runs WHERE attempt_id=$1',[submit.attempt_id])).length,1);
  for(let i=0;i<100;i++){
    const [row]=await query('SELECT grading_status FROM mock_exam_students WHERE id=$1',[ms]);
    if(row.grading_status==='ai_graded')break;
    await new Promise(resolve=>setTimeout(resolve,30));
  }
  assert.equal(requests,2);
  const playback=await fetch(new URL(audio,root),{headers:{Authorization:'Bearer '+tokens.teacher}});
  assert.equal(playback.status,200);
  assert.deepEqual(Buffer.from(await playback.arrayBuffer()),bytes);
  const hidden=await call('student','/mock-exams/'+m);
  assert.equal(hidden.students[0].ai_grading_run,null);
  await call('staff',route+'/grade',{answerScores:manual},'PATCH',403);
  await call('teacher',route+'/grade',{answerScores:[]},'PATCH',400);
  await call('teacher',route+'/publish-grade',{},'POST',400);
  const graded=await call('teacher',route+'/grade',{answerScores:manual},'PATCH');
  assert.equal(Number(graded.overall_score),7);
  const optionQuestion=answers[0].questionId;
  await id("INSERT INTO exam_question_options(question_id,option_label,option_text) VALUES ($1,'B','Spare')",[optionQuestion]);
  const optionClient=await pool.connect();
  try {
    await optionClient.query('BEGIN');
    await exam._replaceOptions(optionClient,optionQuestion,[]);
    const options=await optionClient.query('SELECT id FROM exam_question_options WHERE question_id=$1',[optionQuestion]);
    assert.deepEqual(options.rows.map(r=>r.id),[answers[0].selectedOptionId]);
  } finally {
    await optionClient.query('ROLLBACK');
    optionClient.release();
  }
  console.log('PASS retain selected option while removing unreferenced option');
  const review=await call('teacher',route+'/grading-history');
  assert.equal(review.runs[0].ai_result.answers[0].score,6);
  assert.equal(review.runs[0].reviewed_result.answers.find(a=>a.questionId===manual[0].questionId).score,5);
  await call('teacher',route+'/publish-grade',{});
  const visible=await call('student','/mock-exams/'+m);
  assert.equal(Number(visible.students[0].overall_score),7);
  manual[1].criteria.forEach(c=>{c.score=5;});
  const edited=await call('teacher',route+'/grade',{answerScores:manual},'PATCH');
  assert.equal(Number(edited.overall_score),6.5);
  assert.equal(edited.published_at,null);
  const run=await ai.createRun(tenant,ms,users.teacher,'retry');
  await query("UPDATE exam_grading_runs SET status='processing' WHERE id=$1",[run.id]);
  await Promise.all([ai.resumeQueuedRuns(), ai.resumeQueuedRuns()]);
  await ai.processingChain;
  assert.equal(requests,4);
  assert.equal((await ai.getRun(tenant,run.id)).status,'ai_graded');
  const retry=await call('teacher',route+'/ai-grade',{},'POST',202);
  assert.ok(retry.runId);
  await ai.processingChain;
  assert.equal(requests,6);
  const unpaired=await query('SELECT used_count FROM ai_grading_daily_usage WHERE tenant_id=$1',[tenant]);
  assert.equal(unpaired[0].used_count,6);
  assert.equal(ai._internal.geminiError(422,{error:{message:'private-sample'}}).message.includes('private-sample'),false);
  const key=process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY='';
  const second=await id("INSERT INTO mock_exams(tenant_id,exam_set_id,class_id,title,status,show_result) VALUES ($1,$2,$3,'Manual QA','active',true)",[tenant,set,cls]);
  const next=await id('INSERT INTO mock_exam_students(tenant_id,mock_exam_id,student_id) VALUES ($1,$2,$3)',[tenant,second,users.student]);
  const nextRoute='/mock-exam-students/'+next;
  await call('student',nextRoute+'/start',{});
  await query('UPDATE mock_exams SET attempt_limit=2 WHERE id=$1',[second]);
  const manualSubmission=await call('student',nextRoute+'/submit',{answers});
  assert.equal(manualSubmission.grading_status,'pending_manual');
  await call('student',nextRoute+'/submit',{answers},'POST',409);
  await call('student',nextRoute+'/save-answer',{answer:answers[0]},'POST',409);
  assert.equal((await query('SELECT id FROM student_exam_attempts WHERE mock_exam_student_id=$1',[next])).length,1);
  await call('teacher',nextRoute+'/ai-grade',{},'POST',503);
  await call('teacher',nextRoute+'/grade',{answerScores:manual},'PATCH');
  await call('teacher',nextRoute+'/publish-grade',{});
  assert.equal(requests,6);
  process.env.GEMINI_API_KEY=key;
  const originalMock=global.fetch;
  global.fetch=async(url,options)=>String(url).startsWith('https://provider.invalid/')
    ? Response.json({output_text:JSON.stringify({feedback:'QA',criteria:[]})}) : originalMock(url,options);
  const failed=await call('teacher',nextRoute+'/ai-grade',{},'POST',202);
  await ai.processingChain;
  assert.equal((await ai.getRun(tenant,failed.runId)).status,'failed');
  assert.equal((await query('SELECT grading_status FROM mock_exam_students WHERE id=$1',[next]))[0].grading_status,'ai_failed');
  await call('teacher',nextRoute+'/grade',{answerScores:manual},'PATCH');
  global.fetch=originalMock;
  const provider=global.fetch;
  let calls=0;
  global.fetch=async(url,options)=>{
    if(++calls===1)return Response.json({}, {status:429});
    return provider(url,options);
  };
  assert.equal((await ai.gradeWritingText({responseText:'QA retry'})).score,6);
  assert.equal(calls,2);
  global.fetch=provider;
  console.log('PASS 429, limited retry');
  console.log('PASS malformed provider data, failed job and manual fallback');
  console.log('PASS no provider, manual grading and publication');
  const timed=await id("INSERT INTO mock_exams(tenant_id,exam_set_id,class_id,title,status,duration_minutes) VALUES ($1,$2,$3,'Clock QA','active',172)",[tenant,set,cls]);
  await query("INSERT INTO mock_exam_students(tenant_id,mock_exam_id,student_id) VALUES ($1,$2,$3)",[tenant,timed,users.student]);
  for (const [label,question] of [['Draft',manual[0].questionId],['Audio',manual[2].questionId]]) {
    const subset=await id("INSERT INTO exam_sets(tenant_id,title,exam_type,format_code) VALUES ($1,$2,'VSTEP','VSTEP_4_SKILLS')",[tenant,label]);
    await query("INSERT INTO exam_set_questions(tenant_id,exam_set_id,question_id,order_number) VALUES ($1,$2,$3,1)",[tenant,subset,question]);
    if(label==='Audio')await query('UPDATE exam_questions SET prep_seconds=0,response_seconds=3 WHERE id=$1',[question]);
    const testExam=await id("INSERT INTO mock_exams(tenant_id,exam_set_id,class_id,title,status) VALUES ($1,$2,$3,$4,'active')",[tenant,subset,cls,label]);
    await query("INSERT INTO mock_exam_students(tenant_id,mock_exam_id,student_id) VALUES ($1,$2,$3)",[tenant,testExam,users.student]);
  }
  console.log('PASS VSTEP, mock Writing only, manual review, publication, revision, recovery, HTTP 202');
}
main().catch(e=>{console.error(e.message,e.stack.split('\n').filter(l=>l.includes('regression.js')).join(' '));process.exitCode=1;})
  .finally(async()=>{if(server)server.close();await pool.end();});
