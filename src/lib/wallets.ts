import { createPublicClient, formatEther, getAddress, http, isAddress } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import type {
  DiscoveredProvider,
  EIP1193Provider,
  TestnetNetwork,
  WalletState,
} from '../types/airdrop';

export const TESTNET_NETWORKS: TestnetNetwork[] = [
  {
    chainId: 11155111,
    chainHex: '0xaa36a7',
    name: 'Ethereum Sepolia',
    shortName: 'Sepolia',
    symbol: 'ETH',
    rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
    explorerUrl: 'https://sepolia.etherscan.io',
    faucetUrl: 'https://cloud.google.com/application/web3/faucet/ethereum/sepolia',
  },
  {
    chainId: 84532,
    chainHex: '0x14a34',
    name: 'Base Sepolia',
    shortName: 'Base Sepolia',
    symbol: 'ETH',
    rpcUrl: 'https://sepolia.base.org',
    explorerUrl: 'https://sepolia.basescan.org',
    faucetUrl: 'https://www.alchemy.com/faucets/base-sepolia',
  },
  {
    chainId: 421614,
    chainHex: '0x66eee',
    name: 'Arbitrum Sepolia',
    shortName: 'Arb Sepolia',
    symbol: 'ETH',
    rpcUrl: 'https://sepolia-rollup.arbitrum.io/rpc',
    explorerUrl: 'https://sepolia.arbiscan.io',
    faucetUrl: 'https://www.alchemy.com/faucets/arbitrum-sepolia',
  },
  {
    chainId: 11155420,
    chainHex: '0xaa37dc',
    name: 'Optimism Sepolia',
    shortName: 'OP Sepolia',
    symbol: 'ETH',
    rpcUrl: 'https://sepolia.optimism.io',
    explorerUrl: 'https://sepolia-optimism.etherscan.io',
    faucetUrl: 'https://console.optimism.io/faucet',
  },
];

export function buildWalletDeepLink(walletId: string): string | null {
  if (typeof window === 'undefined') return null;
  const hostAndPath = `${window.location.host}${window.location.pathname}${window.location.search}`;
  const fullUrl = window.location.href;
  switch (walletId) {
    case 'metamask':
      return `https://link.metamask.io/dapp/${hostAndPath}`;
    case 'coinbase':
      return `https://go.cb-w.com/dapp?cb_url=${encodeURIComponent(fullUrl)}`;
    case 'okx':
      return `okx://wallet/dapp/url?dappUrl=${encodeURIComponent(fullUrl)}`;
    case 'phantom':
      return `https://phantom.app/ul/browse/${encodeURIComponent(fullUrl)}`;
    default:
      return null;
  }
}

export const WALLET_CATALOG = [
  {
    id: 'metamask',
    name: 'MetaMask',
    matchNames: ['metamask'],
    installUrl: 'https://metamask.io/download/',
    note: 'Ekstensi browser & aplikasi MetaMask Mobile',
  },
  {
    id: 'rabby',
    name: 'Rabby Wallet',
    matchNames: ['rabby'],
    installUrl: 'https://rabby.io/',
    note: 'Multi-chain otomatis & simulasi transaksi',
  },
  {
    id: 'okx',
    name: 'OKX Wallet',
    matchNames: ['okx'],
    installUrl: 'https://www.okx.com/web3',
    note: 'Multi-ekosistem EVM & airdrop quest',
  },
  {
    id: 'coinbase',
    name: 'Coinbase Wallet',
    matchNames: ['coinbase'],
    installUrl: 'https://www.coinbase.com/wallet',
    note: 'Dukungan Base & Ethereum Sepolia',
  },
  {
    id: 'phantom',
    name: 'Phantom',
    matchNames: ['phantom'],
    installUrl: 'https://phantom.app/',
    note: 'Multi-chain EVM & Solana',
  },
];

const BURNER_PK_STORAGE_KEY = 'droppilot_burner_pk_v1';
const CONNECTED_WALLET_STORAGE_KEY = 'droppilot_wallet_session_v1';

interface EIP6963AnnounceEvent extends Event {
  detail: {
    info: {
      uuid: string;
      name: string;
      icon: string;
      rdns: string;
    };
    provider: EIP1193Provider;
  };
}

