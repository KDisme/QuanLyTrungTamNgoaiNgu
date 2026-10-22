import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';
import { aiGradingExperimentApi, AiExperimentRequest } from '../../api';

const THRESHOLD = 0.5; // lệch <= 0.5 điểm coi là khớp (giống nút "So sánh với điểm giáo viên")

const STATUS: Record<string, { text: string; color: string }> = {
  running: { text: 'Đang chạy', color: '#2563eb' },
  done: { text: 'Hoàn tất', color: '#16a34a' },
  failed: { text: 'Lỗi', color: '#dc2626' },
  stopped: { text: 'Đã dừng', color: '#d97706' },
};

function Pill({ status }: { status: string }) {
  const s = STATUS[status] || { text: status, color: '#6b7280' };
  return <span style={{ background: `${s.color}20`, color: s.color, padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{s.text}</span>;
}

const fmt = (n: number | null | undefined) => (n == null ? '-' : Number(n).toLocaleString('vi-VN'));
const pct = (n: number | null | undefined) => (n == null ? '-' : `${n}%`);

function shortLabel(e: any) {
  if (e.method === 'zip') return e.options?.codeExecution ? 'ZIP + code' : 'ZIP';
  return `${e.packSize}/request`;
}

function csvCell(value: any) {
  const text = value == null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function AiGradingExperimentPanel({ batchId, totalRows }: { batchId: number; totalRows: number }) {
  const [report, setReport] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<AiExperimentRequest[]>([]);
  const [starting, setStarting] = useState(false);
  const [codeExecution, setCodeExecution] = useState(false);
  const [showAllRows, setShowAllRows] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await aiGradingExperimentApi.report(batchId, THRESHOLD);
      setReport(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không tải được kết quả so sánh.');
    }
  }, [batchId]);

  // Đổi batch -> reset panel
  useEffect(() => { setReport(null); setQueue([]); setError(''); load(); }, [batchId, load]);

  const experiments: any[] = report?.experiments || [];
  const running = experiments.some((e) => e.status === 'running');

  // Polling khi có lần chạy đang diễn ra hoặc còn hàng đợi
  useEffect(() => {
    if (!running && queue.length === 0) return undefined;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [running, queue.length, load]);

  // Hàng đợi: chỉ bắt đầu lần chạy kế tiếp khi lần trước đã xong (server chỉ cho chạy 1 lần tại 1 thời điểm)
  useEffect(() => {
    if (running || starting || queue.length === 0) return;
    const [next, ...rest] = queue;
    setStarting(true);
    aiGradingExperimentApi.start(batchId, next)
      .then(async () => { await load(); setQueue(rest); })
      .catch((err: any) => {
        setError(err?.response?.data?.message || 'Không bắt đầu được lần chạy.');
        setQueue([]);
      })
      .finally(() => setStarting(false));
  }, [queue, running, starting, batchId, load]);

  const presets: { label: string; req: AiExperimentRequest }[] = useMemo(() => {
    const sizes = [1, 5, 15, 45].filter((n) => n < totalRows);
    const list: { label: string; req: AiExperimentRequest }[] = sizes.map((n) => ({
      label: n === 1 ? `Từng bài (${totalRows} request)` : `Gộp ${n} (${Math.ceil(totalRows / n)} request)`,
      req: { method: 'pack', packSize: n },
    }));
    list.push({ label: `Gộp tất cả ${totalRows} bài (1 request)`, req: { method: 'pack', packSize: 'all' } });
    return list;
  }, [totalRows]);

  const enqueue = (reqs: AiExperimentRequest[]) => { setError(''); setQueue((q) => [...q, ...reqs]); };
  const busy = running || starting || queue.length > 0;

  const handleStop = async (id: number) => { await aiGradingExperimentApi.stop(id); setQueue([]); load(); };
  const handleRemove = async (id: number) => {
    if (!window.confirm('Xóa lần thử nghiệm này?')) return;
    try { await aiGradingExperimentApi.remove(id); await load(); } catch (err: any) { setError(err?.response?.data?.message || 'Không xóa được.'); }
  };

  const tokenChart = experiments
    .filter((e) => e.totalTokens > 0)
    .map((e) => ({ name: shortLabel(e), 'Input': e.inputTokens, 'Output': e.outputTokens, 'Thinking': e.thinkingTokens, 'Tool': e.toolTokens }));
  const matchChart = experiments
    .filter((e) => e.matchTeacherPct != null)
    .map((e) => ({ name: shortLabel(e), 'Khớp giáo viên (%)': e.matchTeacherPct, 'Khớp baseline (%)': e.agreeWithBaselinePct }));

  const exportCsv = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push(['Phương án', 'Trạng thái', 'Số request', 'Bài chấm được', 'Bài lỗi', 'Input', 'Output', 'Thinking', 'Tool', 'Total', 'Token/bài', 'Tiết kiệm vs baseline (%)', 'Thời gian (s)', 'Khớp GV (%)', 'Lệch TB', 'Khớp baseline (%)'].map(csvCell).join(','));
    for (const e of experiments) {
      lines.push([e.label, e.status, e.apiCalls, e.gradedRows, e.failedRows, e.inputTokens, e.outputTokens, e.thinkingTokens, e.toolTokens, e.totalTokens, e.tokensPerEssay, e.savingVsBaselinePct, e.durationSec, e.matchTeacherPct, e.avgAbsDiff, e.agreeWithBaselinePct].map(csvCell).join(','));
    }
    lines.push('');
    lines.push(['Học viên', 'Task', 'Điểm giáo viên', ...experiments.map((e) => e.label)].map(csvCell).join(','));
    for (const r of report.rows) {
      lines.push([r.studentName, r.taskLabel, r.teacherScore, ...experiments.map((e) => r.scores[e.id])].map(csvCell).join(','));
    }
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `so-sanh-cham-ai-batch-${batchId}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const rows: any[] = report?.rows || [];
  const visibleRows = showAllRows ? rows : rows.slice(0, 12);
  const scoredExperiments = experiments.filter((e) => e.gradedRows > 0);

  return (
    <div style={{ border: '1px solid var(--gray-200)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>So sánh phương án chấm: token, thời gian, điểm từng bài</div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 2 }}>
            Mỗi lần chạy được lưu lại để so sánh. Chạy nền trên server, bạn có thể đóng trang và quay lại sau. Chạy từng bài và chấm gộp đều tốn lượt gọi Gemini của bạn.
          </div>
        </div>
        {report && experiments.length > 0 && <button className="btn btn-sm btn-secondary" onClick={exportCsv}>Tải CSV</button>}
      </div>

      {error && <div className="alert alert-danger" style={{ marginTop: 12 }}>{error}</div>}

      <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {presets.map((p) => (
          <button key={p.label} className="btn btn-sm btn-secondary" disabled={busy} onClick={() => enqueue([p.req])}>{p.label}</button>
        ))}
        <button className="btn btn-sm btn-secondary" disabled={busy} onClick={() => enqueue([{ method: 'zip', codeExecution }])}>Gộp ZIP (1 request)</button>
        <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={codeExecution} onChange={(e) => setCodeExecution(e.target.checked)} />
          cho Gemini tự giải nén bằng code
        </label>
        <button className="btn btn-sm btn-primary" disabled={busy} style={{ marginLeft: 'auto' }}
          onClick={() => enqueue([...presets.map((p) => p.req), { method: 'zip', codeExecution }])}>
          Chạy cả bộ (lần lượt từng phương án)
        </button>
      </div>
      {busy && (
        <div style={{ marginTop: 8, fontSize: 13, color: 'var(--gray-600)' }}>
          {running ? 'Đang có một lần chạy...' : 'Đang khởi động...'}
          {queue.length > 0 && ` Còn ${queue.length} phương án trong hàng đợi.`}
          {running && (
            <button className="btn btn-sm btn-secondary" style={{ marginLeft: 8 }}
              onClick={() => handleStop(experiments.find((e) => e.status === 'running').id)}>Dừng</button>
          )}
        </div>
      )}

      {experiments.length === 0 && !busy && (
        <div style={{ marginTop: 12, fontSize: 13, color: 'var(--gray-500)' }}>Chưa có lần chạy nào. Bấm một phương án ở trên để bắt đầu.</div>
      )}

      {experiments.length > 0 && (
        <>
          {experiments.some((e) => e.usageLooksUnrecognized) && (
            <div className="alert alert-danger" style={{ marginTop: 12, fontSize: 13 }}>
              Có lần chạy có tổng token nhưng Input/Output bằng 0: tên field usage của Gemini chưa được nhận diện. Hãy xem cột raw_usage trong bảng ai_grading_experiments và sửa danh sách key trong hàm normalizeUsage.
            </div>
          )}

          <div className="table-container" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  <th>Phương án</th><th>Trạng thái</th><th>Request</th><th>Input</th><th>Output</th><th>Thinking</th>
                  <th>Tổng token</th><th title="Tổng token chia số bài chấm thành công (token của lần bị lỗi vẫn được tính)">Token/bài chấm được</th><th>Tiết kiệm</th><th>Thời gian</th>
                  <th>Khớp GV</th><th>Lệch TB</th><th>Khớp baseline</th><th />
                </tr>
              </thead>
              <tbody>
                {experiments.map((e) => (
                  <React.Fragment key={e.id}>
                    <tr>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {e.label}{e.isBaseline && <span style={{ fontSize: 11, color: 'var(--gray-500)', marginLeft: 6 }}>(baseline)</span>}
                      </td>
                      <td>
                        <Pill status={e.status} />
                        {e.status === 'running' && (
                          <div style={{ fontSize: 11, color: 'var(--gray-500)', marginTop: 2 }}>{e.processedRows}/{e.totalRows} bài</div>
                        )}
                      </td>
                      <td>{e.apiCalls}</td>
                      <td>{fmt(e.inputTokens)}</td>
                      <td>{fmt(e.outputTokens)}</td>
                      <td>{fmt(e.thinkingTokens)}</td>
                      <td style={{ fontWeight: 600 }}>{fmt(e.totalTokens)}</td>
                      <td>{fmt(e.tokensPerEssay)}</td>
                      <td style={{ color: e.savingVsBaselinePct > 0 ? '#16a34a' : e.savingVsBaselinePct < 0 ? '#dc2626' : undefined }}>
                        {e.savingVsBaselinePct == null ? '-' : `${e.savingVsBaselinePct > 0 ? '-' : '+'}${Math.abs(e.savingVsBaselinePct)}%`}
                      </td>
                      <td>{e.durationSec == null ? '-' : `${e.durationSec}s`}</td>
                      <td>{pct(e.matchTeacherPct)}</td>
                      <td>{e.avgAbsDiff ?? '-'}</td>
                      <td>{pct(e.agreeWithBaselinePct)}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {e.status !== 'running' && <button className="btn btn-sm btn-secondary" onClick={() => handleRemove(e.id)}>Xóa</button>}
                      </td>
                    </tr>
                    {(e.errorMessage || e.failedRows > 0) && (
                      <tr>
                        <td colSpan={14} style={{ fontSize: 12, color: '#b91c1c', background: '#fef2f2' }}>
                          {e.errorMessage || `${e.failedRows} bài chấm lỗi.`}
                          {e.errorMessage && e.failedRows > 0 && ` (${e.failedRows} bài lỗi)`}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6 }}>
            "Tiết kiệm" so với baseline tính theo token trên mỗi bài chấm thành công (baseline = lần chạy "Từng bài" gần nhất); token của các request bị lỗi vẫn được cộng vào nên gộp quá lớn mà bị cắt output sẽ hiện số âm. "Khớp GV" cần nhập điểm giáo viên ở bảng bên dưới.
          </div>

          {(tokenChart.length > 0 || matchChart.length > 0) && (
            <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
              {tokenChart.length > 0 && (
                <div style={{ flex: '1 1 380px', minWidth: 320 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Token theo phương án</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={tokenChart} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={(v) => Number(v).toLocaleString('vi-VN')} />
                      <Tooltip formatter={(v: any) => Number(v).toLocaleString('vi-VN')} />
                      <Legend />
                      <Bar dataKey="Input" stackId="t" fill="#3b82f6" />
                      <Bar dataKey="Output" stackId="t" fill="#f97316" />
                      <Bar dataKey="Thinking" stackId="t" fill="#a855f7" />
                      <Bar dataKey="Tool" stackId="t" fill="#6b7280" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              {matchChart.length > 0 && (
                <div style={{ flex: '1 1 380px', minWidth: 320 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Độ khớp điểm (lệch ≤ {THRESHOLD})</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={matchChart} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip />
                      <Legend />
                      <ReferenceLine y={80} stroke="#16a34a" strokeDasharray="4 4" label={{ value: 'Mục tiêu 80%', fontSize: 11, fill: '#16a34a' }} />
                      <Bar dataKey="Khớp giáo viên (%)" fill="#16a34a" />
                      <Bar dataKey="Khớp baseline (%)" fill="#0ea5e9" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {scoredExperiments.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Điểm từng bài theo từng phương án</div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Học viên</th><th>Task</th><th>Giáo viên</th>
                      {scoredExperiments.map((e) => <th key={e.id} title={e.label}>{shortLabel(e)} <span style={{ fontWeight: 400, color: 'var(--gray-500)' }}>#{e.id}</span></th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((r) => (
                      <tr key={r.rowId}>
                        <td style={{ whiteSpace: 'nowrap' }}>{r.studentName}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{r.taskLabel}</td>
                        <td>{r.teacherScore ?? '-'}</td>
                        {scoredExperiments.map((e) => {
                          const score = r.scores[e.id];
                          const off = score != null && r.teacherScore != null && Math.abs(score - r.teacherScore) > THRESHOLD;
                          return <td key={e.id} style={{ background: off ? '#fee2e2' : undefined }}>{score ?? '-'}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 12 && (
                <button className="btn btn-sm btn-secondary" style={{ marginTop: 8 }} onClick={() => setShowAllRows((v) => !v)}>
                  {showAllRows ? 'Thu gọn' : `Hiện tất cả ${rows.length} bài`}
                </button>
              )}
              <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6 }}>Ô đỏ = lệch quá {THRESHOLD} điểm so với giáo viên.</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}