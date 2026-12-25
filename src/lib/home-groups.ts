import { activityLabel } from './activity.ts';
import type { ProjectRow, ThreadRow } from './api';

export function homeGroups(projects: ProjectRow[], threads: ThreadRow[], projectStars: string[]) {
  const projectItems = projects.filter(p => !p.archived).map(project => ({
    key: `project:${project.runnerId}:${project.id}`, title: project.title, project,
  }));
  const threadItems = threads.map(thread => ({
    key: `thread:${thread.threadId}`, title: thread.title, thread,
  }));
  const items = new Map([...projectItems, ...threadItems].map(item => [item.key, item]));
  const active = threadItems.filter(item => item.thread.view !== 'den');
  return {
    Starred: [
      ...projectStars.flatMap(key => items.get(key) ?? []),
      ...active.filter(item => item.thread.starredAt)
        .sort((a, b) => String(b.thread.starredAt).localeCompare(String(a.thread.starredAt))),
    ],
    Running: active.filter(item => activityLabel(item.thread)),
  };
}

// The agent may also file the setup thread in another project.
export function projectStarKey(thread: ThreadRow, title: string) {
  const project = thread.projects?.find(p => p.title === title);
  return project && `project:${thread.runnerId}:${project.id}`;
}
