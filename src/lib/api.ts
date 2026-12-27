// Typed references to the phone functions in ~/threadbear/convex/phone.ts.
// Every phone function takes the phone token as `token`. These are written by
// hand so the app does not copy the backend's generated files. If a function's
// shape changes on the backend, update its type here.
import { makeFunctionReference } from 'convex/server';
import type { Ask, AskAnswer } from './asks';
import type { SentDocument, SentVideo } from './uploads';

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
  // The folder on the Mac, the login and model, and what the thread has cost.
  cwd?: string;
  accountId?: string;
  model?: string;
  modelInUse?: string;
  // The pool it draws logins from, its provider, and its effort level.
  poolId?: string;
  provider?: string;
  effort?: string;
  effortInUse?: string;
  // For Highlights: what you last asked, the agent's task list, its suggested
  // follow-ups, and what its Mac found still open.
  asked?: string;
  recap?: string;
  next?: string[];
  // "one" when only one follow-up makes sense, with the agent's pick as an index.
  nextPick?: 'one';
  nextSuggested?: number;
  // threadId is set for an open thread, and at for a booked check-in (kind "scheduled").
  looseEnds?: { kind: string; text: string; threadId?: string; at?: string }[];
  completion?: { tasks: { id: string; title: string; status: 'completed' | 'pending' | 'blocked' }[] };
  // Link buttons the thread's folder gives it, such as its website.
  links?: { title: string; url: string }[];
  costUsd?: number;
  // Set while the thread is starred, or hibernating.
  starredAt?: string;
  // Set once the thread is archived. A project's list still carries those.
  archivedAt?: string;
  snoozedUntil?: string;
  snoozedUntilRestart?: boolean;
  // A shared thread has a link: <site>/s/<slug>.
  share?: { access: 'off' | 'link' | 'people'; slug: string };
  // The seq of its first message, on its Mac.
  earliestSeq?: number;
  // The projects this thread is in. Missing when it's in none.
  projects?: { id: string; title: string }[];
  // The agent's open questions under its last reply, and which card they are.
  asks?: Ask[];
  asksSeq?: number;
  // What it's waiting on, if anything. The Done card only shows with none of these.
  waitState?: string;
  pendingApproval?:
    | { kind: 'approval'; approvalId: string; title: string; name: string; reason?: string; inputSummary?: string; options: string[]; planSeq?: number }
    | { kind: 'question' | 'secret' };
  waitingForNetwork?: { since: string };
  view: 'inbox' | 'hibernating' | 'den';
};

// One text message in a thread. `seq` orders them.
export type ThreadMessage = {
  seq: number;
  role: 'user' | 'assistant';
  text: string;
  at: string;
  // Who sent it when it wasn't typed in this app: "runner" for one Threadbear wrote itself.
  origin?: string;
  // The turn it was said in. Missing on old messages.
  turn?: string;
  // The agent's short summary of a turn, and a plan waiting for your go-ahead.
  summary?: boolean;
  plan?: boolean;
  // The email or message that woke the thread, on Threadbear's own message about it.
  reply?: unknown;
};

// One thing the agent did, such as a command it ran, in a line of words.
export type Step = { seq: number; role: 'tool'; text: string; toolKind?: string; at: string };

export type RunnerRow = {
  runnerId: string;
  name: string;
  version: string;
  lastSeenAt: string;
  draining: boolean;
  pressure?: string;
  threadCount?: number;
  main?: boolean;
  // True when this Mac has Tasks turned on.
  taskWorkspace?: boolean;
  // Its pools of logins and what a thread falls back to, for the model picker.
  usagePools?: UsagePool[];
  defaults?: { poolId?: string; accountId?: string; models?: Record<string, string>; efforts?: Record<string, string> };
};

// A group of logins a thread can draw from. The pool picks which one.
export type UsagePool = {
  id: string;
  title: string;
  accountIds: string[];
  defaultModels?: Record<string, string>;
  defaultEfforts?: Record<string, string>;
  // True when threads in this pool can't change model.
  lockModels?: boolean;
  // True when the pool is kept for certain folders, so it's never picked by itself.
  folderKept?: boolean;
};

// One login on a Mac, with the models it offers.
export type PhoneAccount = {
  runnerId: string;
  id: string;
  provider: string;
  title: string;
  note?: string;
  email?: string;
  defaultModel?: string;
  defaultEffort?: string;
  models?: { id: string; model?: string; title: string; description?: string; effortLevels?: string[]; defaultEffort?: string }[];
  signedOut?: boolean;
  planEnded?: boolean;
  // What's left of its plan: a 5 hour and a weekly window.
  usage?: { windows: { kind: string; title: string; remainingPercent: number; resetsAt?: string }[]; blocked?: boolean };
};

// The last pool, provider, model and effort picked for a new thread, shared
// between the Mac and phones. The records are by pool id, or by provider.
export type LastPicker = {
  poolId?: string;
  poolProviders?: Record<string, string>;
  models?: Record<string, string>;
  efforts?: Record<string, string>;
};

