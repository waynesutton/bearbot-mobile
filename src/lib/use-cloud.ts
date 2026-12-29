// The cloud machines a thread can start on, or null when the backend has none
// to offer. Threadbear took cloud threads out of its backend in Dec 2026, and
// useQuery throws while drawing when a function is missing, which swapped the
// whole app for "Something went wrong". So a failure here means no cloud.
import { useQuery_experimental as useResult } from 'convex/react';
import { phoneCloudChoices, type CloudChoices } from './api';

// Undefined while it loads.
export function useCloudChoices(token: string): CloudChoices | null | undefined {
  const cloud = useResult({ query: phoneCloudChoices, args: { token } });
  return cloud.status === 'success' ? cloud.data : cloud.status === 'error' ? null : undefined;
}
