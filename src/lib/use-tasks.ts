// The tasks of the Mac that has Tasks turned on, and the board's columns, live.
import { useQuery } from 'convex/react';
import { phoneAllTasks, phoneRunners, taskBoard, type RunnerRow, type Task, type TaskBoard } from './api';
import { tasksRunner } from './tasks';

export type TasksData = {
  // False once the Macs have loaded and none has Tasks on.
  available: boolean;
  runner: RunnerRow | undefined;
  tasks: Task[] | undefined;
  board: TaskBoard | undefined;
};

export function useTasks(token: string): TasksData {
  const runners = useQuery(phoneRunners, { token });
  const runner = runners ? tasksRunner(runners) : undefined;
  const tasks = useQuery(phoneAllTasks, runner ? { token, runnerId: runner.runnerId } : 'skip');
  const board = useQuery(taskBoard, runner ? { auth: { token } } : 'skip');
  return { available: runners === undefined || Boolean(runner), runner, tasks, board };
}
