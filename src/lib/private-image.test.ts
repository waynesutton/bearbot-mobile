import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pairedImage } from './private-image.ts';

test('only the paired Threadbear image endpoint receives a credential', () => {
  const deployment = 'https://my-deployment.convex.cloud';
  const url = 'https://my-deployment.convex.site/private/image/replyImages/abc123';
  assert.ok(pairedImage(url, deployment));
  for (const other of [url + '?redirect=1', url.replace('https:', 'http:'), url.replace('my-deployment', 'other'), url.replace('.site/', '.site.example/'), url.replace('abc123', '..'), url.replace('replyImages', 'tokens')]) {
    assert.equal(pairedImage(other, deployment), false);
  }
});
