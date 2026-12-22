const JSZip = require('jszip');
const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');
const pool = require('../config/database');
const exams = require('./exam.service');
const { getFormat } = require('../config/exam.config');

const MB = 1024 * 1024;
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status, importError: true });
}
function str(s, field, max = 6000) {
  check(typeof s === 'string' && s.trim() && s.length <= max && !/[<>\x00]/.test(s), 'Kiểm tra ' + field);
  return s.trim();
}
async function parse(buffer) {
  check(buffer, 'Hãy chọn ZIP có bank.json.');
  const zip = await JSZip.loadAsync(buffer);
  check(Object.keys(zip.files).length <= 500, 'Quá nhiều tệp.');
  let remaining = 90 * MB;
  async function read(name, limit) {
    const file = zip.file(name);
    check(file && file.unsafeOriginalName === name, 'Thiếu hoặc sai đường dẫn ' + name);
    const chunks = [];
    for await (const chunk of new (require('node:stream').Readable)({read(){}}).wrap(file.nodeStream('nodebuffer'))) {
      remaining -= chunk.length;
      limit -= chunk.length;
      check(remaining >= 0 && limit >= 0, 'Tệp quá lớn ' + name);
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
  const bank = JSON.parse((await read('bank.json', 3 * MB)).toString('utf8'));
  check(bank.version === 1 && Array.isArray(bank.sets) && bank.sets.length >= 1 && bank.sets.length <= 3, 'Cần 1–3 đề, version 1.');
  const formatCode = bank.formatCode ?? 'VSTEP_4_SKILLS';
  check(['VSTEP_4_SKILLS','TOEIC_LR'].includes(formatCode), 'Chỉ hỗ trợ VSTEP và TOEIC L&R.');
  const toeic = formatCode === 'TOEIC_LR';
  const rules = getFormat(formatCode).blueprint;
  const assets = [], sets = [], ids = new Set(), titles = new Set();
  for (const set of bank.sets) {
    const title = str(set.title, 'tên đề', 120);
    const id = str(set.id, 'mã đề', 32);
    check(/^[A-Z0-9-]+$/.test(id) && !ids.has(id) && !titles.has(title), 'Mã hoặc tên đề trùng hay không hợp lệ.');
    ids.add(id); titles.add(title);
    check(Array.isArray(set.parts) && set.parts.length === rules.length, title + ' cần ' + rules.length + ' phần.');
    const questions = [];
    for (const [i, rule] of rules.entries()) {
      const section = set.parts[i], {skill,part,count} = rule;
      const label = title + ' / ' + part;
      check(section?.part === part, label + ' sai thứ tự phần.');
      const groups = toeic ? section.groups : [section];
      check(Array.isArray(groups) && groups.length && groups.length <= count, label + ' thiếu nhóm.');
      let seq = 0;
      for (const [gi,p] of groups.entries()) {
        const size = p?.items?.length;
        const valid = rule.minQuestionsPerGroup
          ? size >= rule.minQuestionsPerGroup && size <= rule.maxQuestionsPerGroup
          : size === (toeic ? rule.questionsPerGroup || 1 : count);
        check(Array.isArray(p?.items) && valid && seq + size <= count, label + ' sai số câu nhóm ' + (gi+1));
        const groupKey = toeic ? 'LRZIP_' + id + '_' + i + '_' + gi : 'ZIP_' + id + '_' + i;
        const media = {};
        for (const audio of [true,false]) {
          if (!(audio ? rule.requiresAudio : rule.requiresImage)) continue;
          const ext = audio ? '.mp3' : '.png';
          const name = str(toeic ? (audio ? p.audio : p.image) : p.file, label, 100);
          check(/^[\w/-]+\.(mp3|png)$/.test(name) && name.endsWith(ext), label + ' sai định dạng media.');
          const data = await read(name, (audio ? 24 : 3) * MB);
          check(data.length > 128 && (audio ? (data.toString('ascii',0,3) === 'ID3' || (data[0] === 255 && (data[1] & 224) === 224)) : data.subarray(0,8).toString('hex') === '89504e470d0a1a0a'), label + ' sai loại tệp.');
          const filename = randomUUID() + ext;
          assets.push({ filename, data });
          media[audio ? 'audioUrl' : 'imageUrl'] = '/uploads/exams/' + filename;
        }
        const content = skill === 'Reading' && (!toeic || i >= 5) ? str(p.passage, label, 16000) : null;
        for (const item of p.items) {
          const at = label + ' #' + (++seq);
          const options = [];
          if (rule.options) {
            check(Array.isArray(item.options) && item.options.length === rule.options.length && rule.options.includes(item.answer), at + ' cần ' + rule.options.length + ' lựa chọn và đáp án.');
            rule.options.forEach((optionLabel,k) => options.push({ optionLabel, optionText:str(item.options[k], at, 800), isCorrect:item.answer === optionLabel }));
            check(new Set(options.map(o=>o.optionText.toLowerCase())).size === rule.options.length, at + ' trùng lựa chọn.');
          }
          const metadata = {};
          if (i === 10 || i === 11) {
            const field = i === 10 ? 'solutions' : 'followUpQuestions';
            metadata[field] = str(item[field], at);
            const lines = metadata[field].split('\n').filter(s=>s.trim()).length;
            check(lines === 3 || (i === 11 && lines === 4), at + ' thiếu lựa chọn hoặc câu phụ.');
          }
          const raw = { formatCode, skill, part, groupKey, topic:title, questionText:str(item.text, at),
            sequenceNo:seq, questionGroup:content, group:{title,content,media}, ...media, metadata, options,
            difficulty:['easy','medium','hard'].includes(item.difficulty) ? item.difficulty : 'medium',
            explanation:item.explanation ? str(item.explanation, at) : null };
          const q = exams._normalizeQuestionPayload(raw);
          exams._validateQuestion(q);
          questions.push(q);
        }
      }
      check(seq === count, label + ' cần đúng ' + count + ' câu.');
    }
    sets.push({title, questions});
  }
  return {sets, assets,formatCode};
}
module.exports = async function importZip(buffer, tenant, user, commit, dir) {
  let bank;
  try { bank = await parse(buffer); }
  catch (e) { if (e.importError) throw e; check(false, 'ZIP hoặc bank.json không hợp lệ.'); }
  const {sets, assets,formatCode} = bank;
  const summary = sets.map(s=>({title:s.title, items:s.questions.map(q=>({part:q.part,text:formatCode === "TOEIC_LR" && ["Part 1","Part 2"].includes(q.part) ? q.questionText + " · " + q.options.map(o=>o.optionLabel+". "+o.optionText).join(" / ") : q.questionText}))}));
  const client = await pool.connect();
  const written = [];
  try {
    await client.query('BEGIN');
    if (commit) await client.query('SELECT pg_advisory_xact_lock(67142,$1::int)',[tenant]);
    const keys = sets.flatMap(s=>s.questions.map(q=>q.groupKey));
    const found = await client.query(`SELECT 1 FROM exam_sets WHERE tenant_id=$1 AND title=ANY($2::text[])
      UNION ALL SELECT 1 FROM exam_questions WHERE tenant_id=$1 AND group_key=ANY($3::text[])
      UNION ALL SELECT 1 FROM exam_question_groups WHERE tenant_id=$1 AND group_key=ANY($3::text[]) LIMIT 1`,[tenant,sets.map(s=>s.title),keys]);
    check(!found.rowCount,'Tên hoặc mã đề đã tồn tại. Gói chưa được nhập.',409);
    if (commit) {
      for (const a of assets) {
        const target = path.join(dir,a.filename);
        const handle = await fs.open(target,'wx');
        written.push(target);
        try { await handle.writeFile(a.data); } finally { await handle.close(); }
      }
      for (const s of sets) {
        const questionIds = [];
        for (const q of s.questions) questionIds.push((await exams._insertQuestion(client,tenant,user,q)).id);
        await exams._insertExamSet(client,tenant,user,{title:s.title,formatCode,questionIds,status:'draft'});
      }
    }
    await client.query('COMMIT');
    return {sets:summary, committed:commit,formatCode};
  } catch (err) {
    await client.query('ROLLBACK').catch(()=>{});
    await Promise.allSettled(written.map(f=>fs.unlink(f)));
    throw err;
  } finally { client.release(); }
};
