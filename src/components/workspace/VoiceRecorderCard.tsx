import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, Upload, RotateCcw, Check, Volume2 } from 'lucide-react';
import type { MediaAssetRecord, ResourceType } from '../../types/calendar';
import { uploadMediaAsset } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { useToast } from '../ToastContext';

interface VoiceRecorderCardProps {
  resourceType: ResourceType;
  resourceId: string;
  onUploaded: (asset: MediaAssetRecord) => void;
  disabled?: boolean;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VoiceRecorderCard({
  resourceType,
  resourceId,
  onUploaded,
  disabled = false,
}: VoiceRecorderCardProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).voice;
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const activeSegmentStartRef = useRef<number>(0);
  const accumulatedMsRef = useRef<number>(0);

  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [canPauseResume, setCanPauseResume] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedName, setRecordedName] = useState<string>('voice-memory.webm');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [micUnavailableReason, setMicUnavailableReason] = useState<string | null>(null);

  const recorderSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const stopTracksAndAnalyser = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  const startTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    activeSegmentStartRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      const activeMs = Date.now() - activeSegmentStartRef.current;
      setElapsedSec(Math.round((accumulatedMsRef.current + activeMs) / 1000));
    }, 250);
  };

  const startRecording = async () => {
    if (!recorderSupported || disabled) {
      setMicUnavailableReason(copy.unsupportedHint);
      return;
    }
    setMicUnavailableReason(null);
    setPaused(false);
    accumulatedMsRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      setCanPauseResume(
        typeof recorder.pause === 'function' && typeof recorder.resume === 'function'
      );

      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) chunksRef.current.push(evt.data);
      };

      recorder.onstop = () => {
        const finalType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        const ext = finalType.includes('mp4') ? 'm4a' : finalType.includes('ogg') ? 'ogg' : 'webm';
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        setRecordedName(`voice-memory-${Date.now()}.${ext}`);
        setPaused(false);
        stopTracksAndAnalyser();
      };

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const drawWaveform = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const c2d = canvas.getContext('2d');
          if (!c2d) return;
          analyser.getByteFrequencyData(dataArray);
          c2d.clearRect(0, 0, canvas.width, canvas.height);
          const barCount = Math.min(28, dataArray.length);
          const barWidth = canvas.width / barCount;
          for (let i = 0; i < barCount; i++) {
            const val = mediaRecorderRef.current?.state === 'paused' ? 0.08 : dataArray[i] / 255;
            const barH = Math.max(4, val * (canvas.height - 6));
            const x = i * barWidth + 2;
            const y = (canvas.height - barH) / 2;
            c2d.fillStyle =
              getComputedStyle(document.documentElement)
                .getPropertyValue('--app-primary')
                .trim() || '#8F1238';
            c2d.fillRect(x, y, Math.max(2, barWidth - 4), barH);
          }
          animFrameRef.current = requestAnimationFrame(drawWaveform);
        };
        animFrameRef.current = requestAnimationFrame(drawWaveform);
      }

      setElapsedSec(0);
      startTimer();
      recorder.start(200);
      setRecording(true);
    } catch (err) {
      stopTracksAndAnalyser();
      setMicUnavailableReason(
        (err as Error)?.name === 'NotAllowedError'
          ? copy.micDeniedHint
          : copy.micUnavailableHint
      );
    }
  };

  const handleTogglePause = () => {
    const rec = mediaRecorderRef.current;
    if (!rec || !canPauseResume) return;
    if (rec.state === 'recording') {
      accumulatedMsRef.current += Date.now() - activeSegmentStartRef.current;
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      rec.pause();
      setPaused(true);
    } else if (rec.state === 'paused') {
      rec.resume();
      setPaused(false);
      startTimer();
    }
  };

  const stopRecording = () => {
    if (!paused) {
      accumulatedMsRef.current += Date.now() - activeSegmentStartRef.current;
    }
    setRecording(false);
    setPaused(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopTracksAndAnalyser();
    }
  };

  const handleReset = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setElapsedSec(0);
    accumulatedMsRef.current = 0;
    setProgress(0);
  };

  const handleSelectAudioFile = (file?: File) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      notify(copy.fileTooLarge, 'error');
      return;
    }
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(file);
    setRecordedUrl(URL.createObjectURL(file));
    setRecordedName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleUpload = async () => {
    if (!recordedBlob || disabled || uploading) return;
    setUploading(true);
    setProgress(0);
    try {
      const res = await uploadMediaAsset(
        recordedBlob,
        {
          resourceType,
          resourceId,
          expectedKind: 'audio',
          title: title.trim() || 'Voice Keepsake',
          description: description.trim() || undefined,
          durationSeconds: elapsedSec > 0 ? elapsedSec : null,
          filename: recordedName,
        },
        (pct) => setProgress(pct)
      );
      notify(copy.savedToast, 'success');
      handleReset();
      setTitle('');
      setDescription('');
      onUploaded(res.asset);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="rounded-xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--app-background)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span className="text-xs font-semibold truncate" style={{ color: 'var(--app-text)' }}>
            {copy.cardTitle}
          </span>
        </div>
        {(recording || elapsedSec > 0) && (
          <span className="text-xs font-medium tabular-nums shrink-0" style={{ color: 'var(--app-primary)' }}>
            {recording ? (paused ? `${copy.pausedLabel} · ` : `${copy.recordingLabel} · `) : ''}
            {formatDuration(elapsedSec)}
          </span>
        )}
      </div>

      {micUnavailableReason && (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--app-warning)' }}>
          {micUnavailableReason}
        </p>
      )}

      {recording && (
        <div
          className="rounded-lg border px-3 py-2 flex flex-wrap items-center gap-2 sm:gap-3"
          style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-primary)' }}
        >
          <canvas ref={canvasRef} width={220} height={36} className="flex-1 min-w-[96px] max-w-full h-9" />
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canPauseResume && (
              <button
                type="button"
                onClick={handleTogglePause}
                className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 shrink-0"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{paused ? copy.resumeBtn : copy.pauseBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={stopRecording}
              className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{copy.stopBtn}</span>
            </button>
          </div>
        </div>
      )}

      {recordedUrl && !recording && (
        <div className="space-y-3">
          <audio controls src={recordedUrl} className="w-full h-10" />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={copy.titlePlaceholder}
            className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3 py-1.5 text-base sm:text-sm"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={copy.descPlaceholder}
            className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-xs"
          />
          {uploading && progress > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                <span>{copy.uploadingLabel}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--app-surface)' }}>
                <div
                  className="h-full transition-all"
                  style={{ width: `${progress}%`, backgroundColor: 'var(--app-primary)' }}
                />
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading || disabled}
              onClick={() => void handleUpload()}
              className="app-btn-primary min-h-[44px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{uploading ? copy.uploadingLabel : copy.saveBtn}</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={handleReset}
              className="app-btn-secondary min-h-[44px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.discardBtn}</span>
            </button>
          </div>
        </div>
      )}

      {!recording && !recordedUrl && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={disabled || !recorderSupported}
            onClick={() => void startRecording()}
            className="app-btn-secondary min-h-[44px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            <Mic className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>{copy.recordBtn}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac"
            onChange={(e) => {
              handleSelectAudioFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="app-btn-secondary min-h-[44px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>{copy.uploadAudioBtn}</span>
          </button>
        </div>
      )}
    </div>
  );
}
