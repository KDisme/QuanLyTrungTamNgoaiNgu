const roundToHalf = (value: number) => Math.round(Number(value || 0) * 2) / 2;

export function reviewPreview(questions: any[], scores: Record<number, number | undefined>, student: any) {
    const bySkill: Record<string, number[]> = { Writing: [], Speaking: [] };
    questions.forEach((q: any) => {
      if (q.skill === 'Writing' || q.skill === 'Speaking') bySkill[q.skill].push(Number(scores[q.id] || 0));
    });
    const skillScores: Record<string, any> = {};
    const writingTask1 = questions.filter((q: any) => q.skill === 'Writing' && /task.?1/i.test(q.part || '')).map((q: any) => Number(scores[q.id] || 0));
    const writingTask2 = questions.filter((q: any) => q.skill === 'Writing' && /task.?2/i.test(q.part || '')).map((q: any) => Number(scores[q.id] || 0));
    if (writingTask1.length && writingTask2.length) {
      const task1Avg = writingTask1.reduce((a: number, b: number) => a + b, 0) / writingTask1.length;
      const task2Avg = writingTask2.reduce((a: number, b: number) => a + b, 0) / writingTask2.length;
      skillScores.Writing = {
        task1Score: roundToHalf(task1Avg),
        task2Score: roundToHalf(task2Avg),
        score10: roundToHalf(task1Avg / 3 + task2Avg * 2 / 3),
      };
    } else if (bySkill.Writing.length) {
      const avg = bySkill.Writing.reduce((a, b) => a + b, 0) / bySkill.Writing.length;
      skillScores.Writing = { score10: roundToHalf(avg) };
    }
    if (bySkill.Speaking.length) {
      const avg = bySkill.Speaking.reduce((a, b) => a + b, 0) / bySkill.Speaking.length;
      skillScores.Speaking = { score10: roundToHalf(avg) };
    }
    const manualScore = questions.reduce((sum: number, q: any) => sum + Number(scores[q.id] || 0), 0);
    const existingSkills = student?.skill_score_breakdown || {};
    const listeningScore = existingSkills.Listening?.score10;
    const readingScore = existingSkills.Reading?.score10;
    const writingScore = skillScores.Writing?.score10;
    const speakingScore = skillScores.Speaking?.score10;
    const overallScore = questions.every(q => scores[q.id] != null) && [listeningScore, readingScore, writingScore, speakingScore].every((v) => Number.isFinite(v) && v >= 0 && v <= 10)
      ? roundToHalf((Number(listeningScore) + Number(readingScore) + Number(writingScore) + Number(speakingScore)) / 4)
      : null;
    return { skillScores, manualScore, listeningScore, readingScore, overallScore };
}
