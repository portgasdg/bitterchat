import React, { useState, useEffect } from 'react';
import { X, Shield, VolumeX, UserX, Ban, ShieldCheck } from 'lucide-react';
import type { RelayChannel } from '../types/bitter';
import type { Translations } from '../i18n/translations';
import { UserAvatar } from './UserAvatar';

interface ChannelAdminModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  myFingerprint: string;
  channel: RelayChannel;
  onUpdateSettings: (opts: {
    channelId: string;
    name: string;
    description: string;
    broadcastOnly: boolean;
    slowModeSec: number;
  }) => void;
  onModAction: (opts: {
    channelId: string;
    action: 'kick' | 'ban' | 'unban' | 'mute' | 'unmute' | 'promote' | 'demote';
    targetFingerprint: string;
  }) => void;
}

export const ChannelAdminModal: React.FC<ChannelAdminModalProps> = ({
  open,
  onClose,
  t,
  myFingerprint,
  channel,
  onUpdateSettings,
  onModAction,
}) => {
  const [name, setName] = useState(channel.name);
  const [description, setDescription] = useState(channel.description);
  const [broadcastOnly, setBroadcastOnly] = useState(channel.broadcastOnly);
  const [slowModeSec, setSlowModeSec] = useState(channel.slowModeSec);
  const [tab, setTab] = useState<'settings' | 'members' | 'banned'>('settings');

  useEffect(() => {
    setName(channel.name);
    setDescription(channel.description);
    setBroadcastOnly(channel.broadcastOnly);
    setSlowModeSec(channel.slowModeSec);
  }, [channel]);

  if (!open) return null;

  const isOwner = channel.creatorFingerprint === myFingerprint;
  const members = channel.membersList || [];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      channelId: channel.id,
      name,
      description,
      broadcastOnly,
      slowModeSec,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1420] border border-[#223248] overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-[#1A2638] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#B8E938]" />
            <h2 className="font-display text-base font-semibold text-slate-100">
              {t.manageChannel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-1.5 border-b border-[#1A2638] pb-3">
          {(
            [
              { id: 'settings', label: 'Rules & Settings' },
              { id: 'members', label: `Members (${members.length})` },
              { id: 'banned', label: `Banned (${channel.banned.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'bg-[#192638] text-[#B8E938]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {tab === 'settings' && (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={40}
                  minLength={2}
                  required
                  className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={140}
                  className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#06090F] border border-[#1E2B3E]">
                <div className="text-xs text-slate-200 font-medium">
                  {t.broadcastOnly}
                </div>
                <button
                  type="button"
                  onClick={() => setBroadcastOnly(!broadcastOnly)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                    broadcastOnly
                      ? 'bg-[#B8E938] text-[#070C14]'
                      : 'bg-[#162030] text-slate-300'
                  }`}
                >
                  {broadcastOnly ? 'ON' : 'OFF'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {t.slowMode}
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[0, 5, 15, 30, 60].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSlowModeSec(sec)}
                      className={`py-2 rounded-lg text-xs font-mono ${
                        slowModeSec === sec
                          ? 'bg-[#B8E938] text-[#070C14] font-semibold'
                          : 'bg-[#06090F] border border-[#1E2B3E] text-slate-300'
                      }`}
                    >
                      {sec === 0 ? 'Off' : `${sec}s`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-[#162030] text-xs text-slate-300"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#070C14] text-xs font-semibold"
                >
                  {t.saveChanges}
                </button>
              </div>
            </form>
          )}

          {tab === 'members' && (
            <div className="divide-y divide-[#1A2638]">
              {members.map((m) => {
                const isMe = m.fingerprint === myFingerprint;
                const isMemberOwner = m.role === 'owner';
                return (
                  <div
                    key={m.fingerprint}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        fingerprint={m.fingerprint}
                        avatarUrl={m.avatarUrl}
                        alias={m.alias}
                        size={36}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate">
                          {m.alias}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {m.role} {m.muted ? '· muted' : ''}
                        </div>
                      </div>
                    </div>

                    {!isMe && !isMemberOwner && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() =>
                              onModAction({
                                channelId: channel.id,
                                action: m.role === 'admin' ? 'demote' : 'promote',
                                targetFingerprint: m.fingerprint,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#162030] hover:bg-[#1E2B40] text-[11px] text-slate-200"
                          >
                            <ShieldCheck className="w-3 h-3 text-[#B8E938]" />
                            {m.role === 'admin' ? t.removeAdmin : t.makeAdmin}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onModAction({
                              channelId: channel.id,
                              action: m.muted ? 'unmute' : 'mute',
                              targetFingerprint: m.fingerprint,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#162030] hover:bg-[#1E2B40] text-[11px] text-amber-300"
                        >
                          <VolumeX className="w-3 h-3" />
                          {m.muted ? t.unmute : t.mute}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModAction({
                              channelId: channel.id,
                              action: 'kick',
                              targetFingerprint: m.fingerprint,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#162030] hover:bg-[#1E2B40] text-[11px] text-slate-300"
                        >
                          <UserX className="w-3 h-3" />
                          {t.kick}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModAction({
                              channelId: channel.id,
                              action: 'ban',
                              targetFingerprint: m.fingerprint,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-950/60 border border-red-800/50 hover:bg-red-900/60 text-[11px] text-red-200"
                        >
                          <Ban className="w-3 h-3" />
                          {t.ban}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'banned' && (
            <div className="space-y-2">
              {channel.banned.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No banned users.
                </div>
              ) : (
                channel.banned.map((fp) => (
                  <div
                    key={fp}
                    className="p-3 rounded-xl bg-[#06090F] border border-[#1E2B3E] flex items-center justify-between gap-3"
                  >
                    <span className="font-mono text-xs text-slate-300 truncate">
                      {fp}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onModAction({
                          channelId: channel.id,
                          action: 'unban',
                          targetFingerprint: fp,
                        })
                      }
                      className="px-3 py-1 rounded-lg bg-[#162030] text-xs text-[#B8E938]"
                    >
                      {t.unban}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
