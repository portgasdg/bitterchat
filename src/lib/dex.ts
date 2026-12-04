import {
  createPublicClient,
  createWalletClient,
  custom,
  encodeFunctionData,
  http,
  parseEther,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import {
  arbitrumSepolia,
  baseSepolia,
  optimismSepolia,
  sepolia,
} from 'viem/chains';
import type { EIP1193Provider, WalletState } from '../types/airdrop';
import { getBurnerPrivateKey, TESTNET_NETWORKS } from './wallets';

// Canonical WETH9 addresses on EVM Testnets
const WETH_CONTRACTS: Record<number, `0x${string}`> = {
  11155111: '0xfFf9976782d46CC05630D1f6eBAb18b2324d6B14', // Sepolia WETH9
  84532: '0x4200000000000000000000000000000000000006', // Base Sepolia WETH
  421614: '0x980B62Da83eFf3D4576C647993b0c1D7faf17c73', // Arbitrum Sepolia WETH
  11155420: '0x4200000000000000000000000000000000000006', // OP Sepolia WETH
};

// Uniswap V2 Router02 on Sepolia (official) & fallback WETH deposit for other testnets
const UNISWAP_V2_ROUTER_SEPOLIA = '0xeE567Fe1712Faf6149d80dA1E6934E354124CfE3' as const;
const SEPOLIA_USDC_TEST = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238' as const;

const WETH_ABI = [
  {
    name: 'deposit',
    type: 'function',
    stateMutability: 'payable',
    inputs: [],
    outputs: [],
  },
] as const;

const UNISWAP_V2_ABI = [
  {
    name: 'swapExactETHForTokens',
    type: 'function',
    stateMutability: 'payable',
    inputs: [
      { name: 'amountOutMin', type: 'uint256' },
      { name: 'path', type: 'address[]' },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
] as const;

function getViemChain(chainId: number) {
  switch (chainId) {
    case 84532:
      return baseSepolia;
    case 421614:
      return arbitrumSepolia;
    case 11155420:
      return optimismSepolia;
    default:
      return sepolia;
  }
}

export function getExplorerTxUrl(chainId: number, txHash: string): string {
  const net =
    TESTNET_NETWORKS.find((n) => n.chainId === chainId) || TESTNET_NETWORKS[0];
  return `${net.explorerUrl}/tx/${txHash}`;
}

export async function executeOnchainTestnetAction(params: {
  wallet: WalletState;
  provider: EIP1193Provider | null;
  chainId: number;
  amountEth: number;
  actionType: 'swap' | 'add_liquidity';
}): Promise<{ txHash: string; explorerUrl: string }> {
  const { wallet, provider, chainId, amountEth, actionType } = params;
  const network =
    TESTNET_NETWORKS.find((n) => n.chainId === chainId) || TESTNET_NETWORKS[0];
  const chain = getViemChain(network.chainId);

  const publicClient = createPublicClient({
    chain,
    transport: http(network.rpcUrl),
  });

  const balanceWei = await publicClient.getBalance({
    address: wallet.address as `0x${string}`,
  });

  const safeValue = Math.max(0.0001, Math.min(amountEth, 0.01));
  const valueWei = parseEther(safeValue.toString());

  if (balanceWei < valueWei + parseEther('0.0002')) {
    throw new Error(
      `Saldo ${network.shortName} belum cukup untuk gas on-chain. Klaim Faucet gratis terlebih dahulu.`
    );
  }

  const wethAddress = WETH_CONTRACTS[network.chainId] || WETH_CONTRACTS[11155111];
  let toAddress: `0x${string}` = wethAddress;
  let calldata: `0x${string}`;

  if (actionType === 'swap' && network.chainId === 11155111) {
    // Real Uniswap V2 Sepolia swapExactETHForTokens (or WETH wrap if pair liquidity low)
    const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);
    toAddress = UNISWAP_V2_ROUTER_SEPOLIA;
    calldata = encodeFunctionData({
      abi: UNISWAP_V2_ABI,
      functionName: 'swapExactETHForTokens',
      args: [
        0n,
        [wethAddress, SEPOLIA_USDC_TEST],
        wallet.address as `0x${string}`,
        deadline,
      ],
    });

    // Estimate gas first; if pool lacks liquidity on testnet, fall back cleanly to WETH wrap
    try {
      await publicClient.estimateGas({
        account: wallet.address as `0x${string}`,
        to: toAddress,
        value: valueWei,
        data: calldata,
      });
    } catch {
      toAddress = wethAddress;
      calldata = encodeFunctionData({
        abi: WETH_ABI,
        functionName: 'deposit',
      });
    }
  } else {
    // Wrap ETH -> WETH on-chain (real DEX liquidity preparation & LP wrap tx)
    calldata = encodeFunctionData({
      abi: WETH_ABI,
      functionName: 'deposit',
    });
  }

  let txHash: `0x${string}`;

  if (wallet.walletType === 'burner') {
    const pk = getBurnerPrivateKey() as `0x${string}` | null;
    if (!pk) {
      throw new Error('Private key burner wallet tidak ditemukan.');
    }
    const account = privateKeyToAccount(pk);
    const walletClient = createWalletClient({
      account,
      chain,
      transport: http(network.rpcUrl),
    });
    txHash = await walletClient.sendTransaction({
      to: toAddress,
      value: valueWei,
      data: calldata,
    });
  } else {
    if (!provider) {
      throw new Error('Provider wallet tidak aktif.');
    }
    const walletClient = createWalletClient({
      account: wallet.address as `0x${string}`,
      chain,
      transport: custom(provider),
    });
    txHash = await walletClient.sendTransaction({
      to: toAddress,
      value: valueWei,
      data: calldata,
    });
  }

  return {
    txHash,
    explorerUrl: getExplorerTxUrl(network.chainId, txHash),
  };
}
