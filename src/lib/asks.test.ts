import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answersMessage, pickedAnswers, webLinks } from './asks.ts';

const one = [{ action: 'Publish it?', options: ['Yes', 'Not yet'] }];
const two = [
  { action: 'Publish it?', options: ['Yes', 'Not yet'] },
  { action: 'Commit it?', options: ['Commit and push', 'Commit only'] },
];

test('one question is the question then the answer', () => {
  assert.equal(answersMessage(one, { 0: 0 }), 'Publish it?\nYes');
});

test('several questions are numbered by their place on the card', () => {
  assert.equal(answersMessage(two, { 0: 1, 1: 0 }), '1. Publish it?\n   Not yet\n\n2. Commit it?\n   Commit and push');
});

test('an unanswered question keeps the others numbers', () => {
  assert.equal(answersMessage(two, { 1: 1 }), '2. Commit it?\n   Commit only');
});

test('your own words go after the answers', () => {
  assert.equal(answersMessage(one, { 0: 0 }, '  and tag it  '), 'Publish it?\nYes\n\nand tag it');
});

test('a pick outside the options is ignored', () => {
  assert.deepEqual(pickedAnswers(one, { 0: 5 }), []);
});

test('only web links are kept', () => {
  const ask = { action: 'Look', links: [{ title: 'PR', url: 'https://example.com/pr' }, { title: 'Thread', url: 'thread:abc' }] };
  assert.deepEqual(webLinks(ask), [{ title: 'PR', url: 'https://example.com/pr' }]);
});
