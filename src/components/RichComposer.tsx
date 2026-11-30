import React, { useState, useRef } from 'react';
import {
  Send,
  Smile,
  Paperclip,
  Mic,
  Square,
  Trash2,
} from 'lucide-react';
import type { RichContentPayload } from '../types/bitter';
import type { Translations } from '../i18n/translations';
import { MediaComposerModal, StickerGifPicker } from './RichMediaWidgets';

interface RichComposerProps {
  t: Translations;
  disabled?: boolean;
  disabledNotice?: string | null;
  placeholder: string;
  onSendRich: (
    payload: RichContentPayload,
    ttlSeconds?: number
  ) => Promise<void>;
}

async function compressImageDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', 0.82));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const RichComposer: React.FC<RichComposerProps> = ({
  t,
  disabled = false,
  disabledNotice = null,
  placeholder,
  onSendRich,
}) => {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingMedia, setPendingMedia] = useState<{
    mediaType: 'image' | 'video';
    dataUrl: string;
    name: string;
  } | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Voice Note recording
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (disabled || !draft.trim() || sending) return;
    const text = draft.trim();
    setSending(true);
    setDraft('');
    try {
      await onSendRich({ kind: 'text', text });
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setMediaError('Unsupported file type.');
      return;
    }

    if (isVideo && file.size > 2.6 * 1024 * 1024) {
      setMediaError('Video must be under 2.5 MB for relay encryption.');
      return;
    }

    try {
      if (isImage && file.type !== 'image/gif') {
        const compressed = await compressImageDataUrl(file);
        setPendingMedia({
          mediaType: 'image',
          dataUrl: compressed,
          name: file.name,
        });
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setPendingMedia({
              mediaType: isVideo ? 'video' : 'image',
              dataUrl: reader.result,
              name: file.name,
            });
          }
        };
        reader.readAsDataURL(file);
      }
    } catch {
      setMediaError('Could not load selected media.');
    }
  };

  const startRecording = async () => {
    setMediaError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordSecRef.current = 0;
      setRecordSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);

      timerRef.current = setInterval(() => {
        recordSecRef.current += 1;
        setRecordSec(recordSecRef.current);
        if (recordSecRef.current >= 45) {
          stopAndSendVoice();
        }
      }, 1000);
    } catch {
      setMediaError('Microphone permission denied or unavailable.');
    }
  };

  const cancelRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.onstop = () => {
        rec.stream.getTracks().forEach((tr) => tr.stop());
      };
      rec.stop();
    }
    audioChunksRef.current = [];
    setRecording(false);
    setRecordSec(0);
  };

  const stopAndSendVoice = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const rec = mediaRecorderRef.current;
    const duration = Math.max(1, recordSecRef.current);
    if (!rec) return;

    rec.onstop = () => {
      rec.stream.getTracks().forEach((tr) => tr.stop());
      const blob = new Blob(audioChunksRef.current, {
        type: rec.mimeType || 'audio/webm',
      });
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          await onSendRich({
            kind: 'voice',
            audioDataUrl: reader.result,
            durationSec: duration,
          });
        }
      };
      reader.readAsDataURL(blob);
      audioChunksRef.current = [];
    };
    rec.stop();
    setRecording(false);
    setRecordSec(0);
  };

  if (disabledNotice) {
    return (
      <div className="px-4 py-3.5 border-t border-[#182232] bg-[#0B111B] text-center text-xs text-slate-400">
        {disabledNotice}
      </div>
    );
  }

  return (
    <div className="px-4 py-3 border-t border-[#182232] bg-[#0B111B]/95 relative">
      {mediaError && (
        <div className="mb-2 px-3 py-1.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200 max-w-4xl mx-auto">
          {mediaError}
        </div>
      )}

      {pickerOpen && (
        <div className="absolute bottom-16 left-4 z-30">
          <StickerGifPicker
            t={t}
            onClose={() => setPickerOpen(false)}
            onSelectSticker={(stickerId, label) =>
              onSendRich({ kind: 'sticker', stickerId, label })
            }
            onSelectGif={(gifId, label, customUrl) =>
              onSendRich({ kind: 'gif', gifId, label, customUrl })
            }
          />
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {recording ? (
        <div className="flex items-center justify-between gap-3 max-w-4xl mx-auto py-1">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs font-mono text-red-300">
              {t.recording} {recordSec}s
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelRecording}
              className="p-2 rounded-full bg-[#162030] text-slate-300 hover:text-red-300"
              aria-label={t.cancel}
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={stopAndSendVoice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B8E938] text-[#070C14] text-xs font-semibold"
            >
              <Square className="w-3.5 h-3.5" />
              Send Voice
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSendText}
          className="flex items-end gap-2 max-w-4xl mx-auto"
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => setPickerOpen(!pickerOpen)}
            className={`p-2.5 rounded-full transition-colors shrink-0 ${
              pickerOpen
                ? 'bg-[#1B283A] text-[#B8E938]'
                : 'text-slate-400 hover:text-slate-100 hover:bg-[#162030]'
            }`}
            aria-label="Stickers & GIFs"
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="p-2.5 rounded-full text-slate-400 hover:text-slate-100 hover:bg-[#162030] transition-colors shrink-0"
            aria-label={t.sendPhotoVideo}
          >
            <Paperclip className="w-5 h-5" />
          </button>

          <textarea
            rows={1}
            value={draft}
            disabled={disabled}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="flex-1 resize-none bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-2xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 max-h-32"
          />

          {draft.trim() ? (
            <button
              type="submit"
              disabled={disabled || sending}
              className="w-10 h-10 rounded-full bg-[#B8E938] hover:bg-[#c8f355] text-[#070C14] flex items-center justify-center transition-colors disabled:opacity-40 shrink-0"
              aria-label="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={startRecording}
              className="w-10 h-10 rounded-full bg-[#162233] hover:bg-[#1E2F47] text-[#B8E938] flex items-center justify-center transition-colors disabled:opacity-40 shrink-0"
              aria-label={t.voiceNote}
            >
              <Mic className="w-4 h-4" />
            </button>
          )}
        </form>
      )}

      <MediaComposerModal
        t={t}
        media={pendingMedia}
        onClose={() => setPendingMedia(null)}
        onSend={async ({ viewOnce, viewDurationSec, ttlSeconds, caption }) => {
          if (!pendingMedia) return;
          const payload: RichContentPayload = {
            kind: 'media',
            mediaType: pendingMedia.mediaType,
            dataUrl: pendingMedia.dataUrl,
            caption: caption || undefined,
            viewOnce,
            viewDurationSec: viewOnce ? viewDurationSec : undefined,
          };
          setPendingMedia(null);
          await onSendRich(payload, !viewOnce && ttlSeconds > 0 ? ttlSeconds : undefined);
        }}
      />
    </div>
  );
};
