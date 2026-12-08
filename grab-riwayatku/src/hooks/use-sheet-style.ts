import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';

/**
 * Padding kontainer untuk form sheet. Sheet tampil sampai tepi bawah layar (di Android
 * di belakang navigation bar, di iPhone di bawah home indicator), jadi padding bawah
 * ditambah safe area agar tombol paling bawah tidak tertimpa.
 */
export function useSheetStyle() {
  const insets = useSafeAreaInsets();
  return {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.four + insets.bottom,
    gap: Spacing.three,
  } as const;
}
