import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  Lock,
  Eye,
  Timer,
  X,
  Send,
  Upload,
  Flame,
} from 'lucide-react';
import type { RichContentPayload } from '../types/bitter';
import type { Translations } from '../i18n/translations';

export const STICKER_PACK = [
  { id: 'stk_pulse', label: 'Cyber Hello', emoji: '👋', bg: 'from-[#1B3A2C] to-[#0E1E2B]', ring: '#B8E938' },
  { id: 'stk_shield', label: 'Encrypted', emoji: '🛡️', bg: 'from-[#133245] to-[#0D1826]', ring: '#38BDF8' },
  { id: 'stk_rocket', label: 'Launch', emoji: '🚀', bg: 'from-[#2A1F44] to-[#111728]', ring: '#A78BFA' },
  { id: 'stk_fire', label: 'Fire', emoji: '🔥', bg: 'from-[#422019] to-[#1B1218]', ring: '#FB923C' },
  { id: 'stk_ghost', label: 'Ghost Mode', emoji: '👻', bg: 'from-[#1C2738] to-[#0B1018]', ring: '#94A3B8' },
  { id: 'stk_laugh', label: 'Haha', emoji: '😂', bg: 'from-[#3B3314] to-[#17181E]', ring: '#FACC15' },
  { id: 'stk_heart', label: 'Love', emoji: '💚', bg: 'from-[#153624] to-[#0B1618]', ring: '#4ADE80' },
  { id: 'stk_mind', label: 'Mindblown', emoji: '🤯', bg: 'from-[#3A1934] to-[#131422]', ring: '#F472B6' },
  { id: 'stk_cool', label: 'Cool', emoji: '😎', bg: 'from-[#112E3B] to-[#0A131E]', ring: '#22D3EE' },
  { id: 'stk_coffee', label: 'Coffee', emoji: '☕', bg: 'from-[#312219] to-[#14131A]', ring: '#FBBF24' },
  { id: 'stk_key', label: 'Key Verified', emoji: '🔑', bg: 'from-[#253615] to-[#0E161A]', ring: '#B8E938' },
  { id: 'stk_100', label: '100%', emoji: '💯', bg: 'from-[#3E1722] to-[#15111B]', ring: '#FB7185' },
];

export const GIF_PACK = [
  { id: 'gif_matrix', label: 'Cipher Flow', accent: '#B8E938', secondary: '#22D3EE' },
  { id: 'gif_radar', label: 'Node Scan', accent: '#38BDF8', secondary: '#818CF8' },
  { id: 'gif_heart', label: 'Neon Pulse', accent: '#F472B6', secondary: '#FB7185' },
  { id: 'gif_warp', label: 'Hyper Jump', accent: '#A78BFA', secondary: '#38BDF8' },
  { id: 'gif_flame', label: 'Overdrive', accent: '#FB923C', secondary: '#FACC15' },
  { id: 'gif_stealth', label: 'Stealth Lock', accent: '#34D399', secondary: '#B8E938' },
];