export function scanWindowEthereumProviders(
  discovered: Map<string, DiscoveredProvider>
): boolean {
  let added = false;
  const win = window as unknown as {
    ethereum?: EIP1193Provider & {
      providers?: EIP1193Provider[];
      providerMap?: Map<string, EIP1193Provider>;
    };
    okxwallet?: EIP1193Provider;
    phantom?: { ethereum?: EIP1193Provider };
  };

  const registerLegacy = (prov: EIP1193Provider, fallbackLabel?: string) => {
    if (!prov || typeof prov.request !== 'function') return;
    let name = fallbackLabel || 'Browser Wallet';
    let rdns = `legacy.${name.toLowerCase().replace(/\s+/g, '.')}`;

    if (prov.isRabby) {
      name = 'Rabby Wallet';
      rdns = 'io.rabby';
    } else if (prov.isOkxWallet) {
      name = 'OKX Wallet';
      rdns = 'com.okex.wallet';
    } else if (prov.isCoinbaseWallet) {
      name = 'Coinbase Wallet';
      rdns = 'com.coinbase.wallet';
    } else if (prov.isPhantom) {
      name = 'Phantom';
      rdns = 'app.phantom';
    } else if (prov.isMetaMask) {
      name = 'MetaMask';
      rdns = 'io.metamask';
    }

    const alreadyExists = Array.from(discovered.values()).some(
      (d) => d.name.toLowerCase() === name.toLowerCase() || d.provider === prov
    );
    if (!alreadyExists) {
      discovered.set(rdns, {
        id: rdns,
        name,
        rdns,
        provider: prov,
      });
      added = true;
    }
  };

  if (win.ethereum) {
    if (Array.isArray(win.ethereum.providers)) {
      win.ethereum.providers.forEach((p) => registerLegacy(p));
    }
    if (win.ethereum.providerMap instanceof Map) {
      win.ethereum.providerMap.forEach((p, key) => registerLegacy(p, key));
    }
    registerLegacy(win.ethereum);
  }

  if (win.okxwallet) {
    registerLegacy(win.okxwallet, 'OKX Wallet');
  }
  if (win.phantom?.ethereum) {
    registerLegacy(win.phantom.ethereum, 'Phantom');
  }

  return added;
}

export function discoverInjectedWallets(
  onUpdate: (providers: DiscoveredProvider[]) => void
): () => void {
  const discovered = new Map<string, DiscoveredProvider>();

  const emit = () => {
    onUpdate(Array.from(discovered.values()));
  };

  const handleAnnounce = (event: Event) => {
    const customEvent = event as EIP6963AnnounceEvent;
    const detail = customEvent.detail;
    if (!detail || !detail.info || !detail.provider) return;
    discovered.set(detail.info.uuid || detail.info.rdns || detail.info.name, {
      id: detail.info.uuid || detail.info.rdns,
      name: detail.info.name,
      rdns: detail.info.rdns,
      icon: detail.info.icon,
      provider: detail.provider,
    });
    emit();
  };

  const handleLegacyInit = () => {
    if (scanWindowEthereumProviders(discovered)) {
      emit();
    }
  };

  window.addEventListener('eip6963:announceProvider', handleAnnounce);
  window.addEventListener('ethereum#initialized', handleLegacyInit);

  window.dispatchEvent(new Event('eip6963:requestProvider'));
  if (scanWindowEthereumProviders(discovered)) {
    emit();
  }

  // Mobile extension browsers (Kiwi, Mises, MetaMask Mobile) often inject asynchronously after mount
  let ticks = 0;
  const poll = setInterval(() => {
    ticks++;
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    if (scanWindowEthereumProviders(discovered)) {
      emit();
    }
    if (ticks >= 10) {
      clearInterval(poll);
    }
  }, 400);

  return () => {
    clearInterval(poll);
    window.removeEventListener('eip6963:announceProvider', handleAnnounce);
    window.removeEventListener('ethereum#initialized', handleLegacyInit);
  };
}

export function getChainName(chainId: number): string {
  const found = TESTNET_NETWORKS.find((n) => n.chainId === chainId);
  if (found) return found.name;
  if (chainId === 1) return 'Ethereum Mainnet';
  if (chainId === 8453) return 'Base Mainnet';
  if (chainId === 42161) return 'Arbitrum One';
  if (chainId === 10) return 'Optimism';
  if (chainId === 137) return 'Polygon';
  return `Chain #${chainId}`;
}

export async function fetchTestnetBalance(
  address: string,
  chainId: number = 11155111
): Promise<string> {
  const network =
    TESTNET_NETWORKS.find((n) => n.chainId === chainId) || TESTNET_NETWORKS[0];
  try {
    const client = createPublicClient({
      transport: http(network.rpcUrl, { timeout: 5000 }),
    });
    const balance = await client.getBalance({
      address: address as `0x${string}`,
    });
    const formatted = Number(formatEther(balance));
    return formatted.toFixed(4);
  } catch {
    return '0.0000';
  }
}

export function formatWalletError(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const code = (err as { code?: number }).code;
    const msg = (err as { message?: string }).message || '';
    if (code === 4001) {
      return 'Permintaan koneksi ditolak di wallet. Silakan setujui popup koneksi untuk melanjutkan.';
    }
    if (code === -32002) {
      return 'Permintaan koneksi sudah terbuka di aplikasi/ekstensi wallet Anda. Buka popup MetaMask untuk menyetujui.';
    }
    if (msg.toLowerCase().includes('user rejected')) {
      return 'Koneksi dibatalkan oleh pengguna.';
    }
    if (msg) return msg;
  }
  return 'Gagal menghubungkan wallet. Pastikan ekstensi aktif atau buka lewat browser di dalam aplikasi MetaMask.';
}

