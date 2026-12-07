import { TextInput, View, type ReturnKeyTypeOptions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatThousands, toDigits } from '@/lib/format';

type AmountInputProps = {
  /** Angka mentah tanpa pemisah, mis. "12000". String kosong = belum diisi. */
  digits: string;
  onChangeDigits: (digits: string) => void;
  invalid?: boolean;
  onSubmitEditing?: () => void;
  returnKeyType?: ReturnKeyTypeOptions;
  accessibilityLabel?: string;
};

/** Input nominal Rupiah dengan prefix "Rp" dan pemisah ribuan otomatis. */
export function AmountInput({
  digits,
  onChangeDigits,
  invalid = false,
  onSubmitEditing,
  returnKeyType = 'done',
  accessibilityLabel = 'Nominal',
}: AmountInputProps) {
  const theme = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
        backgroundColor: theme.backgroundElement,
        borderRadius: Spacing.three - Spacing.one,
        borderCurve: 'continuous',
        paddingHorizontal: Spacing.three,
        borderWidth: 1,
        borderColor: invalid ? theme.negative : 'transparent',
      }}>
      <ThemedText themeColor="textSecondary" style={{ fontSize: 20, fontWeight: 600 }}>
        Rp
      </ThemedText>
      <TextInput
        value={digits ? formatThousands(Number(digits)) : ''}
        onChangeText={(text) => onChangeDigits(toDigits(text))}
        onSubmitEditing={onSubmitEditing}
        placeholder="0"
        placeholderTextColor={theme.textSecondary}
        keyboardType="number-pad"
        inputMode="numeric"
        returnKeyType={returnKeyType}
        accessibilityLabel={accessibilityLabel}
        style={{
          flex: 1,
          color: theme.text,
          fontSize: 20,
          fontWeight: 600,
          paddingVertical: Spacing.two + Spacing.one,
          fontVariant: ['tabular-nums'],
        }}
      />
    </View>
  );
}
