import React, { useState, useRef, useEffect } from 'react';
import {
  Hash,
  Lock,
  Copy,
  Check,
  UserPlus,
  LogOut,
  Eye,
  MoreVertical,
  ArrowLeft,
  Shield,
  Pin,
  Trash2,
  Megaphone,
} from 'lucide-react';
import type {
  ChannelChatMessage,
  PeerContact,
  PublicKeyBundle,
  RelayChannel,
  RichContentPayload,
} from '../types/bitter';
import type { Translations } from '../i18n/translations';
import { encodeGroupInviteToken } from '../crypto/bitterCrypto';
import { UserAvatar } from './UserAvatar';
import { RichComposer } from './RichComposer';
import { RichMessageContent, ViewOnceLightbox } from './RichMediaWidgets';
import { ChannelAdminModal } from './ChannelAdminModal';

interface ChannelViewportProps {
  t: Translations;
  myFingerprint: string;
  channel: RelayChannel;
  messages: ChannelChatMessage[];
  contacts: PeerContact[];
  relayConnected: boolean;
  onJoinChannel: (channel: RelayChannel) => void;
  onLeaveChannel: (channelId: string) => void;
  onSendRichMessage: (
    channel: RelayChannel,
    payload: RichContentPayload,
    ttlSeconds?: number
  ) => Promise<void>;
  onConsumeViewOnce: (channelId: string, messageId: string) => void;
  onStartPrivateChatWithBundle: (bundle: PublicKeyBundle) => Promise<void>;
  onViewUserProfile: (bundle: PublicKeyBundle) => void;
  onInviteContactToGroup: (
    contactFingerprint: string,
    channel: RelayChannel
  ) => Promise<void>;
  onUpdateChannelSettings: (opts: {
    channelId: string;
    name: string;
    description: string;
    broadcastOnly: boolean;
    slowModeSec: number;
  }) => void;
  onModAction: (opts: {
    channelId: string;
    action:
      | 'kick'
      | 'ban'
      | 'unban'
      | 'mute'
      | 'unmute'
      | 'promote'
      | 'demote'
      | 'pin'
      | 'unpin'
      | 'delete_message';
    targetFingerprint?: string;
    messageId?: string;
  }) => void;
  onBackMobile?: () => void;
}

