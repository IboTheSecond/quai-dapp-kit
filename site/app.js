(function () {
  var $ = function (id) { return document.getElementById(id); };

  // Copy command
  $('copy').addEventListener('click', function () {
    var text = $('cmd').textContent;
    var done = function () { $('copy').textContent = 'Copied'; setTimeout(function () { $('copy').textContent = 'Copy'; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { $('copy').textContent = 'Select + copy'; });
    } else {
      $('copy').textContent = 'Select + copy';
    }
  });

  // Try-it widget: read-only. Uses the wallet for account + chain, raw RPC for balance.
  var RPC = 'https://rpc.quai.network/cyprus1';

  function rpc(method, params) {
    return fetch(RPC, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: method, params: params })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.error) throw new Error(j.error.message);
      return j.result;
    });
  }

  // EIP-55 checksum: keccak256 of the lowercase hex, uppercase each letter whose hash nibble is >= 8.
  function checksum(addr) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(addr)) throw new Error('Wallet returned an invalid address');
    var hex = addr.slice(2).toLowerCase(), h = window.keccak256Hex(hex), out = '0x';
    for (var i = 0; i < 40; i++) out += parseInt(h[i], 16) >= 8 ? hex[i].toUpperCase() : hex[i];
    return out;
  }

  function formatQuai(hex) {
    var wei = BigInt(hex);
    var whole = wei / 1000000000000000000n;
    var frac = (wei % 1000000000000000000n).toString().padStart(18, '0').slice(0, 4);
    return whole.toString() + '.' + frac + ' QUAI';
  }

  $('connect').addEventListener('click', function () {
    var w = window.pelagus;
    if (!w) { $('msg').textContent = 'Pelagus not detected. Install it at pelagus.space, then reload. The kit works without a wallet for reads.'; return; }
    $('msg').textContent = 'Waiting for wallet...';
    w.request({ method: 'quai_requestAccounts' }).then(function (accts) {
      return w.request({ method: 'quai_chainId' }).then(function (cid) {
        var id = parseInt(cid, 16);
        $('chain').textContent = id + (id === 9 ? ' (Quai Mainnet)' : ' (switch to chain 9)');
        // The RPC rejects lowercase addresses, so checksum (EIP-55) whatever the wallet returns before any RPC call.
        return rpc('quai_getBalance', [checksum(accts[0]), 'latest']).then(function (b) {
          $('bal').textContent = formatQuai(b);
          $('msg').textContent = 'Connected (read-only).';
        });
      });
    }).catch(function (e) {
      $('msg').textContent = 'Could not read: ' + (e && e.message ? e.message : e);
    });
  });
})();
