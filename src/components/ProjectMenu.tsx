import { useHomePins, useProjectStars } from '../lib/home-pins';
// A project's menu: the three dots on its screen, or a hold on its bot in the
// grid. Rename and Archive show once the backend has phone:updateProject
// (API 166). Before that the menu opens the details and copies the name.
import { ActionSheetIOS, Alert, Clipboard, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { PROJECT_EDIT_API, phoneUpdateProject } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { haptic } from '../lib/motion';
import { theme } from '../lib/theme';

export type ProjectRef = { id: string; runnerId: string; title: string };

// Returns the function that opens the menu. `onArchived` runs after an
// archive is sent, so the project's own screen can step back to the grid.
export function useProjectMenu(onArchived?: () => void) {
  const session = usePairedSession();
  const { pins, toggle } = useHomePins();
  const { stars, toggle: toggleStar } = useProjectStars();
  const update = useMutation(phoneUpdateProject);
  const canEdit = session.apiVersion >= PROJECT_EDIT_API;

  function send(project: ProjectRef, change: { title?: string; archived?: boolean }, failed: string) {
    return update({ token: session.token, runnerId: project.runnerId, projectId: project.id, ...change })
      .then(() => haptic.success())
      .catch((e) => {
        haptic.error();
        Alert.alert(failed, e instanceof Error ? e.message : undefined);
      });
  }

  function rename(project: ProjectRef) {
    Alert.prompt(
      'Rename project',
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Rename',
          onPress: (text?: string) => {
            const title = text?.trim();
            if (title && title !== project.title) send(project, { title }, 'Could not rename the project');
          },
        },
      ],
      'plain-text',
      project.title,
    );
  }

  function archive(project: ProjectRef) {
    Alert.alert(`Archive ${project.title}?`, 'It leaves the grid. Its threads stay where they are, and you can restore it in Threadbear on your Mac.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: () => {
          send(project, { archived: true }, 'Could not archive the project');
          onArchived?.();
        },
      },
    ]);
  }

  return function open(project: ProjectRef) {
    const key = `project:${project.runnerId}:${project.id}`;
    const actions: { label: string; run: () => void }[] = [
      { label: pins.includes(key) ? 'Unpin from home' : 'Pin to home', run: () => toggle(key) },
      { label: stars.includes(key) ? 'Remove star' : 'Star project', run: () => toggleStar(key) },
      { label: 'Highlights', run: () => router.push({ pathname: '/project-info', params: project }) },
      ...(canEdit ? [{ label: 'Rename…', run: () => rename(project) }] : []),
      {
        label: 'Copy project name',
        run: () => {
          Clipboard.setString(project.title);
          haptic.success();
        },
      },
      ...(canEdit ? [{ label: 'Archive', run: () => archive(project) }] : []),
    ];
    haptic.select();
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: project.title,
        options: [...actions.map((a) => a.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        ...(canEdit ? { destructiveButtonIndex: actions.length - 1 } : {}),
      },
      (i) => actions[i]?.run(),
    );
  };
}

export function ProjectMenuButton({ project }: { project: ProjectRef }) {
  const open = useProjectMenu(() => router.back());
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Project menu" hitSlop={10} style={styles.button} onPress={() => open(project)}>
      <Icon
        name="ellipsis"
        size={18}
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
  );
}

const styles = StyleSheet.create({
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: theme.ink },
});
