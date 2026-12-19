// The three dots menu on an open thread: hibernate, archive, star, rename,
// share and copy its ID, then what it's working in and what it has cost.
import { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, Alert, Clipboard, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { phoneShare, phoneUpdateThread, type ThreadChange, type ThreadRow } from '../lib/api';
import { costLabel, hibernateChoices, shareLink, shortFolder } from '../lib/thread-menu';
import { EASE_OUT_FN, haptic } from '../lib/motion';
import { theme, radius, space } from '../lib/theme';

const menuIn = FadeIn.duration(140).easing(EASE_OUT_FN);
const menuOut = FadeOut.duration(110).easing(EASE_OUT_FN);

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
  // True from asking the Mac for a link until the link shows on the thread.
  const [wantLink, setWantLink] = useState(false);
  const sharing = useRef(false);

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

  // Close first, so the system sheet or prompt doesn't open over the menu.
  function act(run: () => void) {
    onClose();
    setTimeout(run, 160);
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

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close menu" onPress={onClose} />
      {open ? (
        <Animated.View entering={menuIn} exiting={menuOut} style={[styles.menu, { top }]} accessibilityViewIsModal>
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
          <Row label="Rename…" onPress={() => act(rename)} />
          <Row label={link ? 'Share…' : wantLink ? 'Making link…' : 'Share…'} onPress={() => act(shareThread)} />
          <Row label="Copy thread ID" onPress={() => act(copyId)} />
          {facts.length ? <View style={styles.rule} /> : null}
          {facts.map((f) => (
            <Text key={f} style={styles.fact} numberOfLines={2}>
              {f}
            </Text>
          ))}
        </Animated.View>
      ) : null}
    </Modal>
  );
}

function Row({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="menuitem" style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onPress}>
      <Text style={styles.rowText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    right: space.sm,
    width: 250,
    paddingVertical: space.xs,
    borderRadius: radius.lg,
    backgroundColor: theme.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.line,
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
