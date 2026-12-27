import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQueries, useQuery } from 'convex/react';
import { phoneProject, phoneUpdateProject, phoneCommand, phoneCreate, PROJECT_EDIT_API, type CommandState } from '../lib/api';
import { projectKey } from '../lib/accent';
import { fields, keys, projectEdit, editRequest, type Brief } from '../lib/project-edit';
import { confirmProjectArchive } from '../components/ProjectMenu';
import { PressableScale } from '../components/PressableScale';
import { EASE_OUT_FN } from '../lib/motion';
import { usePairedSession } from '../lib/session';
import { Markdown } from '../components/Markdown';
import { shortFolder } from '../lib/thread-menu';
import { theme, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

export default function ProjectInfoScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ id: string; runnerId: string; title?: string }>();
  const project = useQuery(phoneProject, { token: session.token, runnerId: String(params.runnerId), id: String(params.id) });

  const reduced = useReducedMotion();
  const accent = useAccent([projectKey(String(params.runnerId), String(params.id))]);
  const updateProject = useMutation(phoneUpdateProject);
  const create = useMutation(phoneCreate);
  const [editor, setEditor] = useState<{ base: Brief; draft: Brief }>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [commandId, setCommandId] = useState<string>();
  const [archiveTarget, setArchiveTarget] = useState<boolean>();
  const token = session.token;
  const watched = useMemo((): Parameters<typeof useQueries>[0] => commandId ? {
    result: { query: phoneCommand, args: { token, commandId } },
  } : {}, [commandId, token]);
  const { result } = useQueries(watched) as { result?: CommandState | Error };
  const current = { title: project?.title ?? '', goals: project?.goals ?? '', state: project?.state ?? '', notes: project?.notes ?? '' };
  const edit = editor && project ? projectEdit(editor.base, editor.draft, current) : undefined;
  const agent = edit?.needsAgent || session.apiVersion < PROJECT_EDIT_API;
  const reveal = reduced ? undefined : FadeIn.duration(180).easing(EASE_OUT_FN);

  async function changeArchive(archived: boolean) {
    if (!project || sending) return;
    setSending(true);
    setCommandId(undefined);
    setArchiveTarget(archived);
    setError('');
    try {
      setCommandId(await updateProject({ token, runnerId: project.runnerId, projectId: project.id, archived }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update the project.');
    } finally {
      setSending(false);
    }
  }

  async function save() {
    if (!project || !edit?.valid || sending) return;
    setSending(true);
    setError('');
    const { id, runnerId } = project;
    try {
      const receipt = agent
        ? await create({ token, runnerId, text: editRequest(id, edit.patch) })
        : await updateProject({ token, runnerId, projectId: id, title: edit.patch.title });
      setCommandId(receipt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the change.');
    } finally {
      setSending(false);
    }
  }

  if (commandId && result && !(result instanceof Error)) {
    if (result.state === 'failed') {
      setError(result.note || 'The Mac could not apply the request.');
      setCommandId(undefined);
    } else if ((result.state === 'done' || result.threadId) && editor) {
      setEditor(undefined);
    }
  }

  if (editor && !commandId) {
    return (
      <ScrollView key="editor" automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" style={styles.wrap} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: 'Edit project', gestureEnabled: false, headerBackVisible: false, headerRight: () => null,
          headerLeft: () => <PressableScale disabled={sending} hitSlop={8} onPress={() => setEditor(undefined)}><Text style={styles.link}>Cancel</Text></PressableScale> }} />
        <Animated.View entering={reveal} style={styles.form}>
          {keys.map(k => (
            <View key={k} style={styles.group}>
              <Text style={styles.label}>{fields[k]}</Text>
              <TextInput accessibilityLabel={fields[k]} editable={!sending} value={editor.draft[k]}
                multiline={k !== 'title'} maxLength={k === 'title' ? 80 : k === 'notes' ? 50000 : 2000}
                style={[styles.input, k !== 'title' && styles.multiline]}
                onChangeText={value => setEditor(prev => prev && ({ ...prev, draft: { ...prev.draft, [k]: value } }))} />
            </View>
          ))}
          {edit?.conflict || !project ? <Text style={styles.error}>The project changed. Copy your edits, cancel and reopen it.</Text>
            : agent ? <Text style={styles.muted}>This starts a thread on the project’s Mac. The agent receives only the fields you changed.</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PressableScale accessibilityRole="button" disabled={!edit?.valid || sending} onPress={save} style={[styles.save, { backgroundColor: accent.fill }, (!edit?.valid || sending) && styles.dim]}>
            <Text style={[styles.saveText, { color: accent.ink }]}>{sending ? 'Sending…' : agent ? 'Ask agent to update' : 'Save name'}</Text>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    );
  }

  const waiting = sending || (!!commandId && !(result instanceof Error) && result?.state !== 'done' && !result?.threadId);
  const sections = project
    ? [
        { label: 'Goals', text: project.goals },
        { label: 'State', text: project.state },
        { label: 'Notes', text: project.notes },
      ].filter((s) => s.text?.trim())
    : [];

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Project details', headerBackVisible: true, gestureEnabled: true,
        headerLeft: undefined, headerRight: () => project && !waiting && (!editor || result instanceof Error) ? (
          <PressableScale accessibilityRole="button" hitSlop={8} onPress={() => {
            setArchiveTarget(undefined);
            setCommandId(undefined);
            setError('');
            setEditor({ base: current, draft: current });
          }}><Text style={styles.link}>Edit</Text></PressableScale>
        ) : null }} />
      <Text style={styles.title}>{project?.title ?? params.title ?? 'Project'}</Text>
      {commandId && (result instanceof Error ? <Text style={styles.error}>Status unavailable. Check your inbox before retrying.</Text>
        : result?.threadId ? <PressableScale accessibilityRole="button" onPress={() => router.push(`/thread/${encodeURIComponent(result.threadId!)}`)}>
          <Text style={styles.link}>View update thread ›</Text>
        </PressableScale> : <Text style={styles.muted}>{result?.state !== 'done' ? 'Waiting for the Mac…'
          : archiveTarget === undefined ? 'Name saved' : archiveTarget ? 'Project archived' : 'Project restored'}</Text>)}
      {project === undefined ? <Text style={styles.muted}>Loading</Text> : null}
      {project === null ? <Text style={styles.muted}>This project is no longer on your Mac.</Text> : null}
      {project && (
        <PressableScale accessibilityRole="button" disabled={waiting}
          style={[styles.save, { backgroundColor: theme.surface }, waiting && styles.dim]}
          onPress={() => project.archived ? changeArchive(false) : confirmProjectArchive(project.title, () => changeArchive(true))}>
          <Text style={[styles.saveText, { color: project.archived ? theme.link : theme.danger }]}>
            {project.archived ? 'Restore project' : 'Archive project'}
          </Text>
        </PressableScale>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {sections.map((s) => (
        <View key={s.label} style={styles.group}>
          <Text accessibilityRole="header" style={styles.label}>{s.label}</Text>
          <View style={styles.body}>
            <Markdown text={s.text ?? ''} />
          </View>
        </View>
      ))}
      {project?.folders?.length ? (
        <View style={styles.group}>
          <Text accessibilityRole="header" style={styles.label}>Folders</Text>
          <View style={styles.body}>
            {project.folders.map((f) => (
              <Text key={f} style={styles.folder}>
                {shortFolder(f)}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
      {project && !sections.length ? <Text style={styles.muted}>No goals, state or notes yet.</Text> : null}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: 16, fontWeight: '600', color: theme.link },
  form: { gap: space.md },
  input: { backgroundColor: theme.surface, color: theme.ink, fontSize: 16, padding: 14, borderRadius: 16 },
  multiline: { minHeight: 96, maxHeight: 240, textAlignVertical: 'top' },
  save: { borderRadius: 99, padding: 14, alignItems: 'center' },
  saveText: { fontWeight: '600', fontSize: 16 },
  dim: { opacity: 0.4 },
  error: { color: theme.danger },
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.lg, paddingBottom: space.lg * 2 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '600', color: theme.ink, letterSpacing: -0.3 },
  group: { gap: space.sm },
  label: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: theme.ink },
  body: { gap: space.sm },
  folder: { fontSize: 15, color: theme.ink },
  muted: { fontSize: 14, lineHeight: 20, color: theme.muted },
});
