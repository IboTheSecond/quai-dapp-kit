import test from 'node:test';
import assert from 'node:assert/strict';
import { checksum, isCyprus1Quai, assertZoneAddress, isExpectedChain, gasWithBuffer, DEFAULT_GAS_LIMIT, NETWORKS } from '../src/quai.js';

// Synthetic address in the 0x00 range, not a real wallet.
const LOWER = '0x0000000000000000000000000000000000000001';

test('checksum keeps the same address', () => {
  assert.equal(checksum(LOWER).toLowerCase(), LOWER);
});

test('zone check accepts 0x00 Quai and rejects Qi, other zones, junk', () => {
  assert.equal(isCyprus1Quai(LOWER), true);
  assert.equal(isCyprus1Quai('0x0080000000000000000000000000000000000001'), false);
  assert.equal(isCyprus1Quai('0x0100000000000000000000000000000000000001'), false);
  assert.equal(isCyprus1Quai('nope'), false);
  assert.throws(() => assertZoneAddress('0x01'), /Cyprus-1/);
  assert.equal(assertZoneAddress(LOWER), checksum(LOWER));
});

test('chain guard', () => {
  assert.equal(isExpectedChain('0x9'), true);
  assert.equal(isExpectedChain(9), true);
  assert.equal(isExpectedChain(15000), false);
  assert.equal(isExpectedChain(15000, NETWORKS.orchard), true);
  assert.equal(isExpectedChain(undefined), false);
});

test('gas default and buffer', () => {
  assert.equal(gasWithBuffer(undefined), DEFAULT_GAS_LIMIT);
  assert.equal(gasWithBuffer(100000n), 130000n);
  assert.ok(DEFAULT_GAS_LIMIT > 0n);
});
