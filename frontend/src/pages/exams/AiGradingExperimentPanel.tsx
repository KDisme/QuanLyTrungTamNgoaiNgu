import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine, ErrorBar,
} from 'recharts';
import { aiGradingExperimentApi, AiExperimentRequest } from '../../api';

const THRESHOLD = 0.5; // lệch <= 0.5 điểm coi là khớp (giống nút "So sánh với điểm giáo viên")
const MAX_REPEAT = 10;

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
const signed = (n: number | null | undefined, digits = 2) => (n == null ? '-' : `${n > 0 ? '+' : ''}${Number(n).toFixed(digits)}`);

// "trung bình ± độ lệch chuẩn"; chỉ có 1 lượt thì không có độ lệch chuẩn
function meanSd(stat: any, digits = 1, suffix = '') {
  if (!stat) return '-';
  const m = Number(stat.mean).toFixed(digits);
  return stat.sd == null ? `${m}${suffix}` : `${m} ± ${Number(stat.sd).toFixed(digits)}${suffix}`;
}

function shortLabel(e: any) {
  if (e.method === 'zip') return e.options?.codeExecution ? 'ZIP + code' : 'ZIP';
  return `${e.packSize}/request`;
}

function csvCell(value: any) {
  const text = value == null ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function callsFor(req: AiExperimentRequest, totalRows: number) {
  if (req.method === 'zip') return 1;
  const size = req.packSize === 'all' ? totalRows : Math.min(Number(req.packSize), totalRows);
  return Math.ceil(totalRows / Math.max(1, size));
}

// Kết luận so với "Từng bài": khoảng tin cậy 95% của hiệu trung bình có chứa 0 hay không
function VsBaseline({ g, metric, digits, unit }: { g: any; metric: 'match' | 'qwk'; digits: number; unit: string }) {
  if (g.isBaseline) return <span style={{ color: '#6b7280' }}>mốc so sánh</span>;
  const d = g.vsBaseline?.[metric];
  if (!d) return <span style={{ color: '#6b7280' }} title="Cần ít nhất 2 lượt chạy ở cả hai phương án">cần ≥ 2 lượt</span>;
  const color = d.significant ? (d.diff > 0 ? '#16a34a' : '#dc2626') : '#6b7280';
  const verdict = d.significant ? (d.diff > 0 ? 'cao hơn rõ' : 'thấp hơn rõ') : 'chưa khác biệt rõ';
  return (
    <span style={{ color, whiteSpace: 'nowrap' }} title="Hiệu trung bình so với Từng bài và khoảng tin cậy 95%">
      {signed(d.diff, digits)}{unit} [{Number(d.ciLow).toFixed(digits)}; {Number(d.ciHigh).toFixed(digits)}]
      <div style={{ fontWeight: 600 }}>{verdict}</div>
    </span>
  );
}

export default function AiGradingExperimentPanel({ batchId, totalRows }: { batchId: number; totalRows: number }) {
  const [report, setReport] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [queue, setQueue] = useState<AiExperimentRequest[]>([]);
  const [starting, setStarting] = useState(false);
  const [codeExecution, setCodeExecution] = useState(false);
  const [repeat, setRepeat] = useState(1);
  const [showAllRows, setShowAllRows] = useState(false);
  const [showRuns, setShowRuns] = useState(true);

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
  const groups: any[] = report?.groups || [];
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

  const repeatCount = Math.min(MAX_REPEAT, Math.max(1, Math.floor(Number(repeat) || 1)));
  const setCalls = presets.reduce((sum, p) => sum + callsFor(p.req, totalRows), 0);

  // Ước tính thời gian "chạy cả bộ" dựa trên thời gian trung bình các lượt đã chạy (nếu có đủ dữ liệu)
  const estimatedMinutes = useMemo(() => {
    let seconds = 0;
    for (const p of presets) {
      if (p.req.method !== 'pack') continue;
      const size = p.req.packSize === 'all' ? totalRows : Math.min(Number(p.req.packSize), totalRows);
      const g = groups.find((x) => x.method === 'pack' && x.packSize === size);
      if (!g?.seconds) return null;
      seconds += g.seconds.mean;
    }
    return Math.round((seconds * repeatCount) / 60);
  }, [presets, groups, totalRows, repeatCount]);

  const enqueue = (reqs: AiExperimentRequest[]) => { setError(''); setQueue((q) => [...q, ...reqs]); };
  // Chạy cả bộ: xen kẽ các phương án trong mỗi vòng (vòng 1: tất cả phương án, vòng 2: ...) để tốc độ dịch vụ
  // thay đổi theo thời gian không dồn vào một phương án.
  const enqueueSet = () => {
    const reqs: AiExperimentRequest[] = [];
    for (let i = 0; i < repeatCount; i += 1) presets.forEach((p) => reqs.push(p.req));
    enqueue(reqs);
  };
  const busy = running || starting || queue.length > 0;

  const handleStop = async (id: number) => { await aiGradingExperimentApi.stop(id); setQueue([]); load(); };
  const handleRemove = async (id: number) => {
    if (!window.confirm('Xóa lần thử nghiệm này?')) return;
    try { await aiGradingExperimentApi.remove(id); await load(); } catch (err: any) { setError(err?.response?.data?.message || 'Không xóa được.'); }
  };

  const groupName = (g: any) => `${shortLabel(g)} (n=${g.runs})`;
  const tokenChart = groups
    .filter((g) => g.totalTokens?.mean > 0)
    .map((g) => ({
      name: groupName(g), 'Input': g.inputTokens?.mean || 0, 'Output': g.outputTokens?.mean || 0,
      'Thinking': g.thinkingTokens?.mean || 0, 'Tool': g.toolTokens?.mean || 0,
    }));
  const matchChart = groups
    .filter((g) => g.match)
    .map((g) => ({ name: groupName(g), 'Khớp giáo viên (%)': g.match.mean, sd: g.match.sd || 0 }));

  // Điểm từng bài: trung bình các lượt của mỗi phương án
  const rows: any[] = report?.rows || [];
  const essayCells = useMemo(() => rows.map((r) => ({
    row: r,
    cells: groups.map((g) => {
      const values: number[] = g.experimentIds.map((id: number) => r.scores[id]).filter((v: any) => v != null);
      if (!values.length) return null;
      const m = values.reduce((s, v) => s + v, 0) / values.length;
      const sd = values.length > 1 ? Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / (values.length - 1)) : null;
      return { mean: m, sd };
    }),
  })), [rows, groups]);
  const visibleRows = showAllRows ? essayCells : essayCells.slice(0, 12);

  const exportCsv = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push('TỔNG HỢP THEO PHƯƠNG ÁN (trung bình, độ lệch chuẩn qua các lượt)');
    lines.push(['Phương án', 'Số lượt', 'Khớp GV TB (%)', 'Khớp GV SD', 'Khớp GV min', 'Khớp GV max', 'QWK TB', 'QWK SD', 'Lệch TB (điểm)', 'Lệch có dấu TB', 'Token/bài TB', 'Tổng token TB', 'Thời gian TB (s)', 'Δ Khớp GV vs từng bài', 'CI95 dưới', 'CI95 trên', 'Khác biệt rõ'].map(csvCell).join(','));
    for (const g of groups) {
      const d = g.vsBaseline?.match;
      lines.push([g.label, g.runs, g.match?.mean, g.match?.sd, g.match?.min, g.match?.max, g.qwk?.mean, g.qwk?.sd, g.mae?.mean, g.signedDiff?.mean, g.tokensPerEssay?.mean, g.totalTokens?.mean, g.seconds?.mean, d?.diff, d?.ciLow, d?.ciHigh, d ? (d.significant ? 'có' : 'chưa') : ''].map(csvCell).join(','));
    }
    lines.push('');
    lines.push('TỪNG LẦN CHẠY');
    lines.push(['ID', 'Phương án', 'Trạng thái', 'Request', 'Bài chấm được', 'Bài lỗi', 'Input', 'Output', 'Thinking', 'Tool', 'Total', 'Token/bài', 'Thời gian (s)', 'Khớp GV (%)', 'QWK', 'Lệch TB', 'Lệch có dấu', 'Khớp baseline (%)'].map(csvCell).join(','));
    for (const e of experiments) {
      lines.push([e.id, e.label, e.status, e.apiCalls, e.gradedRows, e.failedRows, e.inputTokens, e.outputTokens, e.thinkingTokens, e.toolTokens, e.totalTokens, e.tokensPerEssay, e.durationSec, e.matchTeacherPct, e.qwk, e.avgAbsDiff, e.avgSignedDiff, e.agreeWithBaselinePct].map(csvCell).join(','));
    }
    lines.push('');
    lines.push('ĐIỂM TỪNG BÀI (trung bình các lượt của mỗi phương án)');
    lines.push(['Học viên', 'Task', 'Điểm giáo viên', ...groups.map((g) => groupName(g))].map(csvCell).join(','));
    essayCells.forEach(({ row, cells }) => {
      lines.push([row.studentName, row.taskLabel, row.teacherScore, ...cells.map((c) => (c ? Number(c.mean.toFixed(2)) : ''))].map(csvCell).join(','));
    });
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `so-sanh-cham-ai-batch-${batchId}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ border: '1px solid var(--gray-200)', borderRadius: 10, padding: 16, marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>So sánh phương án chấm: token, thời gian, độ chính xác</div>
          <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 2 }}>
            Mỗi lần chạy được lưu lại. Hãy chạy lặp nhiều lần để đo độ dao động của AI rồi so sánh theo trung bình ± độ lệch chuẩn.
            Chạy nền trên server, bạn có thể đóng trang và quay lại sau. Mọi lần chạy đều tốn lượt gọi Gemini của bạn.
          </div>
        </div>
        {report && experiments.length > 0 && <button className="btn btn-sm btn-secondary" onClick={exportCsv}>Tải CSV</button>}
      </div>

      {error && <div className="alert alert-danger" style={{ marginTop: 12 }}>{error}</div>}

      <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
          Số lần lặp
          <input type="number" min={1} max={MAX_REPEAT} value={repeat} disabled={busy}
            onChange={(e) => setRepeat(Number(e.target.value))}
            style={{ width: 64, padding: '4px 6px', border: '1px solid var(--gray-300)', borderRadius: 6 }} />
        </label>
        {presets.map((p) => (
          <button key={p.label} className="btn btn-sm btn-secondary" disabled={busy}
            onClick={() => enqueue(Array.from({ length: repeatCount }, () => p.req))}>
            {p.label}{repeatCount > 1 ? ` × ${repeatCount}` : ''}
          </button>
        ))}
        <button className="btn btn-sm btn-secondary" disabled={busy} onClick={() => enqueue([{ method: 'zip', codeExecution }])}>Gộp ZIP (1 request)</button>
        <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={codeExecution} onChange={(e) => setCodeExecution(e.target.checked)} />
          cho Gemini tự giải nén bằng code
        </label>
        <button className="btn btn-sm btn-primary" disabled={busy} style={{ marginLeft: 'auto' }} onClick={enqueueSet}>
          Chạy cả bộ × {repeatCount} lần
        </button>
      </div>
      <div style={{ marginTop: 6, fontSize: 12, color: 'var(--gray-500)' }}>
        "Chạy cả bộ" gồm {presets.length} phương án (không gồm ZIP), xen kẽ trong mỗi vòng: khoảng {fmt(setCalls * repeatCount)} request Gemini
        {estimatedMinutes != null && `, ước tính khoảng ${estimatedMinutes} phút theo các lượt đã chạy`}.
        Để so sánh có ý nghĩa nên lặp từ 5 lần trở lên.
      </div>
      {busy && (
        <div style={{ marginTop: 8, fontSize: 13, color: 'var(--gray-600)' }}>
          {running ? 'Đang có một lần chạy...' : 'Đang khởi động...'}
          {queue.length > 0 && ` Còn ${queue.length} lượt trong hàng đợi.`}
          {running && (
            <button className="btn btn-sm btn-secondary" style={{ marginLeft: 8 }}
              onClick={() => handleStop(experiments.find((e) => e.status === 'running').id)}>Dừng và xóa hàng đợi</button>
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

          {groups.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Tổng hợp theo phương án (trung bình ± độ lệch chuẩn qua các lượt chạy)</div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Phương án</th><th>Số lượt</th><th>Khớp GV (%)</th><th>Thấp – cao nhất</th>
                      <th title="Quadratic weighted kappa: 1 = trùng khớp hoàn toàn, 0 = như đoán ngẫu nhiên">QWK</th>
                      <th>Lệch TB (điểm)</th><th title="Dương = AI chấm cao hơn giáo viên, âm = thấp hơn">Lệch có dấu</th>
                      <th>Token/bài</th><th>Thời gian (s)</th><th>Khớp GV so với Từng bài</th><th>QWK so với Từng bài</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((g) => (
                      <tr key={g.key}>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {g.label}{g.isBaseline && <span style={{ fontSize: 11, color: 'var(--gray-500)', marginLeft: 6 }}>(baseline)</span>}
                        </td>
                        <td>{g.runs}{g.excludedRuns > 0 && <span style={{ fontSize: 11, color: '#b91c1c' }}> (+{g.excludedRuns} lỗi)</span>}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{meanSd(g.match, 1)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{g.match ? `${g.match.min} – ${g.match.max}` : '-'}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{meanSd(g.qwk, 3)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{meanSd(g.mae, 2)}</td>
                        <td>{signed(g.signedDiff?.mean)}</td>
                        <td>{fmt(g.tokensPerEssay?.mean)}</td>
                        <td>{g.seconds ? Number(g.seconds.mean).toFixed(1) : '-'}</td>
                        <td><VsBaseline g={g} metric="match" digits={1} unit=" điểm %" /></td>
                        <td><VsBaseline g={g} metric="qwk" digits={3} unit="" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6, lineHeight: 1.5 }}>
                Khoảng trong ngoặc vuông là khoảng tin cậy 95% của hiệu trung bình so với "Từng bài"; nếu khoảng này chứa 0 thì chưa đủ bằng chứng rằng hai phương án khác nhau.
                Khoảng này chỉ phản ánh độ dao động giữa các lượt chạy trên cùng {totalRows} bài, không phản ánh việc bộ bài chỉ có {totalRows} bài, và số lượt càng ít thì khoảng càng rộng.
              </div>
            </div>
          )}

          {(tokenChart.length > 0 || matchChart.length > 0) && (
            <div style={{ display: 'flex', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
              {tokenChart.length > 0 && (
                <div style={{ flex: '1 1 380px', minWidth: 320 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Token trung bình theo phương án</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={tokenChart} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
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
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Độ khớp giáo viên (lệch ≤ {THRESHOLD}), trung bình ± độ lệch chuẩn</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={matchChart} margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip />
                      <Legend />
                      <ReferenceLine y={80} stroke="#16a34a" strokeDasharray="4 4" label={{ value: 'Mục tiêu 80%', fontSize: 11, fill: '#16a34a' }} />
                      <Bar dataKey="Khớp giáo viên (%)" fill="#16a34a">
                        <ErrorBar dataKey="sd" width={6} stroke="#111827" strokeWidth={1.5} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>Chi tiết từng lần chạy ({experiments.length})</div>
            <button className="btn btn-sm btn-secondary" onClick={() => setShowRuns((v) => !v)}>{showRuns ? 'Ẩn' : 'Hiện'}</button>
          </div>
          {showRuns && (
            <div className="table-container" style={{ marginTop: 8 }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th><th>Phương án</th><th>Trạng thái</th><th>Request</th><th>Input</th><th>Output</th><th>Thinking</th>
                    <th>Tổng token</th><th title="Tổng token chia số bài chấm thành công (token của lần bị lỗi vẫn được tính)">Token/bài chấm được</th>
                    <th title="Giảm (−) hay tăng (+) token mỗi bài so với lần Từng bài gần nhất">Tiết kiệm</th><th>Thời gian</th>
                    <th>Khớp GV</th><th>QWK</th><th>Lệch TB</th><th>Khớp baseline</th><th />
                  </tr>
                </thead>
                <tbody>
                  {experiments.map((e) => (
                    <React.Fragment key={e.id}>
                      <tr>
                        <td>{e.id}</td>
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
                        <td>{e.qwk ?? '-'}</td>
                        <td>{e.avgAbsDiff ?? '-'}</td>
                        <td>{pct(e.agreeWithBaselinePct)}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {e.status !== 'running' && <button className="btn btn-sm btn-secondary" onClick={() => handleRemove(e.id)}>Xóa</button>}
                        </td>
                      </tr>
                      {(e.errorMessage || e.failedRows > 0) && (
                        <tr>
                          <td colSpan={16} style={{ fontSize: 12, color: '#b91c1c', background: '#fef2f2' }}>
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
          )}
          <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6 }}>
            "Tiết kiệm" so với lần "Từng bài" gần nhất, tính theo token mỗi bài chấm thành công. "Khớp GV" và QWK cần nhập điểm giáo viên ở bảng bên dưới.
          </div>

          {groups.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Điểm từng bài theo từng phương án (trung bình các lượt)</div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Học viên</th><th>Task</th><th>Giáo viên</th>
                      {groups.map((g) => <th key={g.key} title={g.label}>{groupName(g)}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map(({ row, cells }) => (
                      <tr key={row.rowId}>
                        <td style={{ whiteSpace: 'nowrap' }}>{row.studentName}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{row.taskLabel}</td>
                        <td>{row.teacherScore ?? '-'}</td>
                        {cells.map((c: any, i: number) => {
                          const off = c && row.teacherScore != null && Math.abs(c.mean - row.teacherScore) > THRESHOLD;
                          return (
                            <td key={groups[i].key} style={{ background: off ? '#fee2e2' : undefined }}>
                              {c ? c.mean.toFixed(1) : '-'}
                              {c && c.sd != null && <span style={{ fontSize: 11, color: 'var(--gray-500)' }}> ±{c.sd.toFixed(1)}</span>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {essayCells.length > 12 && (
                <button className="btn btn-sm btn-secondary" style={{ marginTop: 8 }} onClick={() => setShowAllRows((v) => !v)}>
                  {showAllRows ? 'Thu gọn' : `Hiện tất cả ${essayCells.length} bài`}
                </button>
              )}
              <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6 }}>
                Ô đỏ = điểm trung bình lệch quá {THRESHOLD} điểm so với giáo viên. Số nhỏ sau dấu ± là độ lệch chuẩn giữa các lượt của bài đó (bài nào ± lớn là bài AI chấm không ổn định).
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}