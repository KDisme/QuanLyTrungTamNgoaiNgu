function roundToHalf(value) {
  const number = Number(value || 0);
  return Math.round(number * 2) / 2;
}

function average(values = []) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length;
}

function calculateWritingScore(items = []) {
  const task1Values = items.filter((item) => /task.?1/i.test(item.part || '')).map((item) => Number(item.score || 0));
  const task2Values = items.filter((item) => /task.?2/i.test(item.part || '')).map((item) => Number(item.score || 0));
  const task1 = average(task1Values);
  const task2 = average(task2Values);
  if (task1 !== null && task2 !== null) {
    return { score10: roundToHalf(task1 / 3 + task2 * 2 / 3), task1Score: roundToHalf(task1), task2Score: roundToHalf(task2) };
  }
  const fallback = average(items.map((item) => Number(item.score || 0)));
  return fallback === null ? null : { score10: roundToHalf(fallback) };
}

// LƯU Ý (BUG-033): công thức thi thử = trung bình cộng điểm 3 Part rồi làm tròn 0,5.
// Chưa có tài liệu chính thức xác nhận trọng số từng Part, nên đây là quy ước của hệ thống thi thử.
// Nếu có thang chấm chính thức, đổi ở đây và ở frontend/src/pages/exams/reviewPreview.ts (test scoring.test.cjs kiểm tra hai bên khớp nhau).
function calculateSpeakingScore(items = []) {
  const score = average(items.map((item) => Number(item.score || 0)));
  return score === null ? null : { score10: roundToHalf(score) };
}

function calculateVstepOverall(skillScores = {}) {
  const required = ['Listening', 'Reading', 'Writing', 'Speaking'];
  const values = required.map(skill => {
    const raw = skillScores?.[skill]?.score10;
    return typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
  });
  if (values.some(n => !Number.isFinite(n) || n < 0 || n > 10)) return null;
  return roundToHalf(values.reduce((sum, value) => sum + value, 0) / values.length);
}

module.exports = { roundToHalf, calculateWritingScore, calculateSpeakingScore, calculateVstepOverall };
