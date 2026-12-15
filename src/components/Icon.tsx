// An iPhone system icon (SF Symbol). Builds from before expo-symbols was added
// don't have its native code, and over the air updates still reach them, so
// those show `fallback` instead.
import { useEffect, useState, type ReactNode } from 'react';
import type { ColorValue } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { SFSymbol, SymbolView as SymbolViewType } from 'expo-symbols';

const symbolsAvailable = requireOptionalNativeModule('SymbolModule') != null;

let SymbolView: typeof SymbolViewType | null = null;
const loading = symbolsAvailable
  ? import('expo-symbols').then((m) => {
      SymbolView = m.SymbolView;
    })
  : null;

export function Icon({ name, size, color, fallback }: { name: SFSymbol; size: number; color: ColorValue; fallback: ReactNode }) {
  const [View, setView] = useState(() => SymbolView);

  useEffect(() => {
    if (!View && loading) loading.then(() => setView(() => SymbolView)).catch(() => {});
  }, [View]);

  if (!View) return <>{fallback}</>;
  return <View name={name} size={size} tintColor={color} weight="medium" fallback={fallback} />;
}
