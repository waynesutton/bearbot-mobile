import type { ProjectRow, ThreadRow } from './api';

export function homeGroups(projects: ProjectRow[], threads: ThreadRow[], pins: string[], projectStars: string[]) {
  const projectItems = projects.filter(p => !p.archived).map(project => ({
    key: `project:${project.runnerId}:${project.id}`, title: project.title, project,
  }));
  const threadItems = threads.map(thread => ({
    key: `thread:${thread.threadId}`, title: thread.title, thread,
  }));
  const items = new Map([...projectItems, ...threadItems].map(item => [item.key, item]));
  const active = threadItems.filter(item => item.thread.view !== 'den');
  return {
    Pinned: pins.flatMap(key => items.get(key) ?? []),
    Starred: [
      ...projectStars.flatMap(key => items.get(key) ?? []),
      ...active.filter(item => item.thread.starredAt)
        .sort((a, b) => String(b.thread.starredAt).localeCompare(String(a.thread.starredAt))),
    ],
    Running: active.filter(item => item.thread.status === 'running'),
  };
}
