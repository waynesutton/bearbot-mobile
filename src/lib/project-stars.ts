import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';
import { usePairedSession } from './session';

function pinStore(key: string) {
  let pins: string[] = [];
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(listener => listener());
  let queue = SecureStore.getItemAsync(key).then(raw => {
    const value = JSON.parse(raw ?? '[]');
    if (Array.isArray(value)) pins = value.filter(id => typeof id === 'string');
    emit();
  }).catch(() => {});
  return {
    snapshot: () => pins,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    toggle(id: string, force?: boolean) {
      queue = queue.then(async () => {
        if (pins.includes(id) === force) return;
        const next = pins.includes(id) ? pins.filter(pin => pin !== id) : [id, ...pins];
        await SecureStore.setItemAsync(key, JSON.stringify(next));
        pins = next;
        emit();
      }).catch(() => Alert.alert(key.startsWith('bearbot.pendingStarts.') ? 'Could not save thread status on this phone' : key.startsWith('bearbot.showAllThreads.') ? 'Could not save this choice on this phone' : 'Could not save your stars'));
    },
  };
}

const stores = new Map<string, ReturnType<typeof pinStore>>();
export function useProjectStars() {
  const { pins: stars, toggle } = useStoredKeys('projectStars');
  return { stars, toggle };
}

export function useStoredKeys(group: string) {
  const { deploymentURL } = usePairedSession();
  const key = `bearbot.${group}.` + encodeURIComponent(deploymentURL).replace(/%/g, '_');
  let store = stores.get(key);
  if (!store) {
    store = pinStore(key);
    stores.set(key, store);
  }
  return { pins: useSyncExternalStore(store.subscribe, store.snapshot), toggle: store.toggle };
}
