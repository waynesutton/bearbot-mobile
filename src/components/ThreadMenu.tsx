// The three dots menu on an open thread: hibernate, archive, star, rename,
// share and copy its ID, then what it's working in and what it has cost.
import { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, Alert, Clipboard, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { phoneCreate, phoneProjects, phoneShare, phoneUpdateThread, type ThreadChange, type ThreadRow } from '../lib/api';
import { costLabel, hibernateChoices, moveChoices, moveIsNoop, moveRequest, shareLink, shortFolder } from '../lib/thread-menu';
import { EASE_OUT, haptic } from '../lib/motion';
import { edge, theme, radius, space } from '../lib/theme';

// Closing is quicker than opening. Both are transitions, so a tap halfway
// turns the menu round from where it is instead of restarting it.
const IN_MS = 160;
const OUT_MS = 110;

export function ThreadMenu({
  open,
  onClose,
  thread,
  token,
  deploymentURL,
  top,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  thread: ThreadRow;
  token: string;
  deploymentURL: string;
  // Where the menu's top edge sits: just under the top bar.
  top: number;
  onError: (message: string) => void;
}) {
  const update = useMutation(phoneUpdateThread);
  const share = useMutation(phoneShare);
  const create = useMutation(phoneCreate);
  // True from asking the Mac for a link until the link shows on the thread.
  const [wantLink, setWantLink] = useState(false);
  const sharing = useRef(false);
  const reduced = useReducedMotion();
  // In the tree while open and while it closes. `painted` turns true a frame
  // after it mounts, so the first open has a closed state to grow from.
  const [mounted, setMounted] = useState(false);
  const [painted, setPainted] = useState(false);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => setPainted(true));
      return () => cancelAnimationFrame(frame);
    }
    // Reopening before this fires cancels it, and the menu grows back from where it was.
    const gone = setTimeout(() => {
      setMounted(false);
      setPainted(false);
    }, OUT_MS + 30);
    return () => clearTimeout(gone);
  }, [open]);

  // Asked for only while the menu is up, so a closed menu makes no extra call.
  const projects = useQuery(phoneProjects, mounted ? { token } : 'skip');

  const threadId = thread.threadId;
  const starred = Boolean(thread.starredAt);
  const asleep = Boolean(thread.snoozedUntil || thread.snoozedUntilRestart);
  const shared = thread.share && thread.share.access !== 'off' ? thread.share : undefined;
  const link = shareLink(deploymentURL, shared?.slug);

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

  function change(c: ThreadChange, failed: string) {
    return update({ token, threadId, change: c }).catch((e) => {
      haptic.error();
      onError(e instanceof Error ? e.message : failed);
    });
  }

  // The action runs on the tap, not after the menu has finished closing.
  function act(run: () => void) {
    onClose();
    run();
  }

  function hibernate() {
    if (asleep) {
      change({ wake: true }, 'Could not wake the thread.');
      return;
    }
    const picks = hibernateChoices(new Date());
    ActionSheetIOS.showActionSheetWithOptions({ title: 'Hibernate this thread', options: [...picks.map((p) => p.label), 'Cancel'], cancelButtonIndex: picks.length }, (i) => {
      const pick = picks[i];
      if (!pick) return;
      haptic.select();
      change({ snooze: { until: pick.until } }, 'Could not hibernate the thread.');
      router.back();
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
            if (title && title !== thread.title) change({ title }, 'Could not rename the thread.');
          },
        },
      ],
      'plain-text',
      thread.title,
    );
  }

  function move() {
    const inIds = (thread.projects ?? []).map((p) => p.id);
    const picks = moveChoices(projects ?? [], thread.runnerId, inIds);
    if (!picks.length) {
      Alert.alert('No projects yet', 'Make a project on your Mac first, then move threads into it from here.');
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      { title: 'Move to project', message: 'Your Mac moves it in a moment.', options: [...picks.map((p) => p.label), 'Cancel'], cancelButtonIndex: picks.length },
      (i) => {
        const pick = picks[i];
        if (!pick || moveIsNoop(pick, inIds)) return;
        haptic.select();
        create({ token, runnerId: thread.runnerId, text: moveRequest(threadId, pick) }).catch((e) => {
          haptic.error();
          onError(e instanceof Error ? e.message : 'Could not move the thread.');
        });
      },
    );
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
    ActionSheetIOS.showActionSheetWithOptions({ title: 'This thread is shared', options: ['Send link', 'Stop sharing', 'Cancel'], destructiveButtonIndex: 1, cancelButtonIndex: 2 }, (i) => {
      if (i === 0) Share.share({ url: link }).catch(() => {});
      if (i === 1) share({ token, threadId, access: 'off' }).catch((e) => onError(e instanceof Error ? e.message : 'Could not stop sharing.'));
    });
  }

  function copyId() {
    Clipboard.setString(threadId);
    haptic.success();
  }

  const model = thread.modelInUse ?? thread.model;
  const facts = [shortFolder(thread.cwd), [thread.accountId, model].filter(Boolean).join(' · ') || undefined, costLabel(thread.costUsd)].filter(Boolean) as string[];

  if (!mounted) return null;
  const visible = open && painted;

  return (
    // Not a Modal: the moment it starts closing, taps go through to the thread behind it.
    <View style={styles.layer} pointerEvents={open ? 'auto' : 'none'}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close menu" onPress={onClose} />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.menu,
          { top },
          {
            opacity: visible ? 1 : 0,
            // It grows out of the three dots, at its top right corner.
            transform: [{ scale: visible || reduced ? 1 : 0.9 }],
            transformOrigin: 'top right',
            transitionProperty: ['opacity', 'transform'],
            transitionDuration: visible ? IN_MS : OUT_MS,
            transitionTimingFunction: EASE_OUT,
          },
        ]}
      >
          <Row label={asleep ? 'Wake' : 'Hibernate…'} onPress={() => act(hibernate)} />
          <Row label="Archive" onPress={() => act(archive)} />
          <Row
            label={starred ? 'Remove star' : 'Star'}
            onPress={() =>
              act(() => {
                haptic.select();
                change({ star: !starred }, 'Could not change the star.');
              })
            }
          />
          <View style={styles.rule} />
          <Row label="Highlights" onPress={() => act(() => router.push({ pathname: '/highlights', params: { threadId } }))} />
          <Row label="Rename…" onPress={() => act(rename)} />
          <Row label="Move to project…" onPress={() => act(move)} />
          <Row label={link ? 'Share…' : wantLink ? 'Making link…' : 'Share…'} onPress={() => act(shareThread)} />
          <Row label="Copy thread ID" onPress={() => act(copyId)} />
          {facts.length ? <View style={styles.rule} /> : null}
          {facts.map((f) => (
            <Text key={f} style={styles.fact} numberOfLines={2}>
              {f}
            </Text>
          ))}
      </Animated.View>
    </View>
  );
}

function Row({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="menuitem" style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={() => { onPress(); haptic.tap(); }}>
      <Text style={styles.rowText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20 },
  menu: {
    position: 'absolute',
    right: space.sm,
    width: 250,
    paddingVertical: space.xs,
    borderRadius: radius.lg,
    backgroundColor: theme.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: edge.line,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  row: { paddingHorizontal: space.md, paddingVertical: 12 },
  rowPressed: { backgroundColor: theme.surface },
  rowText: { fontSize: 16, color: theme.ink },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginVertical: space.xs, marginHorizontal: space.md },
  fact: { paddingHorizontal: space.md, paddingVertical: 6, fontSize: 13, lineHeight: 18, color: theme.muted },
});
