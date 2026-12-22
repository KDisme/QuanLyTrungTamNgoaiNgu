const test = require('node:test');
const assert = require('node:assert/strict');
const {
  applyExamShuffle,
  shuffleQuestionOptions,
  shuffleExamQuestions,
} = require('../src/utils/examShuffle');

test('shuffleQuestionOptions is deterministic per seed and re-labels A/B/C/D', () => {
  const q = {
    id: 101,
    skill: 'Reading',
    part: 'Part 5',
    question_type: 'single_choice',
    options: [
      { id: 501, optionLabel: 'A', optionText: '2', isCorrect: true },
      { id: 502, optionLabel: 'B', optionText: '3', isCorrect: false },
      { id: 503, optionLabel: 'C', optionText: '4', isCorrect: false },
      { id: 504, optionLabel: 'D', optionText: '5', isCorrect: false },
    ],
  };

  const s1a = shuffleQuestionOptions(q, 'student-10-1');
  const s1b = shuffleQuestionOptions(q, 'student-10-1');
  assert.deepEqual(s1a.options, s1b.options);
  assert.deepEqual(s1a.options.map((o) => o.optionLabel), ['A', 'B', 'C', 'D']);

  const correctAfter = s1a.options.find((o) => o.id === 501);
  assert.equal(correctAfter.optionText, '2');
  assert.equal(correctAfter.isCorrect, true);
});

test('shuffleQuestionOptions skips TOEIC Part 1 and Part 2 audio questions', () => {
  const part2 = {
    id: 201,
    skill: 'Listening',
    part: 'Part 2',
    question_type: 'audio_choice',
    options: [
      { id: 1, optionLabel: 'A', optionText: 'A' },
      { id: 2, optionLabel: 'B', optionText: 'B' },
      { id: 3, optionLabel: 'C', optionText: 'C' },
    ],
  };
  const out = shuffleQuestionOptions(part2, 'student-10-1');
  assert.deepEqual(out.options.map((o) => o.id), [1, 2, 3]);
});

test('shuffleQuestionOptions keeps pinned options at the end', () => {
  const q = {
    id: 301,
    skill: 'Reading',
    part: 'Part 5',
    question_type: 'single_choice',
    metadata: { pinnedOptionIds: [4] },
    options: [
      { id: 1, optionLabel: 'A', optionText: 'Opt 1' },
      { id: 2, optionLabel: 'B', optionText: 'Opt 2' },
      { id: 3, optionLabel: 'C', optionText: 'Opt 3' },
      { id: 4, optionLabel: 'D', optionText: 'Tất cả đều đúng' },
    ],
  };
  const out = shuffleQuestionOptions(q, 'seed-xyz');
  assert.equal(out.options[3].id, 4);
  assert.equal(out.options[3].optionLabel, 'D');
});

test('shuffleExamQuestions preserves section order and keeps group_key questions together', () => {
  const questions = [
    { id: 1, skill: 'Listening', part: 'Part 3', group_key: 'g1', order_number: 1 },
    { id: 2, skill: 'Listening', part: 'Part 3', group_key: 'g1', order_number: 2 },
    { id: 3, skill: 'Listening', part: 'Part 3', group_key: 'g2', order_number: 3 },
    { id: 4, skill: 'Listening', part: 'Part 3', group_key: 'g2', order_number: 4 },
    { id: 5, skill: 'Reading', part: 'Part 5', group_key: null, order_number: 5 },
    { id: 6, skill: 'Reading', part: 'Part 5', group_key: null, order_number: 6 },
    { id: 7, skill: 'Reading', part: 'Part 5', group_key: null, order_number: 7 },
  ];

  const out = shuffleExamQuestions(questions, 'student-5-1');
  // Listening Part 3 stays before Reading Part 5
  assert.equal(out[0].part, 'Part 3');
  assert.equal(out[3].part, 'Part 3');
  assert.equal(out[4].part, 'Part 5');
  assert.equal(out[6].part, 'Part 5');
  // Groups g1 and g2 remain contiguous and in internal order
  assert.equal(out[0].group_key, out[1].group_key);
  assert.equal(out[2].group_key, out[3].group_key);
  assert.ok(out[0].id < out[1].id);
  assert.ok(out[2].id < out[3].id);
});

test('applyExamShuffle respects settings flags', () => {
  const qs = [
    {
      id: 10,
      skill: 'Reading',
      part: 'Part 5',
      question_type: 'single_choice',
      options: [
        { id: 1, optionLabel: 'A', optionText: 'One' },
        { id: 2, optionLabel: 'B', optionText: 'Two' },
      ],
    },
  ];
  const untouched = applyExamShuffle(qs, { shuffleQuestions: false, shuffleOptions: false }, 'seed-1');
  assert.deepEqual(untouched, qs);
});
