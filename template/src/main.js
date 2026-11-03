import { BrowserProvider } from 'quais';
import { NETWORKS, readProvider, isExpectedChain, checksum } from './quai.js';

const $ = (id) => document.getElementById(id);
const net = NETWORKS.mainnet;
const reader = readProvider(net); // one shared read provider for the whole app

function fail(msg) { $('err').textContent = msg || ''; }

async function switchToQuai() {
  await window.pelagus.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x' + net.chainId.toString(16) }] });
}

async function connect() {
  fail('');
  if (!window.pelagus) return fail('Pelagus not found. Install it from pelagus.space.');
  try {
    const accounts = await window.pelagus.request({ method: 'quai_requestAccounts' });
    const chainId = await window.pelagus.request({ method: 'quai_chainId' });
    if (!isExpectedChain(chainId, net)) {
      $('status').textContent = 'Wrong network. Switching to ' + net.name + '...';
      await switchToQuai();
    }
    const address = checksum(accounts[0]); // RPC rejects lowercase
    $('addr').textContent = address;
    $('status').textContent = 'Connected to ' + net.name;
    // Balance comes from our read provider, not from the wallet.
    const bal = await reader.getBalance(address);
    $('bal').textContent = (Number(bal) / 1e18).toFixed(4) + ' QUAI';
    await demoRead();
  } catch (e) {
    fail(e?.message || String(e));
  }
}

// Demo contract read: swap in your own contract and ABI.
async function demoRead() {
  const block = await reader.getBlockNumber();
  $('read').textContent = '#' + block;
}

$('connect').addEventListener('click', connect);
if (window.pelagus?.on) {
  window.pelagus.on('chainChanged', () => location.reload());
  window.pelagus.on('accountsChanged', () => connect());
}
// BrowserProvider is available for signing flows: new BrowserProvider(window.pelagus).getSigner()
void BrowserProvider;
