import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outgoing } from './outgoing.ts';

const asks = [{ action: 'Publish it?', options: ['Yes', 'Not yet'] }];
const next = ['Commit it', 'Write the post'];

test('typed words alone go as they are', () => {
  assert.deepEqual(outgoing({ draft: ' hi ', photos: 0, asks, next }), { text: 'hi' });
});

test('a picked answer goes with nothing typed', () => {
  assert.deepEqual(outgoing({ draft: '', photos: 0, asks, picks: { 0: 0 } }), { text: 'Publish it?\nYes', answers: [{ action: 'Publish it?', answer: 'Yes' }] });
});

test('a picked answer, words and photos go together', () => {
  assert.equal(outgoing({ draft: 'and tag it', photos: 1, asks, picks: { 0: 1 } }).text, 'Publish it?\nNot yet\n\nand tag it\n\n[Picture 1]');
});

test('ticked follow-ups go before the words', () => {
  assert.deepEqual(outgoing({ draft: 'today', photos: 0, next, ticked: [0, 1] }), { text: '- Commit it\n- Write the post\n\ntoday' });
});

test('nothing picked or typed is an empty message', () => {
  assert.deepEqual(outgoing({ draft: ' ', photos: 0, asks, next }), { text: '' });
});

test('a video alone is a message', () => {
  assert.deepEqual(outgoing({ draft: '', photos: 0, videos: 1 }), { text: '[Video 1]' });
});
