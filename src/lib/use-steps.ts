// The agent's steps behind an opened "Worked for" line. Nothing loads until
// it's opened, and a turn still going adds its steps as they happen.
import { useEffect, useRef, useState } from 'react';
import { useConvex, useQuery_experimental as useResult } from 'convex/react';
import { phoneSteps } from './api';
import { addNewest, addOlder, type Held } from './turns';

const PAGE = 80;
// The most the backend gives at once, for reading back to a message Find is on.
const FIND_PAGE = 200;

// `backTo` is a message to have loaded, with every step since it.
export function useSteps({ token, threadId, before, backTo }: { token: string; threadId: string; before?: number; backTo?: number }) {
  const convex = useConvex();
  const args = { token, threadId, limit: PAGE, tools: true, noImages: true } as const;
  const page = useResult({ query: phoneSteps, args: before === undefined ? args : { ...args, beforeSeq: before } });
  const data = page.status === 'success' ? page.data : undefined;
  const [held, setHeld] = useState<Held>();
  const [last, setLast] = useState(data);
  // Kept as they pass, since the newest page moves on while the agent works.
  if (data && (data !== last || !held)) {
    setLast(data);
    setHeld(addNewest(held, data));
  }
  const [older, setOlder] = useState<'ready' | 'loading' | 'failed'>('ready');

  // The page above what's held, or the first one again when that failed.
  async function more(limit = PAGE) {
    if (older === 'loading') return;
    setOlder('loading');
    const beforeSeq = held?.rows[0]?.seq ?? before;
    const page = { ...args, limit };
    try {
      const next = await convex.query(phoneSteps, beforeSeq === undefined ? page : { ...page, beforeSeq });
      setHeld((h) => addOlder(h ?? { rows: [], more: true }, next));
      setOlder('ready');
    } catch {
      setOlder('failed');
    }
  }

  const read = useRef(more);
  useEffect(() => {
    read.current = more;
  });
  const first = held?.rows[0]?.seq;
  const short = backTo !== undefined && first !== undefined && first > backTo && held?.more && older === 'ready';
  useEffect(() => {
    // Off this pass, so what's loaded draws before the next page is asked for.
    const id = short ? setTimeout(() => read.current(FIND_PAGE), 0) : undefined;
    return () => clearTimeout(id);
  }, [short, first]);

  return { held, failed: !held && (page.status === 'error' || older === 'failed'), older, more: () => more() };
}