export const AnimatedStickerGraphic: React.FC<{
  stickerId: string;
  size?: 'sm' | 'lg';
}> = ({ stickerId, size = 'lg' }) => {
  const item = STICKER_PACK.find((s) => s.id === stickerId) || STICKER_PACK[0];
  const dim = size === 'sm' ? 'w-14 h-14' : 'w-28 h-28';
  const textDim = size === 'sm' ? 'text-2xl' : 'text-5xl';

  return (
    <div
      className={`${dim} rounded-2xl bg-gradient-to-br ${item.bg} border flex flex-col items-center justify-center relative overflow-hidden select-none`}
      style={{ borderColor: `${item.ring}55` }}
    >
      <div
        className="absolute inset-0 opacity-20 animate-pulse"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${item.ring}, transparent 70%)`,
        }}
      />
      <span className={`${textDim} relative z-10 drop-shadow`}>{item.emoji}</span>
      {size === 'lg' && (
        <span
          className="mt-1 text-[10px] font-mono uppercase tracking-wider relative z-10"
          style={{ color: item.ring }}
        >
          {item.label}
        </span>
      )}
    </div>
  );
};

export const AnimatedGifGraphic: React.FC<{
  gifId: string;
  label: string;
  customUrl?: string;
  compact?: boolean;
}> = ({ gifId, label, customUrl, compact = false }) => {
  const preset = GIF_PACK.find((g) => g.id === gifId) || GIF_PACK[0];

  if (customUrl) {
    return (
      <img
        src={customUrl}
        alt={label}
        referrerPolicy="no-referrer"
        className={`${
          compact ? 'w-full h-24' : 'max-w-[240px] max-h-[200px]'
        } rounded-xl object-cover border border-[#243448]`}
      />
    );
  }

  return (
    <div
      className={`${
        compact ? 'w-full h-20' : 'w-52 h-32'
      } rounded-xl bg-[#070C14] border border-[#223247] relative overflow-hidden flex items-center justify-center`}
    >
      <svg
        viewBox="0 0 200 120"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`grad-${gifId}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={preset.accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={preset.secondary} stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <rect width="200" height="120" fill={`url(#grad-${gifId})`} />
        <circle
          cx="100"
          cy="60"
          r="22"
          fill="none"
          stroke={preset.accent}
          strokeWidth="2"
        >
          <animate
            attributeName="r"
            values="14;44;14"
            dur="2.2s"
            repeatCount="indefinite"
          />
          <animate
            attributeName="opacity"
            values="0.9;0.15;0.9"
            dur="2.2s"
            repeatCount="indefinite"
          />
        </circle>
        <circle
          cx="100"
          cy="60"
          r="10"
          fill="none"
          stroke={preset.secondary}
          strokeWidth="2"
        >
          <animate
            attributeName="r"
            values="32;12;32"
            dur="1.8s"
            repeatCount="indefinite"
          />
        </circle>
        <line
          x1="0"
          y1="60"
          x2="200"
          y2="60"
          stroke={preset.accent}
          strokeOpacity="0.25"
          strokeDasharray="6 6"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="0;24"
            dur="1s"
            repeatCount="indefinite"
          />
        </line>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="font-display text-xs font-bold tracking-wide text-white drop-shadow">
          {label}
        </span>
        <span
          className="text-[10px] font-mono mt-0.5"
          style={{ color: preset.accent }}
        >
          GIF
        </span>
      </div>
    </div>
  );
};

interface StickerGifPickerProps {
  t: Translations;
  onSelectSticker: (stickerId: string, label: string) => void;
  onSelectGif: (gifId: string, label: string, customUrl?: string) => void;
  onClose: () => void;
}

export const StickerGifPicker: React.FC<StickerGifPickerProps> = ({
  t,
  onSelectSticker,
  onSelectGif,
  onClose,
}) => {
  const [tab, setTab] = useState<'stickers' | 'gifs'>('stickers');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleCustomGif = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelectGif('custom_gif', file.name.slice(0, 18), reader.result);
        onClose();
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="w-72 sm:w-80 rounded-2xl bg-[#0D1420]/95 backdrop-blur-xl border border-[#223248] shadow-2xl overflow-hidden">
      <div className="p-2 border-b border-[#1A2638] flex items-center justify-between gap-2">
        <div className="flex gap-1 bg-[#070B12] p-1 rounded-lg flex-1">
          <button
            type="button"
            onClick={() => setTab('stickers')}
            className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
              tab === 'stickers'
                ? 'bg-[#192638] text-[#B8E938]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.stickers}
          </button>
          <button
            type="button"
            onClick={() => setTab('gifs')}
            className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors ${
              tab === 'gifs'
                ? 'bg-[#192638] text-[#B8E938]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.gifs}
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-slate-200"
          aria-label={t.close}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === 'stickers' ? (
        <div className="p-3 grid grid-cols-4 gap-2 max-h-64 overflow-y-auto">
          {STICKER_PACK.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectSticker(s.id, s.label);
                onClose();
              }}
              className="flex flex-col items-center hover:scale-105 transition-transform"
              title={s.label}
            >
              <AnimatedStickerGraphic stickerId={s.id} size="sm" />
            </button>
          ))}
        </div>
      ) : (
        <div className="p-3 space-y-2.5 max-h-64 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2">
            {GIF_PACK.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onSelectGif(g.id, g.label);
                  onClose();
                }}
                className="hover:opacity-90 transition-opacity"
              >
                <AnimatedGifGraphic gifId={g.id} label={g.label} compact />
              </button>
            ))}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/gif,image/webp"
            onChange={handleCustomGif}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-2 px-3 rounded-lg bg-[#070B12] border border-dashed border-[#243448] hover:border-[#B8E938] text-xs text-slate-300 inline-flex items-center justify-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload .GIF
          </button>
        </div>
      )}
    </div>
  );
};

