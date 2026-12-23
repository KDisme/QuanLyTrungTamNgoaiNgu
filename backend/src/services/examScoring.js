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

// Standard ETS TOEIC Listening & Reading conversion tables (raw 0..100 -> scaled 5..495)
const TOEIC_LISTENING_SCALE = [
  5, 5, 5, 5, 5, 5, 5, 10, 15, 20,
  25, 30, 35, 40, 45, 50, 55, 60, 65, 70,
  75, 80, 85, 90, 95, 100, 105, 110, 115, 120,
  125, 130, 135, 140, 145, 150, 155, 160, 165, 170,
  175, 180, 185, 190, 195, 200, 205, 210, 215, 220,
  225, 230, 235, 240, 245, 250, 255, 260, 265, 275,
  280, 285, 290, 295, 300, 305, 310, 315, 320, 325,
  330, 335, 340, 345, 355, 360, 365, 370, 375, 385,
  390, 395, 400, 405, 415, 420, 425, 430, 440, 445,
  450, 460, 465, 470, 475, 480, 485, 490, 495, 495,
  495,
];

const TOEIC_READING_SCALE = [
  5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
  10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
  60, 65, 70, 75, 80, 85, 90, 95, 100, 105,
  110, 115, 120, 125, 130, 135, 140, 145, 150, 155,
  160, 165, 170, 175, 180, 185, 190, 195, 200, 205,
  210, 215, 220, 225, 230, 235, 240, 245, 250, 255,
  260, 265, 270, 275, 280, 285, 290, 295, 300, 305,
  310, 315, 320, 325, 330, 335, 340, 345, 350, 355,
  360, 365, 370, 375, 380, 385, 390, 395, 405, 410,
  420, 425, 435, 445, 455, 465, 475, 485, 490, 495,
  495,
];

function calculateToeicSkillScore(skill, correct = 0, total = 100) {
  const safeTotal = Number(total || 0);
  if (safeTotal <= 0) return 0;
  const normalized = Math.max(0, Math.min(100, Math.round((Number(correct || 0) / safeTotal) * 100)));
  if (skill === 'Listening') return TOEIC_LISTENING_SCALE[normalized];
  if (skill === 'Reading') return TOEIC_READING_SCALE[normalized];
  return 0;
}

function calculateToeicOverall(skillScores = {}) {
  const listening = Number(skillScores?.Listening?.score || 0);
  const reading = Number(skillScores?.Reading?.score || 0);
  return listening + reading;
}

module.exports = {
  roundToHalf,
  calculateWritingScore,
  calculateSpeakingScore,
  calculateVstepOverall,
  TOEIC_LISTENING_SCALE,
  TOEIC_READING_SCALE,
  calculateToeicSkillScore,
  calculateToeicOverall,
};
