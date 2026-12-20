import { useEffect, useMemo, useRef } from 'react';
import { Alert } from 'react-native';
import { useMutation, useQueries } from 'convex/react';
import { phoneCommand, phoneUpdateThread, type CommandState, type ThreadRow } from '../lib/api';
import { useProjectStars, useStoredKeys } from '../lib/project-stars';
import { usePairedSession } from '../lib/session';
import { projectStarKey } from '../lib/home-groups';

type Request = { commandId?: string; threadId?: string; title?: string; created: number };

// A Mac may be offline when the user leaves the composer. Keep the intent
// until the creation command and its corresponding thread have both arrived.
export function useQueueStar() {
  const { toggle } = useStoredKeys('pendingStars');
  return (request: Omit<Request, 'created'>) => toggle(JSON.stringify({ ...request, created: Date.now() }), true);
}

export function PendingStars({ threads }: { threads: ThreadRow[] }) {
  const { pins, toggle } = useStoredKeys('pendingStars');
  return <>{pins.map(key => <Pending key={key} request={JSON.parse(key)} threads={threads} done={() => toggle(key, false)} />)}</>;
}

function Pending({ request, threads, done }: { request: Request; threads: ThreadRow[]; done: () => void }) {
  const { token } = usePairedSession();
  // Old commands can disappear while the phone is offline. Keep a lookup
  // error local to this request so the rest of home stays usable.
  // useQueries re-renders whenever it is handed a new object, so keep this one stable.
  const commandId = request.commandId;
  const watched = useMemo((): Parameters<typeof useQueries>[0] => commandId ? {
    command: { query: phoneCommand, args: { token, commandId } },
  } : {}, [token, commandId]);
  const { command } = useQueries(watched) as { command?: CommandState | Error };
  const threadId = request.threadId ?? (command instanceof Error ? undefined : command?.threadId);
  const update = useMutation(phoneUpdateThread);
  const { toggle } = useProjectStars();
  const sent = useRef(false);
  const thread = threads.find(t => t.threadId === threadId);
  useEffect(() => {
    if (sent.current) return;
    if (command instanceof Error || command?.state === 'failed' || Date.now() - request.created > 7 * 86400000) {
      sent.current = true;
      done();
      Alert.alert('Could not add to Stars', 'You can star the item from its menu once it appears.');
      return;
    }
    if (!thread) return;
    if (request.title) {
      const key = projectStarKey(thread, request.title);
      if (!key) return;
      sent.current = true;
      toggle(key, true);
      done();
    } else {
      sent.current = true;
      if (thread.starredAt) done();
      else update({ token, threadId: thread.threadId, change: { star: true } })
        .catch(() => Alert.alert('Could not star the thread', 'You can star it from the thread menu.'))
        .finally(done);
    }
  }, [command, done, request, thread, toggle, token, update]);
  return null;
}
