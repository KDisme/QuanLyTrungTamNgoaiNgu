function invalid(message, provider = false) {
  throw Object.assign(new Error(message), provider
    ? { status: 502, code: 'AI_INVALID_RESPONSE' }
    : { status: 400, code: 'INVALID_REVIEW' });
}

function normalizeCriteria(input, rules, provider = false) {
  if (!Array.isArray(input) || !rules?.length || input.length !== rules.length) {
    invalid('Thiếu hoặc thừa tiêu chí chấm điểm', provider);
  }
  return rules.map(({ code, label, weight }) => {
    const item = input.find(entry => entry?.code === code);
    if (!item || !Number.isFinite(item.score) || item.score < 0 || item.score > 10) {
      invalid('Tiêu chí hoặc điểm không hợp lệ: ' + code, provider);
    }
    return { code, label, weight, score: item.score, feedback: String(item.feedback || '') };
  });
}

function validateReviews(items, questions, rubric) {
  const pending = new Map(questions.map(q => [Number(q.id), q]));
  if (!pending.size || items.length !== pending.size) invalid('Vui lòng chấm đủ các câu tự luận');
  return items.map(item => {
    const id = Number(item?.questionId ?? item?.question_id);
    const q = pending.get(id);
    if (!q || !Number.isFinite(item.score)) invalid('Câu hỏi trùng, sai hoặc chưa nhập điểm');
    pending.delete(id);
    if (!rubric) return item;
    if (item.score < 0 || item.score > 10) invalid('Điểm phải từ 0 đến 10');
    const criteria = normalizeCriteria(item.criteria, rubric[q.skill]?.criteria);
    const weighted = criteria.reduce((sum, c) => sum + c.weight * c.score, 0);
    const calculated = Math.round(weighted * 2) / 2;
    return { ...item, criteria, calculated, score: item.override === true ? item.score : calculated };
  });
}

module.exports = { normalizeCriteria, validateReviews };
