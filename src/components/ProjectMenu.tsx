import { useProjectStars } from '../lib/project-stars';
// A project's menu: the three dots on its screen, or a hold on its bot in the
// grid. Archive stays available even if the paired API version is stale.
import { Alert, Clipboard, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { PROJECT_EDIT_API, phoneUpdateProject } from '../lib/api';
import { usePairedSession } from '../lib/session';
import type { Rect } from '../lib/menu-place';
import { anchorOf, useMenu } from './GlassMenu';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { haptic } from '../lib/motion';
import { theme } from '../lib/theme';

export type ProjectRef = { id: string; runnerId: string; title: string };

export function confirmProjectArchive(title: string, onArchive: () => void) {
  Alert.alert(`Archive ${title}?`, 'This removes the project from Projects. Its threads stay where they are. You can restore it on your Mac.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Archive project', style: 'destructive', onPress: onArchive },
  ]);
}

// Returns the function that opens the menu. `onArchived` runs after an
// archive is sent, so the project's own screen can step back to the grid.
// That screen passes `onFind` too, since it's already where the search happens.
export function useProjectMenu(onArchived?: () => void, onFind?: () => void) {
  const menu = useMenu();
  const session = usePairedSession();
  const { stars, toggle: toggleStar } = useProjectStars();
  const update = useMutation(phoneUpdateProject);
  const canEdit = session.apiVersion >= PROJECT_EDIT_API;

  function send(project: ProjectRef, change: { title?: string; archived?: boolean }, failed: string, onQueued?: () => void) {
    return update({ token: session.token, runnerId: project.runnerId, projectId: project.id, ...change })
      .then(() => { haptic.success(); onQueued?.(); })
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

  // `beside` is for a hold on a project, which stays in view next to its menu.
  return function open(project: ProjectRef, anchor: Rect, beside = false) {
    const key = `project:${project.runnerId}:${project.id}`;
    const starred = stars.includes(key);
    const copy = () => {
      Clipboard.setString(project.title);
      haptic.success();
    };
    haptic.select();
    menu({
      anchor,
      beside,
      title: beside ? project.title : undefined,
      groups: [
        [
          { label: 'Find in threads', icon: 'magnifyingglass', onPress: onFind ?? (() => router.push({ pathname: '/project', params: { ...project, find: '1' } })) },
          { label: 'View and edit project', icon: 'info.circle', onPress: () => router.push({ pathname: '/project-info', params: project }) },
        ],
        [{
          label: 'Archive project', icon: 'archivebox', danger: true,
          onPress: () => confirmProjectArchive(project.title, () =>
            send(project, { archived: true }, 'Could not archive the project', onArchived)),
        }],
        [
          { label: starred ? 'Remove star' : 'Star project', icon: starred ? 'star.slash' : 'star', onPress: () => toggleStar(key) },
          { label: 'Project color', icon: 'paintpalette', onPress: () => router.push({ pathname: '/color', params: project }) },
          ...(canEdit ? [{ label: 'Rename', icon: 'pencil' as const, onPress: () => rename(project) }] : []),
          { label: 'Copy project name', icon: 'doc.on.doc', onPress: copy },
        ],
      ],
    });
  };
}

export function ProjectMenuButton({ project, onFind }: { project: ProjectRef; onFind: () => void }) {
  const open = useProjectMenu(() => router.back(), onFind);
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Project menu" hitSlop={10} style={styles.button} onPress={(e) => open(project, anchorOf(e))}>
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
