// The messages on the thread screen: the newest ones, older ones as you scroll
// up, and Find, which loads them all, keeps track of the match you're on and
// scrolls the list to it.
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { FlatList, HostInstance } from 'react-native';
import { useConvex } from 'convex/react';
import { phoneMessages, type ThreadMessage } from './api';
import { findIndex, findStops, type FindIndex, type Stop } from './find';
import { haptic } from './motion';
import { itemHas, turnItems, type Item } from './turns';

const PAGE = 200;
// Scrolling up reads fewer at a time, but on past a long turn to the message that began it.
const OLDER = 50;
const OLDER_PAGES = 8;
// Stops a runaway thread from filling the phone: up to 8,000 messages.
const MAX_PAGES = 40;
// How many times to try for a message the list hasn't drawn yet.
const TRIES = 25;
// This close to the newest message, the list follows what's added.
const AT_BOTTOM = 40;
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
  // Whether there may be older ones, and whether the last turn is still going.
  hasMore: boolean;
  running: boolean;
  // Words to look for as the screen opens, from a project's search.
  start: string;
  // The height of the bar that floats over the top of the list.
  covered: number;
  list: RefObject<FlatList<Item> | null>;
};

export function useThreadFind({ token, threadId, live, hasMore, running, start, covered, list }: Args) {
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
    if (live && (loading !== 'no' || held.length)) setHeld((h) => join(h, live));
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
  // Each turn's work is one line in the list, above its reply.
  const items = useMemo(() => turnItems(messages, running), [messages, running]);

  const [reading, setReading] = useState<'ready' | 'loading' | 'failed' | 'end'>('ready');
  // The first message whose pictures can be asked for. It moves once a load is over, not with every page.
  const [settled, setSettled] = useState<number>();
  const loadOlder = async () => {
    let beforeSeq: number | undefined = messages.at(-1)?.seq;
    if (beforeSeq === undefined || reading === 'loading' || reading === 'end' || (!hasMore && !held.length)) return;
    setReading('loading');
    // The live ones too: they move on, and would leave a gap below these.
    setHeld((h) => join(h, messages));
    try {
      let more = true;
      for (let n = 0; more && n < OLDER_PAGES; n++) {
        const page: { messages: ThreadMessage[]; hasMore: boolean } = await convex.query(phoneMessages, { token, threadId, limit: OLDER, noImages: true, beforeSeq });
        if (gone.current) return;
        setHeld((h) => join(h, page.messages));
        more = page.hasMore && page.messages.length > 0;
        beforeSeq = page.messages[0]?.seq ?? beforeSeq;
        if (page.messages.some((m) => m.role === 'user' && m.origin !== 'runner')) break;
      }
      setSettled(beforeSeq);
      setReading(more ? 'ready' : 'end');
    } catch {
      if (!gone.current) setReading('failed');
    }
  };
  const index = useMemo(() => (open ? findIndex(messages) : NO_INDEX), [open, messages]);
  const typed = useDeferredValue(query);
  const { terms, stops } = useMemo(() => findStops(index, typed), [index, typed]);
  // Kept by its key, not its number, so older messages loading in don't move you.
  const place = Math.max(0, stops.findIndex((s) => keyOf(s) === at));
  const current: Stop | undefined = stops[place];
  const currentKey = current && keyOf(current);

  // The match being scrolled to. Done once it's in view, so scrolling by hand is never undone.
  const goal = useRef<{ key: string; drawn: boolean; done: boolean } | null>(null);
  const offset = useRef(0);
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  });

  useEffect(() => {
    if (!currentKey) return;
    const target = { key: currentKey, drawn: false, done: false };
    goal.current = target;
    const seq = Number(currentKey.split(':')[0]);
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    // A far message isn't drawn yet, so each try gets the list closer until its passage shows up and reveals itself.
    const go = () => {
      if (target.drawn || goal.current !== target || tries++ > TRIES) return;
      const i = latest.current.findIndex((item) => itemHas(item, seq));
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
      // From here only this moves the list, or the two would pull a tall message back and forth.
      if (target) target.drawn = true;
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
    items,
    olderFailed: reading === 'failed',
    loadOlder,
    // The first message loaded, once they all are.
    oldest: loading === 'done' ? messages.at(-1)?.seq : undefined,
    picturesFrom: loading === 'done' ? messages.at(-1)?.seq : settled,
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
    // Something in the list grew: scroll by as much, so what's above it stays put.
    nudge: (by: number, always: boolean) => {
      if (!always && offset.current < AT_BOTTOM) return;
      offset.current = Math.max(0, offset.current + by);
      list.current?.scrollToOffset({ offset: offset.current, animated: false });
    },
    onScrollToIndexFailed: ({ index: i, averageItemLength }: { index: number; averageItemLength: number }) => {
      list.current?.scrollToOffset({ offset: i * averageItemLength, animated: false });
    },
  };
}
const NO_TERMS: string[] = [];
