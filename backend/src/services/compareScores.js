function compareScores(rows, threshold = 0.5) {
  const compared = rows.filter(r => r.ai_score != null && r.teacher_score != null).map((r) => {
    const signedDiff = Number(r.ai_score) - Number(r.teacher_score); // âm = AI chấm thấp hơn giáo viên
    return { aiScore: Number(r.ai_score), teacherScore: Number(r.teacher_score), diff: Math.abs(signedDiff), signedDiff, matched: Math.abs(signedDiff) <= threshold };
  });
  const matchedCount = compared.filter((c) => c.matched).length;
  const matchRate = compared.length ? Math.round((matchedCount / compared.length) * 1000) / 10 : null;
  const avgDiff = compared.length ? Math.round((compared.reduce((s, c) => s + c.diff, 0) / compared.length) * 100) / 100 : null;
  const avgSignedDiff = compared.length ? Math.round((compared.reduce((s, c) => s + c.signedDiff, 0) / compared.length) * 100) / 100 : null;
  const countAiLower = compared.filter((c) => c.signedDiff < -threshold).length;
  const countAiHigher = compared.filter((c) => c.signedDiff > threshold).length;
  return {
    threshold,
    totalCompared: compared.length,
    matchedCount,
    matchRate, // %
    avgDiff,
    avgSignedDiff, // âm = AI có xu hướng chấm thấp hơn giáo viên; dương = chấm cao hơn
    countAiLower,
    countAiHigher,
    meetsTarget: matchRate != null ? matchRate >= 80 : null,
  };
}

module.exports = compareScores;
