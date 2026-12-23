import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, Mic, Pause, Play, RotateCcw, Save, Send, Square } from 'lucide-react';
import { mockExamsApi } from '../../api';
import { useAuth } from '../../hooks/useAuth';
import { Badge, EmptyState, Loading, Modal, SecureAudio } from '../../components/common';
import { clearChunks, loadChunks, saveChunk } from '../../utils/recordingBackup';
import ExamPreCheckLobby from './ExamPreCheckLobby';

type PageMode = 'mock' | 'practice';
type RecordingState = {
  status: 'idle' | 'recording' | 'ready' | 'uploading';
  blob?: Blob;
  url?: string;
  durationSeconds?: number;
  error?: string;
};
type AudioState = { currentTime: number; duration: number; ended: boolean; playing: boolean; hasStarted: boolean };
type SpeakingFlowState = { sectionKey: string; phase: 'prep' | 'recording' | 'done'; remaining: number; total: number; autoStarted: boolean };

const SKILL_ORDER = ['Listening', 'Reading', 'Writing', 'Speaking'];
// Thời gian mặc định VSTEP nếu server không cung cấp (fallback)
const VSTEP_DEFAULT_SKILL_SECONDS: Record<string, number> = {
  Listening: 40 * 60,
  Reading: 60 * 60,
  Writing: 60 * 60,
  Speaking: 12 * 60,
};

const isSpeakingQuestion = (q: any) => {
  const type = String(q.question_type || q.questionType || '').toLowerCase();
  return q.skill === 'Speaking' || type.startsWith('speaking_') || type.includes('speaking');
};
const isWritingQuestion = (q: any) => {
  const type = String(q.question_type || q.questionType || '').toLowerCase();
  return q.skill === 'Writing' || type.startsWith('writing_') || type.includes('essay') || type.includes('email');
};
const isListeningQuestion = (q: any) => q.skill === 'Listening';
const isVstepFormat = (exam: any) => String(exam?.format_code || '').toUpperCase().startsWith('VSTEP');
const formatSeconds = (value?: number) => {
  const total = Math.max(0, Math.floor(value || 0));
  const m = Math.floor(total / 60).toString().padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};
const getPartLabel = (part?: string) => String(part || 'Part 1').replace(/^part\s*/i, 'Part ');
const getSectionKey = (q: any) => `${q.skill || 'General'}__${getPartLabel(q.part)}`;
const getMedia = (value: any) => {
  if (!value) return {};
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return {}; }
  }
  return value;
};
const getQuestionAudioUrl = (q: any) => {
  const groupMedia = getMedia(q.group_media || q.groupMedia);
  const media = getMedia(q.media);
  return q.audio_url || q.audioUrl || media.audioUrl || groupMedia.audioUrl || groupMedia.audio || '';
};
const getSectionAudioUrl = (section: any) => (section?.questions || []).map(getQuestionAudioUrl).find(Boolean) || '';
const getAudioKey = (q: any) => `q-${q.id}-${getQuestionAudioUrl(q)}`;
const getSectionAudioKey = (exam: any, section: any) => `section-${exam?.id || 'exam'}-${section?.key || 'part'}-${getSectionAudioUrl(section)}`;
const getSpeakingAudioKey = (exam: any, section: any) => `speaking-${exam?.id || 'exam'}-${section?.key || 'part'}-${getSectionAudioUrl(section)}`;
const getSpeakingPartNo = (section: any) => Number(String(section?.part || '').match(/\d+/)?.[0] || 1);
const getSpeakingTiming = (section: any) => {
  const partNo = getSpeakingPartNo(section);
  const first = section?.questions?.[0] || {};
  const displayConfig = getMedia(first.display_config || first.displayConfig);
  const prep = Number(first.prep_seconds ?? first.prepSeconds ?? displayConfig.prepSeconds ?? (partNo === 1 ? 0 : 60));
  const response = Number(first.response_seconds ?? first.responseSeconds ?? first.section_seconds ?? first.sectionSeconds ?? displayConfig.responseSeconds ?? displayConfig.sectionSeconds ?? (partNo === 3 ? 240 : 180));
  return { prepSeconds: Math.max(0, prep || 0), responseSeconds: Math.max(1, response || (partNo === 3 ? 240 : 180)) };
};
type SpeakingSegment = { key: string; questionId: number; phase: 'prep' | 'recording'; start: number; end: number };
// Lịch Speaking tính theo giây kể từ lúc bắt đầu kỹ năng: Part1 → (chuẩn bị, nói) Part2 → (chuẩn bị, nói) Part3.
// Mọi giai đoạn đều suy ra từ thời gian đã trôi qua do backend cung cấp, nên F5 không làm reset đồng hồ từng Part.
const buildSpeakingTimeline = (allSections: any[]) => {
  const segments: SpeakingSegment[] = [];
  let cursor = 0;
  allSections.filter((s: any) => s.skill === 'Speaking').forEach((section: any) => {
    const timing = getSpeakingTiming(section);
    const questionId = Number(section.questions?.[0]?.id);
    if (timing.prepSeconds > 0) {
      segments.push({ key: section.key, questionId, phase: 'prep', start: cursor, end: cursor + timing.prepSeconds });
      cursor += timing.prepSeconds;
    }
    segments.push({ key: section.key, questionId, phase: 'recording', start: cursor, end: cursor + timing.responseSeconds });
    cursor += timing.responseSeconds;
  });
  return { segments, total: cursor };
};
const getGroupContent = (q: any) => {
  const direct = q.group_content || q.groupContent || q.question_group || q.questionGroup || '';
  if (direct) return direct;
  const passages = getMedia(q.passages || q.group_passages || q.groupPassages);
  if (Array.isArray(passages) && passages.length) {
    const first = passages[0];
    if (typeof first === 'string') return first;
    return first?.content || first?.text || '';
  }
  return '';
};
const isTechnicalGroupContent = (value: any) => {
  const text = String(value || '').trim();
  if (!text) return false;
  return /^(SEED_|VSTEP_|TOEIC_)[A-Z0-9_ -]*$/i.test(text) || /^GROUP[_ -]?\d+$/i.test(text);
};
const getVisibleGroupContent = (q: any) => {
  const content = getGroupContent(q);
  return isTechnicalGroupContent(content) ? '' : content;
};
const getVstepListeningIntro = (section: any) => {
  const first = section?.questions?.[0] || {};
  return getVisibleGroupContent(first) || `You will listen to the recording for this part and answer the questions below. The recording will be played ONCE only. While listening, you may take notes and choose the correct answer.\n\n${section?.part || 'PART'}\nRead the questions carefully before pressing Play.`;
};
const isPrimarySpeakingQuestion = (q: any, allQuestions: any[]) => {
  if (!isSpeakingQuestion(q)) return false;
  const key = `${q.skill || 'Speaking'}__${getPartLabel(q.part)}`;
  const first = allQuestions
    .filter((item: any) => isSpeakingQuestion(item) && `${item.skill || 'Speaking'}__${getPartLabel(item.part)}` === key)
    .sort((a: any, b: any) => Number(a.sequence_no || a.sequenceNo || a.id) - Number(b.sequence_no || b.sequenceNo || b.id))[0];
  return Number(first?.id) === Number(q.id);
};
// #7: For VSTEP, only the primary question per Part carries the shared recording.
// For TOEIC Speaking, each question has its own independent recording.
const isSpeakingQuestionForRecordingGroup = (q: any, allQuestions: any[], isVstepExam: boolean) => {
  if (!isSpeakingQuestion(q)) return false;
  if (isVstepExam) return isPrimarySpeakingQuestion(q, allQuestions); // VSTEP: one recording per Part
  return true; // TOEIC: each speaking question has its own recording
};
const getAnswerableQuestions = (allQuestions: any[], isVstepExam: boolean) =>
  allQuestions.filter((q: any) => !isSpeakingQuestion(q) || isSpeakingQuestionForRecordingGroup(q, allQuestions, isVstepExam));
const getSkillIndex = (skill: string) => SKILL_ORDER.indexOf(skill);
const getAnsweredQuestionIds = (answers: Record<number, any>, recordings: Record<number, RecordingState>) => {
  const ids = new Set<number>();
  Object.values(answers).forEach((a: any) => {
    if (a?.questionId && (a?.selectedOptionId || a?.answerText || a?.recordingUrl || a?.durationSeconds)) ids.add(Number(a.questionId));
  });
  Object.entries(recordings).forEach(([questionId, rec]) => { if (rec?.blob) ids.add(Number(questionId)); });
  return ids;
};

type StrictAudioHandle = {
  readonly paused: boolean;
  readonly currentTime: number;
  readonly duration: number;
  pause: () => void;
  play: () => Promise<void>;
};

