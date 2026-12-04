import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import {
  TESTNET_NETWORKS,
  WALLET_CATALOG,
  buildWalletDeepLink,
  getBurnerPrivateKey,
  shortenAddress,
} from '../lib/wallets';
import type {
  DiscoveredProvider,
  TestnetNetwork,
  WalletState,
} from '../types/airdrop';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallet: WalletState | null;
  discoveredProviders: DiscoveredProvider[];
  connectingId: string | null;
  error: string | null;
  onRescanWallets: () => void;
  onConnectInjected: (provider: DiscoveredProvider) => Promise<void>;
  onConnectManualAddress: (address: string) => Promise<void>;
  onConnectBurner: (forceNew?: boolean) => Promise<void>;
  onSwitchNetwork: (network: TestnetNetwork) => Promise<void>;
  onVerifySignature: () => Promise<void>;
  onDisconnect: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({
  isOpen,
  onClose,
  wallet,
  discoveredProviders,
  connectingId,
  error,
  onRescanWallets,
  onConnectInjected,
  onConnectManualAddress,
  onConnectBurner,
  onSwitchNetwork,
  onVerifySignature,
  onDisconnect,
}) => {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [showPk, setShowPk] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [manualAddress, setManualAddress] = useState('');

  if (!isOpen) return null;

  const findDiscoveredForCatalog = (matchNames: string[]) => {
    return discoveredProviders.find((p) =>
      matchNames.some(
        (m) =>
          p.name.toLowerCase().includes(m) || p.rdns.toLowerCase().includes(m)
      )
    );
  };

  const extraProviders = discoveredProviders.filter(
    (p) =>
      !WALLET_CATALOG.some((cat) =>
        cat.matchNames.some(
          (m) =>
            p.name.toLowerCase().includes(m) ||
            p.rdns.toLowerCase().includes(m)
        )
      )
  );

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAddress.trim() || connectingId) return;
    await onConnectManualAddress(manualAddress.trim());
  };

  const burnerPk = wallet?.walletType === 'burner' ? getBurnerPrivateKey() : null;
  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#11141B] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2
              id="wallet-modal-title"
              className="font-display text-lg font-semibold text-slate-100"
            >
              {wallet?.isConnected
                ? 'Status Koneksi Wallet'
                : 'Hubungkan Wallet Crypto'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {wallet?.isConnected
                ? `${wallet.providerName} · ${wallet.chainName}`
                : 'Konek MetaMask (Desktop/Mobile), ekstensi lain, tempel alamat 0x, atau Burner Wallet.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal wallet"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200 leading-relaxed">
              {error}
            </div>
          )}

          {wallet?.isConnected ? (
            <div className="space-y-5">
              <div className="rounded-lg border border-slate-800 bg-[#0C0F14] p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-400">
                    Alamat Wallet Aktif
                  </span>
                  <span className="text-xs font-medium text-emerald-400">
                    Terhubung · {wallet.providerName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm font-medium text-slate-100 break-all">
                    {wallet.address}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(wallet.address)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {copiedAddr ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                  <span className="text-slate-400">
                    Jaringan:{' '}
                    <strong className="text-slate-200 font-medium">
                      {wallet.chainName}
                    </strong>
                  </span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {wallet.balanceEth} ETH
                  </span>
                </div>
              </div>

              {/* Switch Testnet Network */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Ganti ke Jaringan Testnet (Gratis)
                  </h3>
                  <span className="text-xs text-slate-500">
                    Chain ID #{wallet.chainId}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TESTNET_NETWORKS.map((net) => {
                    const isCurrent = wallet.chainId === net.chainId;
                    return (
                      <button
                        key={net.chainId}
                        type="button"
                        onClick={() => onSwitchNetwork(net)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                          isCurrent
                            ? 'border-[#A3E635]/60 bg-[#A3E635]/10 text-slate-100'
                            : 'border-slate-800 bg-[#0C0F14] text-slate-300 hover:border-slate-700 hover:bg-slate-800/40'
                        }`}
                      >
                        <span className="font-medium truncate">{net.name}</span>
                        <span className="font-mono text-[11px] text-slate-400 ml-2 shrink-0">
                          {isCurrent ? 'Aktif' : 'Pilih'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ownership verification & Burner PK export */}
              <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={async () => {
                      setVerifying(true);
                      try {
                        await onVerifySignature();
                      } finally {
                        setVerifying(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#161B24] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#A3E635]" />
                    <span>
                      {wallet.verifiedSignature
                        ? 'Tanda Tangan Terverifikasi'
                        : verifying
                        ? 'Meminta Tanda Tangan...'
                        : 'Verifikasi Kepemilikan Wallet'}
                    </span>
                  </button>

                  {wallet.walletType === 'burner' && (
                    <button
                      type="button"
                      onClick={() => onConnectBurner(true)}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#161B24] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Buat Alamat Baru</span>
                    </button>
                  )}
                </div>

                {wallet.verifiedSignature && (
                  <p className="font-mono text-[11px] text-emerald-400 break-all">
                    Sig: {shortenAddress(wallet.verifiedSignature)}
                  </p>
                )}

                {burnerPk && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-amber-200">
                        Private Key Burner Testnet (Lokal)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPk((v) => !v)}
                        className="text-xs font-medium text-amber-300 underline hover:text-amber-200"
                      >
                        {showPk ? 'Sembunyikan' : 'Tampilkan'}
                      </button>
                    </div>
                    {showPk && (
                      <div className="flex items-center justify-between gap-2">
                        <code className="font-mono text-[11px] text-amber-100 break-all">
                          {burnerPk}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(burnerPk)}
                          className="shrink-0 rounded border border-amber-500/40 px-2 py-1 text-[11px] text-amber-200 hover:bg-amber-500/10"
                        >
                          Salin
                        </button>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">
                      Gunakan hanya untuk faucet &amp; testnet gratis, jangan kirim aset mainnet.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end border-t border-slate-800/80 pt-4">
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Putuskan Koneksi</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {discoveredProviders.length === 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5 text-xs text-slate-300 leading-relaxed space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-amber-200">
                    <Smartphone className="h-4 w-4 shrink-0" />
                    <span>
                      {isInIframe
                        ? 'Preview iFrame / Browser Mobile Terdeteksi'
                        : 'Ekstensi Wallet Belum Terinjeksikan di Tab Ini'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Jika Anda memakai <strong>MetaMask di HP / Mobile</strong> (atau membuka lewat preview iframe), browser tidak menginjeksikan ekstensi ke tab biasa. Klik <strong>Buka di MetaMask</strong> di bawah, atau tempel alamat <code className="font-mono text-amber-200">0x...</code> MetaMask Anda secara langsung.
                  </p>
                </div>
              )}

              {/* Detected & Popular Browser Wallets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Wallet Ekstensi &amp; Aplikasi Mobile
                  </h3>
                  <button
                    type="button"
                    onClick={onRescanWallets}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A3E635] hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Deteksi Ulang</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#0C0F14]">
                  {WALLET_CATALOG.map((item) => {
                    const detected = findDiscoveredForCatalog(item.matchNames);
                    const deepLink = buildWalletDeepLink(item.id);
                    const isBusy = connectingId === (detected?.id || item.id);

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-100">
                              {item.name}
                            </span>
                            <span className="text-xs text-slate-500">·</span>
                            <span
                              className={`text-xs ${
                                detected ? 'text-emerald-400' : 'text-slate-400'
                              }`}
                            >
                              {detected
                                ? 'Terdeteksi'
                                : deepLink
                                ? 'Mobile App'
                                : 'Ekstensi'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400 truncate">
                            {item.note}
                          </p>
                        </div>

                        {detected ? (
                          <button
                            type="button"
                            disabled={Boolean(connectingId)}
                            onClick={() => onConnectInjected(detected)}
                            className="rounded-lg bg-[#A3E635] px-3.5 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#BEF264] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            {isBusy ? 'Menghubungkan...' : 'Hubungkan'}
                          </button>
                        ) : deepLink ? (
                          <a
                            href={deepLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#A3E635]/40 bg-[#A3E635]/10 px-3 py-2 text-xs font-semibold text-[#A3E635] hover:bg-[#A3E635]/20 whitespace-nowrap shrink-0"
                          >
                            <span>Buka di {item.name.split(' ')[0]}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <a
                            href={item.installUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap shrink-0"
                          >
                            <span>Pasang</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}

                  {extraProviders.map((prov) => (
                    <div
                      key={prov.id}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-slate-100">
                            {prov.name}
                          </span>
                          <span className="text-xs text-slate-500">·</span>
                          <span className="text-xs text-emerald-400">
                            Terdeteksi
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400 truncate">
                          {prov.rdns}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(connectingId)}
                        onClick={() => onConnectInjected(prov)}
                        className="rounded-lg bg-[#A3E635] px-3.5 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#BEF264] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {connectingId === prov.id
                          ? 'Menghubungkan...'
                          : 'Hubungkan'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Paste MetaMask / EVM Address directly (ideal for mobile Chrome/Safari) */}
              <form
                onSubmit={handleManualSubmit}
                className="rounded-lg border border-slate-800 bg-[#0C0F14] p-4 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-200">
                  Atau Tempel Alamat MetaMask (0x...) Langsung
                </div>
                <p className="text-[11px] text-slate-400">
                  Cocok untuk pengguna HP jika ekstensi belum terbaca: tempel alamat wallet Anda untuk langsung menjalankan auto-farming &amp; cek saldo testnet.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={manualAddress}
                    onChange={(e) => setManualAddress(e.target.value)}
                    placeholder="0x71C7...9A2F"
                    aria-label="Alamat wallet EVM"
                    className="flex-1 rounded-lg border border-slate-800 bg-[#090B0E] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#A3E635] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!manualAddress.trim() || Boolean(connectingId)}
                    className="rounded-lg border border-slate-700 bg-[#171C26] px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-[#A3E635]/60 hover:bg-[#1E2430] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {connectingId === 'manual' ? 'Memeriksa...' : 'Pakai Alamat'}
                  </button>
                </div>
              </form>

              {/* Zero-Setup Instant Burner Testnet Wallet */}
              <div className="rounded-lg border border-slate-800 bg-[#0C0F14] p-4 space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#A3E635]" />
                    <h3 className="text-sm font-semibold text-slate-100">
                      Burner Wallet Testnet Otomatis (Tanpa Ekstensi)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Buat alamat EVM 0x asli secara instan di browser untuk auto-farming &amp; auto-sign transaksi testnet tanpa popup dan tanpa risiko aset utama.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(connectingId)}
                  onClick={() => onConnectBurner(false)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#171C26] px-4 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-[#A3E635]/60 hover:bg-[#1E2430] disabled:opacity-50"
                >
                  <Wallet className="h-4 w-4 text-[#A3E635]" />
                  <span>
                    {connectingId === 'burner'
                      ? 'Menyiapkan Wallet Testnet...'
                      : 'Gunakan Burner Wallet Testnet Sekarang'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