export const VoiceNotePlayer: React.FC<{
  audioDataUrl: string;
  durationSec: number;
}> = ({ audioDataUrl, durationSec }) => {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(audioDataUrl);
    audioRef.current = audio;
    audio.onended = () => {
      setPlaying(false);
      setProgress(0);
    };
    audio.ontimeupdate = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };
    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, [audioDataUrl]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().catch(() => setPlaying(false));
      setPlaying(true);
    }
  };

  return (
    <div className="flex items-center gap-3 min-w-[200px] py-1">
      <button
        type="button"
        onClick={toggle}
        className="w-9 h-9 rounded-full bg-[#B8E938] text-[#070C14] flex items-center justify-center shrink-0 hover:bg-[#c8f355]"
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>
      <div className="flex-1 space-y-1.5">
        <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-[#B8E938] transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
          <span>Voice Note</span>
          <span>{durationSec}s</span>
        </div>
      </div>
    </div>
  );
};

interface MediaComposerModalProps {
  t: Translations;
  media: { mediaType: 'image' | 'video'; dataUrl: string; name: string } | null;
  onClose: () => void;
  onSend: (opts: {
    viewOnce: boolean;
    viewDurationSec: number;
    ttlSeconds: number;
    caption: string;
  }) => void;
}

export const MediaComposerModal: React.FC<MediaComposerModalProps> = ({
  t,
  media,
  onClose,
  onSend,
}) => {
  const [viewOnce, setViewOnce] = useState(true);
  const [viewDurationSec, setViewDurationSec] = useState(10);
  const [ttlSeconds, setTtlSeconds] = useState(0);
  const [caption, setCaption] = useState('');

  if (!media) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D1420] border border-[#223248] overflow-hidden space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-100">
            {t.sendPhotoVideo}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl overflow-hidden bg-[#06090F] border border-[#1A2638] max-h-60 flex items-center justify-center">
          {media.mediaType === 'image' ? (
            <img
              src={media.dataUrl}
              alt={media.name}
              referrerPolicy="no-referrer"
              className="max-h-60 object-contain"
            />
          ) : (
            <video
              src={media.dataUrl}
              controls
              className="max-h-60 w-full"
            />
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-[#070B12] border border-[#1A2638]">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <Flame className="w-4 h-4 text-[#B8E938]" />
              <span>{t.viewOnceToggle}</span>
            </div>
            <button
              type="button"
              onClick={() => setViewOnce(!viewOnce)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                viewOnce
                  ? 'bg-[#B8E938] text-[#070C14]'
                  : 'bg-[#162030] text-slate-300'
              }`}
            >
              {viewOnce ? 'ON (1x)' : 'OFF'}
            </button>
          </div>

          {viewOnce ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Timer className="w-3.5 h-3.5" />
                <span>{t.timerLabel} (when opened)</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[5, 10, 30, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setViewDurationSec(sec)}
                    className={`py-1.5 rounded-lg text-xs font-mono ${
                      viewDurationSec === sec
                        ? 'bg-[#B8E938] text-[#070C14] font-semibold'
                        : 'bg-[#070B12] border border-[#1A2638] text-slate-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Timer className="w-3.5 h-3.5" />
                <span>{t.timerLabel}</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { l: 'Off', s: 0 },
                  { l: '30s', s: 30 },
                  { l: '5m', s: 300 },
                  { l: '1h', s: 3600 },
                ].map((opt) => (
                  <button
                    key={opt.s}
                    type="button"
                    onClick={() => setTtlSeconds(opt.s)}
                    className={`py-1.5 rounded-lg text-xs font-mono ${
                      ttlSeconds === opt.s
                        ? 'bg-[#B8E938] text-[#070C14] font-semibold'
                        : 'bg-[#070B12] border border-[#1A2638] text-slate-300'
                    }`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>
          )}

          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={t.captionPlaceholder}
            className="w-full bg-[#070B12] border border-[#1A2638] focus:border-[#B8E938] focus:outline-none rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#162030] text-xs text-slate-300"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() =>
              onSend({
                viewOnce,
                viewDurationSec,
                ttlSeconds,
                caption: caption.trim(),
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#070C14] text-xs font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            {t.sendMedia}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ViewOnceLightbox: React.FC<{
  media: Extract<RichContentPayload, { kind: 'media' }> | null;
  onConsumeAndClose: () => void;
}> = ({ media, onConsumeAndClose }) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(
    media?.viewDurationSec || 10
  );

  useEffect(() => {
    if (!media) return;
    const total = media.viewDurationSec || 10;
    setSecondsLeft(total);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onConsumeAndClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [media, onConsumeAndClose]);

  if (!media) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-2xl flex items-center justify-between mb-4">
        <div className="inline-flex items-center gap-2 text-xs font-mono text-[#B8E938]">
          <Flame className="w-4 h-4" />
          <span>VIEW ONCE · SELF-DESTRUCT IN {secondsLeft}s</span>
        </div>
        <button
          type="button"
          onClick={onConsumeAndClose}
          className="px-3 py-1.5 rounded-lg bg-[#162030] text-xs text-slate-200 hover:text-white"
        >
          Close & Erase
        </button>
      </div>

      <div className="max-w-2xl max-h-[75vh] rounded-2xl overflow-hidden border border-[#223248] bg-[#070B12]">
        {media.mediaType === 'image' ? (
          <img
            src={media.dataUrl}
            alt="View once media"
            referrerPolicy="no-referrer"
            className="max-h-[75vh] object-contain"
          />
        ) : (
          <video
            src={media.dataUrl}
            autoPlay
            controls
            className="max-h-[75vh] w-full"
          />
        )}
      </div>
      {media.caption && (
        <p className="mt-3 text-sm text-slate-200">{media.caption}</p>
      )}
    </div>
  );
};

export const RichMessageContent: React.FC<{
  t: Translations;
  text: string;
  rich?: RichContentPayload;
  viewedOnce?: boolean;
  isMine: boolean;
  onOpenViewOnce: (media: Extract<RichContentPayload, { kind: 'media' }>) => void;
}> = ({ t, text, rich, viewedOnce, isMine, onOpenViewOnce }) => {
  if (!rich || rich.kind === 'text') {
    return (
      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
        {text}
      </p>
    );
  }

  if (rich.kind === 'sticker') {
    return <AnimatedStickerGraphic stickerId={rich.stickerId} size="lg" />;
  }

  if (rich.kind === 'gif') {
    return (
      <AnimatedGifGraphic
        gifId={rich.gifId}
        label={rich.label}
        customUrl={rich.customUrl}
      />
    );
  }

  if (rich.kind === 'voice') {
    return (
      <VoiceNotePlayer
        audioDataUrl={rich.audioDataUrl}
        durationSec={rich.durationSec}
      />
    );
  }

  if (rich.kind === 'media') {
    if (rich.viewOnce) {
      if (viewedOnce) {
        return (
          <div className="flex items-center gap-2 py-1.5 px-2 rounded-lg bg-black/25 text-xs text-slate-400 italic">
            <Lock className="w-3.5 h-3.5" />
            <span>{t.mediaViewedExpired}</span>
          </div>
        );
      }

      if (isMine) {
        return (
          <div className="flex items-center gap-2 py-1.5 px-2.5 rounded-lg bg-black/25 text-xs text-[#B8E938]">
            <Flame className="w-3.5 h-3.5" />
            <span>
              {rich.mediaType === 'video' ? t.viewOnceVideo : t.viewOncePhoto} (
              {rich.viewDurationSec || 10}s)
            </span>
          </div>
        );
      }

      return (
        <button
          type="button"
          onClick={() => onOpenViewOnce(rich)}
          className="flex items-center gap-2.5 py-2 px-3 rounded-xl bg-[#0B121D] border border-[#B8E938]/50 hover:border-[#B8E938] text-xs font-medium text-[#B8E938] transition-colors"
        >
          <Eye className="w-4 h-4" />
          <span>{t.tapToViewOnce}</span>
          <span className="font-mono text-[10px] text-slate-400">
            {rich.viewDurationSec || 10}s
          </span>
        </button>
      );
    }

    return (
      <div className="space-y-1.5">
        {rich.mediaType === 'image' ? (
          <img
            src={rich.dataUrl}
            alt={rich.caption || 'Photo'}
            referrerPolicy="no-referrer"
            className="max-w-[260px] max-h-[260px] rounded-xl object-cover border border-white/10"
          />
        ) : (
          <video
            src={rich.dataUrl}
            controls
            className="max-w-[260px] max-h-[240px] rounded-xl border border-white/10"
          />
        )}
        {rich.caption && (
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {rich.caption}
          </p>
        )}
      </div>
    );
  }

  return (
    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
      {text}
    </p>
  );
};