// Threads with these words, by Convex full text search: titles first, then the
// thread's search words, its last reply, and with `everywhere` any message in it.
export const phoneSearch = makeFunctionReference<'query', { token: string; text: string; everywhere?: boolean }, ThreadRow[]>('phone:search');

export const phoneAccounts = makeFunctionReference<'query', { token: string }, PhoneAccount[]>('phone:accounts');

// Models starred in the picker ("<provider>:<id>"), shared with the Mac. Null until any are.
export const phoneStarredModels = makeFunctionReference<'query', { token: string }, { models: string[]; rev: number } | null>('phone:starredModels');

export const phoneSetStarredModels = makeFunctionReference<'mutation', { token: string; models: string[] }, { models: string[]; rev: number }>(
  'phone:setStarredModels',
);

export const phoneUserPrefs = makeFunctionReference<'query', { token: string }, { lastPicker?: LastPicker } | null>('phone:userPrefs');

export const phoneSetUserPrefs = makeFunctionReference<'mutation', { token: string; patch: { lastPicker: LastPicker } }, unknown>('phone:setUserPrefs');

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
  // Empty in the list. phone:project fills them in for one project.
  folders?: string[];
  goals?: string;
  state?: string;
  notes?: string;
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

export const phoneThreadRow = makeFunctionReference<'query', { token: string; threadId: string }, ThreadRow>('phone:threadRow');

export type Decision = 'allow' | 'allowAlways' | 'deny';
export const phoneRespond = makeFunctionReference<'mutation', { token: string; threadId: string; approvalId: string; decision: Decision }, string>('phone:respond');

export const phoneThread = makeFunctionReference<'query', { token: string; threadId: string }, { thread: ThreadRow; messages: ThreadMessage[] }>(
  'phone:thread',
);

// Bound the initial read by total rows, including tools. Only text reaches the bubbles.
export const phoneRecentRows = makeFunctionReference<
  'query',
  { token: string; threadId: string; beforeSeq?: number; limit: number; tools: true; noImages: true },
  { messages: (ThreadMessage | { role: 'tool' | 'note'; seq: number })[]; hasMore: boolean }
>('phone:messages');

// The same page with the agent's steps in it, for an opened "Worked for" line.
export const phoneSteps = makeFunctionReference<
  'query',
  { token: string; threadId: string; beforeSeq?: number; limit: number; tools: true; noImages: true },
  { messages: (ThreadMessage | Step)[]; hasMore: boolean }
>('phone:messages');

// A page of a thread's text messages, oldest first: the newest, or those before `beforeSeq`.
export const phoneMessages = makeFunctionReference<
  'query',
  { token: string; threadId: string; beforeSeq?: number; limit?: number; noImages?: boolean },
  { messages: ThreadMessage[]; hasMore: boolean }
>('phone:messages');

// A picture a thread put in front of you, held in the backend's file storage, so
// it shows whichever Mac the thread runs on. `src` is the address as the agent
// wrote it in Markdown, or picture:N or video:N for the Nth one in one of your messages.
// A pinned one has no src and goes under its reply.
export type PhoneImage = { seq: number; src?: string; pinned?: boolean; url: string; width?: number; height?: number; mediaType?: string };

// A thread's pictures from a message seq on, live (API 37).
export const phoneImages = makeFunctionReference<'query', { token: string; threadId: string; from: number }, PhoneImage[]>('phone:images');

export const phoneRunners = makeFunctionReference<'query', { token: string }, RunnerRow[]>('phone:runners');

export const phoneProjects = makeFunctionReference<'query', { token: string }, ProjectRow[]>('phone:projects');

// One project whole, with its goals, state and notes. Null when it's gone.
export const phoneProject = makeFunctionReference<'query', { token: string; runnerId: string; id: string }, ProjectRow | null>('phone:project');

// The backend version that first has phone:updateProject.
export const PROJECT_EDIT_API = 173;

// Renames a project, or archives or restores it. The project's Mac applies it.
export const phoneUpdateProject = makeFunctionReference<
  'mutation',
  { token: string; runnerId: string; projectId: string; title?: string; archived?: boolean },
  string
>('phone:updateProject');

// A project's threads, archived ones too: the newest 50, or up to `limit`.
// A project belongs to one runner, so both ids are needed.
export const phoneProjectThreads = makeFunctionReference<'query', { token: string; runnerId: string; projectId: string; limit?: number }, ThreadRow[]>(
  'phone:projectThreads',
);

// `images` are storage IDs from phone uploads, in the order of the text's [Picture N] markers,
// and `videos` of its [Video N] ones (API 114).
// `answers` are the questions this message answers, so the Mac shows them as answers.
export const phoneSend = makeFunctionReference<
  'mutation',
  { token: string; threadId: string; text: string; images?: string[]; videos?: SentVideo[]; documents?: SentDocument[]; answers?: AskAnswer[] },
  string
>(
  'phone:send',
);

// A one-use link to POST one attachment to. The answer is JSON with its `storageId`.
export const phoneImageUploadUrl = makeFunctionReference<'mutation', { token: string }, string>('phone:imageUploadUrl');