function StrictAudioPlayer({ src, audioKey, state, updateState, registerAudio }: {
  src: string;
  audioKey: string;
  state: AudioState;
  updateState: (key: string, patch: Partial<AudioState>) => void;
  registerAudio: (key: string, el: StrictAudioHandle | null) => void;
}) {
  const ctxRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playingRef = useRef(false);
  const endedRef = useRef(!!state.ended);
  const offsetRef = useRef(state.currentTime || 0);
  const startedAtCtxRef = useRef(0);
  const durationRef = useRef(state.duration || 0);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);

  endedRef.current = !!state.ended;

  const getCurrentPosition = useCallback(() => {
    if (!playingRef.current || !ctxRef.current) return offsetRef.current;
    const elapsed = ctxRef.current.currentTime - startedAtCtxRef.current;
    return Math.min(durationRef.current || Infinity, offsetRef.current + Math.max(0, elapsed));
  }, []);

  const stopTick = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
  }, []);

  const pauseInternal = useCallback(() => {
    if (!playingRef.current) return;
    const pos = getCurrentPosition();
    offsetRef.current = pos;
    playingRef.current = false;
    stopTick();
    try {
      if (sourceRef.current) {
        sourceRef.current.onended = null;
        sourceRef.current.stop();
        sourceRef.current.disconnect();
        sourceRef.current = null;
      }
    } catch {}
    updateState(audioKey, { playing: false, currentTime: pos, duration: durationRef.current });
  }, [audioKey, getCurrentPosition, stopTick, updateState]);

  const playRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (useFallback) return;
    const handle: StrictAudioHandle = {
      get paused() { return !playingRef.current; },
      get currentTime() { return getCurrentPosition(); },
      get duration() { return durationRef.current; },
      pause: pauseInternal,
      play: () => playRef.current(),
    };
    registerAudio(audioKey, handle);
    return () => {
      registerAudio(audioKey, null);
    };
  }, [audioKey, getCurrentPosition, pauseInternal, registerAudio, useFallback]);

  useEffect(() => {
    let cancelled = false;
    bufferRef.current = null;
    offsetRef.current = state.currentTime || 0;
    playingRef.current = false;
    stopTick();
    try {
      sourceRef.current?.stop();
      sourceRef.current?.disconnect();
    } catch {}
    sourceRef.current = null;
    setUseFallback(false);

    if (!src) return;

    const loadBuffer = async () => {
      setLoadingAudio(true);
      try {
        const token = localStorage.getItem('token');
        const headers: Record<string, string> = { 'X-Protected-Audio': '1' };
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(src, { headers, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const arrayBuffer = await res.arrayBuffer();
        if (cancelled) return;

        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) throw new Error('AudioContext unsupported');
        const ctx = ctxRef.current || new Ctx();
        ctxRef.current = ctx;
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        if (cancelled) return;

        bufferRef.current = decoded;
        durationRef.current = decoded.duration || 0;
        updateState(audioKey, { duration: decoded.duration || 0 });
      } catch {
        if (!cancelled) setUseFallback(true);
      } finally {
        if (!cancelled) setLoadingAudio(false);
      }
    };

    loadBuffer();

    return () => {
      cancelled = true;
      stopTick();
      try {
        if (sourceRef.current) {
          sourceRef.current.onended = null;
          sourceRef.current.stop();
          sourceRef.current.disconnect();
          sourceRef.current = null;
        }
      } catch {}
    };
  }, [src, audioKey]);

  useEffect(() => {
    return () => {
      stopTick();
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    };
  }, [stopTick]);

  const play = async () => {
    if (useFallback) {
      const el = fallbackAudioRef.current;
      if (!el || state.ended) return;
      try {
        if (state.currentTime > 0 && Math.abs(el.currentTime - state.currentTime) > 0.5) el.currentTime = state.currentTime;
        await el.play();
        updateState(audioKey, { playing: true, hasStarted: true });
      } catch {
        toast.error('Trình duyệt chưa cho phép phát audio. Hãy bấm lại nút phát.');
      }
      return;
    }

    if (playingRef.current || state.ended || loadingAudio) return;
    const ctx = ctxRef.current;
    const buffer = bufferRef.current;
    if (!ctx || !buffer) {
      toast.error('Audio đang tải, vui lòng thử lại sau giây lát.');
      return;
    }

    try {
      if (ctx.state === 'suspended') await ctx.resume();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      const startOffset = Math.min(Math.max(0, offsetRef.current), buffer.duration);
      startedAtCtxRef.current = ctx.currentTime;
      playingRef.current = true;
      sourceRef.current = source;

      source.onended = () => {
        if (!playingRef.current) return;
        playingRef.current = false;
        stopTick();
        offsetRef.current = buffer.duration;
        sourceRef.current = null;
        updateState(audioKey, {
          playing: false,
          ended: true,
          currentTime: buffer.duration,
          duration: buffer.duration,
        });
      };

      source.start(0, startOffset);
      updateState(audioKey, { playing: true, hasStarted: true, duration: buffer.duration });

      stopTick();
      tickRef.current = setInterval(() => {
        if (!playingRef.current) return;
        const pos = getCurrentPosition();
        updateState(audioKey, { currentTime: pos, duration: buffer.duration });
      }, 250);
    } catch {
      playingRef.current = false;
      toast.error('Trình duyệt chưa cho phép phát audio. Hãy bấm lại nút phát.');
    }
  };
  playRef.current = play;

  const progress = state.duration ? Math.min(100, (state.currentTime / state.duration) * 100) : 0;
  const buttonText = loadingAudio
    ? 'Đang tải audio...'
    : state.ended
    ? 'Đã nghe xong'
    : state.playing
    ? 'Đang phát...'
    : state.hasStarted
    ? 'Tiếp tục nghe'
    : 'Phát audio';

  return (
    <div className="exam-strict-audio" onContextMenu={(e) => e.preventDefault()}>
      {useFallback && (
        <audio
          ref={(el) => {
            fallbackAudioRef.current = el;
            registerAudio(audioKey, el);
          }}
          src={src}
          preload="metadata"
          controls={false}
          controlsList="nodownload noplaybackrate"
          onContextMenu={(e) => e.preventDefault()}
          onLoadedMetadata={e => updateState(audioKey, { duration: e.currentTarget.duration || 0 })}
          onTimeUpdate={e => updateState(audioKey, { currentTime: e.currentTarget.currentTime || 0, duration: e.currentTarget.duration || state.duration })}
          onPause={e => updateState(audioKey, { playing: false, currentTime: e.currentTarget.currentTime || 0 })}
          onEnded={e => updateState(audioKey, { playing: false, ended: true, currentTime: e.currentTarget.duration || state.currentTime, duration: e.currentTarget.duration || state.duration })}
        />
      )}
      <button type="button" className="btn btn-primary btn-sm" onClick={play} disabled={loadingAudio || state.playing || state.ended}>
        <Play size={13} /> {buttonText}
      </button>
      <div className="exam-audio-bar" aria-label="audio progress"><span style={{ width: `${progress}%` }} /></div>
      <b>{formatSeconds(state.currentTime)} / {formatSeconds(state.duration)}</b>
      <span className="exam-audio-note">Thi thử: không dừng/tua. Chuyển part sẽ dừng tại giây hiện tại.</span>
    </div>
  );
}

