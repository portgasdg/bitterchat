import React, { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  ShieldCheck,
  Timer,
  Eye,
  KeyRound,
  Check,
  CheckCheck,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import type {
  BitterIdentity,
  DecryptedMessage,
  PeerContact,
  PublicKeyBundle,
  RichContentPayload,
} from '../types/bitter';
import type { Translations } from '../i18n/translations';
import { UserAvatar } from './UserAvatar';
import { RichComposer } from './RichComposer';
import { RichMessageContent, ViewOnceLightbox } from './RichMediaWidgets';

interface ChatViewportProps {
  t: Translations;
  identity: BitterIdentity;
  peer: PeerContact;
  messages: DecryptedMessage[];
  relayConnected: boolean;
  onSendRichMessage: (
    peerFingerprint: string,
    payload: RichContentPayload,
    overrideTtlSec?: number
  ) => Promise<void>;
  onConsumeViewOnce: (peerFingerprint: string, messageId: string) => void;
  onChangeTtl: (peerFingerprint: string, ttlSeconds: number) => void;
  onToggleVerified: (fingerprint: string) => void;
  onOpenKeyIdModal: () => void;
  onViewPeerProfile: (bundle: PublicKeyBundle) => void;
  onBackMobile?: () => void;
}

const TTL_OPTIONS = [
  { label: 'Off', seconds: 0 },
  { label: '30s', seconds: 30 },
  { label: '5m', seconds: 300 },
  { label: '1h', seconds: 3600 },
];

export const ChatViewport: React.FC<ChatViewportProps> = ({
  t,
  peer,
  messages,
  relayConnected,
  onSendRichMessage,
  onConsumeViewOnce,
  onChangeTtl,
  onToggleVerified,
  onOpenKeyIdModal,
  onViewPeerProfile,
  onBackMobile,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showCipher, setShowCipher] = useState(false);
  const [activeViewOnce, setActiveViewOnce] = useState<{
    messageId: string;
    media: Extract<RichContentPayload, { kind: 'media' }>;
  } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, peer.fingerprint]);

  useEffect(() => {
    const hasExpiring = messages.some((m) => m.expiresAt);
    if (!hasExpiring) return;
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [messages]);

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#06090F] h-full relative">
      {/* Futuristic Header */}
      <div className="h-14 px-4 sm:px-5 border-b border-[#182232] bg-[#0B111B]/95 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              className="md:hidden p-1.5 -ml-1 text-slate-300 hover:text-slate-100"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onViewPeerProfile(peer.bundle)}
            className="flex items-center gap-3 min-w-0 text-left"
          >
            <UserAvatar
              fingerprint={peer.fingerprint}
              avatarUrl={peer.avatarUrl}
              alias={peer.alias}
              size={38}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-slate-100 truncate">
                  {peer.alias}
                </span>
                {peer.verified && (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#B8E938] shrink-0" />
                )}
              </div>
              <div className="text-xs text-slate-400 truncate">
                {peer.online ? t.online : t.offline}
                {peer.ttlSeconds > 0 ? ` · ${peer.ttlSeconds}s timer` : ''}
              </div>
            </div>
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-2 rounded-lg text-slate-300 hover:bg-[#162030] hover:text-slate-100 transition-colors"
            aria-label="Chat options"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl bg-[#0D1420] border border-[#223248] py-1.5 shadow-2xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowSafetyModal(true);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-200 hover:bg-[#162030]"
                >
                  <ShieldCheck className="w-4 h-4 text-[#B8E938]" />
                  <span>{t.verifySafety}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenKeyIdModal();
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-200 hover:bg-[#162030]"
                >
                  <KeyRound className="w-4 h-4 text-[#22D3EE]" />
                  <span>{t.exchangeKeyId}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCipher(!showCipher);
                    setMenuOpen(false);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-200 hover:bg-[#162030]"
                >
                  <Eye className="w-4 h-4 text-slate-400" />
                  <span>{showCipher ? t.hideCipher : t.inspectCipher}</span>
                </button>
                <div className="my-1 border-t border-[#1A2638]" />
                <div className="px-4 py-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Timer className="w-3.5 h-3.5" />
                    <span>{t.disappearingTimer}</span>
                  </div>
                  <div className="flex gap-1">
                    {TTL_OPTIONS.map((opt) => (
                      <button
                        key={opt.seconds}
                        type="button"
                        onClick={() => {
                          onChangeTtl(peer.fingerprint, opt.seconds);
                          setMenuOpen(false);
                        }}
                        className={`flex-1 py-1 rounded-md text-[11px] font-medium ${
                          peer.ttlSeconds === opt.seconds
                            ? 'bg-[#B8E938] text-[#06090F]'
                            : 'bg-[#06090F] text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showSafetyModal && (
        <div className="px-5 py-4 bg-[#0D1420] border-b border-[#1E2B3E] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-200">
              {t.verifySafety} · {peer.alias}
            </div>
            <pre className="font-mono text-xs text-slate-300 whitespace-pre-wrap">
              {peer.safetyNumber}
            </pre>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleVerified(peer.fingerprint)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                peer.verified
                  ? 'bg-emerald-950/60 border border-emerald-700 text-emerald-300'
                  : 'bg-[#B8E938] text-[#06090F]'
              }`}
            >
              {peer.verified ? 'Verified' : 'Verify'}
            </button>
            <button
              type="button"
              onClick={() => setShowSafetyModal(false)}
              className="px-3 py-1.5 rounded-lg bg-[#162030] text-xs text-slate-300"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-2.5">
        <div className="text-center pb-3">
          <span className="text-xs text-slate-500">{t.encryptedNotice}</span>
        </div>

        {messages.map((msg) => {
          const isOut = msg.direction === 'out';
          const remainingSec = msg.expiresAt
            ? Math.max(0, Math.ceil((msg.expiresAt - nowTick) / 1000))
            : null;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isOut ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[84%] sm:max-w-md rounded-2xl px-3.5 py-2.5 border ${
                  isOut
                    ? 'bg-[#122620] border-[#1F4234] text-slate-100 rounded-br-sm'
                    : 'bg-[#0D1624] border-[#1B293E] text-slate-100 rounded-bl-sm'
                }`}
              >
                <RichMessageContent
                  t={t}
                  text={msg.text}
                  rich={msg.rich}
                  viewedOnce={msg.viewedOnce}
                  isMine={isOut}
                  onOpenViewOnce={(media) =>
                    setActiveViewOnce({ messageId: msg.id, media })
                  }
                />

                <div className="mt-1 flex items-center justify-end gap-1.5 text-[11px] text-slate-400 font-mono">
                  {remainingSec !== null && (
                    <span className="text-amber-300 mr-1">{remainingSec}s</span>
                  )}
                  <span>
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {isOut && (
                    <span>
                      {msg.deliveryStatus === 'delivered' && (
                        <CheckCheck className="w-3.5 h-3.5 text-[#B8E938]" />
                      )}
                      {msg.deliveryStatus === 'queued' && (
                        <Clock className="w-3 h-3 text-amber-400" />
                      )}
                      {msg.deliveryStatus === 'sending' && (
                        <Check className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </span>
                  )}
                </div>

                {showCipher && (
                  <div className="mt-2 pt-2 border-t border-white/10 text-[10px] font-mono text-slate-400 break-all">
                    {msg.envelope.ciphertext.slice(0, 72)}...
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <RichComposer
        t={t}
        disabled={!relayConnected}
        placeholder={relayConnected ? t.writeMessage : 'Connecting...'}
        onSendRich={(payload, overrideTtl) =>
          onSendRichMessage(peer.fingerprint, payload, overrideTtl)
        }
      />

      <ViewOnceLightbox
        media={activeViewOnce?.media || null}
        onConsumeAndClose={() => {
          if (activeViewOnce) {
            onConsumeViewOnce(peer.fingerprint, activeViewOnce.messageId);
            setActiveViewOnce(null);
          }
        }}
      />
    </div>
  );
};
