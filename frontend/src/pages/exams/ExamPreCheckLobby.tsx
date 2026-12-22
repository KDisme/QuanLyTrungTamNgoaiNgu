import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Mic, Play, Square, Volume2 } from 'lucide-react';

type MicTestState = {
  status: 'idle' | 'recording' | 'ready';
  url?: string;
  durationSeconds?: number;
};

const SKILL_VI: Record<string, string> = {
  Listening: 'NGHE',
  Reading: 'ĐỌC',
  Writing: 'VIẾT',
  Speaking: 'NÓI',
};

const VSTEP_MINUTES: Record<string, number> = {
  Listening: 40,
  Reading: 60,
  Writing: 60,
  Speaking: 12,
};

export default function ExamPreCheckLobby({
  exam,
  studentRow,
  user,
  questions,
  isVstep,
  canSubmit,
  avatarUrl,
  onAvatarChange,
  micTest,
  onStartMicTest,
  onStopMicTest,
  onStartExam,
  onBack,
}: {
  exam: any;
  studentRow: any;
  user: any;
  questions: any[];
  isVstep: boolean;
  canSubmit: boolean;
  avatarUrl: string;
  onAvatarChange: (url: string) => void;
  micTest: MicTestState;
  onStartMicTest: () => void;
  onStopMicTest: () => void;
  onStartExam: () => void;
  onBack: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const micAudioRef = useRef<HTMLAudioElement | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [playingSample, setPlayingSample] = useState(false);
  const [playingMic, setPlayingMic] = useState(false);

  useEffect(() => {
    let active = true;
    const initCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (active) setCameraError(true);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        camStreamRef.current = stream;
        setCameraReady(true);
        setCameraError(false);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (active) {
          setCameraReady(false);
          setCameraError(true);
        }
      }
    };
    initCamera();
    return () => {
      active = false;
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (cameraReady && videoRef.current && camStreamRef.current && !avatarUrl) {
      videoRef.current.srcObject = camStreamRef.current;
    }
  }, [cameraReady, avatarUrl]);

  const handleCapture = () => {
    if (cameraReady && videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        onAvatarChange(canvas.toDataURL('image/jpeg', 0.85));
        return;
      }
    }
    fileInputRef.current?.click();
  };

  const playSampleAudio = () => {
    if (playingSample) return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new Ctx();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      setPlayingSample(true);
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.25);
        gain.gain.setValueAtTime(0.18, now + idx * 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.25 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.25);
        osc.stop(now + idx * 0.25 + 0.24);
      });
      setTimeout(() => {
        setPlayingSample(false);
        ctx.close().catch(() => {});
      }, 900);
    } catch {
      setPlayingSample(false);
    }
  };

  const playRecordedMic = () => {
    if (!micTest.url) return;
    if (!micAudioRef.current) {
      micAudioRef.current = new Audio(micTest.url);
    } else if (micAudioRef.current.src !== micTest.url) {
      micAudioRef.current.src = micTest.url;
    }
    micAudioRef.current.onended = () => setPlayingMic(false);
    setPlayingMic(true);
    micAudioRef.current.play().catch(() => setPlayingMic(false));
  };

  const skillSummaries = useMemo(() => {
    const order = ['Listening', 'Reading', 'Writing', 'Speaking'];
    const map = new Map<string, Set<string>>();
    for (const q of questions) {
      const skill = q.skill || 'Other';
      if (!map.has(skill)) map.set(skill, new Set());
      map.get(skill)!.add(q.part || q.set_part || 'Part 1');
    }
    const keys = Array.from(map.keys()).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return keys.map((skill, idx) => ({
      index: idx + 1,
      skill,
      label: SKILL_VI[skill] || skill.toUpperCase(),
      partsCount: map.get(skill)?.size || 0,
      minutes: isVstep ? VSTEP_MINUTES[skill] : null,
    }));
  }, [questions, isVstep]);

  const attemptCode = String(studentRow?.id || exam?.id || 1).padStart(6, '0');

  return (
    <div style={{ minHeight: '100vh', background: '#fff', padding: '24px 16px 40px', color: '#1e293b' }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        {/* Top instruction */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#475569', fontSize: 14, marginBottom: 24 }}>
          <Camera size={16} />
          <span>Vui lòng kiểm tra micro, tai nghe/loa trước khi bấm nhận đề.</span>
        </div>

        {/* Camera + Profile Card */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 28, flexWrap: 'wrap', marginBottom: 28 }}>
          <div style={{ width: 164, display: 'grid', gap: 10 }}>
            <div style={{
              width: 164,
              height: 192,
              borderRadius: 14,
              background: '#0f172a',
              color: '#94a3b8',
              overflow: 'hidden',
              display: 'grid',
              placeItems: 'center',
              textAlign: 'center',
              padding: avatarUrl || cameraReady ? 0 : 14,
            }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="Ảnh thí sinh" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : cameraReady ? (
                <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              ) : (
                <div style={{ display: 'grid', gap: 8, justifyItems: 'center', fontSize: 12, lineHeight: 1.4 }}>
                  <Camera size={24} />
                  <span>{cameraError ? 'Không thể kết nối máy ảnh hoặc chưa cấp quyền' : 'Đang kết nối máy ảnh...'}</span>
                </div>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="user"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                onAvatarChange(URL.createObjectURL(file));
              }}
            />
            <button
              type="button"
              onClick={handleCapture}
              style={{
                background: '#dc2626',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: '9px 12px',
                fontWeight: 700,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Camera size={14} /> {avatarUrl ? 'CHỤP LẠI' : 'CHỤP HÌNH'}
            </button>
          </div>

          <div style={{
            flex: '1 1 360px',
            maxWidth: 480,
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: '20px 24px',
            background: '#f8fafc',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '16px 24px',
          }}>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Họ tên:</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{studentRow?.full_name || user?.fullName || 'Học viên'}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Tài khoản:</div>
              <div style={{ fontWeight: 700, fontSize: 15, wordBreak: 'break-word' }}>{studentRow?.email || user?.email || '—'}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Kỳ thi:</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{exam?.title || exam?.exam_set_title || 'Thi thử'}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>Mã lượt thi:</div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{attemptCode}</div>
            </div>
          </div>
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', marginBottom: 28 }} />

        {/* 3-Column Bottom Section */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 28, alignItems: 'start' }}>
          {/* Column 1: Structure */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#1d4ed8', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>1</span>
              <span style={{ fontWeight: 700, fontSize: 14, letterSpacing: 0.3 }}>CẤU TRÚC BÀI THI</span>
            </div>
            <div style={{ paddingLeft: 34, display: 'grid', gap: 10, fontSize: 14, color: '#475569' }}>
              {skillSummaries.map((s) => (
                <div key={s.skill}>
                  Kỹ năng {s.index}: <b style={{ color: '#334155' }}>{s.label}</b> – {s.partsCount} phần
                  {s.minutes ? ` (${s.minutes} phút)` : ''}
                </div>
              ))}
              {!isVstep && exam?.duration_minutes && (
                <div>Tổng thời gian: <b style={{ color: '#334155' }}>{exam.duration_minutes} phút</b></div>
              )}
            </div>
          </div>

          {/* Column 2: Sound check */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#1d4ed8', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>2</span>
              <span style={{ fontWeight: 700, fontSize: 14, letterSpacing: 0.3 }}>KIỂM TRA ÂM THANH</span>
            </div>
            <div style={{ paddingLeft: 34, display: 'grid', gap: 10, fontSize: 14, color: '#475569' }}>
              <div>- Bước 1: Nghe đoạn audio mẫu bên dưới.</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, border: '1px solid #cbd5e1', borderRadius: 999, padding: '6px 12px', background: '#f8fafc' }}>
                <button
                  type="button"
                  onClick={playSampleAudio}
                  style={{ width: 28, height: 28, borderRadius: '50%', border: 'none', background: '#1d4ed8', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer', flexShrink: 0 }}
                  title="Nghe âm thanh mẫu"
                >
                  <Play size={13} />
                </button>
                <span style={{ fontSize: 12, color: '#334155', fontWeight: 600 }}>
                  {playingSample ? 'Đang phát âm thanh mẫu...' : 'Bấm để kiểm tra loa / tai nghe'}
                </span>
                <Volume2 size={15} color="#1d4ed8" style={{ marginLeft: 'auto' }} />
              </div>
              <div>- Bước 2: Đặt mic sát miệng.</div>
              <div>- Bước 3: Bấm &quot;Thu âm&quot; → sau đó &quot;Nghe lại&quot;.</div>

              <div style={{ height: 42, border: '1px solid #e2e8f0', borderRadius: 8, background: '#f8fafc', display: 'flex', alignItems: 'center', padding: '0 12px' }}>
                <div style={{ width: '100%', height: 3, borderRadius: 999, background: micTest.status === 'recording' ? '#ef4444' : '#3b82f6' }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {micTest.status !== 'recording' ? (
                  <button
                    type="button"
                    onClick={onStartMicTest}
                    style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 12px', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
                  >
                    <Mic size={14} /> Thu âm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onStopMicTest}
                    style={{ background: '#991b1b', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 12px', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
                  >
                    <Square size={14} /> Dừng thu
                  </button>
                )}
                <button
                  type="button"
                  onClick={playRecordedMic}
                  disabled={!micTest.url}
                  style={{
                    background: micTest.url ? '#0ea5e9' : '#e2e8f0',
                    color: micTest.url ? '#fff' : '#94a3b8',
                    border: 'none',
                    borderRadius: 8,
                    padding: '9px 12px',
                    fontWeight: 700,
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    cursor: micTest.url ? 'pointer' : 'not-allowed',
                  }}
                >
                  <Play size={14} /> {playingMic ? 'Đang phát...' : 'Nghe lại'}
                </button>
              </div>
            </div>
          </div>

          {/* Column 3: Notes & Start */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#1d4ed8', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>3</span>
              <span style={{ fontWeight: 700, fontSize: 14, letterSpacing: 0.3 }}>LƯU Ý</span>
            </div>
            <div style={{ paddingLeft: 34, display: 'grid', gap: 10, fontSize: 14, color: '#475569' }}>
              <div>- Khi hết thời gian mỗi kỹ năng, hệ thống tự động chuyển tiếp.</div>
              <div>- Bấm &quot;TIẾP TỤC&quot; để sang part hoặc kỹ năng kế tiếp.</div>

              <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '8px 0' }} />

              {exam?.status !== 'active' && (
                <div className="alert alert-warning" style={{ fontSize: 13 }}>Kỳ thi chưa ở trạng thái đang mở.</div>
              )}

              <button
                type="button"
                onClick={onStartExam}
                disabled={!canSubmit}
                style={{
                  width: '100%',
                  background: canSubmit ? '#15803d' : '#94a3b8',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 8,
                  padding: '11px 16px',
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: canSubmit ? 'pointer' : 'not-allowed',
                }}
              >
                NHẬN ĐỀ
              </button>

              <div style={{ textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                hoặc quay lại{' '}
                <button
                  type="button"
                  onClick={onBack}
                  style={{ background: 'none', border: 'none', padding: 0, color: '#2563eb', cursor: 'pointer', fontSize: 13, textDecoration: 'underline' }}
                >
                  trang danh sách kỳ thi
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
