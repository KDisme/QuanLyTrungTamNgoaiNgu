import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { EmptyState, SecureAudio } from '../../components/common';

type FilterType = 'all' | 'wrong' | 'blank';

function getQuestionStatus(q: any, ans: any): 'correct' | 'wrong' | 'blank' {
  if (!ans || (!ans.selected_option_id && !ans.answer_text)) return 'blank';
  if (ans.is_correct === true) return 'correct';
  if (ans.is_correct === false) return 'wrong';
  const selectedId = Number(ans.selected_option_id || 0);
  const matched = (q.options || []).find((o: any) => Number(o.id) === selectedId);
  if (matched) return (matched.isCorrect || matched.is_correct) ? 'correct' : 'wrong';
  return 'blank';
}

export default function ObjectiveSkillReviewPanel({
  skill,
  questions,
  answersByQuestion,
  score10,
  etsScore,
  isVstep,
}: {
  skill: 'Listening' | 'Reading';
  questions: any[];
  answersByQuestion: Map<number, any>;
  score10?: number | null;
  etsScore?: number | null;
  isVstep: boolean;
}) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);

  const enriched = useMemo(() => {
    return questions.map((q, idx) => {
      const ans = answersByQuestion.get(Number(q.id));
      const status = getQuestionStatus(q, ans);
      return { q, ans, status, globalIndex: idx + 1 };
    });
  }, [questions, answersByQuestion]);

  const counts = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let blank = 0;
    for (const item of enriched) {
      if (item.status === 'correct') correct += 1;
      else if (item.status === 'wrong') wrong += 1;
      else blank += 1;
    }
    return { total: enriched.length, correct, wrong, blank };
  }, [enriched]);

  const partStats = useMemo(() => {
    const map = new Map<string, { part: string; correct: number; total: number; items: typeof enriched }>();
    for (const item of enriched) {
      const partName = item.q.part || item.q.set_part || 'Khác';
      if (!map.has(partName)) map.set(partName, { part: partName, correct: 0, total: 0, items: [] });
      const entry = map.get(partName)!;
      entry.total += 1;
      if (item.status === 'correct') entry.correct += 1;
      entry.items.push(item);
    }
    return Array.from(map.values());
  }, [enriched]);

  const filteredItems = useMemo(() => {
    if (filter === 'wrong') return enriched.filter((i) => i.status === 'wrong');
    if (filter === 'blank') return enriched.filter((i) => i.status === 'blank');
    return enriched;
  }, [enriched, filter]);

  useEffect(() => {
    if (!filteredItems.length) {
      setSelectedQuestionId(null);
      return;
    }
    if (!filteredItems.some((i) => Number(i.q.id) === Number(selectedQuestionId))) {
      setSelectedQuestionId(Number(filteredItems[0].q.id));
    }
  }, [filteredItems, selectedQuestionId]);

  const activeIndex = filteredItems.findIndex((i) => Number(i.q.id) === Number(selectedQuestionId));
  const activeItem = activeIndex >= 0 ? filteredItems[activeIndex] : filteredItems[0] || null;

  if (!questions.length) {
    return <EmptyState message={`Bài thi này không có câu hỏi phần ${skill === 'Listening' ? 'Nghe' : 'Đọc'}`} />;
  }

  const skillLabel = skill === 'Listening' ? 'Phần Nghe' : 'Phần Đọc';
  const audioSrc = activeItem?.q?.audio_url || activeItem?.q?.group_media?.audioUrl || activeItem?.q?.group_media?.partAudioUrl;
  const imageSrc = activeItem?.q?.image_url || activeItem?.q?.group_media?.imageUrl;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.15fr) minmax(320px, 1fr)', gap: 16, alignItems: 'start' }}>
      {/* Left column: summary + part breakdown + question grid */}
      <div style={{ border: '1px solid var(--gray-200)', borderRadius: 12, padding: 14, background: '#fff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>
            {skillLabel}:{' '}
            <span style={{ color: 'var(--primary)' }}>
              {isVstep && score10 != null
                ? `${score10} / 10`
                : etsScore != null
                ? `${etsScore} / 495 (${counts.correct}/${counts.total} câu đúng)`
                : `${counts.correct} / ${counts.total} câu đúng`}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {([
              { key: 'all', label: `Tất cả ${counts.total}` },
              { key: 'wrong', label: `Sai ${counts.wrong}` },
              { key: 'blank', label: `Bỏ trống ${counts.blank}` },
            ] as { key: FilterType; label: string }[]).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setFilter(btn.key)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: filter === btn.key ? '1px solid var(--primary)' : '1px solid var(--gray-200)',
                  background: filter === btn.key ? 'var(--primary)' : 'var(--gray-50)',
                  color: filter === btn.key ? '#fff' : 'var(--gray-700)',
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Per-part progress cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8, marginBottom: 14 }}>
          {partStats.map((ps) => {
            const pct = ps.total ? Math.round((ps.correct / ps.total) * 100) : 0;
            return (
              <div key={ps.part} style={{ border: '1px solid var(--gray-200)', borderRadius: 10, padding: '8px 10px', background: 'var(--gray-50)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6, gap: 6 }}>
                  <b style={{ color: 'var(--gray-800)' }}>{ps.part}</b>
                  <span style={{ color: 'var(--gray-500)' }}>{ps.correct}/{ps.total} đúng</span>
                </div>
                <div style={{ height: 5, borderRadius: 999, background: 'var(--gray-200)', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: 'var(--primary)', borderRadius: 999 }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Question number grid grouped by part */}
        <div style={{ display: 'grid', gap: 12, maxHeight: 340, overflowY: 'auto', paddingRight: 4 }}>
          {partStats.map((ps) => {
            const visibleItems = ps.items.filter((i) => filter === 'all' || i.status === filter);
            if (!visibleItems.length) return null;
            return (
              <div key={ps.part}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-500)', marginBottom: 6 }}>{ps.part}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {visibleItems.map((item) => {
                    const isSelected = Number(activeItem?.q?.id) === Number(item.q.id);
                    const palette =
                      item.status === 'correct'
                        ? { bg: '#dcfce7', color: '#166534', border: '#86efac' }
                        : item.status === 'wrong'
                        ? { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' }
                        : { bg: '#f1f5f9', color: '#64748b', border: '#cbd5e1' };
                    return (
                      <button
                        key={item.q.id}
                        type="button"
                        onClick={() => setSelectedQuestionId(Number(item.q.id))}
                        style={{
                          width: 34,
                          height: 30,
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: palette.bg,
                          color: palette.color,
                          border: isSelected ? '2px solid var(--primary)' : `1px solid ${palette.border}`,
                          boxShadow: isSelected ? '0 0 0 2px rgba(37, 99, 235, 0.18)' : 'none',
                        }}
                      >
                        {item.globalIndex}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {filteredItems.length === 0 && (
            <div style={{ color: 'var(--gray-500)', fontSize: 13, padding: '16px 0', textAlign: 'center' }}>
              Không có câu hỏi nào thuộc bộ lọc này.
            </div>
          )}
        </div>

        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--gray-100)', fontSize: 12, color: 'var(--gray-500)' }}>
          Xanh: đúng ({counts.correct}) · Đỏ: sai ({counts.wrong}) · Xám: bỏ trống ({counts.blank})
        </div>
      </div>

      {/* Right column: selected question detail */}
      <div style={{ border: '1px solid var(--gray-200)', borderRadius: 12, padding: 14, background: '#fff' }}>
        {!activeItem ? (
          <div style={{ color: 'var(--gray-500)', fontSize: 13, textAlign: 'center', padding: 24 }}>
            Chọn một câu hỏi bên trái để xem chi tiết.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-500)' }}>
                Câu {activeItem.globalIndex} · {activeItem.q.part || activeItem.q.set_part}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: activeItem.status === 'correct' ? '#dcfce7' : activeItem.status === 'wrong' ? '#fee2e2' : '#f1f5f9',
                  color: activeItem.status === 'correct' ? '#166534' : activeItem.status === 'wrong' ? '#991b1b' : '#64748b',
                }}
              >
                {activeItem.status === 'correct' ? 'Đúng' : activeItem.status === 'wrong' ? 'Sai' : 'Bỏ trống'}
              </span>
            </div>

            {activeItem.q.question_text && (
              <div style={{ fontWeight: 700, fontSize: 15, whiteSpace: 'pre-wrap' }}>{activeItem.q.question_text}</div>
            )}

            {audioSrc && (
              <div style={{ background: 'var(--gray-50)', padding: 8, borderRadius: 8, border: '1px solid var(--gray-200)' }}>
                <SecureAudio src={audioSrc} style={{ width: '100%' }} />
              </div>
            )}

            {imageSrc && (
              <img src={imageSrc} alt="question" style={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 8 }} />
            )}

            {activeItem.q.group_content && (
              <div style={{ maxHeight: 160, overflowY: 'auto', background: 'var(--gray-50)', border: '1px solid var(--gray-200)', borderRadius: 8, padding: 10, fontSize: 13, whiteSpace: 'pre-wrap', color: 'var(--gray-700)' }}>
                {activeItem.q.group_content}
              </div>
            )}

            <div style={{ display: 'grid', gap: 8 }}>
              {(activeItem.q.options || []).map((opt: any) => {
                const isSelected = Number(activeItem.ans?.selected_option_id || 0) === Number(opt.id);
                const isCorrect = !!(opt.isCorrect || opt.is_correct);
                let bg = '#fff';
                let border = 'var(--gray-200)';
                let color = 'var(--gray-800)';
                let tag = '';

                if (isCorrect && isSelected) {
                  bg = '#dcfce7';
                  border = '#86efac';
                  color = '#166534';
                  tag = ' — Học viên chọn · Đáp án đúng';
                } else if (isCorrect) {
                  bg = '#dcfce7';
                  border = '#86efac';
                  color = '#166534';
                  tag = ' — Đáp án đúng';
                } else if (isSelected) {
                  bg = '#fee2e2';
                  border = '#fca5a5';
                  color = '#991b1b';
                  tag = ' — Học viên chọn';
                }

                return (
                  <div
                    key={opt.id}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 10,
                      border: `1px solid ${border}`,
                      background: bg,
                      color,
                      fontSize: 13,
                      fontWeight: isCorrect || isSelected ? 600 : 400,
                    }}
                  >
                    <b>{opt.optionLabel || opt.option_label}.</b>{' '}
                    {opt.optionText || opt.option_text || ''}
                    {tag && <span style={{ fontWeight: 700 }}>{tag}</span>}
                  </div>
                );
              })}
            </div>

            {activeItem.q.explanation && (
              <div style={{ background: 'var(--gray-50)', border: '1px solid var(--gray-200)', borderRadius: 10, padding: 10, fontSize: 13, whiteSpace: 'pre-wrap' }}>
                <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--gray-500)', marginBottom: 4 }}>Giải thích / Transcript</div>
                {activeItem.q.explanation}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={activeIndex <= 0}
                onClick={() => activeIndex > 0 && setSelectedQuestionId(Number(filteredItems[activeIndex - 1].q.id))}
              >
                <ChevronLeft size={14} /> Câu trước
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={activeIndex < 0 || activeIndex >= filteredItems.length - 1}
                onClick={() => activeIndex < filteredItems.length - 1 && setSelectedQuestionId(Number(filteredItems[activeIndex + 1].q.id))}
              >
                Câu tiếp <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
