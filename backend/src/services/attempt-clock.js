const { EXAM_FORMATS } = require('../config/exam.config');
const defaults = EXAM_FORMATS.VSTEP_4_SKILLS;

function deadline(row, attempt) {
  const minutes = Number(row.duration_minutes || row.exam_set_duration_minutes || 120);
  return Math.min(new Date(attempt.started_at).getTime() + minutes * 60000,
    row.end_time ? new Date(row.end_time).getTime() : Infinity,
    attempt.clock_end_at ? new Date(attempt.clock_end_at).getTime() : Infinity);
}

// Carry elapsed time across boundaries, even if no browser was open.
function clock(row, attempt, available, now, nextSkill) {
  const settings = row.clock_settings || {};
  const skills = defaults.skills.filter(s => available.includes(s));
  const durations = skills.map(s => {
    const key = s.toLowerCase() + 'Seconds';
    const seconds = Number(settings[key]);
    return 1000 * (Number.isFinite(seconds) && seconds > 0 ? seconds : defaults.settings[key]);
  });
  let index = Math.max(0, skills.indexOf(attempt.clock_skill));
  let start = new Date(attempt.clock_started_at || attempt.started_at).getTime();
  const limit = deadline(row, attempt);
  while (index + 1 < skills.length && start + durations[index] <= Math.min(now, limit)) {
    start += durations[index++];
  }
  if (nextSkill != null && skills[index] !== nextSkill) {
    if (!skills.length || settings.oneWayNavigation !== true || skills[index+1] !== nextSkill || now >= limit) {
      throw Object.assign(new Error('Không thể chuyển kỹ năng. Hãy tải lại bài thi.'), { status: 409 });
    }
    index++;
    start = now;
  }
  const end = skills.length && settings.oneWayNavigation === true
    ? Math.min(limit, start + durations.slice(index).reduce((a,b) => a+b, 0)) : limit;
  const skillEnd = skills.length ? Math.min(end, start + durations[index]) : end;
  return { skill: skills[index] || null, start, end, skillEnd };
}
module.exports = { deadline, clock };
