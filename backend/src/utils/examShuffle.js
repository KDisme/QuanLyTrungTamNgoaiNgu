const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

function hashSeed(seedStr) {
  let h = 2166136261;
  const str = String(seedStr || 'default');
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr) {
  let a = hashSeed(seedStr);
  return function rng() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fisherYatesShuffle(items, rng) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shouldSkipOptionShuffle(question) {
  if (!Array.isArray(question?.options) || question.options.length <= 1) return true;
  if (question.question_type === 'audio_choice') return true;
  if (question.skill === 'Listening' && (question.part === 'Part 1' || question.part === 'Part 2')) {
    return true;
  }
  return false;
}

function shuffleQuestionOptions(question, seedStr) {
  if (shouldSkipOptionShuffle(question)) return question;

  const rng = createRng(`${seedStr}-q-${question.id}`);
  const pinnedIds = new Set(
    (question.metadata?.pinnedOptionIds || []).map((id) => Number(id))
  );
  const unpinned = [];
  const pinned = [];

  for (const opt of question.options) {
    if (opt.isPinned || opt.is_pinned || pinnedIds.has(Number(opt.id))) {
      pinned.push(opt);
    } else {
      unpinned.push(opt);
    }
  }

  const shuffled = [...fisherYatesShuffle(unpinned, rng), ...pinned].map((opt, idx) => {
    const label = OPTION_LABELS[idx] || String(idx + 1);
    return {
      ...opt,
      optionLabel: label,
      ...(Object.prototype.hasOwnProperty.call(opt, 'option_label') ? { option_label: label } : {}),
    };
  });

  return { ...question, options: shuffled };
}

function shuffleExamQuestions(questions, seedStr) {
  if (!Array.isArray(questions) || questions.length <= 1) return questions;

  // Preserve (skill, part) section order; shuffle only units within each section.
  // Questions sharing a non-empty group_key stay together in sequence.
  const sectionOrder = [];
  const sections = new Map();

  for (const q of questions) {
    const part = q.set_part || q.part || '';
    const sectionKey = `${q.skill || ''}::${part}`;
    if (!sections.has(sectionKey)) {
      sections.set(sectionKey, []);
      sectionOrder.push(sectionKey);
    }
    sections.get(sectionKey).push(q);
  }

  const result = [];
  for (const sectionKey of sectionOrder) {
    const sectionQuestions = sections.get(sectionKey);
    const unitOrder = [];
    const units = new Map();

    for (const q of sectionQuestions) {
      const unitKey = q.group_key ? `g:${q.group_key}` : `q:${q.id}`;
      if (!units.has(unitKey)) {
        units.set(unitKey, []);
        unitOrder.push(unitKey);
      }
      units.get(unitKey).push(q);
    }

    const rng = createRng(`${seedStr}-sec-${sectionKey}`);
    const shuffledUnitKeys = fisherYatesShuffle(unitOrder, rng);
    for (const unitKey of shuffledUnitKeys) {
      result.push(...units.get(unitKey));
    }
  }

  return result.map((q, idx) => ({
    ...q,
    order_number: idx + 1,
  }));
}

function applyExamShuffle(questions, settings, seedStr) {
  const safeSettings = typeof settings === 'string'
    ? (() => { try { return JSON.parse(settings); } catch { return {}; } })()
    : (settings || {});

  let list = Array.isArray(questions) ? questions : [];
  if (safeSettings.shuffleQuestions === true) {
    list = shuffleExamQuestions(list, seedStr);
  }
  if (safeSettings.shuffleOptions === true) {
    list = list.map((q) => shuffleQuestionOptions(q, seedStr));
  }
  return list;
}

module.exports = {
  hashSeed,
  createRng,
  fisherYatesShuffle,
  shouldSkipOptionShuffle,
  shuffleQuestionOptions,
  shuffleExamQuestions,
  applyExamShuffle,
};