// Takes back a photo this phone uploaded but didn't send.
export const phoneDiscardImage = makeFunctionReference<'mutation', { token: string; storageId: string }, null>('phone:discardImage');

export const phoneInterrupt = makeFunctionReference<'mutation', { token: string; threadId: string }, string>('phone:interrupt');

// One change to a thread, queued for its Mac (phone:update).
export type ThreadChange =
  | { snooze: { until?: string; untilRestart?: boolean } }
  | { wake: true }
  | { archive: true }
  | { unarchive: true }
  | { title: string }
  | { star: boolean }
  // The model picker: null puts the model or effort back to the default, or takes the thread out of its pool.
  | { accountId?: string; poolId?: string | null; provider?: string; model?: string | null; effort?: string | null };

export const phoneUpdateThread = makeFunctionReference<'mutation', { token: string; threadId: string; change: ThreadChange }, string>('phone:update');

// Turns a thread's share link on or off. The Mac makes the link, so it shows on the thread a moment later.
export const phoneShare = makeFunctionReference<'mutation', { token: string; threadId: string; access: 'off' | 'link' }, string>('phone:share');

// Marks a thread as seen on this phone (the `markSeen` change in phone:update).
export const phoneMarkSeen = makeFunctionReference<'mutation', { token: string; threadId: string; change: { markSeen: true } }, null>(
  'phone:update',
);

// Starts a new thread on a Mac. With no `runnerId` the backend picks the main
// Mac. It answers with the queued command; phone:command gives the thread once
// that Mac has made it.
// cwd is the folder on the Mac to start in. Left out, the Mac uses its usual one.
// The pool or login, model and effort are the picker's; left out, the Mac uses its defaults.
export const phoneCreate = makeFunctionReference<
  'mutation',
  { token: string; text: string; runnerId?: string; cwd?: string; images?: string[]; videos?: SentVideo[]; documents?: SentDocument[]; accountId?: string; poolId?: string; provider?: string; model?: string; effort?: string },
  string
>('phone:create');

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

// ---- Tasks. These are Threadbear's project tasks (phone:allTasks), which each
// Mac owns and mirrors to the backend, with the board's columns on top
// (taskExtras:board).

export type TaskState = 'todo' | 'doing' | 'waiting' | 'done' | 'dropped';

export type Task = {
  id: string;
  number: number;
  projectId: string;
  type: 'task' | 'question';
  title: string;
  state: TaskState;
  details?: string;
  // A date, YYYY-MM-DD, sometimes with a time after it.
  due?: string;
  // A free-text list name. With the state, it says which board column the task is in.
  list?: string;
  priority?: 'urgent' | 'high' | 'medium' | 'low';
  parentId?: string;
  tags?: string[];
  order: number;
  by: 'you' | 'agent' | 'librarian';
  // Goes up by one on every change. A change sent with an old rev is refused.
  rev: number;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
};

// A board column is a task state plus an optional list name.
export type TaskColumn = { id: string; name: string; state: TaskState; list?: string; archived?: boolean };

export type TaskBoard = { columns: TaskColumn[]; order: string[]; defaultView: 'list' | 'board' };

// Every open task on one Mac, plus the ones closed in the last 30 days.
export const phoneAllTasks = makeFunctionReference<'query', { token: string; runnerId: string }, Task[]>('phone:allTasks');

export const taskBoard = makeFunctionReference<'query', { auth: { token: string } }, TaskBoard>('taskExtras:board');

// Adds a task with no project. The backend puts those in Backlog.
export const phoneCreateTask = makeFunctionReference<
  'mutation',
  { token: string; runnerId: string; projectId: 'unfiled'; projectIds: string[]; tags: string[]; title: string },
  Task
>('phone:createTask');

// Changes a task's words, column, due date or priority (tasksWeb:update on the
// backend). Only the fields sent change; null clears one. Null back means the
// task changed elsewhere first.
export const tasksWebUpdate = makeFunctionReference<
  'mutation',
  {
    token: string;
    runnerId: string;
    taskId: string;
    rev: number;
    title?: string;
    details?: string | null;
    state?: TaskState;
    list?: string | null;
    due?: string | null;
    priority?: 'urgent' | 'high' | 'medium' | 'low' | null;
  },
  { rev: number } | null
>('tasksWeb:update');

// Ticks a task off or opens it again. Null means the task changed elsewhere first.
export const phoneSetTaskState = makeFunctionReference<
  'mutation',
  { token: string; runnerId: string; taskId: string; rev: number; state: 'todo' | 'done' },
  { rev: number } | null
>('phone:setTaskState');

// Every runner on the backend publishes into one list. `runnerId` is the one
// that made it, missing on a backend from before the list carried it.
export type PublishedPrint = { id: string; slug: string; title: string; summary: string; version: number; kind: string; runnerId?: string };
export const printsList = makeFunctionReference<'query', { token: string }, PublishedPrint[]>('prints:list');
