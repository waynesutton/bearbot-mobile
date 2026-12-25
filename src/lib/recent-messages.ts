import type { ThreadMessage } from './api';

type Row = ThreadMessage | { role: 'tool' | 'note'; seq: number };
type Page = { messages: Row[]; hasMore: boolean };

// The text-only query can read thousands of tool rows before returning.
// Get the current reply first, even when a long tool run precedes it.
export async function recentMessages(read: (limit: number, beforeSeq?: number) => Promise<Page>) {
  let before: number | undefined;
  for (let n = 0; n < 6; n++) {
    const { messages, hasMore } = await read(n ? 80 : 8, before);
    const text = messages.filter((m): m is ThreadMessage => m.role === 'assistant' || m.role === 'user');
    if (text.length || !hasMore) return text;
    const oldest = messages[0]?.seq;
    if (oldest === undefined || (before !== undefined && oldest >= before)) break;
    before = oldest;
  }
  // A partial page of tools is not proof of an empty conversation.
  throw new Error('No text in recent rows');
}
