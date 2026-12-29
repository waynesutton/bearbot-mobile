import { ThreadMentions } from '../../components/ThreadMentions';
// One thread: the newest messages, a composer with photos, and Stop while the agent runs.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, FlatList, Linking, Pressable, StyleSheet, Text, TextInput, View, type ColorValue } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery } from 'convex/react';
import { phoneAccounts, phoneImages, phoneInterrupt, phoneMarkSeen, phoneRunners, phoneSend, phoneUpdateThread, type PhoneImage, type ThreadChange, type ThreadMessage } from '../../lib/api';
import { usePairedSession } from '../../lib/session';
import { projectKey } from '../../lib/accent';
import { usePhotos } from '../../lib/use-photos';
import { outgoing } from '../../lib/outgoing';
import { haptic } from '../../lib/motion';
import { PhotoTray } from '../../components/PhotoTray';
import { PasteBox } from '../../components/PasteBox';
import { AddPhotosButton } from '../../components/AddPhotosButton';
import { KeyboardView } from '../../components/KeyboardView';
import { WorkingPill } from '../../components/WorkingPill';
import { WorkFold } from '../../components/WorkFold';
import { AskCard } from '../../components/AskCard';
import { DoneCard } from '../../components/DoneCard';
import { useThreadMenu } from '../../components/ThreadMenu';
import { anchorOf } from '../../components/GlassMenu';
import { FindBar, FindBlock, FindScope, useMarks, type Finding } from '../../components/Find';
import { ThreadApproval } from '../../components/ThreadApproval';
import { useThreadFeed } from '../../lib/use-thread-feed';
import { useThreadFind } from '../../lib/use-thread-find';
import { userParts } from '../../lib/find';
import { ThreadTools } from '../../components/ThreadTools';
import { ModelSheet } from '../../components/ModelSheet';
import { applyChange, pillLabel, threadContext, type PickerChange, type PickerContext } from '../../lib/model-picker';
import { privatePrintLinks } from '../../lib/prints';
import { DraftRead, PrivateLinks, ThreadRunner } from '../../components/PrintCard';
import { parseMarkdown, plainPreview, replyText } from '../../lib/markdown';
import { MessageActions, SelectionSheet } from '../../components/MessageActions';
import { MarkdownBlocks } from '../../components/Markdown';
import { Picture, ReplyPictures, SentPictures } from '../../components/Pictures';
import { activityLabel } from '../../lib/activity';
import { isDone } from '../../lib/done-card';
import { pinnedUnder } from '../../lib/pinned';
import { itemHas, type Item } from '../../lib/turns';
import { Icon } from '../../components/Icon';
import { edge, theme, useEdge, radius, space } from '../../lib/theme';
import { AccentScope, useAccent } from '../../lib/use-accent';