export async function connectInjectedWallet(
  providerInfo: DiscoveredProvider
): Promise<WalletState> {
  try {
    let accounts = (await providerInfo.provider.request({
      method: 'eth_requestAccounts',
    })) as string[];

    if (!accounts || accounts.length === 0) {
      accounts = (await providerInfo.provider.request({
        method: 'eth_accounts',
      })) as string[];
    }

    if (!accounts || accounts.length === 0) {
      throw new Error('Tidak ada akun wallet yang dipilih.');
    }

    const address = getAddress(accounts[0]);
    let chainId = 11155111;
    try {
      const hexChain = (await providerInfo.provider.request({
        method: 'eth_chainId',
      })) as string;
      chainId = parseInt(hexChain, 16) || 11155111;
    } catch {
      chainId = 11155111;
    }

    let balanceEth = '0.0000';
    try {
      const hexBal = (await providerInfo.provider.request({
        method: 'eth_getBalance',
        params: [address, 'latest'],
      })) as string;
      if (hexBal) {
        balanceEth = Number(formatEther(BigInt(hexBal))).toFixed(4);
      }
    } catch {
      balanceEth = await fetchTestnetBalance(address, chainId);
    }

    const state: WalletState = {
      isConnected: true,
      address,
      chainId,
      chainName: getChainName(chainId),
      providerName: providerInfo.name,
      walletType: 'injected',
      balanceEth,
    };

    saveWalletSession(state);
    return state;
  } catch (err) {
    throw new Error(formatWalletError(err));
  }
}

export async function connectManualAddress(rawAddress: string): Promise<WalletState> {
  const trimmed = rawAddress.trim();
  if (!isAddress(trimmed)) {
    throw new Error('Format alamat wallet tidak valid. Harus diawali 0x (42 karakter).');
  }
  const address = getAddress(trimmed);
  const balanceEth = await fetchTestnetBalance(address, 11155111);

  const state: WalletState = {
    isConnected: true,
    address,
    chainId: 11155111,
    chainName: 'Ethereum Sepolia',
    providerName: 'MetaMask / Alamat Manual',
    walletType: 'injected',
    balanceEth,
  };
  saveWalletSession(state);
  return state;
}

export async function switchOrAddTestnet(
  provider: EIP1193Provider,
  network: TestnetNetwork
): Promise<void> {
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: network.chainHex }],
    });
  } catch (err: unknown) {
    const errorCode =
      typeof err === 'object' && err !== null && 'code' in err
        ? (err as { code?: number }).code
        : undefined;
    if (errorCode === 4902) {
      await provider.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: network.chainHex,
            chainName: network.name,
            nativeCurrency: {
              name: network.symbol,
              symbol: network.symbol,
              decimals: 18,
            },
            rpcUrls: [network.rpcUrl],
            blockExplorerUrls: [network.explorerUrl],
          },
        ],
      });
    } else {
      throw new Error(formatWalletError(err));
    }
  }
}

export async function signOwnershipMessage(
  provider: EIP1193Provider | null,
  wallet: WalletState
): Promise<string> {
  const message = `DropPilot Auto-Farm Verifikasi Wallet\nAlamat: ${wallet.address}\nWaktu: ${new Date().toISOString()}`;

  if (wallet.walletType === 'burner') {
    const pk = localStorage.getItem(BURNER_PK_STORAGE_KEY) as `0x${string}` | null;
    if (!pk) throw new Error('Kunci burner wallet tidak ditemukan.');
    const account = privateKeyToAccount(pk);
    return await account.signMessage({ message });
  }

  if (!provider) {
    throw new Error(
      'Ekstensi wallet tidak aktif di tab ini. Buka halaman ini di browser dalam aplikasi MetaMask untuk tanda tangan.'
    );
  }

  const sig = (await provider.request({
    method: 'personal_sign',
    params: [message, wallet.address],
  })) as string;
  return sig;
}

export async function createOrLoadBurnerWallet(forceNew = false): Promise<WalletState> {
  let pk = localStorage.getItem(BURNER_PK_STORAGE_KEY) as `0x${string}` | null;
  if (!pk || forceNew) {
    pk = generatePrivateKey();
    localStorage.setItem(BURNER_PK_STORAGE_KEY, pk);
  }
  const account = privateKeyToAccount(pk);
  const balanceEth = await fetchTestnetBalance(account.address, 11155111);

  const state: WalletState = {
    isConnected: true,
    address: account.address,
    chainId: 11155111,
    chainName: 'Ethereum Sepolia',
    providerName: 'Burner Testnet Wallet',
    walletType: 'burner',
    balanceEth,
  };
  saveWalletSession(state);
  return state;
}

export function getBurnerPrivateKey(): string | null {
  return localStorage.getItem(BURNER_PK_STORAGE_KEY);
}

export function saveWalletSession(state: WalletState | null): void {
  if (!state) {
    localStorage.removeItem(CONNECTED_WALLET_STORAGE_KEY);
    return;
  }
  localStorage.setItem(CONNECTED_WALLET_STORAGE_KEY, JSON.stringify(state));
}

export function loadSavedWalletSession(): WalletState | null {
  try {
    const raw = localStorage.getItem(CONNECTED_WALLET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WalletState;
    if (!parsed || !parsed.address || !parsed.isConnected) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function shortenAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}
