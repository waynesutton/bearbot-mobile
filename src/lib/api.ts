// Typed references to the phone functions in ~/threadbear/convex/phone.ts.
// Every phone function takes the phone token as `token`. These are written by
// hand so the app does not copy the backend's generated files. If a function's
// shape changes on the backend, update its type here.
import { makeFunctionReference } from 'convex/server';

// What a thread row looks like to the phone (the subset this app shows).
export type ThreadRow = {
  threadId: string;
  runnerId: string;
  title: string;
  status: string;
  needsYou: boolean;
  unread: boolean;
  preview: string;
  lastActivityAt: string;
  lastActivityMs: number;
  working?: string;
  view: 'inbox' | 'hibernating' | 'den';
};

// One text message in a thread. `seq` orders them.
export type ThreadMessage = {
  seq: number;
  role: 'user' | 'assistant';
  text: string;
  at: string;
};

export type RunnerRow = {
  runnerId: string;
  name: string;
  version: string;
  lastSeenAt: string;
  draining: boolean;
  pressure?: string;
  threadCount?: number;
  main?: boolean;
};

export type Me = {
  name: string;
  expiresAt: string;
  apiVersion: number;
  site?: string;
};

export const tokensClaim = makeFunctionReference<'mutation', { code: string }, { token: string; expiresAt: string }>('tokens:claim');

export const phoneMe = makeFunctionReference<'query', { token: string }, Me>('phone:me');

export const phoneThreads = makeFunctionReference<'query', { token: string; view: 'inbox' | 'hibernating' | 'den' }, ThreadRow[]>('phone:threads');

export const phoneThread = makeFunctionReference<'query', { token: string; threadId: string }, { thread: ThreadRow; messages: ThreadMessage[] }>(
  'phone:thread',
);

export const phoneRunners = makeFunctionReference<'query', { token: string }, RunnerRow[]>('phone:runners');

export const phoneSend = makeFunctionReference<'mutation', { token: string; threadId: string; text: string }, string>('phone:send');

export const phoneInterrupt = makeFunctionReference<'mutation', { token: string; threadId: string }, string>('phone:interrupt');

// Marks a thread as seen on this phone (the `markSeen` change in phone:update).
export const phoneMarkSeen = makeFunctionReference<'mutation', { token: string; threadId: string; change: { markSeen: true } }, null>(
  'phone:update',
);
