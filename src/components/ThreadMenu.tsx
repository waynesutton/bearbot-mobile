// The three dots menu on an open thread: find, highlights, rename, move, share,
// star, hibernate and archive, then what it's working in and what it has cost.
import { useEffect, useRef, useState } from 'react';
import { Alert, Clipboard, Share } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { phoneCreate, phoneProjects, phoneShare, phoneThreads, phoneUpdateThread, type ThreadChange, type ThreadRow } from '../lib/api';
import { costLabel, hibernateChoices, moveChoices, moveIsNoop, moveRequest, nextNeedsYou, shareLink, shortFolder, UNTIL_NEEDED } from '../lib/thread-menu';
import type { Rect } from '../lib/menu-place';
import { haptic } from '../lib/motion';
import { useMenu } from './GlassMenu';

// Returns the function that opens the menu. `thread` is undefined while it loads.
export function useThreadMenu({
  thread,
  token,
  deploymentURL,
  onFind,
  onError,
}: {
  thread: ThreadRow | undefined;
  token: string;
  deploymentURL: string;
  onFind: () => void;
  onError: (message: string) => void;
}): (anchor: Rect) => void {
  const menu = useMenu();
  const update = useMutation(phoneUpdateThread);
  const share = useMutation(phoneShare);
  const create = useMutation(phoneCreate);
  // True from asking the Mac for a link until the link shows on the thread.
  const [wantLink, setWantLink] = useState(false);
  const sharing = useRef(false);
  // Asked for once the menu has been opened, so a thread you only read makes no extra call.
  const [opened, setOpened] = useState(false);
  const projects = useQuery(phoneProjects, opened ? { token } : 'skip');

  const inbox = useQuery(phoneThreads, { token, view: 'inbox' });
  const latestInbox = useRef(inbox);

  const shared = thread?.share && thread.share.access !== 'off' ? thread.share : undefined;
  const link = shareLink(deploymentURL, shared?.slug);

  // The menu is made when it opens, before the projects have loaded, so Move reads them from here.
  const latestProjects = useRef(projects);
  useEffect(() => {
    latestProjects.current = projects;
    latestInbox.current = inbox;
  });

  // The Mac makes the link. When it lands, hand it to the share sheet.
  useEffect(() => {
    if (!wantLink || !link || sharing.current) return;
    // The ref stops a second sheet if the thread updates again while the first is open.
    sharing.current = true;
    Share.share({ url: link })
      .catch(() => {})
      .finally(() => {
        sharing.current = false;
        setWantLink(false);
      });
  }, [wantLink, link]);

  return function open(anchor: Rect) {
    if (!thread) return;
    const { threadId } = thread;
    const starred = Boolean(thread.starredAt);
    const asleep = Boolean(thread.snoozedUntil || thread.snoozedUntilRestart);

    function change(c: ThreadChange, failed: string) {
      return update({ token, threadId, change: c }).catch((e) => {
        haptic.error();
        onError(e instanceof Error ? e.message : failed);
      });
    }

    // Hibernate, Move and a shared link each open their own choices in the menu's place.
    function hibernate() {
      if (asleep) {
        change({ wake: true }, 'Could not wake the thread.');
        return;
      }
      menu({
        anchor,
        title: 'Hibernate this thread',
        groups: [
          hibernateChoices(new Date()).map((pick) => ({
            label: pick.label,
            icon: pick.until === UNTIL_NEEDED ? 'bubble.left' : 'clock',
            onPress: () => {
              change({ snooze: { until: pick.until } }, 'Could not hibernate the thread.');
              router.back();
            },
          })),
        ],
      });
    }

    function archive() {
      haptic.select();
      change({ archive: true }, 'Could not archive the thread.');
      router.back();
    }

    function rename() {
      Alert.prompt(
        'Rename thread',
        undefined,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Rename',
            onPress: (text?: string) => {
              const title = text?.trim();
              if (title && title !== thread?.title) change({ title }, 'Could not rename the thread.');
            },
          },
        ],
        'plain-text',
        thread?.title,
      );
    }

    function move() {
      const inIds = (thread?.projects ?? []).map((p) => p.id);
      const picks = moveChoices(latestProjects.current ?? [], thread!.runnerId, inIds);
      if (!picks.length) {
        Alert.alert('No projects yet', 'Make a project on your Mac first, then move threads into it from here.');
        return;
      }
      menu({
        anchor,
        title: 'Move to project. Your Mac moves it in a moment.',
        groups: [
          picks.map((pick) => ({
            label: pick.label,
            icon: pick.current ? 'checkmark' : pick.join ? 'folder' : 'folder.badge.minus',
            onPress: () => {
              if (moveIsNoop(pick, inIds)) return;
              haptic.select();
              create({ token, runnerId: thread!.runnerId, text: moveRequest(threadId, pick) }).catch((e) => {
                haptic.error();
                onError(e instanceof Error ? e.message : 'Could not move the thread.');
              });
            },
          })),
        ],
      });
    }

    function askForLink() {
      setWantLink(true);
      share({ token, threadId, access: 'link' }).catch((e) => {
        setWantLink(false);
        haptic.error();
        onError(e instanceof Error ? e.message : 'Could not share the thread.');
      });
    }

    function shareThread() {
      if (!link) {
        // Not shared yet. Anyone with the link can read the thread, so ask first.
        Alert.alert('Share this thread?', 'Your Mac makes a web link. Anyone with the link can read the thread until you stop sharing.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Make link', onPress: askForLink },
        ]);
        return;
      }
      menu({
        anchor,
        title: 'This thread is shared',
        groups: [
          [
            { label: 'Send link', icon: 'square.and.arrow.up', onPress: () => void Share.share({ url: link }).catch(() => {}) },
            {
              label: 'Stop sharing',
              icon: 'xmark.circle',
              danger: true,
              onPress: () => void share({ token, threadId, access: 'off' }).catch((e) => onError(e instanceof Error ? e.message : 'Could not stop sharing.')),
            },
          ],
        ],
      });
    }

    function jump() {
      // Another device may have answered while the menu was open.
      const next = nextNeedsYou(latestInbox.current ?? [], threadId);
      if (next) router.push({ pathname: '/thread/[id]', params: { id: next.threadId } });
      else menu({ anchor, title: 'No other threads need you', groups: [[{ label: 'OK', onPress: () => {} }]] });
    }

    function copyId() {
      Clipboard.setString(threadId);
      haptic.success();
    }

    const model = thread.modelInUse ?? thread.model;
    const facts = [shortFolder(thread.cwd), [thread.accountId, model].filter(Boolean).join(' · ') || undefined, costLabel(thread.costUsd)].filter(Boolean) as string[];

    setOpened(true);
    haptic.select();
    menu({
      anchor,
      groups: [
        [
          ...(nextNeedsYou(inbox ?? [], threadId)
            ? [{ label: 'Next needs you', icon: 'arrow.down.circle' as const, onPress: jump }]
            : []),
          { label: 'Find in thread', icon: 'magnifyingglass', onPress: onFind },
          { label: 'Highlights', icon: 'sparkles', onPress: () => router.push({ pathname: '/highlights', params: { threadId } }) },
          { label: 'Rename', icon: 'pencil', onPress: rename },
          { label: 'Move to project', icon: 'folder', onPress: move },
          { label: wantLink ? 'Making link' : 'Share', icon: 'square.and.arrow.up', onPress: shareThread },
          { label: 'Copy thread ID', icon: 'doc.on.doc', onPress: copyId },
        ],
        [
          { label: starred ? 'Remove star' : 'Star', icon: starred ? 'star.slash' : 'star', onPress: () => void change({ star: !starred }, 'Could not change the star.') },
          { label: asleep ? 'Wake' : 'Hibernate', icon: asleep ? 'sun.max' : 'moon', onPress: hibernate },
          { label: 'Archive', icon: 'archivebox', onPress: archive },
        ],
      ],
      facts,
    });
  };
}
