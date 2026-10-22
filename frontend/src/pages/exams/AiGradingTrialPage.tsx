import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ReferenceLine,
  BarChart, Bar, Cell, Legend,
} from 'recharts';
import { aiGradingTrialApi } from '../../api';
import AiGradingExperimentPanel from './AiGradingExperimentPanel';

function Badge({ children, variant }: { children: React.ReactNode; variant: 'gray' | 'green' | 'red' | 'orange' | 'blue' }) {
  const colors: Record<string, string> = {
    gray: '#6b7280', green: '#16a34a', red: '#dc2626', orange: '#d97706', blue: '#2563eb',
  };
  return <span style={{ background: `${colors[variant]}20`, color: colors[variant], padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{children}</span>;
}

const STATUS_LABEL: Record<string, { text: string; variant: 'gray' | 'green' | 'red' | 'orange' | 'blue' }> = {
  pending: { text: 'Chờ chấm', variant: 'gray' },
  processing: { text: 'Đang chấm', variant: 'blue' },
  graded: { text: 'Đã chấm', variant: 'green' },
  done: { text: 'Hoàn tất', variant: 'green' },
  failed: { text: 'Lỗi', variant: 'red' },
  skipped_empty: { text: 'Bỏ qua (trống)', variant: 'orange' },
};

export default function AiGradingTrialPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [compare, setCompare] = useState<any | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadBatches = async () => {
    const res = await aiGradingTrialApi.list();
    setBatches(res.data || []);
  };

  useEffect(() => { loadBatches(); }, []);

  const openBatch = async (batchId: number) => {
    setError(''); setCompare(null);
    const res = await aiGradingTrialApi.getOne(batchId);
    setSelectedBatch(res.data);
  };

  const handleUpload = async (file: File) => {
    setError(''); setLoading(true);
    try {
      const res = await aiGradingTrialApi.import(file);
      await loadBatches();
      await openBatch(res.data.id);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Import file thất bại. Kiểm tra đúng định dạng cột: Họ Tên | (các cột bài làm), dòng 2 là Đề bài.');
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRun = async () => {
    if (!selectedBatch) return;
    setError(''); setRunning(true);
    try {
      const res = await aiGradingTrialApi.run(selectedBatch.id);
      setSelectedBatch(res.data);
      await loadBatches();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Chấm AI thất bại. Xem log terminal backend để biết chi tiết.');
    } finally {
      setRunning(false);
    }
  };

  const handleTeacherScore = async (rowId: number, value: string) => {
    const num = value === '' ? null : Number(value);
    await aiGradingTrialApi.setTeacherScore(rowId, num);
    setSelectedBatch((prev: any) => prev ? { ...prev, rows: prev.rows.map((r: any) => r.id === rowId ? { ...r, teacher_score: num } : r) } : prev);
  };

  const handleCompare = async () => {
    if (!selectedBatch) return;
    const res = await aiGradingTrialApi.compare(selectedBatch.id, 0.5);
    setCompare(res.data);
  };

  // Dữ liệu cho biểu đồ: chỉ lấy các bài đã chấm AI xong và đã có điểm giáo viên nhập tay.
  const chartRows = useMemo(() => {
    if (!selectedBatch) return [];
    const threshold = compare?.threshold ?? 0.5;
    return selectedBatch.rows
      .filter((r: any) => r.status === 'graded' && r.teacher_score != null)
      .map((r: any) => {
        const ai = Number(r.ai_score);
        const teacher = Number(r.teacher_score);
        const diff = Math.round((ai - teacher) * 100) / 100; // âm = AI chấm thấp hơn
        return {
          id: r.id,
          name: `${r.student_name} - ${r.task_label}`,
          ai,
          teacher,
          diff,
          matched: Math.abs(diff) <= threshold,
        };
      });
  }, [selectedBatch, compare]);

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700 }}>Thử nghiệm chấm AI hàng loạt</h1>
          <div style={{ color: 'var(--gray-500)' }}>Import Excel đề bài + bài làm, cho AI chấm thử, rồi nhập điểm giáo viên để so sánh độ khớp.</div>
        </div>
        <div>
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }}
            onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])} />
          <button className="btn btn-primary" disabled={loading} onClick={() => fileInputRef.current?.click()}>
            {loading ? 'Đang import...' : '+ Import Excel'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger" style={{ marginTop: 12 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 20, marginTop: 20, alignItems: 'flex-start' }}>
        {/* Danh sách batch đã import */}
        <div style={{ width: 280, flexShrink: 0 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Các lần import</div>
          {batches.length === 0 && <div style={{ color: 'var(--gray-500)', fontSize: 13 }}>Chưa có lần import nào.</div>}
          {batches.map((b) => (
            <div key={b.id} onClick={() => openBatch(b.id)}
              style={{ padding: 10, borderRadius: 10, border: '1px solid var(--gray-200)', marginBottom: 8, cursor: 'pointer', background: selectedBatch?.id === b.id ? 'var(--gray-50)' : 'white' }}>
              <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.source_filename || b.name}</div>
              <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 4 }}>{b.graded_rows}/{b.total_rows} bài • <Badge variant={STATUS_LABEL[b.status]?.variant || 'gray'}>{STATUS_LABEL[b.status]?.text || b.status}</Badge></div>
            </div>
          ))}
        </div>

        {/* Chi tiết batch đang chọn */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {!selectedBatch && <div style={{ color: 'var(--gray-500)' }}>Chọn 1 lần import ở bên trái, hoặc bấm "Import Excel" để bắt đầu.</div>}
          {selectedBatch && (
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
                <Badge variant={STATUS_LABEL[selectedBatch.status]?.variant || 'gray'}>{STATUS_LABEL[selectedBatch.status]?.text || selectedBatch.status}</Badge>
                <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>{selectedBatch.graded_rows}/{selectedBatch.total_rows} bài đã xử lý</span>
                <button className="btn btn-sm btn-primary" disabled={running} onClick={handleRun} style={{ marginLeft: 'auto' }}>
                  {running ? 'AI đang chấm...' : 'Chấm AI toàn bộ'}
                </button>
                <button className="btn btn-sm btn-secondary" onClick={handleCompare}>So sánh với điểm giáo viên</button>
              </div>

              {compare && (
                <div style={{ background: compare.meetsTarget ? '#f0fdf4' : '#fef2f2', border: `1px solid ${compare.meetsTarget ? '#bbf7d0' : '#fecaca'}`, borderRadius: 10, padding: 12, marginBottom: 12 }}>
                  <b>Kết quả so sánh</b> (lệch ≤ {compare.threshold} điểm coi là khớp):{' '}
                  {compare.totalCompared === 0 ? 'Chưa có dòng nào được nhập điểm giáo viên để so sánh.' : (
                    <>
                      <b>{compare.matchRate}%</b> khớp ({compare.matchedCount}/{compare.totalCompared} bài) — lệch trung bình {compare.avgDiff} điểm.{' '}
                      {compare.meetsTarget ? '✅ Đạt mục tiêu ≥80%.' : '⚠️ Chưa đạt mục tiêu 80%.'}
                      {compare.avgSignedDiff != null && Math.abs(compare.avgSignedDiff) >= 0.2 && (
                        <div style={{ marginTop: 6, fontSize: 13 }}>
                          ⚠️ Có dấu hiệu lệch hệ thống: AI đang chấm <b>{compare.avgSignedDiff < 0 ? 'thấp hơn' : 'cao hơn'} giáo viên trung bình {Math.abs(compare.avgSignedDiff)} điểm</b>
                          {' '}({compare.countAiLower} bài AI thấp hơn hẳn, {compare.countAiHigher} bài AI cao hơn hẳn) — nên xem lại prompt/rubric thay vì chỉ tăng ngưỡng lệch.
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {compare && chartRows.length > 0 && (
                <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
                  {/* Biểu đồ 1: Scatter điểm AI vs điểm giáo viên. Càng gần đường chéo, AI chấm càng khớp. */}
                  <div style={{ flex: '1 1 380px', minWidth: 320, border: '1px solid var(--gray-200)', borderRadius: 10, padding: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 14 }}>Điểm AI vs Điểm giáo viên</div>
                    <ResponsiveContainer width="100%" height={260}>
                      <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" dataKey="teacher" name="Điểm giáo viên" domain={[0, 10]} tickCount={6} label={{ value: 'Điểm giáo viên', position: 'insideBottom', offset: -5, fontSize: 12 }} />
                        <YAxis type="number" dataKey="ai" name="Điểm AI" domain={[0, 10]} tickCount={6} label={{ value: 'Điểm AI', angle: -90, position: 'insideLeft', fontSize: 12 }} />
                        <ZAxis range={[70, 70]} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value: any, key: any) => [value, key === 'ai' ? 'Điểm AI' : 'Điểm giáo viên']}
                          labelFormatter={() => ''} content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const p: any = payload[0].payload;
                            return (
                              <div style={{ background: 'white', border: '1px solid var(--gray-200)', borderRadius: 8, padding: 8, fontSize: 12 }}>
                                <div style={{ fontWeight: 600 }}>{p.name}</div>
                                <div>Điểm AI: {p.ai} — Điểm giáo viên: {p.teacher}</div>
                                <div>Lệch: {p.diff > 0 ? '+' : ''}{p.diff} điểm {p.matched ? '✅ khớp' : '⚠️ lệch'}</div>
                              </div>
                            );
                          }} />
                        {/* Đường chéo tham chiếu: nếu AI chấm đúng bằng giáo viên, điểm sẽ nằm trên đường này */}
                        <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 10, y: 10 }]} stroke="var(--gray-400)" strokeDasharray="4 4" ifOverflow="extendDomain" />
                        <Scatter data={chartRows} fill="#2563eb">
                          {chartRows.map((row: any) => (
                            <Cell key={row.id} fill={row.matched ? '#16a34a' : '#dc2626'} />
                          ))}
                        </Scatter>
                      </ScatterChart>
                    </ResponsiveContainer>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 4 }}>
                      <span style={{ color: '#16a34a' }}>● Khớp</span> &nbsp; <span style={{ color: '#dc2626' }}>● Lệch</span> — càng gần đường chấm chấm càng khớp.
                    </div>
                  </div>

                  {/* Biểu đồ 2: Cột lệch điểm từng bài, để thấy rõ chiều lệch (AI cao hơn/thấp hơn) */}
                  <div style={{ flex: '1 1 380px', minWidth: 320, border: '1px solid var(--gray-200)', borderRadius: 10, padding: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 14 }}>Độ lệch điểm AI so với giáo viên (từng bài)</div>
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={chartRows} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" tick={false} label={{ value: 'Từng bài làm', position: 'insideBottom', offset: -5, fontSize: 12 }} />
                        <YAxis label={{ value: 'AI − Giáo viên (điểm)', angle: -90, position: 'insideLeft', fontSize: 12 }} />
                        <Tooltip content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const p: any = payload[0].payload;
                          return (
                            <div style={{ background: 'white', border: '1px solid var(--gray-200)', borderRadius: 8, padding: 8, fontSize: 12 }}>
                              <div style={{ fontWeight: 600 }}>{p.name}</div>
                              <div>AI: {p.ai} — Giáo viên: {p.teacher} — Lệch: {p.diff > 0 ? '+' : ''}{p.diff}</div>
                            </div>
                          );
                        }} />
                        <ReferenceLine y={0} stroke="var(--gray-400)" />
                        <Bar dataKey="diff">
                          {chartRows.map((row: any) => (
                            <Cell key={row.id} fill={row.diff < 0 ? '#f97316' : row.diff > 0 ? '#3b82f6' : '#16a34a'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 4 }}>
                      <span style={{ color: '#f97316' }}>■ AI thấp hơn</span> &nbsp; <span style={{ color: '#3b82f6' }}>■ AI cao hơn</span> &nbsp; <span style={{ color: '#16a34a' }}>■ Khớp/bằng</span>
                    </div>
                  </div>
                </div>
              )}

              <AiGradingExperimentPanel batchId={selectedBatch.id} totalRows={selectedBatch.total_rows} />

              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Học viên</th><th>Task</th><th>Trạng thái</th>
                      <th>Điểm AI</th><th>% đạt</th><th>Điểm giáo viên</th>
                      <th>Cần cải thiện</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedBatch.rows.map((row: any) => (
                      <tr key={row.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{row.student_name}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{row.task_label}</td>
                        <td><Badge variant={STATUS_LABEL[row.status]?.variant || 'gray'}>{STATUS_LABEL[row.status]?.text || row.status}</Badge></td>
                        <td>{row.ai_score ?? '-'}</td>
                        <td>{row.achievement_percent != null ? `${row.achievement_percent}%` : '-'}</td>
                        <td>
                          <input type="number" min={0} max={10} step="0.5" className="form-input" style={{ width: 70 }}
                            defaultValue={row.teacher_score ?? ''}
                            onBlur={(e) => handleTeacherScore(row.id, e.target.value)} />
                        </td>
                        <td style={{ maxWidth: 320, whiteSpace: 'pre-wrap', fontSize: 12 }}>{row.improvement_notes || row.error_message || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}