import React, { useState } from 'react';
import { X, Hash, Lock, KeyRound, Megaphone, Users } from 'lucide-react';
import type { Translations } from '../i18n/translations';

interface CreateChannelModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  onCreate: (opts: {
    name: string;
    description: string;
    isPrivate: boolean;
    channelType: 'channel' | 'group';
    broadcastOnly: boolean;
    slowModeSec: number;
  }) => void;
}

export const CreateChannelModal: React.FC<CreateChannelModalProps> = ({
  open,
  t,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [channelType, setChannelType] = useState<'channel' | 'group'>('group');
  const [isPrivate, setIsPrivate] = useState(false);
  const [broadcastOnly, setBroadcastOnly] = useState(false);
  const [slowModeSec, setSlowModeSec] = useState(0);

  if (!open) return null;

  const handleTypeSelect = (type: 'channel' | 'group') => {
    setChannelType(type);
    setBroadcastOnly(type === 'channel');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    onCreate({
      name: name.trim(),
      description: description.trim(),
      isPrivate,
      channelType,
      broadcastOnly,
      slowModeSec,
    });
    setName('');
    setDescription('');
    setIsPrivate(false);
    setChannelType('group');
    setBroadcastOnly(false);
    setSlowModeSec(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D1420] border border-[#223248] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-100">
            {t.newChannelGroup}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleTypeSelect('group')}
              className={`p-3 rounded-xl border text-left transition-colors ${
                channelType === 'group'
                  ? 'bg-[#12221E] border-[#B8E938] text-slate-100'
                  : 'bg-[#06090F] border-[#1E2B3E] text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Users className="w-3.5 h-3.5 text-[#B8E938]" />
                Group
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Multi-member chat with moderation tools.
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTypeSelect('channel')}
              className={`p-3 rounded-xl border text-left transition-colors ${
                channelType === 'channel'
                  ? 'bg-[#12221E] border-[#B8E938] text-slate-100'
                  : 'bg-[#06090F] border-[#1E2B3E] text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Megaphone className="w-3.5 h-3.5 text-[#22D3EE]" />
                Channel
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Broadcast feed managed by admins.
              </div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsPrivate(false)}
              className={`py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 ${
                !isPrivate
                  ? 'bg-[#152132] border-[#22D3EE] text-[#22D3EE]'
                  : 'bg-[#06090F] border-[#1E2B3E] text-slate-400'
              }`}
            >
              <Hash className="w-3.5 h-3.5" />
              Public
            </button>
            <button
              type="button"
              onClick={() => setIsPrivate(true)}
              className={`py-2 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 ${
                isPrivate
                  ? 'bg-[#152132] border-[#B8E938] text-[#B8E938]'
                  : 'bg-[#06090F] border-[#1E2B3E] text-slate-400'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Private (E2EE)
            </button>
          </div>

          <div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              minLength={2}
              placeholder="Name..."
              className="w-full p-2.5 rounded-xl bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none text-sm text-slate-100 placeholder:text-slate-500"
              required
            />
          </div>

          <div>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={140}
              placeholder="Description / rules (optional)..."
              className="w-full p-2.5 rounded-xl bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-[#06090F] border border-[#1E2B3E]">
            <span className="text-xs text-slate-300">{t.broadcastOnly}</span>
            <button
              type="button"
              onClick={() => setBroadcastOnly(!broadcastOnly)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                broadcastOnly
                  ? 'bg-[#B8E938] text-[#06090F]'
                  : 'bg-[#162030] text-slate-400'
              }`}
            >
              {broadcastOnly ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#162030] text-xs text-slate-300"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold"
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface JoinGroupModalProps {
  open: boolean;
  t: Translations;
  onClose: () => void;
  onJoinByToken: (token: string) => void;
}

export const JoinGroupModal: React.FC<JoinGroupModalProps> = ({
  open,
  t,
  onClose,
  onJoinByToken,
}) => {
  const [token, setToken] = useState('');
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      onJoinByToken(token.trim());
      setToken('');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Invalid group invite token.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0D1420] border border-[#223248] p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#B8E938]" />
            <h2 className="font-display text-lg font-semibold text-slate-100">
              {t.joinPrivateGroup}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {err && (
            <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-200">
              {err}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Invite Token (<span className="font-mono">bitter://group/...</span>)
            </label>
            <textarea
              rows={4}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="bitter://group/..."
              className="w-full resize-none p-3 rounded-xl bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none font-mono text-xs text-slate-100 placeholder:text-slate-500"
              required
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
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-xs font-semibold"
            >
              {t.join}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
