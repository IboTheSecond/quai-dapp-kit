// Quai helpers. Pure functions are unit-tested in test/quai.test.mjs.
import { getAddress, isQuaiAddress, JsonRpcProvider } from 'quais';

export const NETWORKS = {
  mainnet: { chainId: 9, name: 'Quai Mainnet', zone: 'cyprus1', rpc: 'https://rpc.quai.network/cyprus1', explorer: 'https://quaiscan.io' },
  orchard: { chainId: 15000, name: 'Orchard Testnet', zone: 'cyprus1', rpc: 'https://orchard.rpc.quai.network/cyprus1', explorer: 'https://orchard.quaiscan.io' },
};

export const DEFAULT_GAS_LIMIT = 200000n;
export const GAS_BUFFER_PCT = 130n; // estimate x 1.3

/** The RPC rejects lowercase addresses. Checksum before any RPC call or wallet write. */
export function checksum(address) {
  return getAddress(address);
}

/** True for a Quai-ledger address in Cyprus-1: starts 0x00, next byte top bit clear (0x80+ is Qi/UTXO). */
export function isCyprus1Quai(address) {
  try {
    return /^0x00[0-7][0-9a-f]{37}$/i.test(address) && isQuaiAddress(getAddress(address));
  } catch {
    return false;
  }
}

/** Throws unless the address is a Cyprus-1 Quai address. Returns the checksummed form. */
export function assertZoneAddress(address) {
  if (!isCyprus1Quai(address)) throw new Error('Not a Cyprus-1 Quai address (must start 0x00, Quai ledger, not Qi)');
  return checksum(address);
}

/** Wallet chain id (hex string or number) matches the expected network? */
export function isExpectedChain(chainId, network = NETWORKS.mainnet) {
  if (chainId === undefined || chainId === null) return false;
  return Number(chainId) === network.chainId;
}

/** Buffer an estimate by 30 percent; fall back to a sane default when there is no estimate. */
export function gasWithBuffer(estimate) {
  if (estimate === undefined || estimate === null) return DEFAULT_GAS_LIMIT;
  return (BigInt(estimate) * GAS_BUFFER_PCT) / 100n;
}

export function readProvider(network = NETWORKS.mainnet) {
  // batchMaxCount keeps calls under public RPC proxy batch caps.
  return new JsonRpcProvider(network.rpc, undefined, { usePathing: true, batchMaxCount: 20 });
}

/**
 * Send via the wallet with an explicit gasLimit. Estimates on the READ provider
 * (not the wallet), checksums `to`, never passes chainId to the wallet.
 */
export async function safeSend({ signer, provider, to, value = 0n, data = '0x', gasLimit }) {
  const target = assertZoneAddress(to);
  let limit = gasLimit;
  if (limit === undefined) {
    try {
      limit = gasWithBuffer(await provider.estimateGas({ to: target, value, data }));
    } catch {
      limit = DEFAULT_GAS_LIMIT;
    }
  }
  return signer.sendUncheckedTransaction({ to: target, value, data, gasLimit: limit });
}

/**
 * Pelagus often returns "missing revert data". Replay the call with eth_call on
 * the read provider to get the real revert reason. Returns null if the call succeeds.
 */
export async function unmaskRevert(provider, { to, from, data, value }) {
  try {
    await provider.call({ to: checksum(to), from: from ? checksum(from) : undefined, data, value });
    return null;
  } catch (e) {
    return e?.reason || e?.shortMessage || e?.info?.error?.message || e?.message || 'unknown revert';
  }
}
