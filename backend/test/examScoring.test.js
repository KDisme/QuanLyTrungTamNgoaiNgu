const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TOEIC_LISTENING_SCALE,
  TOEIC_READING_SCALE,
  calculateToeicSkillScore,
  calculateToeicOverall,
} = require('../src/services/examScoring');

test('ETS TOEIC lookup tables have 101 entries (0..100) in 5-point increments from 5 to 495', () => {
  assert.equal(TOEIC_LISTENING_SCALE.length, 101);
  assert.equal(TOEIC_READING_SCALE.length, 101);
  assert.equal(TOEIC_LISTENING_SCALE[0], 5);
  assert.equal(TOEIC_LISTENING_SCALE[100], 495);
  assert.equal(TOEIC_READING_SCALE[0], 5);
  assert.equal(TOEIC_READING_SCALE[100], 495);

  for (let i = 1; i <= 100; i += 1) {
    assert.ok(TOEIC_LISTENING_SCALE[i] >= TOEIC_LISTENING_SCALE[i - 1]);
    assert.ok(TOEIC_READING_SCALE[i] >= TOEIC_READING_SCALE[i - 1]);
    assert.equal(TOEIC_LISTENING_SCALE[i] % 5, 0);
    assert.equal(TOEIC_READING_SCALE[i] % 5, 0);
  }
});

test('calculateToeicSkillScore and calculateToeicOverall compute ETS scaled scores', () => {
  assert.equal(calculateToeicSkillScore('Listening', 0, 100), 5);
  assert.equal(calculateToeicSkillScore('Listening', 100, 100), 495);
  assert.equal(calculateToeicSkillScore('Reading', 0, 100), 5);
  assert.equal(calculateToeicSkillScore('Reading', 100, 100), 495);
  // Proportional scaling when mini-test has fewer than 100 questions
  assert.equal(calculateToeicSkillScore('Listening', 50, 50), 495);

  const total = calculateToeicOverall({
    Listening: { score: calculateToeicSkillScore('Listening', 70, 100) },
    Reading: { score: calculateToeicSkillScore('Reading', 65, 100) },
  });
  assert.equal(total, 330 + 285);
});
