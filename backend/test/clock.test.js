const test = require('node:test');
const assert = require('node:assert/strict');
const { clock } = require('../src/services/attempt-clock');
const row = { duration_minutes: 172, clock_settings: { oneWayNavigation: true } };
const skills = ['Listening','Reading','Writing','Speaking'];
const initial = { started_at: new Date(0) };
test('resume, cross boundaries offline, and stop at expiry', () => {
  const at = now => clock(row, initial, skills, now);
  assert.equal(at(900000).skillEnd, 2400000);
  assert.equal(at(2400000).skill, 'Reading');
  assert.equal(at(6100000).skill, 'Writing');
  assert.equal(at(11000000).skillEnd, 10320000);
});
test('early transition, retry and stale transition', () => {
  const first = clock(row, initial, skills, 10000, 'Reading');
  const saved = {...initial, clock_skill:first.skill, clock_started_at:new Date(first.start), clock_end_at:new Date(first.end)};
  assert.deepEqual(clock(row,saved,skills,30000,'Reading'),first);
  assert.equal(first.skillEnd,3610000);
  assert.equal(first.end,7930000);
  assert.throws(() => clock(row,saved,skills,30000,'Listening'), {status:409});
  assert.throws(() => clock(row,saved,skills,30000,'Speaking'), {status:409});
});
test('subset, custom duration, exam closing and overall limit', () => {
  const custom = {...row,clock_settings:{...row.clock_settings,writingSeconds:30}};
  assert.equal(clock(custom,initial,['Writing'],5000).skillEnd,30000);
  assert.equal(clock({...row,end_time:new Date(9000)},initial,skills,0).skillEnd,9000);
  assert.equal(clock({...row,duration_minutes:1},initial,skills,0).skillEnd,60000);
  assert.equal(clock(row,initial,[],0).skillEnd,10320000);
});