export const ChannelViewport: React.FC<ChannelViewportProps> = ({
  t,
  myFingerprint,
  channel,
  messages,
  contacts,
  relayConnected,
  onJoinChannel,
  onLeaveChannel,
  onSendRichMessage,
  onConsumeViewOnce,
  onViewUserProfile,
  onInviteContactToGroup,
  onUpdateChannelSettings,
  onModAction,
  onBackMobile,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [showCipher, setShowCipher] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showInvitePicker, setShowInvitePicker] = useState(false);
  const [invitedFp, setInvitedFp] = useState<string | null>(null);
  const [activeViewOnce, setActiveViewOnce] = useState<{
    messageId: string;
    media: Extract<RichContentPayload, { kind: 'media' }>;
  } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const bottomRef = useRef<HTMLDivElement>(null);

  const isAdmin =
    channel.creatorFingerprint === myFingerprint ||
    channel.admins.includes(myFingerprint);
  const isMuted = channel.muted.includes(myFingerprint);
  const isBanned = channel.banned.includes(myFingerprint);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, channel.id]);

  useEffect(() => {
    const hasExpiring = messages.some((m) => m.expiresAt);
    if (!hasExpiring) return;
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [messages]);

  const handleCopyGroupInvite = async () => {
    if (!channel.isPrivate || !channel.groupKeyB64) return;
    const token = encodeGroupInviteToken({
      type: 'bitter-group-invite',
      channelId: channel.id,
      name: channel.name,
      description: channel.description,
      channelType: channel.channelType,
      groupKeyB64: channel.groupKeyB64,
    });
    await navigator.clipboard.writeText(token);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  const handleInviteFriend = async (fp: string) => {
    await onInviteContactToGroup(fp, channel);
    setInvitedFp(fp);
    setTimeout(() => setInvitedFp(null), 2000);
  };

  const pinnedMsg = channel.pinnedMessageId
    ? messages.find((m) => m.id === channel.pinnedMessageId)
    : null;

  let disabledNotice: string | null = null;
  if (isBanned) disabledNotice = t.bannedNotice;
  else if (isMuted) disabledNotice = t.mutedNotice;
  else if (channel.broadcastOnly && !isAdmin) disabledNotice = t.broadcastOnlyNotice;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#06090F] h-full">
      {/* Futuristic Channel Header */}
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
          <div className="w-9 h-9 rounded-full bg-[#131E2E] border border-[#223248] flex items-center justify-center shrink-0">
            {channel.isPrivate ? (
              <Lock className="w-4 h-4 text-[#B8E938]" />
            ) : channel.channelType === 'channel' ? (
              <Megaphone className="w-4 h-4 text-[#22D3EE]" />
            ) : (
              <Hash className="w-4 h-4 text-[#B8E938]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-100 truncate">
              {channel.name}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {channel.memberCount} {t.members} ·{' '}
              {channel.isPrivate
                ? t.encryptedGroup
                : channel.channelType === 'channel'
                ? t.publicChannel
                : t.publicGroup}
              {channel.slowModeSec > 0 ? ` · ${channel.slowModeSec}s slow` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131E2E] border border-[#223248] hover:border-[#B8E938] text-xs font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-[#B8E938]" />
              <span className="hidden sm:inline">{t.manageChannel}</span>
            </button>
          )}

          {channel.isPrivate && channel.groupKeyB64 && (
            <button
              type="button"
              onClick={() => setShowInvitePicker(!showInvitePicker)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131E2E] hover:bg-[#1C2B40] text-xs font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span className="hidden sm:inline">{t.inviteFriend}</span>
            </button>
          )}

          {!channel.joined ? (
            <button
              type="button"
              onClick={() => onJoinChannel(channel)}
              className="px-4 py-1.5 rounded-lg bg-[#B8E938] text-[#06090F] text-xs font-semibold"
            >
              {t.join}
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-2 rounded-lg text-slate-300 hover:bg-[#162030] hover:text-slate-100 transition-colors"
                aria-label="Channel menu"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-11 z-30 w-52 rounded-xl bg-[#0D1420] border border-[#223248] py-1.5 shadow-2xl text-xs">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setAdminOpen(true);
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-200 hover:bg-[#162030]"
                      >
                        <Shield className="w-4 h-4 text-[#B8E938]" />
                        <span>{t.manageChannel}</span>
                      </button>
                    )}
                    {channel.isPrivate && channel.groupKeyB64 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            handleCopyGroupInvite();
                            setMenuOpen(false);
                          }}
                          className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-slate-200 hover:bg-[#162030]"
                        >
                          {copiedInvite ? (
                            <Check className="w-4 h-4 text-[#B8E938]" />
                          ) : (
                            <Copy className="w-4 h-4 text-slate-400" />
                          )}
                          <span>{t.copyInvite}</span>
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
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onLeaveChannel(channel.id);
                        setMenuOpen(false);
                      }}
                      className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-red-300 hover:bg-[#162030]"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t.leaveChannel}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Pinned Message Banner */}
      {pinnedMsg && (
        <div className="px-5 py-2 bg-[#0D1624] border-b border-[#1A2638] flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Pin className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
            <span className="font-semibold text-[#22D3EE] shrink-0">
              {t.pinnedMessage}:
            </span>
            <span className="text-slate-300 truncate">{pinnedMsg.text}</span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() =>
                onModAction({ channelId: channel.id, action: 'unpin' })
              }
              className="text-slate-400 hover:text-slate-200 shrink-0"
            >
              Unpin
            </button>
          )}
        </div>
      )}

      {/* Invite Friends Bar for Encrypted Group */}
      {showInvitePicker && channel.isPrivate && (
        <div className="px-5 py-3 bg-[#0D1420] border-b border-[#1E2B3E] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            <button
              type="button"
              onClick={handleCopyGroupInvite}
              className="text-[#B8E938] hover:underline"
            >
              {copiedInvite ? 'Copied!' : t.copyInvite}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {contacts.map((c) => (
              <button
                key={c.fingerprint}
                type="button"
                onClick={() => handleInviteFriend(c.fingerprint)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#06090F] border border-[#1E2B3E] hover:border-[#B8E938] text-xs text-slate-200"
              >
                <span>{c.alias}</span>
                {invitedFp === c.fingerprint && (
                  <Check className="w-3 h-3 text-[#B8E938]" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-2.5">
        <div className="text-center pb-3">
          <span className="text-xs text-slate-500">{channel.description}</span>
        </div>

        {!channel.joined ? (
          <div className="py-16 text-center space-y-4">
            <div className="text-sm text-slate-400">{channel.name}</div>
            <button
              type="button"
              onClick={() => onJoinChannel(channel)}
              className="px-5 py-2.5 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold"
            >
              {t.join}
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            {channel.name}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.from === myFingerprint;
            const remainingSec = msg.expiresAt
              ? Math.max(0, Math.ceil((msg.expiresAt - nowTick) / 1000))
              : null;

            return (
              <div
                key={msg.id}
                className={`group flex items-end gap-2 ${
                  isMine ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isMine && (
                  <button
                    type="button"
                    onClick={() => onViewUserProfile(msg.senderBundle)}
                    className="shrink-0"
                    title={msg.senderAlias}
                  >
                    <UserAvatar
                      fingerprint={msg.from}
                      avatarUrl={msg.senderAvatarUrl}
                      alias={msg.senderAlias}
                      size={32}
                    />
                  </button>
                )}

                <div
                  className={`max-w-[84%] sm:max-w-md rounded-2xl px-3.5 py-2.5 border ${
                    isMine
                      ? 'bg-[#122620] border-[#1F4234] text-slate-100 rounded-br-sm'
                      : 'bg-[#0D1624] border-[#1B293E] text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {!isMine && (
                    <button
                      type="button"
                      onClick={() => onViewUserProfile(msg.senderBundle)}
                      className="text-xs font-semibold text-[#22D3EE] hover:underline mb-1 block text-left"
                    >
                      {msg.senderAlias}
                    </button>
                  )}

                  <RichMessageContent
                    t={t}
                    text={msg.text}
                    rich={msg.rich}
                    viewedOnce={msg.viewedOnce}
                    isMine={isMine}
                    onOpenViewOnce={(media) =>
                      setActiveViewOnce({ messageId: msg.id, media })
                    }
                  />

                  <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-slate-400 font-mono">
                    {remainingSec !== null && (
                      <span className="text-amber-300">{remainingSec}s</span>
                    )}
                    <span>
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {(isAdmin || isMine) && (
                      <span className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1.5 transition-opacity">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() =>
                              onModAction({
                                channelId: channel.id,
                                action: 'pin',
                                messageId: msg.id,
                              })
                            }
                            className="hover:text-[#22D3EE]"
                            title={t.pin}
                          >
                            <Pin className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onModAction({
                              channelId: channel.id,
                              action: 'delete_message',
                              messageId: msg.id,
                            })
                          }
                          className="hover:text-red-400"
                          title={t.deleteMsg}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>

                  {showCipher && msg.wirePreview && (
                    <div className="mt-2 pt-2 border-t border-white/10 text-[10px] font-mono text-slate-400 break-all">
                      {msg.wirePreview.ciphertext.slice(0, 72)}...
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {channel.joined && (
        <RichComposer
          t={t}
          disabled={!relayConnected}
          disabledNotice={disabledNotice}
          placeholder={relayConnected ? t.writeMessage : 'Connecting...'}
          onSendRich={(payload, ttlSec) =>
            onSendRichMessage(channel, payload, ttlSec)
          }
        />
      )}

      <ChannelAdminModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        t={t}
        myFingerprint={myFingerprint}
        channel={channel}
        onUpdateSettings={onUpdateChannelSettings}
        onModAction={(opts) => onModAction(opts)}
      />

      <ViewOnceLightbox
        media={activeViewOnce?.media || null}
        onConsumeAndClose={() => {
          if (activeViewOnce) {
            onConsumeViewOnce(channel.id, activeViewOnce.messageId);
            setActiveViewOnce(null);
          }
        }}
      />
    </div>
  );
};
