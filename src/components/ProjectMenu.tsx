// A project's menu: the three dots on its screen, or a hold on its bot in the
// grid. The backend gives phones no way to rename or archive a project yet, so
// the menu opens the project's details and copies its name.
import { ActionSheetIOS, Clipboard, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { haptic } from '../lib/motion';
import { theme } from '../lib/theme';

export type ProjectRef = { id: string; runnerId: string; title: string };

export function openProjectMenu(project: ProjectRef) {
  haptic.select();
  ActionSheetIOS.showActionSheetWithOptions(
    { title: project.title, options: ['Project details', 'Copy project name', 'Cancel'], cancelButtonIndex: 2 },
    (i) => {
      if (i === 0) router.push({ pathname: '/project-info', params: project });
      if (i === 1) {
        Clipboard.setString(project.title);
        haptic.success();
      }
    },
  );
}

export function ProjectMenuButton({ project }: { project: ProjectRef }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Project menu" hitSlop={10} style={styles.button} onPress={() => openProjectMenu(project)}>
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
