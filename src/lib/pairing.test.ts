// Run with `npm test`. Node 26 strips the types, so no build step is needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPairingCode, isSafeDeploymentURL, parsePairingText, PAIRING_PREFIX } from './pairing.ts';

// Encodes a query string the way the Mac does: base64url, no padding.
function makeText(query: string): string {
  const base64 = Buffer.from(query, 'utf8').toString('base64');
  return PAIRING_PREFIX + base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const CODE = 'tbp_0123456789abcdef';
const URL_ = 'https://happy-otter-123.convex.cloud';

test('reads the deployment and the one-use code', () => {
  const text = makeText(`url=${URL_}&code=${CODE}&key=abc%3Akey`);
  assert.deepEqual(parsePairingText(text), { deploymentURL: URL_, code: CODE });
});

test('trims whitespace around pasted text', () => {
  const text = `  ${makeText(`url=${URL_}&code=${CODE}`)}\n`;
  assert.equal(parsePairingText(text)?.code, CODE);
});

test('rejects text without the prefix', () => {
  assert.equal(parsePairingText(`url=${URL_}&code=${CODE}`), null);
});

test('rejects a token in the text', () => {
  assert.equal(parsePairingText(makeText(`url=${URL_}&code=${CODE}&token=tb_secret`)), null);
});

test('rejects a plain http deployment', () => {
  assert.equal(parsePairingText(makeText(`url=http://example.com&code=${CODE}`)), null);
});

test('rejects a deployment with a path', () => {
  assert.equal(isSafeDeploymentURL('https://example.com/api'), false);
  assert.equal(isSafeDeploymentURL('https://user:pw@example.com'), false);
});

test('rejects codes that are not tbp_ hex', () => {
  assert.equal(isPairingCode('tbp_xyz'), false);
  assert.equal(isPairingCode('tb_0123'), false);
  assert.equal(isPairingCode(CODE), true);
});

test('rejects bad base64 and non-pairing QR codes', () => {
  assert.equal(parsePairingText(PAIRING_PREFIX + '!!!'), null);
  assert.equal(parsePairingText('https://example.com/some-qr'), null);
});
