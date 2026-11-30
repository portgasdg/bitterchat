import React, { useState, useRef } from 'react';
import { ArrowRight, Lock, Upload, Eye, EyeOff, Globe } from 'lucide-react';
import type { BitterIdentity, EncryptedVaultFile, LanguageCode } from '../types/bitter';
import {
  decryptVaultBackup,
  generateBitterIdentity,
} from '../crypto/bitterCrypto';
import { getTranslations, LANGUAGE_LABELS } from '../i18n/translations';

interface OnboardingVaultViewProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  existingVault: EncryptedVaultFile | null;
  onIdentityReady: (
    identity: BitterIdentity,
    mode: 'ephemeral' | 'vault',
    vaultRecord?: EncryptedVaultFile
  ) => void;
  onClearExistingVault: () => void;
}

export const OnboardingVaultView: React.FC<OnboardingVaultViewProps> = ({
  lang,
  onChangeLang,
  existingVault,
  onIdentityReady,
  onClearExistingVault,
}) => {
  const t = getTranslations(lang);
  const [mode, setMode] = useState<'quick' | 'unlock' | 'import'>(
    existingVault ? 'unlock' : 'quick'
  );
  const [alias, setAlias] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [importFile, setImportFile] = useState<EncryptedVaultFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleQuickStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const identity = await generateBitterIdentity(alias.trim() || 'Guest');
      onIdentityReady(identity, 'ephemeral');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start session.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!existingVault) return;
    setError(null);
    setLoading(true);
    try {
      const identity = await decryptVaultBackup(existingVault, passphrase);
      onIdentityReady(identity, 'vault', existingVault);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect passphrase.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as EncryptedVaultFile;
      if (parsed.format !== 'bitter-vault-v1') throw new Error();
      setImportFile(parsed);
    } catch {
      setError('Invalid .bitterkey backup file.');
      setImportFile(null);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setError(null);
    setLoading(true);
    try {
      const identity = await decryptVaultBackup(importFile, passphrase);
      onIdentityReady(identity, 'vault', importFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect backup passphrase.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06090F] text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Subtle futuristic radial atmosphere */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(34, 211, 238, 0.12), transparent 45%), radial-gradient(circle at 80% 80%, rgba(184, 233, 56, 0.08), transparent 40%)',
        }}
      />

      <div className="w-full max-w-sm space-y-7 relative z-10">
        {/* Language selector */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0D1420] border border-[#1E2B3E] text-xs text-slate-300">
            <Globe className="w-3.5 h-3.5 text-[#22D3EE]" />
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as LanguageCode)}
              className="bg-transparent focus:outline-none text-xs text-slate-200 cursor-pointer"
              aria-label={t.languageLabel}
            >
              {(Object.keys(LANGUAGE_LABELS) as LanguageCode[]).map((code) => (
                <option key={code} value={code} className="bg-[#0D1420] text-slate-100">
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-center space-y-2.5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#B8E938] to-[#22D3EE] text-[#06090F] flex items-center justify-center font-display text-2xl font-bold shadow-[0_0_32px_rgba(184,233,56,0.25)]">
            B
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-100">
            {t.appName}
          </h1>
          <p className="text-sm text-slate-400">{t.tagline}</p>
        </div>

        <div className="p-6 rounded-2xl bg-[#0B111B]/90 backdrop-blur-xl border border-[#1E2B3E] space-y-5 shadow-2xl">
          {error && (
            <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/60 text-xs text-red-200">
              {error}
            </div>
          )}

          {mode === 'quick' && (
            <form onSubmit={handleQuickStart} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  {t.enterNameLabel}
                </label>
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  maxLength={32}
                  placeholder={t.enterNamePlaceholder}
                  autoFocus
                  className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-sm font-semibold transition-colors disabled:opacity-50"
              >
                <span>{loading ? '...' : t.startMessaging}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                {t.quickNote}
              </p>
            </form>
          )}

          {mode === 'unlock' && existingVault && (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="text-center space-y-1">
                <div className="text-sm font-semibold text-slate-100">
                  {t.welcomeBack}, {existingVault.alias}
                </div>
                <div className="text-xs font-mono text-slate-400 truncate">
                  {existingVault.fingerprint}
                </div>
              </div>

              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Vault passphrase"
                  className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-4 py-3 pr-10 text-sm text-slate-100 placeholder:text-slate-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-sm font-semibold transition-colors disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                {loading ? '...' : t.unlock}
              </button>
            </form>
          )}

          {mode === 'import' && (
            <form onSubmit={handleImport} className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".bitterkey,.json"
                onChange={handleFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#06090F] border border-dashed border-[#243448] hover:border-[#B8E938] text-xs text-slate-300"
              >
                <span className="truncate font-mono">
                  {importFile ? importFile.alias : 'Select .bitterkey file'}
                </span>
                <Upload className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Backup passphrase"
                className="w-full bg-[#06090F] border border-[#1E2B3E] focus:border-[#B8E938] focus:outline-none rounded-xl px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500"
                required
              />
              <button
                type="submit"
                disabled={loading || !importFile}
                className="w-full py-3 px-4 rounded-xl bg-[#B8E938] hover:bg-[#c8f355] text-[#06090F] text-sm font-semibold disabled:opacity-50"
              >
                {loading ? '...' : t.restoreBackup}
              </button>
            </form>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
          {mode !== 'quick' && (
            <button
              type="button"
              onClick={() => {
                setMode('quick');
                setError(null);
              }}
              className="hover:text-[#B8E938] transition-colors"
            >
              {t.newQuickSession}
            </button>
          )}
          {existingVault && mode !== 'unlock' && (
            <button
              type="button"
              onClick={() => {
                setMode('unlock');
                setError(null);
              }}
              className="hover:text-[#B8E938] transition-colors"
            >
              {t.unlockVault}
            </button>
          )}
          {mode !== 'import' && (
            <button
              type="button"
              onClick={() => {
                setMode('import');
                setError(null);
              }}
              className="hover:text-[#B8E938] transition-colors"
            >
              {t.restoreBackup}
            </button>
          )}
          {existingVault && mode === 'unlock' && (
            <button
              type="button"
              onClick={() => {
                onClearExistingVault();
                setMode('quick');
              }}
              className="hover:text-red-300 transition-colors"
            >
              {t.wipeVault}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
