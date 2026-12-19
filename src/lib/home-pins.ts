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
    toggle(id: string) {
      queue = queue.then(async () => {
        const next = pins.includes(id) ? pins.filter(pin => pin !== id) : [id, ...pins];
        await SecureStore.setItemAsync(key, JSON.stringify(next));
        pins = next;
        emit();
      }).catch(() => Alert.alert('Could not save your home shortcuts'));
    },
  };
}

const stores = new Map<string, ReturnType<typeof pinStore>>();
export function useHomePins() {
  return useStoredKeys('pins');
}

export function useProjectStars() {
  const { pins: stars, toggle } = useStoredKeys('projectStars');
  return { stars, toggle };
}

function useStoredKeys(group: string) {
  const { deploymentURL } = usePairedSession();
  const key = `bearbot.${group}.` + encodeURIComponent(deploymentURL).replace(/%/g, '_');
  let store = stores.get(key);
  if (!store) {
    store = pinStore(key);
    stores.set(key, store);
  }
  return { pins: useSyncExternalStore(store.subscribe, store.snapshot), toggle: store.toggle };
}
