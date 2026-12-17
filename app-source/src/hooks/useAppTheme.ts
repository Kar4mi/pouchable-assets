import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { usePouchStore } from '../store/usePouchStore';
import { BrandTheme, resolveAppTheme } from '../theme/brandThemes';

export function useAppTheme(): BrandTheme {
  const { activeTins, selectedTinId, discreetMode, themePreference } = usePouchStore(
    useShallow((st) => ({
      activeTins: st.activeTins,
      selectedTinId: st.selectedTinId,
      discreetMode: st.discreetMode,
      themePreference: st.themePreference,
    }))
  );

  const selectedTin = activeTins.find((t) => t.id === selectedTinId) ?? activeTins[0] ?? null;

  return useMemo(
    () => resolveAppTheme(themePreference, selectedTin?.product, discreetMode),
    [themePreference, selectedTin?.product, discreetMode]
  );
}
