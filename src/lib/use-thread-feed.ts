import { useEffect, useState } from 'react';
import { ConvexHttpClient } from 'convex/browser';
import { useQuery_experimental as useResult } from 'convex/react';
import { phoneMessages, phoneRecentRows, phoneThreadRow, type ThreadMessage, type ThreadRow } from './api';
import { recentMessages } from './recent-messages';
import type { Session } from './session';

type Backup = { token: string; threadId: string; thread?: ThreadRow; messages?: ThreadMessage[]; delayed?: boolean };

export function useThreadFeed({ token, deploymentURL }: Session, threadId: string) {
  const args = { token, threadId };
  const row = useResult({ query: phoneThreadRow, args });
  const page = useResult({ query: phoneMessages, args: { ...args, limit: 20, noImages: true } });
  const liveRow = row.status === 'success';
  const liveMessages = page.status === 'success' && (page.data.messages.length > 0 || !page.data.hasMore);
  const ready = liveRow && liveMessages;
  const [attempt, setAttempt] = useState(0);
  const [backup, setBackup] = useState<Backup>();

  if (ready && backup) setBackup(undefined);

  // HTTP is independent of the live socket. Never wait for metadata before
  // showing messages, or discard a working snapshot during a retry.
  useEffect(() => {
    if (ready) return;
    const controller = new AbortController();
    const http = new ConvexHttpClient(deploymentURL, {
      fetch: (url, init) => fetch(url, { ...init, signal: controller.signal }),
    });
    function save(change: Partial<Backup>) {
      if (controller.signal.aborted) return;
      setBackup((old) => ({
        ...(old?.token === token && old.threadId === threadId ? old : {}),
        token, threadId, ...change,
      }));
    }
    const failed = () => save({ delayed: true });
    const timer = setTimeout(() => {
      if (!liveMessages) {
        recentMessages((limit, beforeSeq) => {
          controller.signal.throwIfAborted?.();
          return http.query(phoneRecentRows, {
            token, threadId, limit, tools: true, noImages: true,
            ...(beforeSeq === undefined ? {} : { beforeSeq }),
          });
        }).then((messages) => save({ messages }), failed);
      }
      if (!liveRow) http.query(phoneThreadRow, { token, threadId }).then((thread) => save({ thread }), failed);
    }, attempt ? 0 : 250);
    const slow = setTimeout(failed, 4000);
    const timeout = setTimeout(() => controller.abort(), 12000);
    return () => {
      clearTimeout(timer);
      clearTimeout(slow);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [ready, liveRow, liveMessages, attempt, token, threadId, deploymentURL]);

  const fallback = backup?.token === token && backup.threadId === threadId ? backup : undefined;
  const thread = liveRow ? row.data : fallback?.thread;
  const messages = liveMessages ? page.data.messages : fallback?.messages;
  return {
    thread, messages, liveRow,
    // Whether there may be older messages than these.
    hasMore: liveMessages ? page.data.hasMore : true,
    notice: ready || !fallback?.delayed ? undefined : thread && messages ? 'Live updates paused.' : 'Couldn’t load the whole thread.',
    retry: () => { setBackup((old) => old && { ...old, delayed: false }); setAttempt((n) => n + 1); },
  };
}