export default function StudentMockExamTakePage({ mode = 'mock' }: { mode?: PageMode }) {
  const { tenantSlug, id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const targetSlug = tenantSlug || (user as any)?.tenant_slug || 'english-ocean';

  const goToMockExamsList = () => {
    navigate(`/${targetSlug}/student/mock-exams`, { replace: true });
  };

  const [exam, setExam] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [recordings, setRecordings] = useState<Record<number, RecordingState>>({});
  const [audioStates, setAudioStates] = useState<Record<string, AudioState>>({});
  const [started, setStarted] = useState(mode === 'practice');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [activeSectionKey, setActiveSectionKey] = useState('');
  const [unlockedSkillIndex, setUnlockedSkillIndex] = useState(0);
  const [skillRemainingSeconds, setSkillRemainingSeconds] = useState<number | null>(null);
  const [micSilent, setMicSilent] = useState(false);
  const [speakingFlow, setSpeakingFlow] = useState<SpeakingFlowState | null>(null);
  const [autoSpeakingAudioKeys, setAutoSpeakingAudioKeys] = useState<Record<string, boolean>>({});
  const [micTest, setMicTest] = useState<RecordingState>({ status: 'idle' });

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordingQuestionRef = useRef<number | null>(null);
  const recordingStartedAtRef = useRef<number>(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const examTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speakingEpochRef = useRef<number | null>(null);
  const speakingTickRef = useRef<() => void>();
  const lastSpeakingKeyRef = useRef('');
  const autoStartedSegRef = useRef('');
  const speakingDoneRef = useRef(false);
  const startingMicRef = useRef(false);
  const recordingSessionRef = useRef(0);
  const recoveredUrlsRef = useRef<Record<number, string[]>>({});
  const levelTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recordingsRef = useRef<Record<number, RecordingState>>({});
  const audioRefs = useRef<Record<string, StrictAudioHandle>>({});
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptId = useRef<number>();
  const draftQueue = useRef(Promise.resolve());
  const audioPending = useRef(new Map<number, Promise<any>>());
  const audioDrafts = useRef(new Map<number, any>());
  const uploaded = useRef(new WeakMap<Blob, string>());
  const lastAutoSaveRef = useRef('');
  const submittedRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await mockExamsApi.getById(Number(id));
        if (mounted) setExam(res.data);
      } catch (err: any) {
        toast.error(err.response?.data?.message || 'Không tải được kỳ thi');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [id]);

  useEffect(() => { recordingsRef.current = recordings; }, [recordings]);
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (examTimerRef.current) clearInterval(examTimerRef.current);
      if (levelTimerRef.current) clearInterval(levelTimerRef.current);
      audioCtxRef.current?.close().catch(() => {});
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      streamRef.current?.getTracks().forEach(track => track.stop());
      Object.values(audioRefs.current).forEach(el => el.pause());
      Object.values(recordingsRef.current).forEach(item => { if (item.url) URL.revokeObjectURL(item.url); });
      if (avatarUrl) URL.revokeObjectURL(avatarUrl);
      if (micTest.url) URL.revokeObjectURL(micTest.url);
    };
  }, []);

  const questions = useMemo(() => exam?.questions || [], [exam]);
  const studentRow = useMemo(() => exam?.students?.[0], [exam]);
  const isVstep = isVstepFormat(exam);
  // #12: Read oneWayNavigation from exam settings instead of hard-coding VSTEP
  const examSettings = useMemo(() => {
    const raw = exam?.exam_set_settings || exam?.settings || {};
    if (typeof raw === 'string') { try { return JSON.parse(raw); } catch { return {}; } }
    return raw || {};
  }, [exam]);
  const isOneWay = examSettings.oneWayNavigation === true;
  const answerableQuestions = useMemo(() => getAnswerableQuestions(questions, isVstep), [questions, isVstep]);
  const canSubmit = mode === 'mock' && exam?.status === 'active' && studentRow && !['submitted','graded'].includes(studentRow.status);
  const isPractice = mode === 'practice';

  useEffect(() => {
    if (!studentRow?.answers?.length) return;
    const restored: Record<number, any> = {};
    const restoredRecordings: Record<number, RecordingState> = {};
    studentRow.answers.forEach((a: any) => {
      const recUrl = a.recording_url || a.recordingUrl || '';
      const qId = Number(a.question_id || a.questionId);
      restored[qId] = {
        questionId: qId,
        selectedOptionId: a.selected_option_id || a.selectedOptionId || null,
        answerText: a.answer_text || a.answerText || '',
        recordingUrl: recUrl,
        durationSeconds: a.duration_seconds || a.durationSeconds || null,
        wordCount: a.word_count || a.wordCount || null,
        charCount: a.char_count || a.charCount || null,
      };
      if (recUrl) {
        restoredRecordings[qId] = {
          status: 'ready',
          url: recUrl,
          durationSeconds: a.duration_seconds || a.durationSeconds || undefined,
        };
      }
    });
    setAnswers(prev => ({ ...restored, ...prev }));
    if (Object.keys(restoredRecordings).length > 0) {
      setRecordings(prev => ({ ...restoredRecordings, ...prev }));
    }
  }, [studentRow?.latest_attempt_id]);


  const sections = useMemo(() => {
    const map = new Map<string, any>();
    questions.forEach((q: any) => {
      const key = getSectionKey(q);
      if (!map.has(key)) map.set(key, { key, skill: q.skill || 'General', part: getPartLabel(q.part), questions: [] as any[] });
      map.get(key).questions.push(q);
    });
    return Array.from(map.values()).sort((a: any, b: any) => {
      const skillA = getSkillIndex(a.skill);
      const skillB = getSkillIndex(b.skill);
      if (skillA !== skillB) return (skillA < 0 ? 99 : skillA) - (skillB < 0 ? 99 : skillB);
      const partA = Number(String(a.part).match(/\d+/)?.[0] || 0);
      const partB = Number(String(b.part).match(/\d+/)?.[0] || 0);
      return partA - partB;
    });
  }, [questions]);

  useEffect(() => {
    if (!activeSectionKey && sections.length) setActiveSectionKey(sections[0].key);
  }, [sections, activeSectionKey]);

  const activeSection = sections.find((s: any) => s.key === activeSectionKey) || sections[0];
  const activeSkill = activeSection?.skill || '';
  const activeSkillIndex = getSkillIndex(activeSkill);
  const isVstepListeningSection = isVstep && activeSkill === 'Listening';
  const usePartLevelListeningAudio = isVstepListeningSection;
  const activeSectionAudioUrl = usePartLevelListeningAudio ? getSectionAudioUrl(activeSection) : '';
  const activeSectionAudioKey = usePartLevelListeningAudio ? getSectionAudioKey(exam, activeSection) : '';
  const activeSectionAudioState = audioStates[activeSectionAudioKey] || { currentTime: 0, duration: 0, ended: false, playing: false, hasStarted: false };
  const isSpeakingSection = isVstep && activeSkill === 'Speaking';
  const activeSpeakingQuestion = isSpeakingSection ? activeSection?.questions?.[0] : null;
  const activeSpeakingAudioUrl = isSpeakingSection ? getSectionAudioUrl(activeSection) : '';
  const activeSpeakingAudioKey = isSpeakingSection ? getSpeakingAudioKey(exam, activeSection) : '';
  const activeSpeakingTiming = isSpeakingSection ? getSpeakingTiming(activeSection) : { prepSeconds: 0, responseSeconds: 0 };
  const answeredIds = useMemo(() => getAnsweredQuestionIds(answers, recordings), [answers, recordings]);
  // #18: answeredCount uses answerableQuestions as both numerator and denominator for consistency
  const answeredCount = answerableQuestions.filter((q: any) => answeredIds.has(Number(q.id))).length;
  // #19: Không dùng audio Listening thật của bài thi làm "audio mẫu" ở bước kiểm tra âm thanh
  // để tránh học sinh nghe trước nội dung thi. Bước này chỉ cần test micro.
  const sampleAudioUrl = '';

  const getSkillSeconds = (skill: string) => {
    if (isVstep) {
      // Ưu tiên lấy từ exam settings (server), fallback về default nếu không có
      const examSettings = exam?.exam_set_settings || exam?.settings || {};
      const skillKey = `${skill.toLowerCase()}Seconds`;
      if (examSettings[skillKey]) return Number(examSettings[skillKey]);
      // Fallback: tính từ duration_minutes nếu không phải VSTEP chuẩn
      return VSTEP_DEFAULT_SKILL_SECONDS[skill] || Math.max(1, Number(exam?.duration_minutes || 0) * 60);
    }
    return Math.max(1, Number(exam?.duration_minutes || 0) * 60);
  };

  const pauseAllAudio = () => {
    Object.entries(audioRefs.current).forEach(([key, el]) => {
      if (!el.paused) {
        updateAudioState(key, { currentTime: el.currentTime || 0, duration: el.duration || 0, playing: false });
        el.pause();
      }
    });
  };
  const registerAudio = (key: string, el: StrictAudioHandle | null) => {
    if (el) audioRefs.current[key] = el;
    else delete audioRefs.current[key];
  };
  const updateAudioState = (key: string, patch: Partial<AudioState>) => {
    const defaultAudioState: AudioState = { currentTime: 0, duration: 0, ended: false, playing: false, hasStarted: false };
    setAudioStates(prev => ({ ...prev, [key]: { ...defaultAudioState, ...(prev[key] || {}), ...patch } }));
  };

  const getUnansweredInSkill = (skill: string) => answerableQuestions.filter((q: any) => q.skill === skill && !answeredIds.has(Number(q.id))).length;
  const resumeId = mode === 'mock' && canSubmit && studentRow?.latest_attempt_status === 'in_progress'
    ? Number(studentRow.latest_attempt_id) : undefined;
  const [resumeFailed, setResumeFailed] = useState(false);
  const positionKey = (attempt: number) => 'mock-position:' + studentRow.id + ':' + attempt;
  const restoredPosition = useRef<{ top: number; passage: number }>();
  const clockBusy = useRef(false);
  const clockEnd = useRef(0);
  const [expired, setExpired] = useState(false);
  const nextIndex = sections.map((s: any) => getSkillIndex(s.skill)).find((i: number) => i > unlockedSkillIndex);
  const syncClock = async (target?: { skill: string; key: string }) => {
    if (clockBusy.current || submittedRef.current || !studentRow?.id) return;
    clockBusy.current = true;
    try {
      if (target) await saveDraft();
      const { data } = await mockExamsApi.start(studentRow.id, {
        attemptId: attemptId.current, nextSkill: target?.skill,
      });
      if (submittedRef.current) return;
      const section = data.skill ? sections.find((s: any) => s.skill === data.skill) : sections[0];
      if (!section || !Number.isFinite(data.skill_remaining_ms)) throw new Error();
      attemptId.current = Number(data.attempt.id);
      clockEnd.current = Date.now() + data.skill_remaining_ms;
      // Mốc bắt đầu Speaking theo đồng hồ backend: dùng để suy ra Part/giai đoạn hiện tại (BUG-029).
      speakingEpochRef.current = data.skill === 'Speaking' ? Date.now() - Number(data.skill_elapsed_ms || 0) : null;
      setSkillRemainingSeconds(Math.ceil(data.skill_remaining_ms / 1000));
      setExpired(data.expired);
      if (!started || (data.skill && getSkillIndex(data.skill) !== unlockedSkillIndex)) {
        pauseAllAudio();
        setUnlockedSkillIndex(getSkillIndex(section.skill));
        let key = target && target.skill === section.skill ? target.key : section.key;
        if (!started && resumeId) {
          try {
            const saved = JSON.parse(localStorage.getItem(positionKey(resumeId)) || 'null');
            const previous = sections.find((item: any) => item.key === saved?.key);
            if (previous && (!data.skill || previous.skill === section.skill)) {
              key = previous.key;
              restoredPosition.current = saved;
            }
          } catch { /* Storage may be unavailable. Keep the server-selected skill. */ }
        }
        setActiveSectionKey(key);
      }
      setStarted(true);
      if (data.expired && recordingQuestionRef.current) stopRecording();
    } catch (err: any) {
      if (!started && resumeId) setResumeFailed(true);
      toast.error(err.response?.data?.message || 'Chưa đồng bộ được thời gian thi. Kiểm tra kết nối mạng.');
    } finally {
      clockBusy.current = false;
    }
  };

  useEffect(() => {
    if (!resumeId || started || resumeFailed) return;
    attemptId.current = resumeId;
    void syncClock();
  }, [resumeId, started, resumeFailed]);

  React.useLayoutEffect(() => {
    if (!started || !attemptId.current || expired || justSubmitted) return;
    const key = positionKey(attemptId.current);
    const passage = document.querySelector<HTMLElement>('.reading-passage');
    const saved = restoredPosition.current;
    restoredPosition.current = undefined;
    if (passage) passage.scrollTop = saved?.passage || 0;
    window.scrollTo(0, saved?.top || 0);
    const remember = () => {
      if (submittedRef.current) return;
      try {
        localStorage.setItem(key, JSON.stringify({
          key: activeSectionKey, top: window.scrollY, passage: passage?.scrollTop || 0,
        }));
      } catch { /* Storage is optional. */ }
    };
    remember();
    window.addEventListener('scroll', remember, { passive: true });
    passage?.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('pagehide', remember);
    return () => {
      window.removeEventListener('scroll', remember);
      passage?.removeEventListener('scroll', remember);
      window.removeEventListener('pagehide', remember);
    };
  }, [started, activeSectionKey, expired, justSubmitted]);

  const switchSection = (key: string) => {
    let target = sections.find((s: any) => s.key === key);
    if (!target) return;
    if (isOneWay && activeSkill === 'Speaking' && target.skill === 'Speaking' && target.key !== activeSectionKey) {
      toast.error('Phần Speaking tự động chuyển câu khi hết thời gian. Bạn không thể bấm chuyển Part thủ công.');
      return;
    }
    if (isOneWay && target.skill === 'Speaking' && activeSkill !== 'Speaking') {
      target = sections.find((s: any) => s.skill === 'Speaking') || target;
    }
    const targetSkillIndex = getSkillIndex(target.skill);
    if (isPractice || targetSkillIndex === activeSkillIndex) {
      pauseAllAudio();
      setActiveSectionKey(target.key);
      return;
    }
    if (isOneWay) {
      if (targetSkillIndex < unlockedSkillIndex) {
        toast.error('Bạn đã chuyển sang kỹ năng mới nên không thể quay lại kỹ năng trước đó.');
        return;
      }
      if (targetSkillIndex !== nextIndex) {
        toast.error('Bài thi cần làm theo thứ tự tuần tự giữa các kỹ năng.');
        return;
      }
      const missing = getUnansweredInSkill(activeSkill);
      const warning = missing > 0 ? `\n\nBạn còn ${missing} câu trong kỹ năng ${activeSkill} chưa trả lời.` : '';
      const ok = window.confirm(`Bạn có chắc chắn muốn chuyển sang kỹ năng ${target.skill}?${warning}\n\nSau khi chuyển kỹ năng, bạn không thể quay lại kỹ năng trước đó.`);
      if (!ok) return;
      if (isVstep) void syncClock(target);
      else {
        pauseAllAudio();
        setUnlockedSkillIndex(targetSkillIndex);
        setActiveSectionKey(target.key);
      }
      return;
    }
    pauseAllAudio();
    setActiveSectionKey(target.key);
  };

  const startExam = async () => {
    if (mode !== 'mock') return;
    if (!canSubmit) return toast.error('Kỳ thi chưa mở hoặc bạn không thể làm bài');
    await syncClock();
  };

  useEffect(() => {
    if (mode !== 'mock' || !started || expired || justSubmitted) return;
    let retryAt = 0;
    const refresh = () => {
      if (!document.hidden && !clockBusy.current) {
        retryAt = Date.now() + 5000;
        void syncClock();
      }
    };
    examTimerRef.current = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, clockEnd.current - now);
      setSkillRemainingSeconds(Math.ceil(remaining / 1000));
      if (!remaining && now >= retryAt) refresh();
    }, 250);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      if (examTimerRef.current) clearInterval(examTimerRef.current);
    };
  }, [started, mode, unlockedSkillIndex, expired, justSubmitted]);

  const playAutoSpeakingAudio = async (audioKey: string) => {
    const el = audioRefs.current[audioKey];
    if (!el) return;
    try {
      await el.play();
      updateAudioState(audioKey, { playing: true, hasStarted: true });
    } catch {
      toast.error('Trình duyệt chưa cho tự động phát audio. Bạn có thể bấm "Nghe câu hỏi".');
    }
  };

  // Bộ điều khiển Speaking duy nhất: giai đoạn, đồng hồ từng Part, bật/tắt mic và chuyển Part đều tính từ
  // thời gian đã trôi qua của backend, nên F5 hay đổi tab không làm reset thời gian (BUG-029) và
  // không còn 60 giây kiểm tra âm thanh bị tính vào 12 phút thi (BUG-028).
  const speakingTick = () => {
    const epoch = speakingEpochRef.current;
    if (epoch === null || expired || !started || !isSpeakingSection || isPractice) return;
    const timeline = buildSpeakingTimeline(sections);
    if (!timeline.segments.length) return;
    const elapsed = (Date.now() - epoch) / 1000;
    const seg = timeline.segments.find(item => elapsed >= item.start && elapsed < item.end);
    if (!seg) {
      if (elapsed < timeline.total) return;
      if (recordingQuestionRef.current) stopRecording();
      if (!speakingDoneRef.current) {
        speakingDoneRef.current = true;
        pauseAllAudio();
        toast.success('Đã hết thời gian Speaking. Bạn có thể nộp bài.');
      }
      setSpeakingFlow(prev => prev?.phase === 'done' ? prev : { sectionKey: timeline.segments[timeline.segments.length - 1].key, phase: 'done', remaining: 0, total: 0, autoStarted: true });
      return;
    }
    const remaining = Math.max(0, Math.ceil(seg.end - elapsed));
    setSpeakingFlow(prev => prev && prev.sectionKey === seg.key && prev.phase === seg.phase && prev.remaining === remaining
      ? prev : { sectionKey: seg.key, phase: seg.phase, remaining, total: seg.end - seg.start, autoStarted: true });

    if (seg.key !== lastSpeakingKeyRef.current) {
      const previousKey = lastSpeakingKeyRef.current;
      lastSpeakingKeyRef.current = seg.key;
      const section = sections.find((item: any) => item.key === seg.key);
      const sectionStart = timeline.segments.find(item => item.key === seg.key)?.start || 0;
      if (seg.key !== activeSectionKey) { pauseAllAudio(); setActiveSectionKey(seg.key); }
      if (previousKey && section) toast.success(`${section.part}: hệ thống tự chuyển sang Part mới.`);
      // Chỉ tự phát audio khi vừa vào Part, không phát lại khi F5 giữa chừng.
      if (section && elapsed - sectionStart < 3) {
        const audioKey = getSpeakingAudioKey(exam, section);
        setAutoSpeakingAudioKeys(prev => ({ ...prev, [audioKey]: true }));
        setTimeout(() => playAutoSpeakingAudio(audioKey), 400);
      }
    }

    if (recordingQuestionRef.current && (seg.phase !== 'recording' || recordingQuestionRef.current !== seg.questionId)) {
      stopRecording();
      return;
    }
    const segId = `${seg.key}:${seg.phase}`;
    if (seg.phase === 'recording' && !recordingQuestionRef.current && !startingMicRef.current && autoStartedSegRef.current !== segId && seg.questionId) {
      autoStartedSegRef.current = segId;
      void startRecording(seg.questionId);
    }
  };
  speakingTickRef.current = speakingTick;

  useEffect(() => {
    if (!started || expired || !isSpeakingSection || isPractice) return;
    speakingTickRef.current?.();
    const timer = setInterval(() => speakingTickRef.current?.(), 250);
    return () => clearInterval(timer);
  }, [started, expired, isSpeakingSection, isPractice]);

  const setSelectedOption = (questionId: number, selectedOptionId: number) => {
    setAnswers(prev => ({ ...prev, [questionId]: { ...(prev[questionId] || {}), questionId, selectedOptionId } }));
  };
  const setTextAnswer = (questionId: number, answerText: string) => {
    const wordCount = answerText.trim() ? answerText.trim().split(/\s+/).length : 0;
    setAnswers(prev => ({ ...prev, [questionId]: { ...(prev[questionId] || {}), questionId, answerText, wordCount, charCount: answerText.length } }));
  };
  const stopCurrentStream = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  };

  const startMicTest = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Trình duyệt không hỗ trợ ghi âm');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      recordingStartedAtRef.current = Date.now();
      recorder.ondataavailable = event => { if (event.data && event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const durationSeconds = Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (micTest.url) URL.revokeObjectURL(micTest.url);
        setMicTest({ status: 'ready', blob, url: URL.createObjectURL(blob), durationSeconds });
        recorderRef.current = null;
        stopCurrentStream();
      };
      recorder.start();
      setMicTest({ status: 'recording', durationSeconds: 0 });
    } catch (err: any) {
      toast.error('Không thể mở microphone. Vui lòng cấp quyền micro cho trình duyệt.');
      setMicTest({ status: 'idle', error: err?.message || 'Microphone error' });
      stopCurrentStream();
    }
  };
  const stopMicTest = () => { if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop(); };

  const stopLevelMeter = () => {
    if (levelTimerRef.current) clearInterval(levelTimerRef.current);
    levelTimerRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setMicSilent(false);
  };

  const startLevelMeter = (stream: MediaStream) => {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx: AudioContext = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Uint8Array(analyser.fftSize);
      let quiet = 0;
      audioCtxRef.current = ctx;
      levelTimerRef.current = setInterval(() => {
        analyser.getByteTimeDomainData(buffer);
        let peak = 0;
        for (const value of buffer) peak = Math.max(peak, Math.abs(value - 128));
        quiet = peak < 2 ? quiet + 1 : 0;
        setMicSilent(quiet >= 10); // ~5 giây hoàn toàn im lặng: micro có thể bị tắt/chặn
      }, 500);
    } catch { /* Không đo được mức âm thanh thì chỉ bỏ cảnh báo này. */ }
  };

  const startRecording = async (questionId: number) => {
    if ((!canSubmit && !isPractice) || submitting) return;
    if (startingMicRef.current) return;
    if (recordingQuestionRef.current && recordingQuestionRef.current !== questionId) {
      toast.error('Bạn đang ghi âm câu khác. Hãy dừng ghi âm trước.');
      return;
    }
    if (recordingQuestionRef.current === questionId) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast.error('Trình duyệt không hỗ trợ ghi âm. Hãy dùng Chrome/Edge và cho phép microphone.');
      setRecordings(prev => ({ ...prev, [questionId]: { ...(prev[questionId] || {}), status: 'idle', error: 'Trình duyệt không hỗ trợ ghi âm' } }));
      return;
    }
    startingMicRef.current = true;
    // Kết nối lại giữa Part: giữ lại bản ghi đã lưu trước đó để giáo viên vẫn nghe được phần đã nói.
    const previousUrl = answers[questionId]?.recordingUrl;
    if (previousUrl) recoveredUrlsRef.current[questionId] = [...(recoveredUrlsRef.current[questionId] || []), previousUrl];
    try {
      // echoCancellation/noiseSuppression giảm việc audio câu hỏi phát ra loa lọt vào bản ghi của học viên.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      streamRef.current = stream;
      chunksRef.current = [];
      recordingQuestionRef.current = questionId;
      recordingStartedAtRef.current = Date.now();
      const session = Date.now();
      recordingSessionRef.current = session;
      const startedAttempt = attemptId.current || 0;
      let seq = 0;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      recorder.ondataavailable = event => {
        if (!event.data || event.data.size === 0) return;
        chunksRef.current.push(event.data);
        // Lưu dần từng đoạn 2 giây vào IndexedDB để không mất bài khi F5/đóng tab/treo máy (BUG-030).
        if (mode === 'mock' && startedAttempt) void saveChunk(startedAttempt, questionId, session, seq++, event.data, recorder.mimeType || 'audio/webm');
      };
      // Chỉ báo "đang ghi âm" khi MediaRecorder thực sự chạy (BUG-031).
      recorder.onstart = () => {
        toast.success('Bắt đầu ghi âm. Bạn hãy nói rõ ràng vào micro.');
        setRecordings(prev => ({ ...prev, [questionId]: { status: 'recording', durationSeconds: 0 } }));
        recordingTimerRef.current = setInterval(() => {
          const seconds = Math.max(0, Math.round((Date.now() - recordingStartedAtRef.current) / 1000));
          setRecordings(prev => ({ ...prev, [questionId]: { ...(prev[questionId] || { status: 'recording' }), status: 'recording', durationSeconds: seconds } }));
        }, 500);
        startLevelMeter(stream);
      };
      recorder.onerror = () => {
        toast.error('Microphone gặp lỗi khi ghi âm. Hãy bấm "Kết nối lại micro".');
        if (recorder.state !== 'inactive') recorder.stop();
      };
      stream.getAudioTracks().forEach(track => {
        track.onended = () => {
          toast.error('Microphone đã bị ngắt. Hãy cắm lại và bấm "Kết nối lại micro".');
          if (recorder.state !== 'inactive') recorder.stop();
        };
      });
      recorder.onstop = () => {
        const durationSeconds = Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const oldUrl = recordingsRef.current[questionId]?.url;
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        const url = URL.createObjectURL(blob);
        setRecordings(prev => ({ ...prev, [questionId]: { status: 'ready', blob, url, durationSeconds } }));
        setAnswers(prev => ({ ...prev, [questionId]: { ...(prev[questionId] || {}), questionId, durationSeconds, metadata: { ...(prev[questionId]?.metadata || {}), answerType: 'audio', mimeType: blob.type } } }));
        if (mode === 'mock') persistAudio(questionId, blob, durationSeconds)
          .then(() => { if (startedAttempt) void clearChunks(startedAttempt, questionId, session); })
          .catch(() => { toast.error('Chưa lưu được ghi âm. Bản ghi vẫn được giữ tạm, hệ thống sẽ tự thử lại khi có mạng.'); });
        recordingQuestionRef.current = null;
        recorderRef.current = null;
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
        stopLevelMeter();
        stopCurrentStream();
      };
      recorder.start(2000);
    } catch (err: any) {
      stopCurrentStream();
      recordingQuestionRef.current = null;
      toast.error('Không thể mở microphone. Vui lòng cấp quyền ghi âm rồi bấm "Kết nối lại micro".');
      setRecordings(prev => ({ ...prev, [questionId]: { ...(prev[questionId] || {}), status: 'idle', error: err?.message || 'Microphone error' } }));
    } finally {
      startingMicRef.current = false;
    }
  };
  const stopRecording = () => { if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop(); };
  const persistAudio = (questionId: number, blob: Blob, durationSeconds = 0) => {
    const active = audioPending.current.get(questionId);
    if (active) return active;
    const task = (async () => {
      setRecordings(prev => ({ ...prev, [questionId]: { ...prev[questionId], status: 'uploading' } }));
      try {
        if (!blob.size) throw new Error('Bản ghi rỗng, hãy ghi lại');
        let url = uploaded.current.get(blob);
        if (!url) {
          const res = await mockExamsApi.uploadRecording(studentRow.id, blob);
          if (!res.data?.url) throw new Error('Không nhận được đường dẫn bản ghi');
          url = String(res.data.url);
          uploaded.current.set(blob, url);
        }
        const previousRecordingUrls = recoveredUrlsRef.current[questionId]?.filter(item => item !== url);
        const answer = { questionId, attemptId: attemptId.current, recordingUrl: url, durationSeconds, metadata: { answerType: 'audio', mimeType: blob.type, ...(previousRecordingUrls?.length ? { previousRecordingUrls } : {}) } };
        const saved = await mockExamsApi.saveAnswer(studentRow.id, answer);
        if (saved.data?.recording_url !== url) throw new Error('Chưa lưu được bản ghi');
        audioDrafts.current.set(questionId, answer);
        setAnswers(prev => ({ ...prev, [questionId]: answer }));
        setRecordings(prev => ({ ...prev, [questionId]: { ...prev[questionId], status: 'ready', error: undefined } }));
        return answer;
      } catch (err) {
        setRecordings(prev => ({ ...prev, [questionId]: { ...prev[questionId], status: 'ready', error: 'Chưa lưu' } }));
        throw err;
      }
    })().finally(() => audioPending.current.delete(questionId));
    audioPending.current.set(questionId, task);
    return task;
  };

  const retryRecording = (questionId: number) => {
    const rec = recordings[questionId];
    if (rec?.blob) persistAudio(questionId, rec.blob, rec.durationSeconds)
      .catch(() => toast.error('Vẫn chưa lưu được ghi âm.'));
  };

  // Khôi phục các bản ghi dở dang (F5, đóng tab, treo máy) từ IndexedDB khi vào lại bài thi (BUG-030).
  const recoveredAttemptRef = useRef(0);
  useEffect(() => {
    if (mode !== 'mock' || !started || !studentRow?.id || !attemptId.current || recoveredAttemptRef.current === attemptId.current) return;
    const attempt = attemptId.current;
    recoveredAttemptRef.current = attempt;
    const speakingQuestions = questions.filter((q: any) => isSpeakingQuestion(q) && (!isVstep || isPrimarySpeakingQuestion(q, questions)));
    void (async () => {
      for (const q of speakingQuestions) {
        const orphans = (await loadChunks(attempt, q.id)).filter(item => item.session !== recordingSessionRef.current);
        for (const orphan of orphans) {
          if (orphan.blob.size < 2000) { void clearChunks(attempt, q.id, orphan.session); continue; }
          try {
            const res = await mockExamsApi.uploadRecording(studentRow.id, orphan.blob);
            const url = String(res.data?.url || '');
            if (!url) throw new Error();
            recoveredUrlsRef.current[q.id] = [...(recoveredUrlsRef.current[q.id] || []), url];
            await clearChunks(attempt, q.id, orphan.session);
            const hasCurrent = recordingQuestionRef.current === q.id || !!recordingsRef.current[q.id]?.blob;
            if (!hasCurrent) {
              uploaded.current.set(orphan.blob, url);
              const durationSeconds = orphan.chunks * 2;
              setRecordings(prev => ({ ...prev, [q.id]: { status: 'ready', blob: orphan.blob, url: URL.createObjectURL(orphan.blob), durationSeconds } }));
              await persistAudio(q.id, orphan.blob, durationSeconds);
            }
            toast.success(`Đã khôi phục bản ghi ${getPartLabel(q.part)} chưa kịp lưu trước khi bạn thoát.`);
          } catch { /* Giữ nguyên trong IndexedDB, lần vào sau sẽ thử lại. */ }
        }
      }
    })();
  }, [started, studentRow?.id, mode]);

  // Tự thử lưu lại bản ghi bị lỗi khi có mạng trở lại.
  useEffect(() => {
    if (mode !== 'mock' || !studentRow?.id) return;
    const retryAll = () => {
      Object.entries(recordingsRef.current).forEach(([id, rec]) => {
        if (rec.blob && rec.error && !audioPending.current.has(Number(id)) && !submittedRef.current) {
          persistAudio(Number(id), rec.blob, rec.durationSeconds).catch(() => {});
        }
      });
    };
    const timer = setInterval(retryAll, 10000);
    window.addEventListener('online', retryAll);
    return () => { clearInterval(timer); window.removeEventListener('online', retryAll); };
  }, [mode, studentRow?.id]);

  const resetRecording = async (questionId: number) => {
    if (mode === 'mock') {
      try {
        const result = await mockExamsApi.saveAnswer(studentRow.id, { questionId, clearRecording: true, attemptId: attemptId.current });
        if (!result.data || result.data.recording_url != null) throw new Error();
      } catch { toast.error('Chưa xoá được bản ghi. Vui lòng thử lại.'); return; }
    }
    audioDrafts.current.delete(questionId);
    const oldUrl = recordings[questionId]?.url;
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    setRecordings(prev => { const next = { ...prev }; delete next[questionId]; return next; });
    setAnswers(prev => { const next = { ...prev }; delete next[questionId]; return next; });
  };

  const saveDraft = () => {
    const items = Object.values(answers).filter((a: any) => a?.questionId &&
      (a.selectedOptionId || typeof a.answerText === 'string') &&
      !a.recordingUrl && !questions.some((q: any) => Number(q.id) === Number(a.questionId) && isSpeakingQuestion(q)));
    const signature = JSON.stringify(items);
    const task = draftQueue.current.then(async () => {
      if (!items.length || lastAutoSaveRef.current === signature || submittedRef.current) return;
      const result = await mockExamsApi.saveAnswers(studentRow.id, items.map((a: any) => ({ ...a, attemptId: attemptId.current })));
      if (result.data?.saved !== items.length) throw new Error('Chưa lưu đủ đáp án');
      lastAutoSaveRef.current = signature;
    });
    draftQueue.current = task.catch(() => {});
    return task;
  };

  useEffect(() => {
    if (mode !== 'mock' || !started || !studentRow?.id || submitting) return;
    autoSaveTimerRef.current = setTimeout(() => {
      saveDraft().catch(() => toast.error('Tự động lưu đáp án chưa thành công'));
    }, 700);
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current); };
  }, [answers, mode, started, studentRow?.id, submitting]);

  const buildPayload = async () => {
    const payload = Object.values(answers).filter((a: any) => a?.questionId &&
      !questions.some((q: any) => Number(q.id) === Number(a.questionId) && isSpeakingQuestion(q)));
    for (const q of questions) {
      if (!isSpeakingQuestion(q) || (isVstep && !isPrimarySpeakingQuestion(q, questions))) continue;
      const rec = recordings[q.id];
      const saved = audioDrafts.current.get(q.id) || answers[q.id];
      if (rec?.blob && (rec.error || !saved?.recordingUrl || uploaded.current.get(rec.blob) !== saved.recordingUrl)) {
        payload.push(await persistAudio(q.id, rec.blob, rec.durationSeconds));
      } else if (saved?.recordingUrl) payload.push(saved);
    }
    return payload;
  };

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (mode === 'mock' && !submittedRef.current && (recordingQuestionRef.current ||
          audioPending.current.size || Object.values(recordingsRef.current).some(rec => rec.error))) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [mode]);

  const handleExit = async () => {
    if (recordingQuestionRef.current) return toast.error('Hãy dừng ghi âm trước khi thoát.');
    if (submitting || !window.confirm(isPractice ? 'Bạn muốn rời bài luyện?' : 'Bạn muốn rời bài thi? Thời gian vẫn tiếp tục chạy khi bạn thoát.')) return;
    pauseAllAudio();
    if (mode === 'mock' && started && canSubmit) {
      setSubmitting(true);
      try { await saveDraft(); await buildPayload(); }
      catch { toast.error('Chưa lưu đủ bài, vui lòng thử lại trước khi thoát.'); return; }
      finally { setSubmitting(false); }
    }
    goToMockExamsList();
  };

  const executeSubmit = async (auto = false) => {
    if (submitting || submittedRef.current) return;
    if (!studentRow?.id) return toast.error('Không tìm thấy phiếu thi của bạn');
    if (!canSubmit) return toast.error('Kỳ thi chưa mở hoặc bạn không thể nộp bài');
    if (recordingQuestionRef.current) {
      if (!auto) return toast.error('Bạn đang ghi âm. Hãy dừng ghi âm trước khi nộp bài.');
      stopRecording();
    }
    setShowSubmitModal(false);
    pauseAllAudio();
    setSubmitting(true);
    try {
      await draftQueue.current;
      const payload = await buildPayload();
      if (!payload.length && !auto) {
        toast.error('Bạn chưa chọn/nhập/ghi âm câu trả lời nào');
        return;
      }
      await mockExamsApi.submit(studentRow.id, payload.map((a: any) => ({ ...a, attemptId: attemptId.current })));
      submittedRef.current = true;
      try { if (attemptId.current) localStorage.removeItem(positionKey(attemptId.current)); } catch { /* optional */ }
      setJustSubmitted(true);
      toast.success(auto ? 'Đã hết giờ, hệ thống đã tự động nộp bài.' : 'Nộp bài thi thành công!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || err.message || 'Không nộp được bài');
    } finally {
      setSubmitting(false);
    }
  };

  // auto = true: hết giờ thì tự nộp, không hỏi xác nhận và vẫn nộp dù chưa trả lời câu nào.
  const submit = async (auto = false) => {
    if (submitting || submittedRef.current) return;
    if (!studentRow?.id) return toast.error('Không tìm thấy phiếu thi của bạn');
    if (!canSubmit) return toast.error('Kỳ thi chưa mở hoặc bạn không thể nộp bài');
    if (recordingQuestionRef.current) {
      if (!auto) return toast.error('Bạn đang ghi âm. Hãy dừng ghi âm trước khi nộp bài.');
      stopRecording();
    }
    if (!auto) {
      setShowSubmitModal(true);
      return;
    }
    await executeSubmit(true);
  };

  const unansweredBySection = useMemo(() => {
    const answerableSet = new Set(answerableQuestions.map((q: any) => Number(q.id)));
    const groups: {
      sectionKey: string;
      skill: string;
      part: string;
      locked: boolean;
      items: { id: number; globalIndex: number }[];
    }[] = [];

    sections.forEach((sec: any) => {
      const skillIndex = getSkillIndex(sec.skill);
      const locked = mode === 'mock' && isOneWay && skillIndex !== activeSkillIndex;
      const missingItems = (sec.questions || [])
        .filter((q: any) => answerableSet.has(Number(q.id)) && !answeredIds.has(Number(q.id)))
        .map((q: any) => ({
          id: Number(q.id),
          globalIndex: questions.findIndex((item: any) => item.id === q.id) + 1,
        }));
      if (missingItems.length) {
        groups.push({
          sectionKey: sec.key,
          skill: sec.skill,
          part: sec.part,
          locked,
          items: missingItems,
        });
      }
    });
    return groups;
  }, [sections, answerableQuestions, answeredIds, questions, mode, isOneWay, activeSkillIndex]);

  const totalMissingCount = useMemo(
    () => unansweredBySection.reduce((sum, g) => sum + g.items.length, 0),
    [unansweredBySection]
  );

  const jumpToQuestion = (sectionKey: string, questionId: number) => {
    setShowSubmitModal(false);
    if (sectionKey !== activeSectionKey) {
      switchSection(sectionKey);
    }
    setTimeout(() => {
      const el = document.getElementById(`exam-q-${questionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  };


  // Hết giờ → tự động nộp bài. Backend chỉ cho lưu thêm trong 15 giây sau hạn nên phải nộp ngay.
  const submitRef = useRef<(auto?: boolean) => Promise<unknown>>();
  submitRef.current = submit;
  const autoSubmitTriesRef = useRef(0);
  useEffect(() => {
    if (mode !== 'mock' || !expired || !started || justSubmitted || submittedRef.current || !canSubmit) return;
    const expiredAt = Date.now();
    if (recordingQuestionRef.current) stopRecording();
    const timer = setInterval(() => {
      if (submittedRef.current || autoSubmitTriesRef.current >= 6) { clearInterval(timer); return; }
      // Chờ bản ghi cuối dừng và tải lên xong (tối đa 8 giây) rồi mới nộp.
      const waiting = recordingQuestionRef.current || startingMicRef.current || audioPending.current.size > 0;
      if (waiting && Date.now() - expiredAt < 8000) return;
      autoSubmitTriesRef.current++;
      void submitRef.current?.(true);
    }, 500);
    return () => clearInterval(timer);
  }, [mode, expired, started, justSubmitted, canSubmit]);

  const renderSpeakingFlow = () => {
    const q = activeSpeakingQuestion;
    if (!q) return <EmptyState message="Chưa có câu hỏi Speaking" />;
    const partNo = getSpeakingPartNo(activeSection);
    const rec = recordings[q.id] || { status: 'idle' as const };
    const audioState = audioStates[activeSpeakingAudioKey] || { currentTime: 0, duration: 0, ended: false, playing: false, hasStarted: false };
    const phase = speakingFlow?.phase || (activeSpeakingTiming.prepSeconds > 0 ? 'prep' : 'recording');
    const groupContent = getGroupContent(q);
    const questionTexts = activeSection.questions.map((item: any) => item.question_text || item.topic).filter(Boolean);
    const micLive = rec.status === 'recording';
    const micProblem = phase === 'recording' && !micLive && rec.status !== 'uploading';
    const phaseTitle = phase === 'prep' ? 'THỜI GIAN CHUẨN BỊ'
      : phase === 'recording' ? (micLive ? (micSilent ? 'ĐANG GHI ÂM - CHƯA NHẬN ĐƯỢC TIẾNG' : 'BÀI NÓI ĐANG ĐƯỢC THU ÂM TRỰC TIẾP') : 'CHƯA THU ĐƯỢC ÂM THANH')
      : 'ĐÃ HOÀN THÀNH CÂU HỎI';
    const phaseNote = phase === 'prep'
      ? 'Mic đang tắt. Bạn dùng thời gian này để chuẩn bị ý; hệ thống tự bật ghi âm khi hết giờ chuẩn bị.'
      : phase === 'recording'
        ? (micLive
          ? (micSilent ? 'Hệ thống chưa nghe thấy tiếng từ micro. Hãy kiểm tra micro đã bật/không bị tắt tiếng.' : 'Vui lòng để ý sóng âm để điều chỉnh micro thu âm.')
          : 'Microphone chưa hoạt động. Hãy kiểm tra quyền micro rồi bấm "Kết nối lại micro". Đồng hồ thi vẫn chạy.')
        : 'Phần Speaking đã kết thúc. Bạn có thể nộp bài.';

    return (
      <section className="speaking-flow-layout">
        <div className="speaking-task-panel">
          <h3>Question {partNo}: {activeSection.part.replace('Speaking ', '')}</h3>
          {activeSpeakingAudioUrl && (
            <div className="speaking-audio-card">
              <audio
                src={activeSpeakingAudioUrl}
                autoPlay={!!autoSpeakingAudioKeys[activeSpeakingAudioKey]}
                onLoadedMetadata={e => updateAudioState(activeSpeakingAudioKey, { duration: e.currentTarget.duration || 0 })}
                onPlay={e => updateAudioState(activeSpeakingAudioKey, { playing: true, hasStarted: true, duration: e.currentTarget.duration || audioState.duration })}
                onPause={e => updateAudioState(activeSpeakingAudioKey, { playing: false, currentTime: e.currentTarget.currentTime || 0 })}
                onTimeUpdate={e => updateAudioState(activeSpeakingAudioKey, { currentTime: e.currentTarget.currentTime || 0, duration: e.currentTarget.duration || audioState.duration })}
                onEnded={e => updateAudioState(activeSpeakingAudioKey, { playing: false, ended: true, currentTime: e.currentTarget.duration || audioState.currentTime })}
                ref={el => registerAudio(activeSpeakingAudioKey, el)}
              />
              {!audioState.hasStarted && !audioState.playing && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => playAutoSpeakingAudio(activeSpeakingAudioKey)}><Play size={13} /> Nghe câu hỏi</button>
              )}
              <span>{formatSeconds(audioState.currentTime)} / {formatSeconds(audioState.duration)}</span>
            </div>
          )}
          {activeSpeakingAudioUrl && <p className="speaking-note-red">* Audio câu hỏi tự động phát một lần, không thể tạm dừng hoặc tua. Chỉ bấm "Nghe câu hỏi" nếu trình duyệt chưa tự phát. *</p>}
          {groupContent && <div className="speaking-content-block">{groupContent}</div>}
          {q.image_url && <img src={q.image_url} alt="speaking prompt" className="exam-question-image" />}
          <div className="speaking-question-list">
            {questionTexts.length ? questionTexts.map((text: string, index: number) => <p key={index}>{text}</p>) : <p>{q.question_text || 'Nội dung câu hỏi Speaking'}</p>}
          </div>
        </div>
        <aside className={`speaking-status-panel ${phase === 'recording' && micLive ? 'recording' : phase === 'done' ? 'done' : 'preparing'}`}>
          <div className={`wave ${phase === 'recording' && micLive ? 'recording' : ''}`}><span /><span /><span /><span /><span /><span /><span /></div>
          <h2>{phaseTitle}</h2>
          <div className="speaking-big-timer">{formatSeconds(speakingFlow?.remaining ?? activeSpeakingTiming.responseSeconds)}</div>
          <p>{phaseNote}</p>
          <Badge variant={rec.status === 'recording' ? 'red' : rec.status === 'ready' ? 'green' : 'gray'}>
            {rec.status === 'recording' ? `Đang ghi âm ${formatSeconds(rec.durationSeconds)}` : rec.status === 'uploading' ? 'Đang lưu bản ghi…' : rec.error ? rec.error : rec.status === 'ready' ? `Đã ghi âm ${formatSeconds(rec.durationSeconds)}` : phase === 'prep' ? 'Mic đang tắt' : phase === 'recording' ? 'Đang kết nối micro…' : 'Chưa có bản ghi'}
          </Badge>
          {micProblem && <div className="exam-actions-row"><button type="button" className="btn btn-primary btn-sm" onClick={() => startRecording(q.id)}><Mic size={13} /> Kết nối lại micro</button></div>}
          {isPractice && <div className="exam-actions-row"><button className="btn btn-primary btn-sm" onClick={() => startRecording(q.id)}><Mic size={13}/> Bắt đầu ghi âm</button></div>}
           {rec.error && rec.blob && <button type="button" className="btn btn-secondary" disabled={submitting || rec.status === 'uploading'} onClick={() => retryRecording(q.id)}>Thử lưu lại</button>}
            {(rec.url || answers[q.id]?.recordingUrl) && <SecureAudio src={rec.url || answers[q.id]?.recordingUrl} />}
        </aside>
      </section>
    );
  };

  const renderQuestion = (q: any, sectionIndex: number, hideGroup = false, suppressAudio = false) => {
    const globalIndex = questions.findIndex((item: any) => item.id === q.id) + 1;
    const options = q.options || [];
    const speaking = isSpeakingQuestion(q);
    const writing = isWritingQuestion(q);
    const rec = recordings[q.id] || { status: 'idle' as const };
    const audioUrl = getQuestionAudioUrl(q);
    const showQuestionAudio = audioUrl && !usePartLevelListeningAudio && !suppressAudio;
    const audioKey = getAudioKey(q);
    const audioState = audioStates[audioKey] || { currentTime: 0, duration: 0, ended: false, playing: false, hasStarted: false };
    const displayConfig = getMedia(q.display_config || q.displayConfig);
    const showOptionText = displayConfig.showOptionText !== false;
    const minWords = Number(q.min_words || q.minWords || 0);

    return (
      <section key={q.id} id={`exam-q-${q.id}`} className="exam-question">
        <div className="exam-question-head">
          <Badge variant="gray">Question {globalIndex || sectionIndex + 1}</Badge>
          <Badge variant={q.skill === 'Listening' ? 'blue' : q.skill === 'Reading' ? 'green' : q.skill === 'Speaking' ? 'purple' : 'orange'}>{q.skill}</Badge>
          {speaking && q.prep_seconds ? <Badge variant="gray">Chuẩn bị {q.prep_seconds}s</Badge> : null}
          {speaking && q.response_seconds ? <Badge variant="blue">Trả lời {q.response_seconds}s</Badge> : null}
          {writing && minWords ? <Badge variant="orange">Tối thiểu {minWords} từ</Badge> : null}
        </div>
        {!hideGroup && getVisibleGroupContent(q) && <div className="exam-group-content">{getVisibleGroupContent(q)}</div>}
        {q.image_url && <img src={q.image_url} alt="question" className="exam-question-image" />}
        {showQuestionAudio && (isListeningQuestion(q) && !isPractice ? (
          <StrictAudioPlayer src={audioUrl} audioKey={audioKey} state={audioState} updateState={updateAudioState} registerAudio={registerAudio} />
        ) : (
          <div className="exam-normal-audio"><SecureAudio src={audioUrl} /></div>
        ))}
        <div className="exam-question-text">{q.question_text || q.topic || 'Chọn đáp án đúng'}</div>
        {speaking ? (
          <div className="exam-speaking-box">
            <div className="speaking-warning">Chỉ nói khi đã bấm <b>Bắt đầu ghi âm</b>. Hệ thống hiển thị dải âm thanh để bạn kiểm tra âm lượng.</div>
            <div className={`wave ${rec.status === 'recording' ? 'recording' : ''}`}><span /><span /><span /><span /><span /><span /><span /></div>
            <div className="exam-actions-row">
              <Badge variant={rec.status === 'recording' ? 'red' : rec.status === 'ready' ? 'green' : 'gray'}>
                {rec.status === 'recording' ? `Đang ghi âm ${formatSeconds(rec.durationSeconds)}` : rec.status === 'uploading' ? 'Đang upload...' : rec.error ? rec.error : rec.status === 'ready' ? `Đã ghi âm ${formatSeconds(rec.durationSeconds)}` : 'Chưa ghi âm'}
              </Badge>
              {rec.status !== 'recording' ? (
                <button className="btn btn-primary btn-sm" type="button" onClick={() => startRecording(q.id)} disabled={(!canSubmit && !isPractice) || submitting || rec.status === 'uploading'}>
                  <Mic size={13} /> {rec.status === 'ready' ? 'Ghi lại' : 'Bắt đầu ghi âm'}
                </button>
              ) : (
                <button className="btn btn-danger btn-sm" type="button" onClick={stopRecording}><Square size={13} /> Dừng ghi âm</button>
              )}
              {rec.status === 'ready' && <button className="btn btn-secondary btn-sm" type="button" onClick={() => resetRecording(q.id)} disabled={submitting}><RotateCcw size={13} /> Xoá bản ghi</button>}
            </div>
             {rec.error && rec.blob && <button type="button" className="btn btn-secondary" disabled={submitting || rec.status === 'uploading'} onClick={() => retryRecording(q.id)}>Thử lưu lại</button>}
            {(rec.url || answers[q.id]?.recordingUrl) && <div className="exam-normal-audio"><SecureAudio src={rec.url || answers[q.id]?.recordingUrl} /></div>}
            {rec.error && <div className="text-danger-small">{rec.error}</div>}
          </div>
        ) : writing ? (
          <div className="exam-writing-wrap">
            <textarea className="form-textarea" rows={12} placeholder="Nhập bài viết của bạn..." value={answers[q.id]?.answerText || ''} onChange={e => setTextAnswer(q.id, e.target.value)} disabled={(!canSubmit && !isPractice) || submitting} />
            <div className="word-count">Word count: {answers[q.id]?.wordCount || 0}{minWords ? ` / tối thiểu ${minWords}` : ''}</div>
          </div>
        ) : (
          <div className="exam-options">
            {options.map((opt: any) => (
              <label key={opt.id} className="exam-option">
                <input type="radio" name={`q-${q.id}`} checked={answers[q.id]?.selectedOptionId === opt.id} onChange={() => setSelectedOption(q.id, opt.id)} disabled={(!canSubmit && !isPractice) || submitting} />
                <span><b>{opt.optionLabel || opt.option_label}.</b>{showOptionText ? ` ${opt.optionText || opt.option_text}` : ''}</span>
              </label>
            ))}
          </div>
        )}
      </section>
    );
  };

  const hasGroupedQuestionSection = (section: any) => {
    if (!section || section.skill === 'Speaking') return false;
    if (section.skill === 'Reading' && (isVstep || !section.questions?.every((q: any) =>
      String(q.group_key || q.groupKey || '').startsWith('LRZIP_')))) return false;
    if (isVstep && section.skill === 'Listening') return false;
    const counts = new Map<string, number>();
    (section.questions || []).forEach((q: any) => {
      const key = q.group_key || q.groupKey;
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.values()).some(count => count > 1);
  };

  const renderGroupedQuestions = (section: any) => {
    const groups = new Map<string, any[]>();
    (section.questions || []).forEach((q: any) => {
      const key = q.group_key || q.groupKey || `single-${q.id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(q);
    });
    return Array.from(groups.entries()).map(([key, items], groupIndex) => {
      const first = items[0];
      const groupAudio = getQuestionAudioUrl(first);
      const audioKey = `group-${key}-${groupAudio}`;
      const audioState = audioStates[audioKey] || { currentTime: 0, duration: 0, ended: false, playing: false, hasStarted: false };
      const groupContent = getVisibleGroupContent(first);
      return (
        <section key={key} className="exam-question-group-card">
          <div className="exam-question-head"><Badge variant="gray">Nhóm {groupIndex + 1}</Badge><b>{first.part}</b></div>
          {groupContent && <div className="exam-group-content" style={{whiteSpace:"pre-wrap"}}>{groupContent}</div>}
          {groupAudio && (isPractice ? <div className="exam-normal-audio"><SecureAudio src={groupAudio} /></div> : <StrictAudioPlayer src={groupAudio} audioKey={audioKey} state={audioState} updateState={updateAudioState} registerAudio={registerAudio} />)}
          {items.map((q: any, index: number) => renderQuestion(q, index, true, true))}
        </section>
      );
    });
  };

  useEffect(() => {
    if (mode !== 'mock' || !started) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'J', 'C'].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && ['U', 'S'].includes(key))
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, started]);

  if (loading) return <Loading />;
  if (!exam) return <EmptyState message="Không tìm thấy kỳ thi" />;

  const isAlreadySubmitted = studentRow && ['submitted', 'graded'].includes(studentRow.status);
  const isFinished = isAlreadySubmitted || justSubmitted;

  if (isFinished) {
    return (
      <div className="vstep-exam-page" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 20 }}>
        <style>{PAGE_STYLE}</style>
        <div style={{ maxWidth: 540, width: '100%', background: '#fff', borderRadius: 24, padding: '40px 32px', textAlign: 'center', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)', border: '1px solid #e2e8f0' }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <CheckCircle2 size={44} />
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>Nộp bài thi thành công!</h2>
          <p style={{ color: '#64748b', fontSize: 15, lineHeight: 1.6, marginBottom: 24 }}>
            Hệ thống đã ghi nhận đầy đủ bài làm của bạn cho kỳ thi <b>{exam.title}</b>.
            {isVstep ? ' Phần trắc nghiệm (Nghe & Đọc) đã được chấm tự động. Phần Viết và Nói đang chờ giáo viên chấm điểm.' : ' Toàn bộ bài làm trắc nghiệm đã được ghi nhận.'}
          </p>

          <div style={{ background: '#f1f5f9', borderRadius: 16, padding: '16px 20px', marginBottom: 28, display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
            <div>
              <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Trạng thái</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#16a34a', marginTop: 4 }}>
                {studentRow?.status === 'graded' ? 'Đã chấm điểm' : 'Đã nộp bài'}
              </div>
            </div>
            <div style={{ borderLeft: '1px solid #cbd5e1' }} />
            <div>
              <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Câu đã làm</div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
                {answeredCount}/{answerableQuestions.length}
              </div>
            </div>
            {isVstep && studentRow?.skill_score_breakdown && (studentRow.skill_score_breakdown.Listening || studentRow.skill_score_breakdown.Reading) ? (
              <>
                <div style={{ borderLeft: '1px solid #cbd5e1' }} />
                <div>
                  <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Nghe / Đọc (thang 10)</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>
                    Nghe: {studentRow.skill_score_breakdown.Listening?.score10 ?? '-'}/10
                    {' · '}
                    Đọc: {studentRow.skill_score_breakdown.Reading?.score10 ?? '-'}/10
                  </div>
                </div>
              </>
            ) : studentRow?.objective_score !== undefined && studentRow?.objective_score !== null && (
              <>
                <div style={{ borderLeft: '1px solid #cbd5e1' }} />
                <div>
                  <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>Điểm trắc nghiệm</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>
                    {studentRow.objective_score}
                  </div>
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px 20px', fontSize: 15, justifyContent: 'center' }}
              onClick={goToMockExamsList}
            >
              Xem danh sách kỳ thi & kết quả
            </button>
            <button
              className="btn btn-secondary"
              style={{ width: '100%', padding: '12px 20px', fontSize: 15, justifyContent: 'center' }}
              onClick={() => {
                if (window.opener) {
                  window.close();
                } else {
                  goToMockExamsList();
                }
              }}
            >
              Đóng cửa sổ bài thi
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (resumeId && !started) {
    if (!resumeFailed) return <Loading />;
    return <div role="alert">Chưa thể mở lại lượt thi.
      <button className="btn btn-primary" onClick={() => setResumeFailed(false)}>Thử lại</button>
      <button className="btn btn-secondary" onClick={goToMockExamsList}>Quay lại</button>
    </div>;
  }

  if (mode === 'mock' && !started) {
    return (
      <ExamPreCheckLobby
        exam={exam}
        studentRow={studentRow}
        user={user}
        questions={questions}
        isVstep={isVstep}
        canSubmit={!!canSubmit}
        avatarUrl={avatarUrl}
        onAvatarChange={(url) => {
          if (avatarUrl && avatarUrl.startsWith('blob:')) URL.revokeObjectURL(avatarUrl);
          setAvatarUrl(url);
        }}
        micTest={{
          status: micTest.status === 'recording' ? 'recording' : micTest.status === 'ready' ? 'ready' : 'idle',
          url: micTest.url,
          durationSeconds: micTest.durationSeconds,
        }}
        onStartMicTest={startMicTest}
        onStopMicTest={stopMicTest}
        onStartExam={startExam}
        onBack={goToMockExamsList}
      />
    );
  }

  const isReadingSplit = isVstep && activeSkill === 'Reading';
  const readingPassage = isReadingSplit ? getGroupContent(activeSection?.questions?.[0] || {}) : '';

  return (
    <div className="vstep-exam-page" onContextMenu={(e) => { if (!isPractice) e.preventDefault(); }}>
      <style>{PAGE_STYLE}</style>
      <div className="exam-topbar">
        <div className="exam-top-left">
          <button className="btn btn-secondary btn-sm" onClick={handleExit}><ArrowLeft size={12} /> {isPractice ? 'Thoát luyện thi' : 'Thoát'}</button>
          <b>{studentRow?.full_name || 'Học viên'}</b>
        </div>
        <div className="exam-timer">{isPractice ? 'Luyện thi' : formatSeconds(skillRemainingSeconds ?? getSkillSeconds(activeSkill))}</div>
        <div className="exam-top-right">
          {/* #18: answeredCount/answerableQuestions.length for correct denominator */}
          <span>Đã trả lời: {answeredCount}/{answerableQuestions.length}</span>
          {!isPractice && <button className="btn btn-primary" onClick={() => submit()} disabled={!canSubmit || submitting}><Send size={14} /> {submitting ? 'Đang nộp...' : 'Nộp bài'}</button>}
        </div>
      </div>

      {exam.status !== 'active' && !isPractice && <div className="alert alert-warning exam-alert">Kỳ thi chưa ở trạng thái đang mở, bạn chỉ có thể xem thông tin.</div>}

      <main className="exam-shell">
        {expired ? <div role="alert">{submitting || autoSubmitTriesRef.current < 6 ? 'Đã hết thời gian làm bài. Hệ thống đang tự động nộp bài, vui lòng không đóng trang…' : 'Đã hết thời gian làm bài nhưng chưa nộp tự động được. Hãy kiểm tra mạng và bấm "Nộp bài".'}</div> :
          skillRemainingSeconds === 0 && !isPractice ? <div role="status">Đang đồng bộ thời gian thi…</div> :
          !activeSection ? <EmptyState message="Bộ đề chưa có câu hỏi" /> : (
          <>
            <div className="exam-section-title">
              <Badge variant={activeSkill === 'Listening' ? 'blue' : activeSkill === 'Reading' ? 'green' : activeSkill === 'Speaking' ? 'purple' : 'orange'}>{activeSkill}</Badge>
              <h2>{activeSection.part}</h2>
              <span>{activeSection.questions.length} câu</span>
              {isPractice && <Badge variant="green"><Save size={12} /> Luyện thi: audio phát thủ công, nghe lại nhiều lần</Badge>}
            </div>

            {isVstep && activeSkill === 'Reading' && !isPractice && <div className="alert alert-info">Reading có 4 Part. Bạn được chuyển qua lại tự do trong Reading. Khi chuyển sang Writing, hệ thống sẽ cảnh báo nếu còn câu chưa trả lời.</div>}

            {isVstepListeningSection ? (
              <div className="vstep-listening-paper">
                <div className="vstep-listening-instruction">{getVstepListeningIntro(activeSection)}</div>
                {activeSectionAudioUrl ? (isPractice ? (
                  <div className="exam-part-audio vstep-listening-audio"><SecureAudio src={activeSectionAudioUrl} /></div>
                ) : (
                  <div className="exam-part-audio vstep-listening-audio"><StrictAudioPlayer src={activeSectionAudioUrl} audioKey={activeSectionAudioKey} state={activeSectionAudioState} updateState={updateAudioState} registerAudio={registerAudio} /></div>
                )) : <div className="alert alert-warning">Part này chưa có audio chung. Vui lòng upload audio trong form quản lý câu hỏi.</div>}
                {!isPractice && <p className="vstep-listening-note">*Nhấn Play để bắt đầu bài nghe. Khi đã bắt đầu, không thể tạm dừng. Thí sinh chỉ được nghe một lần.</p>}
                <div className="vstep-listening-questions">
                  {activeSection.questions.map((q: any, index: number) => renderQuestion(q, index, true, true))}
                </div>
              </div>
            ) : isSpeakingSection && !isPractice ? (
              renderSpeakingFlow()
            ) : isReadingSplit ? (
              <div className="reading-split">
                <aside className="reading-passage">
                  <h3>{activeSection.part} - Bài đọc</h3>
                  <div>{readingPassage || 'Chưa có nội dung bài đọc cho part này.'}</div>
                </aside>
                <section className="reading-questions">
                  {activeSection.questions.map((q: any, index: number) => renderQuestion(q, index, true))}
                </section>
              </div>
            ) : hasGroupedQuestionSection(activeSection) ? (
              renderGroupedQuestions(activeSection)
            ) : (
              activeSection.questions.map((q: any, index: number) => renderQuestion(q, index))
            )}
          </>
        )}
      </main>

      <nav className="exam-bottom-nav">
        {SKILL_ORDER.map(skill => {
          const skillSections = sections.filter((s: any) => s.skill === skill);
          if (!skillSections.length) return null;
          const skillIndex = getSkillIndex(skill);
          const disabledSkill = mode === 'mock' && isVstep && skillIndex < unlockedSkillIndex;
          const futureSkill = mode === 'mock' && isVstep && skillIndex > unlockedSkillIndex && skillIndex !== nextIndex;
          return <div key={skill} className={`exam-skill-group ${disabledSkill ? 'locked' : ''}`}>
            {skillSections.map((section: any, sectionIndex: number) => {
              const speakingManualLocked = mode === 'mock' && isVstep && skill === 'Speaking' && (activeSkill === 'Speaking' ? section.key !== activeSectionKey : sectionIndex > 0);
              return <button
                key={section.key}
                type="button"
                className={`exam-part-btn ${section.key === activeSectionKey ? 'active' : ''}`}
                onClick={() => switchSection(section.key)}
                disabled={expired || futureSkill || disabledSkill || speakingManualLocked}
                title={speakingManualLocked ? 'Speaking sẽ tự động chuyển Part khi hết thời gian' : undefined}
              >{section.part.replace(`${skill} `, '')}</button>;
            })}
            <span className="exam-skill-label">{skill} - {isVstep && VSTEP_DEFAULT_SKILL_SECONDS[skill] ? Math.round(VSTEP_DEFAULT_SKILL_SECONDS[skill] / 60) : skillSections.reduce((sum: number, s: any) => sum + s.questions.length, 0)}</span>
          </div>;
        })}
        {!isPractice && <button className="btn btn-primary" onClick={() => submit()} disabled={!canSubmit || submitting}><Send size={14} /> Nộp bài</button>}
      </nav>

      {showSubmitModal && (
        <Modal
          title={totalMissingCount > 0 ? `Cảnh báo: Còn ${totalMissingCount} câu chưa làm` : 'Xác nhận nộp bài'}
          size="lg"
          onClose={() => setShowSubmitModal(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setShowSubmitModal(false)} disabled={submitting}>
                Quay lại làm tiếp
              </button>
              <button type="button" className="btn btn-primary" onClick={() => executeSubmit(false)} disabled={submitting}>
                <Send size={14} /> {totalMissingCount > 0 ? 'Vẫn nộp bài' : 'Xác nhận nộp bài'}
              </button>
            </>
          }
        >
          {totalMissingCount === 0 ? (
            <div style={{ fontSize: 14, color: 'var(--gray-700)' }}>
              Bạn đã hoàn thành tất cả <b>{answerableQuestions.length}</b> câu hỏi. Sau khi nộp, hệ thống sẽ ghi nhận lần làm bài này.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="alert alert-warning" style={{ margin: 0 }}>
                Bạn còn <b>{totalMissingCount}</b> câu/bài chưa trả lời. Bấm vào số câu bên dưới để nhảy tới vị trí câu đó kiểm tra lại.
              </div>
              <div style={{ display: 'grid', gap: 10, maxHeight: 360, overflowY: 'auto' }}>
                {unansweredBySection.map((group) => (
                  <div key={group.sectionKey} style={{ border: '1px solid var(--gray-200)', borderRadius: 10, padding: 12, background: '#fff' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {group.skill} · {group.part}
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                        Chưa làm {group.items.length} câu{group.locked ? ' (đã khóa chuyển kỹ năng)' : ''}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={group.locked}
                          onClick={() => jumpToQuestion(group.sectionKey, item.id)}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 700,
                            border: '1px solid #fca5a5',
                            background: group.locked ? '#f1f5f9' : '#fee2e2',
                            color: group.locked ? '#64748b' : '#991b1b',
                            cursor: group.locked ? 'not-allowed' : 'pointer',
                          }}
                        >
                          Câu {item.globalIndex}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

const PAGE_STYLE = `
.vstep-exam-page{min-height:calc(100vh - 40px);padding-bottom:82px;background:#f8fbff;color:#0f2440;}
.exam-topbar{position:sticky;top:0;z-index:20;background:#eef4fb;border-bottom:1px solid #e3edf8;padding:10px 18px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;}
.exam-top-left,.exam-top-right,.exam-actions-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;}.exam-top-right{justify-self:end;}
.exam-timer{background:#2f80ed;color:#fff;font-weight:800;border-radius:7px;padding:7px 16px;font-size:18px;letter-spacing:1px;}
.exam-shell{max-width:1180px;margin:0 auto;padding:28px 18px;}
.vstep-listening-paper{max-width:960px;margin:0 auto 30px;}.vstep-listening-instruction{white-space:pre-wrap;line-height:1.55;font-style:italic;color:#10233f;margin-bottom:14px;}.vstep-listening-note{font-style:italic;color:#334155;margin:4px 0 14px;}.vstep-listening-questions .exam-question{padding:8px 0 12px;border-bottom:0;}.vstep-listening-questions .exam-question-head{display:none;}.vstep-listening-questions .exam-question-text{font-weight:800;margin:10px 0 6px;}.vstep-listening-questions .exam-options{gap:4px;}.vstep-listening-questions .exam-option{border:0;background:transparent;padding:3px 0;border-radius:0;}.vstep-listening-audio{border:0;background:transparent;padding:0;margin:12px 0 6px;max-width:900px;}.vstep-listening-audio .exam-audio-note{display:none;}.exam-alert{max-width:1180px;margin:16px auto;}
.exam-section-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:16px;}.exam-section-title h2{margin:0;}
.exam-question{border-bottom:1px solid #e5edf7;padding:16px 0;}.exam-question-group-card{background:#fff;border:1px solid #dbe7f5;border-radius:16px;padding:14px 16px;margin:14px 0;}.exam-question-head{display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap;}
.exam-question-text{font-weight:700;margin:10px 0;white-space:pre-wrap;line-height:1.55;}.exam-group-content{white-space:pre-wrap;margin-bottom:12px;line-height:1.65;color:#24364b;background:#fff;border-left:4px solid #2f80ed;padding:14px;border-radius:10px;}
.exam-question-image{max-width:520px;width:100%;border-radius:10px;margin-bottom:10px;}.exam-normal-audio{margin:10px 0;}.exam-normal-audio audio{max-width:100%;}
.exam-options{display:grid;gap:8px;max-width:760px;}.exam-option{display:flex;gap:8px;align-items:flex-start;padding:10px;border:1px solid #d8e4f2;border-radius:10px;background:#fff;}.exam-option:hover{border-color:#9fc5ff;}
.exam-part-audio{border:1px solid #d6e6fb;background:#fff;border-radius:14px;padding:12px 14px;margin:10px 0 16px;display:grid;gap:8px;max-width:980px;}
.exam-strict-audio{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#f8fafc;color:#0f172a;border-radius:999px;padding:8px 12px;margin:10px 0 12px;max-width:920px;border:1px solid #e2e8f0;}
.exam-strict-audio .btn{background:#2563eb;border-color:#2563eb;color:#fff;border-radius:999px;padding:6px 14px;font-weight:700;}
.exam-strict-audio .btn:disabled{opacity:.7;}
.exam-audio-bar{height:8px;min-width:260px;flex:1;background:#e2e8f0;border-radius:999px;overflow:hidden;}
.exam-audio-bar span{display:block;height:100%;background:#2563eb;}
.exam-audio-note{font-size:12px;color:#64748b;display:block;width:100%;font-style:italic;margin-left:4px;}
.reading-split{display:grid;grid-template-columns:minmax(320px,1fr) minmax(360px,1fr);gap:20px;align-items:start;}.reading-passage{position:sticky;top:74px;max-height:calc(100vh - 160px);overflow:auto;border:1px solid #d9e6f7;background:#fff;border-radius:16px;padding:18px;line-height:1.7;white-space:pre-wrap;}.reading-passage h3{margin-top:0;}.reading-questions{background:#fff;border:1px solid #e5edf7;border-radius:16px;padding:4px 16px;}
.exam-writing-wrap textarea{min-height:260px;}.word-count{text-align:right;color:#64748b;margin-top:6px;}.exam-speaking-box{border:1px solid #d9e5f2;border-radius:14px;padding:14px;background:#f8fafc;max-width:850px;}.speaking-warning{font-size:13px;color:#475569;margin-bottom:10px;}.text-danger-small{color:var(--danger);margin-top:8px;font-size:13px;}
.wave{height:44px;display:flex;align-items:center;gap:5px;margin:10px 0;}.wave span{display:block;width:8px;height:10px;border-radius:999px;background:#94a3b8;}.wave.recording span{animation:wavePulse .9s infinite ease-in-out;background:#2f80ed;}.wave.recording span:nth-child(2){animation-delay:.1s}.wave.recording span:nth-child(3){animation-delay:.2s}.wave.recording span:nth-child(4){animation-delay:.3s}.wave.recording span:nth-child(5){animation-delay:.2s}.wave.recording span:nth-child(6){animation-delay:.1s}@keyframes wavePulse{0%,100%{height:10px}50%{height:36px}}
.speaking-intro-card{text-align:center;border:1px solid #d9e6f7;background:#fff;border-radius:18px;padding:36px;max-width:720px;margin:30px auto;}
.exam-bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:30;background:#eaf3ff;border-top:1px solid #d6e6fb;padding:8px 12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;}.exam-skill-group{display:flex;align-items:center;gap:5px;}.exam-skill-group.locked{opacity:.55;}.exam-skill-label{background:#2f80ed;color:white;border-radius:6px;padding:6px 10px;font-weight:700;font-size:12px;}.exam-part-btn{border:1px solid #b9d5fb;background:#d9ebff;color:#1f5faf;border-radius:7px;padding:7px 11px;font-weight:700;}.exam-part-btn.active{background:#facc15;color:#111827;border-color:#f59e0b;}.exam-part-btn:disabled{cursor:not-allowed;opacity:.6;}
.exam-start-card{max-width:980px;margin:55px auto;background:#fff;border:1px solid #e5edf7;border-radius:18px;padding:24px;box-shadow:0 10px 30px rgba(15,23,42,.06);text-align:center;}.exam-start-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:22px 0;text-align:left;}.exam-start-grid div{border:1px solid #e5edf7;border-radius:14px;padding:16px;background:#f8fbff;display:grid;gap:8px;}
.preflight-steps{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:18px 0;}.preflight-step{border:1px solid #cfe1f7;background:#f8fbff;border-radius:999px;padding:9px 14px;font-weight:800;color:#245a9c;}.preflight-step.active{background:#2f80ed;color:#fff;}.preflight-panel{border:1px solid #e5edf7;border-radius:18px;background:#f8fbff;padding:22px;display:grid;gap:14px;justify-items:center;}.avatar-preview{width:160px;height:160px;object-fit:cover;border-radius:20px;border:3px solid #dbeafe;}.mic-test-box{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;}

.speaking-flow-layout{display:grid;grid-template-columns:minmax(420px,1.15fr) minmax(320px,.85fr);gap:24px;align-items:start;}.speaking-task-panel{background:#fff;border:1px solid #e5edf7;border-radius:18px;padding:20px;line-height:1.55;}.speaking-task-panel h3{margin-top:0;font-size:20px;}.speaking-audio-card{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#f1f5f9;border-radius:999px;padding:8px 12px;margin:12px 0;}.speaking-audio-card audio{max-width:620px;width:100%;}.speaking-note-red{color:#ef4444;font-style:italic;}.speaking-content-block{white-space:pre-wrap;margin:14px 0;padding:14px;border-left:4px solid #2f80ed;background:#f8fbff;border-radius:12px;}.speaking-question-list p{margin:7px 0;white-space:pre-wrap;}.speaking-status-panel{position:sticky;top:86px;border-radius:18px;padding:22px;text-align:center;border:1px solid #e5edf7;background:#fff;}.speaking-status-panel.recording{background:#fff1f2;border-color:#fecdd3;color:#991b1b;}.speaking-status-panel.preparing{background:#fff7ed;border-color:#fed7aa;color:#9a3412;}.speaking-status-panel.done{background:#ecfdf5;border-color:#bbf7d0;color:#166534;}.speaking-status-panel h2{font-size:21px;margin:8px 0;text-transform:uppercase;}.speaking-big-timer{display:inline-block;background:#2f80ed;color:white;border-radius:9px;padding:8px 18px;font-size:26px;font-weight:900;letter-spacing:1px;margin:8px 0 12px;}.speaking-status-panel.recording .speaking-big-timer{background:#ef4444;}.speaking-status-panel.preparing .speaking-big-timer{background:#f59e0b;}
@media(max-width:900px){.exam-topbar{grid-template-columns:1fr}.exam-top-right{justify-self:start}.exam-start-grid{grid-template-columns:1fr}.reading-split{grid-template-columns:1fr}.speaking-flow-layout{grid-template-columns:1fr}.speaking-status-panel{position:relative;top:0}.reading-passage{position:relative;top:0;max-height:none}.exam-audio-bar{min-width:150px}.exam-bottom-nav{justify-content:flex-start;overflow:auto;max-height:132px}.exam-shell{padding-bottom:132px}}
`;