export default function ThreadScreen() {
  const { ink } = useEdge();
  const [caret, setCaret] = useState<number>();
  const session = usePairedSession();
  // `projects` comes with a tap on a thread row, so the project's color is there before the thread loads.
  // `find` comes from a project's search: the words to open at.
  const { id, projects: rowProjects, find: startFind } = useLocalSearchParams<{ id: string; projects?: string; find?: string }>();
  const threadId = String(id);

  const { thread, messages, hasMore, notice, retry, liveRow } = useThreadFeed(session, threadId);
  const pending = thread?.pendingApproval;
  const colorKeys = thread ? (thread.projects ?? []).map((p) => projectKey(thread.runnerId, p.id)) : (rowProjects?.split(',') ?? []);
  const accent = useAccent(colorKeys);
  // The pictures for the messages shown, from the backend's file storage, by message.
  const firstSeq = messages?.[0]?.seq;
  const liveImages = useQuery(phoneImages, firstSeq === undefined ? 'skip' : { token: session.token, threadId, from: firstSeq });
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<Item>>(null);
  const find = useThreadFind({ token: session.token, threadId, live: messages, hasMore, running: thread?.status === 'running', start: startFind ?? '', covered: insets.top + space.xs + BAR, list });
  // Older messages load as you scroll up, or all at once for Find, so their pictures are asked for once those are in.
  const olderImages = useQuery(phoneImages, find.picturesFrom === undefined || find.picturesFrom === firstSeq ? 'skip' : { token: session.token, threadId, from: find.picturesFrom });
  // Each load asks again from further back. The last answer stays until the next one is in, so no picture blinks.
  const [lastOlder, setLastOlder] = useState(olderImages);
  if (olderImages && olderImages !== lastOlder) setLastOlder(olderImages);
  const images = olderImages ?? lastOlder ?? liveImages;
  const pictures = useMemo(() => {
    const bySeq = new Map<number, PhoneImage[]>();
    for (const p of images ?? []) bySeq.set(p.seq, [...(bySeq.get(p.seq) ?? []), p]);
    return bySeq;
  }, [images]);
  const pinned = useMemo(() => pinnedUnder(images ?? NONE, find.items), [images, find.items]);
  const markSeen = useMutation(phoneMarkSeen);
  const send = useMutation(phoneSend);
  const interrupt = useMutation(phoneInterrupt);
  const update = useMutation(phoneUpdateThread);
  // The Mac's logins, pools and models, for the pill above the message box.
  const runners = useQuery(phoneRunners, { token: session.token });
  const accounts = useQuery(phoneAccounts, { token: session.token });
  const [pickerOpen, setPickerOpen] = useState(false);
  // What was picked here, shown at once: the Mac takes a moment to apply it.
  // `on` is the thread's setup when it was picked, so the Mac's answer takes over once it changes.
  const [picked, setPicked] = useState<{ on: string; as: PickerContext } | null>(null);
  const [now] = useState(() => Date.now());

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The turns whose work is open. All start closed.
  const [openWork, setOpenWork] = useState<string[]>([]);
  const photos = usePhotos(session.token, setError);
  const seenFor = useRef<string | null>(null);
  const openMenu = useThreadMenu({ thread: thread, token: session.token, deploymentURL: session.deploymentURL, onFind: find.show, onError: setError });
  // The card of questions answered from this screen (its asksSeq, or -1 for one without).
  const [answeredCard, setAnsweredCard] = useState<number | null>(null);
  const [cardPicks, setCardPicks] = useState(NO_PICKS);
  // The newest message when something was last sent from here: its Done card is over.
  const [sentAfter, setSentAfter] = useState<number | null>(null);

  const preview = !messages?.length && thread?.preview ? plainPreview(thread.preview) : '';
  const visibleContent = Boolean(messages?.length || pending || thread?.asks?.length);
  // A title alone doesn't mean the unread reply reached the phone.
  useEffect(() => {
    if (!visibleContent || !liveRow || !thread?.unread || seenFor.current === threadId) return;
    seenFor.current = threadId;
    markSeen({ token: session.token, threadId, change: { markSeen: true } }).catch(() => {
      // Not critical: the thread stays unread until the next visit.
    });
  }, [visibleContent, liveRow, thread?.unread, markSeen, session.token, threadId]);

  const activity = thread && activityLabel(thread);
  // Only a running agent can be interrupted. A background job can coexist with questions.
  const running = thread?.status === 'running';
  const asks = thread?.asks;
  const card = thread?.asksSeq;
  // The card shows while the agent waits, until it's answered from here.
  const showAsks = Boolean(!pending && asks?.some((a) => !a.ticked) && !running && answeredCard !== (card ?? -1));
  // The newest message first, for an inverted list that opens at the bottom.
  const newestFirst: ThreadMessage[] = find.messages;
  const printLinks = useMemo(() => privatePrintLinks(newestFirst), [newestFirst]);
  const lastSeq = newestFirst[0]?.seq ?? -1;
  const showDone = Boolean(thread && isDone(thread, newestFirst[0]) && sentAfter !== lastSeq);

  // The backend holds a long thread from some point on. Its Mac has the rest.
  const missingOlder = find.oldest !== undefined && thread?.earliestSeq !== undefined && thread.earliestSeq < find.oldest;

  // What's picked on the card showing now. Picks belong to one card, so a new card starts empty.
  const cardKey = showAsks ? `asks-${card ?? ''}` : showDone ? `done-${lastSeq}` : '';
  const picks = cardPicks.key === cardKey ? cardPicks : NO_PICKS;
  const message = outgoing({
    draft,
    photos: photos.storageIds.length,
    videos: photos.sentVideos.length,
    documents: photos.documents.length,
    ...(showAsks ? { asks, picks: picks.asks } : {}),
    ...(showDone ? { next: thread?.next, ticked: picks.ticked } : {}),
  });
  const photosBlocked = photos.uploading || photos.failed;
  const canSend = liveRow && !sending && !photosBlocked && Boolean(message.text);

  // The arrow and both cards' own buttons: the picks, the words and the photos as one message.
  // The Done card fades out by itself, so it stays until it says it has gone (`keepCard`).
  async function onSend(keepCard = false): Promise<boolean> {
    if (!canSend) return false;
    const images = photos.storageIds;
    const videos = photos.sentVideos;
    setSending(true);
    setError(null);
    try {
      await send({ token: session.token, threadId, text: message.text, ...(images.length ? { images } : {}), ...(videos.length ? { videos } : {}), ...(photos.documents.length ? { documents: photos.documents } : {}), ...(message.answers ? { answers: message.answers } : {}) });
      if (message.answers || picks.ticked.length) haptic.success();
      if (message.answers) {
        // Hide this card now: the Mac takes a moment to take it down.
        setAnsweredCard(card ?? -1);
      }
      setDraft('');
      photos.clear();
      if (!keepCard) {
        setCardPicks(NO_PICKS);
        setSentAfter(lastSeq);
      }
      return true;
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not send. Try again.');
      return false;
    } finally {
      setSending(false);
    }
  }

  async function onStop() {
    setError(null);
    haptic.stop();
    try {
      await interrupt({ token: session.token, threadId });
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not stop the thread.');
    }
  }

  // Archive and hibernate from the Done card. An alert, since this screen may be gone by the time it fails.
  function onDoneChange(change: ThreadChange, failed: string) {
    update({ token: session.token, threadId, change }).catch((e) => {
      haptic.error();
      Alert.alert(failed, e instanceof Error ? e.message : undefined);
    });
  }

  // What the Mac says the thread is set to, then that with any pick made here on top.
  const saved = thread && accounts && runners ? threadContext(thread, runners.find((r) => r.runnerId === thread.runnerId), accounts) : undefined;
  const savedKey = saved ? JSON.stringify([saved.poolId, saved.accountId, saved.provider, saved.model, saved.effort]) : '';
  const setup = saved && picked?.on === savedKey ? { ...picked.as, accounts: saved.accounts, pools: saved.pools } : saved;

  function onPick(change: PickerChange) {
    if (!setup) return;
    setError(null);
    setPicked({ on: savedKey, as: applyChange(setup, change, now) });
    update({ token: session.token, threadId, change }).catch((e) => {
      haptic.error();
      setPicked(null);
      setError(e instanceof Error ? e.message : 'Could not change the model.');
    });
  }

  // One message with what Find is looking for marked in it.
  const found = (m: ThreadMessage, children: ReactNode) => (
    <Found terms={find.terms} block={find.current?.seq === m.seq ? find.current.block : undefined} reveal={find.reveal}>{children}</Found>
  );

  // The work Find opened stays open, so what you found is still there to read.
  function closeFind() {
    const { current } = find;
    const work = current && find.items.find((item) => item.kind === 'fold' && itemHas(item, current.seq));
    if (work) setOpenWork((all) => [...new Set([...all, work.key])]);
    find.close();
  }

  return (
    <AccentScope projects={colorKeys}>
    <KeyboardView style={styles.wrap}>
      {/* The top bar floats over the messages with no background and no line:
          a plain back arrow, the title in a capsule, and the three dots menu. */}
      <View style={[styles.bar, { paddingTop: insets.top + space.xs }]} pointerEvents="box-none">
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={styles.barButton} onPress={() => router.back()}>
          <Icon name="chevron.left" size={16} color={theme.ink} fallback={<View style={[styles.chevron, { borderColor: ink }]} />} />
        </PressableScale>
        <View style={styles.barTitleWrap} pointerEvents="none">
          <View style={styles.barTitlePill}>
            <Text style={styles.barTitle} numberOfLines={1} accessibilityRole="header">
              {thread?.title || 'Thread'}
            </Text>
          </View>
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Thread menu"
          hitSlop={8}
          style={[styles.barButton, !thread && styles.disabled]}
          disabled={!thread}
          onPress={(e) => openMenu(anchorOf(e))}
        >
          <Icon
            name="ellipsis"
            size={15}
            color={theme.ink}
            fallback={
              <View style={styles.dots}>
                <View style={styles.dot} />
                <View style={styles.dot} />
                <View style={styles.dot} />
              </View>
            }
          />
        </PressableScale>
      </View>

      {!thread && !messages ? (
        <View style={styles.loading}>
          {!notice ? <Text style={styles.empty}>Loading thread</Text> : null}
        </View>
      ) : (
        <ThreadRunner.Provider value={runners?.find((r) => r.runnerId === thread?.runnerId)}>
        <PrivateLinks.Provider value={printLinks}>
        <DraftRead.Provider value={(request) => {
          if (draft.trim()) {
            setError('Save or send your current draft before requesting a document.');
            return;
          }
          setError(null);
          setDraft(request);
        }}>
          <FlatList
            ref={list}
            inverted
            onScroll={(e) => find.onScroll(e.nativeEvent.contentOffset.y)}
            scrollEventThrottle={16}
            onScrollToIndexFailed={find.onScrollToIndexFailed}
            data={find.items}
            keyExtractor={(item) => item.key}
            // The far end of an upside down list is the oldest message.
            onEndReached={find.loadOlder}
            onEndReachedThreshold={1}
            // Upside down, so this bottom padding is the room under the floating top bar.
            contentContainerStyle={[styles.list, { paddingBottom: insets.top + space.xs + BAR + space.md }]}
            renderItem={({ item }) => {
              if (item.kind === 'message') return found(item.m, <Bubble message={item.m} pictures={pictures.get(item.m.seq) ?? NONE} pinned={pinned.get(item.m.seq) ?? NONE} />);
              // Find opens the work its match is in.
              const at = find.current && itemHas(item, find.current.seq) ? find.current.seq : undefined;
              const open = at !== undefined || openWork.includes(item.key);
              return (
                <WorkFold
                  fold={item}
                  open={open}
                  onToggle={() => setOpenWork((all) => (open ? all.filter((k) => k !== item.key) : [...all, item.key]))}
                  onGrew={find.nudge}
                  top={insets.top + space.xs + BAR}
                  find={at}
                  token={session.token}
                  threadId={threadId}
                  renderSaid={(m) => found(m, <Said message={m} pictures={pictures.get(m.seq) ?? NONE} />)}
                />
              );
            }}
            ListFooterComponent={
              find.olderFailed ? (
                <Pressable accessibilityRole="button" onPress={find.loadOlder}>
                  <Text style={styles.empty}>Couldn’t load older messages. Tap to retry.</Text>
                </Pressable>
              ) : undefined
            }
            // The list is upside down, so its header sits under the newest message.
            ListHeaderComponent={
              pending ? (
                <ThreadApproval key={pending.kind === 'approval' ? pending.approvalId : pending.kind}
                  pending={pending} token={session.token} threadId={threadId} live={liveRow} />
              ) : showAsks && asks ? (
                <AskCard key={card ?? 'card'} asks={asks} picks={picks.asks} onPicks={(next) => setCardPicks({ ...NO_PICKS, key: cardKey, asks: next })} sending={sending} blocked={photosBlocked} onSend={() => onSend()} />
              ) : showDone && thread ? (
                <DoneCard
                  key={`done-${lastSeq}`}
                  thread={thread}
                  picked={picks.ticked}
                  onPicked={(ticked) => setCardPicks({ ...NO_PICKS, key: cardKey, ticked })}
                  sending={sending}
                  blocked={photosBlocked}
                  onSend={() => onSend(true)}
                  onSent={() => setSentAfter(lastSeq)}
                  onArchive={() => onDoneChange({ archive: true }, 'Could not archive the thread')}
                  onUnarchive={() => onDoneChange({ unarchive: true }, 'Could not move the thread back')}
                  onHibernate={(until) => onDoneChange({ snooze: { until } }, 'Could not hibernate the thread')}
                  onLeft={() => router.back()}
                />
              ) : undefined
            }
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={pending ? undefined : (
              <View>
                {preview ? (
                  <View style={[styles.bubble, styles.bubbleTheirs]}>
                    <Text style={styles.previewLabel}>Thread preview</Text>
                    <Text style={styles.preview}>{preview}</Text>
                  </View>
                ) : null}
                {!notice ? <Text style={styles.empty}>{messages ? (preview ? 'No messages available.' : 'No messages yet.') : 'Loading messages'}</Text> : null}
              </View>
            )}
          />
        </DraftRead.Provider>
        </PrivateLinks.Provider>
        </ThreadRunner.Provider>
      )}

      {notice ? (
        <Pressable accessibilityRole="button" onPress={retry}>
          <Text style={styles.empty}>{notice} Tap to retry.</Text>
        </Pressable>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {photos.failed ? <Text style={styles.error}>Remove the failed attachment to send this message.</Text> : null}

      {/* Find takes the message box's place. What you had typed is kept for when it closes. */}
      {find.open ? (
        <FindBar
          value={find.query}
          onChange={find.setQuery}
          onClose={closeFind}
          placeholder="Find in thread"
          autoFocus={!startFind}
          count={!find.query.trim() ? undefined : find.total ? `${find.place + 1} of ${find.total}` : find.loading === 'done' || find.loading === 'failed' ? 'No matches' : 'Looking'}
          note={find.loading === 'failed' ? 'Older messages did not load, so this covers the newest ones only.' : missingOlder ? 'The oldest messages are only on your Mac, so they are not in this search.' : undefined}
          onOlder={find.total > 1 ? find.older : undefined}
          onNewer={find.total > 1 ? find.newer : undefined}
        />
      ) : (
        <>
      <WorkingPill running={Boolean(activity)} working={activity} />

      <ThreadTools label={setup ? pillLabel(setup) : undefined} onOpen={() => setPickerOpen(true)} links={thread?.links} />

      <PhotoTray photos={photos.photos} onRemove={photos.remove} />

      {/* One capsule holds the photo button, the message and the round buttons. */}
      <ThreadMentions caret={caret} token={session.token} value={draft} onChange={setDraft} current={id} style={styles.mentions} />
        <View style={styles.composer}>
        <AddPhotosButton onLibrary={photos.library} onCamera={photos.camera} onScan={photos.scan} onFiles={photos.files} onPaste={photos.paste} disabled={sending || photos.full} />
        <PasteBox style={styles.inputBox} onImages={photos.pasted}>
        <TextInput
            onSelectionChange={event => setCaret(event.nativeEvent.selection.end)}
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Message this thread"
          placeholderTextColor={theme.muted}
          multiline
          editable={!sending}
        />
        </PasteBox>
        {running ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Stop" hitSlop={6} style={[styles.stop, { borderColor: ink }]} onPress={onStop}>
            <View style={styles.stopSquare} />
          </PressableScale>
        ) : null}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Send"
          hitSlop={6}
          style={[styles.send, { backgroundColor: accent.fill }, !canSend && styles.disabled]}
          onPress={() => onSend()}
          disabled={!canSend}
        >
          <Icon name="arrow.up" size={18} color={accent.ink} fallback={<Text style={[styles.sendText, { color: accent.ink }]}>↑</Text>} />
        </PressableScale>
      </View>
        </>
      )}
      {setup ? <ModelSheet open={pickerOpen} onClose={() => setPickerOpen(false)} context={setup} token={session.token} now={now} onPick={onPick} /> : null}
    </KeyboardView>
    </AccentScope>
  );
}

// Carries what's being looked for into one message.
function Found({ terms, block, reveal, children }: { terms: string[]; block?: number; reveal: Finding['reveal']; children: ReactNode }) {
  const value = useMemo(() => (terms.length ? { terms, block, reveal } : null), [terms, block, reveal]);
  return <FindScope.Provider value={value}>{children}</FindScope.Provider>;
}

// Your own words, as you typed them. A link to a thread shows as #title, and web addresses open.
function MyWords({ parts, color }: { parts: ReturnType<typeof userParts>; color: ColorValue }) {
  const mark = useMarks(parts.map((p) => p.text).join(''));
  const starts = parts.map((_p, i) => parts.slice(0, i).reduce((n, p) => n + p.text.length, 0));
  return (
    <Text style={[styles.bubbleText, { color }]}>
      {parts.map(({ text: words, threadId, href }, i) =>
        threadId ? (
          <Text key={i} accessibilityRole="link" style={styles.threadLink} onPress={() => router.push({ pathname: '/thread/[id]', params: { id: threadId } })}>{mark(words, starts[i])}</Text>
        ) : href ? (
          <Text key={i} accessibilityRole="link" style={styles.threadLink} onPress={() => Linking.openURL(href).catch(() => {})}>{mark(words, starts[i])}</Text>
        ) : (
          <Text key={i}>{mark(words, starts[i])}</Text>
        ),
      )}
    </Text>
  );
}

// One message. Yours sit on the right in the button color (black, or blue slate in dark, by default), the agent's on the left in grey.
// The corner nearest the sender is tighter, so each bubble points at who said it.
function Bubble({ message, pictures, pinned }: { message: ThreadMessage; pictures: PhoneImage[]; pinned: PhoneImage[] }) {
  const accent = useAccent();
  const mine = message.role === 'user';
  const [selection, setSelection] = useState('');
  const content = useMemo(() => {
    if (mine) {
      const parts = userParts(message.text);
      return { parts, text: parts.map((p) => p.text).join('') };
    }
    const blocks = parseMarkdown(message.text);
    return { blocks, text: replyText(blocks) };
  }, [mine, message.text]);
  const select = () => setSelection(content.text);
  const hasText = !!content.text.trim();
  return (
    <View style={mine ? styles.rowEnd : styles.rowStart}>
      <Pressable accessible={false} onLongPress={hasText ? select : undefined} style={[styles.bubble, mine ? [styles.bubbleMine, { backgroundColor: accent.mine }] : styles.bubbleTheirs]}>
        {/* Your own words show as you typed them. The agent's replies are formatted. */}
        {mine ? <SentPictures pictures={pictures.filter((p) => p.src && /^(picture|video):/.test(p.src))} /> : null}
        {content.parts ? <FindBlock block={0}><MyWords parts={content.parts} color={accent.mineInk} /></FindBlock> : (
          <ReplyPictures.Provider value={(src) => pictures.find((p) => p.src === src)}>
            <MarkdownBlocks blocks={content.blocks} />
          </ReplyPictures.Provider>
        )}
        {/* What the agent pinned this turn. */}
        {pinned.length ? <View style={styles.pinned}>{pinned.map((p, i) => <Picture key={i} picture={p} />)}</View> : null}
      </Pressable>
      {hasText && <MessageActions text={content.text} mine={mine} select={select} />}
      {selection ? <SelectionSheet text={selection} close={() => setSelection('')} /> : null}
    </View>
  );
}

// What was said during the work, in an opened "Worked for" line: quieter than a reply, with no bubble.
function Said({ message, pictures }: { message: ThreadMessage; pictures: PhoneImage[] }) {
  const [selection, setSelection] = useState('');
  // Threadbear's own message, such as a job that finished, is plain words like one of yours.
  const runner = message.role === 'user';
  const blocks = useMemo(() => (runner ? [] : parseMarkdown(message.text)), [runner, message.text]);
  return (
    <Pressable accessible={false} onLongPress={() => setSelection(runner ? message.text : replyText(blocks))} style={styles.said}>
      {runner ? (
        <>
          <Text style={styles.previewLabel}>Threadbear</Text>
          <FindBlock block={0}><MyWords parts={userParts(message.text)} color={theme.ink} /></FindBlock>
        </>
      ) : (
        <ReplyPictures.Provider value={(src) => pictures.find((p) => p.src === src)}>
          <MarkdownBlocks blocks={blocks} />
        </ReplyPictures.Provider>
      )}
      {selection ? <SelectionSheet text={selection} close={() => setSelection('')} /> : null}
    </Pressable>
  );
}

const NONE: PhoneImage[] = [];
const NO_PICKS: { key: string; asks: Record<number, number>; ticked: number[] } = { key: '', asks: {}, ticked: [] };

// The round buttons in the composer, and the tight corner on a bubble.
const ROUND = 40;
// The round buttons in the top bar.
const BAR = 36;
const TAIL = 6;
// A white backing with a hairline edge and a light shadow, for what floats over the messages.
const floating = {
  backgroundColor: theme.raised,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: edge.line,
  shadowColor: '#000',
  shadowOpacity: 0.1,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
} as const;

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.xs },
  // Each piece of the bar has its own white backing and a light shadow, since nothing is behind the bar.
  barButton: { width: BAR, height: BAR, borderRadius: BAR / 2, alignItems: 'center', justifyContent: 'center', ...floating },
  barTitleWrap: { flex: 1, alignItems: 'center' },
  barTitlePill: { maxWidth: '100%', height: BAR, borderRadius: BAR / 2, paddingHorizontal: space.md, justifyContent: 'center', ...floating },
  barTitle: { fontSize: 15, fontWeight: '600', color: theme.ink },
  // A drawn back arrow: two sides of a small square, turned.
  chevron: { width: 9, height: 9, marginLeft: 3, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  dots: { flexDirection: 'row', gap: 2.5 },
  dot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: theme.ink },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: space.md, gap: space.sm },
  previewLabel: { color: theme.muted, fontSize: 13, marginBottom: space.xs },
  preview: { color: theme.ink, fontSize: 16 },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  rowEnd: { alignItems: 'flex-end' },
  rowStart: { alignItems: 'flex-start' },
  bubble: { maxWidth: '88%', borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  bubbleMine: { borderBottomRightRadius: TAIL },
  bubbleTheirs: { backgroundColor: theme.surface, borderBottomLeftRadius: TAIL },
  pinned: { gap: space.sm, marginTop: space.sm },
  said: { opacity: 0.7 },
  threadLink: { textDecorationLine: 'underline' },
  bubbleText: { fontSize: 15, lineHeight: 21, color: theme.ink },
  error: { color: theme.danger, paddingHorizontal: space.md, paddingBottom: space.xs, fontSize: 14 },
  // Lines the first chip up with the composer and leaves a clear gap above it.
  mentions: { paddingHorizontal: space.sm, paddingTop: space.xs, paddingBottom: space.sm },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.xs,
    marginHorizontal: space.sm,
    marginBottom: space.sm,
    padding: 6,
    borderRadius: radius.lg + 4,
    backgroundColor: theme.surface,
  },
  inputBox: { flex: 1 },
  input: {
    maxHeight: 140,
    minHeight: ROUND,
    paddingHorizontal: space.xs,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 16,
    color: theme.ink,
  },
  send: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontWeight: '700', fontSize: 18, lineHeight: 20 },
  stop: {
    width: ROUND,
    height: ROUND,
    borderRadius: ROUND / 2,
    backgroundColor: theme.bg,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopSquare: { width: 12, height: 12, borderRadius: 3, backgroundColor: theme.ink },
  disabled: { opacity: 0.4 },
});
