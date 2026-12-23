// Find in thread, for the thread screen: loads the messages above the ones on
// screen, keeps track of the match you're on, and scrolls the list to it.
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { FlatList, HostInstance } from 'react-native';
import { useConvex } from 'convex/react';
import { phoneMessages, type ThreadMessage } from './api';
import { findIndex, findStops, type FindIndex, type Stop } from './find';
import { haptic } from './motion';

const PAGE = 200;
// Stops a runaway thread from filling the phone: up to 8,000 messages.
const MAX_PAGES = 40;
// How many times to try for a message the list hasn't drawn yet.
const TRIES = 25;
const NONE: ThreadMessage[] = [];
const NO_INDEX: FindIndex = [];

const keyOf = (s: Stop) => `${s.seq}:${s.block}`;
// Newest first, for the thread's upside down list.
const join = (a: ThreadMessage[], b: ThreadMessage[]) => [...new Map([...a, ...b].map((m) => [m.seq, m])).values()].sort((x, y) => y.seq - x.seq);

type Args = {
  token: string;
  threadId: string;
  // The thread's newest messages, live. Undefined until they load.
  live: ThreadMessage[] | undefined;
  // Words to look for as the screen opens, from a project's search.
  start: string;
  // The height of the bar that floats over the top of the list.
  covered: number;
  list: RefObject<FlatList<ThreadMessage> | null>;
};

export function useThreadFind({ token, threadId, live, start, covered, list }: Args) {
  const convex = useConvex();
  const [open, setOpen] = useState(Boolean(start));
  const [query, setQuery] = useState(start);
  const [at, setAt] = useState<string>();
  const [loading, setLoading] = useState<'no' | 'loading' | 'done' | 'failed'>('no');
  // Everything loaded for a search. It stays once the search closes, so the
  // list keeps its place and you can read on from what you found.
  const [held, setHeld] = useState(NONE);
  // The live list only has the newest few, so each one is kept as it passes.
  const [lastLive, setLastLive] = useState(live);
  if (live !== lastLive) {
    setLastLive(live);
    if (live && loading !== 'no') setHeld((h) => join(h, live));
  }

  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading('loading');
    let beforeSeq: number | undefined;
    try {
      for (let n = 0; n < MAX_PAGES; n++) {
        const page = await convex.query(phoneMessages, { token, threadId, limit: PAGE, noImages: true, ...(beforeSeq === undefined ? {} : { beforeSeq }) });
        if (gone.current) return;
        setHeld((h) => join(h, page.messages));
        if (!page.hasMore || !page.messages.length) break;
        beforeSeq = page.messages[0].seq;
      }
      setLoading('done');
    } catch {
      // What's loaded can still be searched. The bar says the rest is missing.
      if (!gone.current) setLoading('failed');
    }
  }, [convex, token, threadId]);

  const wanted = open && loading === 'no' && live !== undefined;
  useEffect(() => {
    // Off this pass, so the screen draws once with the bar before the loading starts.
    const id = wanted ? setTimeout(load, 0) : undefined;
    return () => clearTimeout(id);
  }, [wanted, load]);

  const messages = useMemo(() => join(held, live ?? NONE), [held, live]);
  const index = useMemo(() => (open ? findIndex(messages) : NO_INDEX), [open, messages]);
  const typed = useDeferredValue(query);
  const { terms, stops } = useMemo(() => findStops(index, typed), [index, typed]);
  // Kept by its key, not its number, so older messages loading in don't move you.
  const place = Math.max(0, stops.findIndex((s) => keyOf(s) === at));
  const current: Stop | undefined = stops[place];
  const currentKey = current && keyOf(current);

  // The match being scrolled to. Done once it's in view, so scrolling by hand is never undone.
  const goal = useRef<{ key: string; done: boolean } | null>(null);
  const offset = useRef(0);
  const latest = useRef(messages);
  useEffect(() => {
    latest.current = messages;
  });

  useEffect(() => {
    if (!currentKey) return;
    const target = { key: currentKey, done: false };
    goal.current = target;
    const seq = Number(currentKey.split(':')[0]);
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    // A far message isn't drawn yet, so each try gets the list closer until its passage shows up and reveals itself.
    const go = () => {
      if (target.done || goal.current !== target || tries++ > TRIES) return;
      const i = latest.current.findIndex((m) => m.seq === seq);
      if (i >= 0) list.current?.scrollToIndex({ index: i, animated: false, viewPosition: 0.5 });
      timer = setTimeout(go, 120);
    };
    go();
    return () => clearTimeout(timer);
  }, [currentKey, list]);

  // The passage you're on has been drawn: bring it to just under the top bar.
  const reveal = useCallback(
    (passage: HostInstance) => {
      const target = goal.current;
      const settle = (left: number) => {
        const scroller = list.current?.getNativeScrollRef() as HostInstance | null | undefined;
        if (!scroller || goal.current !== target || target?.done) return;
        scroller.measureInWindow((_x, top, _w, height) => {
          passage.measureInWindow((_px, y, _pw, h) => {
            if (goal.current !== target || !h) return;
            if (target) target.done = left === 0;
            const room = height - covered;
            const want = top + covered + Math.max(12, Math.min(room / 3, (room - h) / 2));
            // The list is upside down: a bigger offset moves the messages down.
            const next = Math.max(0, offset.current + want - y);
            if (Math.abs(next - offset.current) > 2) {
              offset.current = next;
              list.current?.scrollToOffset({ offset: next, animated: false });
            }
            // Once more after pictures and the keyboard have settled.
            if (left) setTimeout(() => settle(left - 1), 160);
          });
        });
      };
      // The scroll that comes with the same change goes first.
      setTimeout(() => settle(2), 40);
    },
    [covered, list],
  );

  function step(by: number) {
    if (!stops.length) return;
    haptic.select();
    setAt(keyOf(stops[(place + by + stops.length) % stops.length]));
  }

  return {
    open,
    show: () => setOpen(true),
    close: () => {
      setOpen(false);
      setQuery('');
      setAt(undefined);
    },
    query,
    setQuery: (next: string) => {
      setQuery(next);
      setAt(undefined);
    },
    loading,
    messages,
    // The first message loaded, once they all are.
    oldest: loading === 'done' ? messages.at(-1)?.seq : undefined,
    terms: open ? terms : NO_TERMS,
    current: open ? current : undefined,
    place,
    total: stops.length,
    // Up goes back in time, down comes forward.
    older: () => step(1),
    newer: () => step(-1),
    reveal,
    onScroll: (y: number) => {
      offset.current = y;
    },
    onScrollToIndexFailed: ({ index: i, averageItemLength }: { index: number; averageItemLength: number }) => {
      list.current?.scrollToOffset({ offset: i * averageItemLength, animated: false });
    },
  };
}
const NO_TERMS: string[] = [];
