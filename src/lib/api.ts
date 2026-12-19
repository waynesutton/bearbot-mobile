// Typed references to the phone functions in ~/threadbear/convex/phone.ts.
// Every phone function takes the phone token as `token`. These are written by
// hand so the app does not copy the backend's generated files. If a function's
// shape changes on the backend, update its type here.
import { makeFunctionReference } from 'convex/server';
import type { Ask, AskAnswer } from './asks';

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
  // The projects this thread is in. Missing when it's in none.
  projects?: { id: string; title: string }[];
  // The agent's open questions under its last reply, and which card they are.
  asks?: Ask[];
  asksSeq?: number;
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

export type CloudService = {
  serviceId: string;
  name: string;
  provider: string;
};

export type CloudRepo = {
  repoId: string;
  label: string;
  origin: string;
  subfolder: string;
  baseBranch: string;
};

export type CloudChoices = {
  services: CloudService[];
  repos: CloudRepo[];
  logins: string[];
};

export type StartCloudThreadResult = {
  threadId: string;
  runnerId: string;
  commandId: string;
};

// A project as the phone lists it (phone:projects). The list leaves out goals,
// state and notes, so the bot view only needs the name, icon and activity.
export type ProjectRow = {
  runnerId: string;
  id: string;
  title: string;
  archived: boolean;
  threadCount: number;
  updatedAt: string;
  lastActivityAt?: string;
  icon?: { symbol?: string; url?: string; by: string };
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

export const phoneProjects = makeFunctionReference<'query', { token: string }, ProjectRow[]>('phone:projects');

// A project's threads. A project belongs to one runner, so both ids are needed.
export const phoneProjectThreads = makeFunctionReference<'query', { token: string; runnerId: string; projectId: string }, ThreadRow[]>(
  'phone:projectThreads',
);

// `images` are storage IDs from phone uploads, in the order of the text's [Picture N] markers.
// `answers` are the questions this message answers, so the Mac shows them as answers.
export const phoneSend = makeFunctionReference<
  'mutation',
  { token: string; threadId: string; text: string; images?: string[]; answers?: AskAnswer[] },
  string
>(
  'phone:send',
);

// A one-use link to POST one photo to. The answer is JSON with its `storageId`.
export const phoneImageUploadUrl = makeFunctionReference<'mutation', { token: string }, string>('phone:imageUploadUrl');

// Takes back a photo this phone uploaded but didn't send.
export const phoneDiscardImage = makeFunctionReference<'mutation', { token: string; storageId: string }, null>('phone:discardImage');

export const phoneInterrupt = makeFunctionReference<'mutation', { token: string; threadId: string }, string>('phone:interrupt');

// Marks a thread as seen on this phone (the `markSeen` change in phone:update).
export const phoneMarkSeen = makeFunctionReference<'mutation', { token: string; threadId: string; change: { markSeen: true } }, null>(
  'phone:update',
);

// Starts a new thread on a Mac. With no `runnerId` the backend picks the main
// Mac. It answers with the queued command; phone:command gives the thread once
// that Mac has made it.
export const phoneCreate = makeFunctionReference<'mutation', { token: string; text: string; runnerId?: string; images?: string[] }, string>(
  'phone:create',
);

export type CommandState = {
  state: 'pending' | 'taken' | 'done' | 'failed';
  note?: string;
  threadId?: string;
};

export const phoneCommand = makeFunctionReference<'query', { token: string; commandId: string }, CommandState>('phone:command');

// Cloud runners and repos available to start a cloud thread from the phone.
export const phoneCloudChoices = makeFunctionReference<'query', { token: string }, CloudChoices>('phone:cloudChoices');

// Starts a new thread on a cloud runner (Fly, InstaBox, etc.) right away.
export const phoneStartCloudThread = makeFunctionReference<
  'action',
  {
    token: string;
    serviceId: string;
    repoId: string;
    login?: string;
    text: string;
  },
  StartCloudThreadResult
>('phone:startCloudThread');

// ---- Tasks (convex/tasks.ts on the backend). These take the phone token as `auth`.

export type TaskStatus = 'backlog' | 'todo' | 'doing' | 'done';
export type TaskPriority = 'urgent' | 'high' | 'normal' | 'low';

export type Task = {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  // The board column it sits in. Older rows only have a status.
  columnId?: string;
  project: { runnerId: string; id: string } | null;
  position: number;
  createdAt: number;
  updatedAt: number;
  priority?: TaskPriority | null;
  // A calendar date, YYYY-MM-DD.
  dueDate?: string | null;
  dueTime?: string | null;
  parentId?: string | null;
  commentCount?: number;
  favorite?: boolean;
};

export type TaskColumn = { id: string; name: string; status: TaskStatus; archived?: boolean };

export type TaskPreferences = {
  defaultView?: 'board' | 'list';
  columns?: TaskColumn[];
  // Column ids, left to right on the board.
  boardColumnOrder?: string[];
  // Column ids, top to bottom in the list: active work first.
  sectionOrder?: string[];
};

type TaskAuth = { token: string };

// One page of tasks, in id order. `next` is the `after` for the following page.
export const tasksList = makeFunctionReference<'query', { auth: TaskAuth; after?: string; limit?: number }, { items: Task[]; next: string | null }>(
  'tasks:list',
);

export const tasksPreferences = makeFunctionReference<'query', { auth: TaskAuth }, TaskPreferences>('tasks:preferences');

// The phone makes the id, so a retry never makes the task twice.
export const tasksCreate = makeFunctionReference<
  'mutation',
  { auth: TaskAuth; id: string; title: string; notes?: string; columnId?: string; priority?: TaskPriority | null; dueDate?: string | null },
  string
>('tasks:create');

export const tasksUpdate = makeFunctionReference<
  'mutation',
  {
    auth: TaskAuth;
    id: string;
    title?: string;
    notes?: string;
    status?: TaskStatus;
    columnId?: string;
    priority?: TaskPriority | null;
    dueDate?: string | null;
  },
  null
>('tasks:update');

export const tasksRemove = makeFunctionReference<'mutation', { auth: TaskAuth; id: string }, null>('tasks:remove');
