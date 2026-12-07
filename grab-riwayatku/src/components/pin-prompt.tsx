import { useRef, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isCorrectPin, PIN_LENGTH } from '@/lib/pin';

const BOX_WIDTH = 52;
const BOX_HEIGHT = 60;

type PinEntryProps = {
  title: string;
  description: string;
  /** Konten tambahan di atas kotak PIN, mis. ringkasan catatan yang akan dihapus. */
  children?: ReactNode;
  /** Pesan merah di bawah kotak sebelum ada yang diketik, mis. "PIN tidak sama". */
  notice?: string;
};

/** Meminta PIN saat ini; `onSuccess` dipanggil begitu digit terakhir yang benar diketik. */
export function PinPrompt({ onSuccess, ...props }: PinEntryProps & { onSuccess: () => void }) {
  return (
    <PinEntry
      {...props}
      onComplete={(pin) => {
        if (!isCorrectPin(pin)) return 'PIN salah, coba lagi.';
        onSuccess();
      }}
    />
  );
}

/**
 * Kotak isian PIN. `onComplete` dipanggil saat semua digit terisi; kembalikan pesan untuk
 * menolak (isian dikosongkan dan pesannya tampil), atau tidak mengembalikan apa pun untuk menerima.
 */
export function PinEntry({
  title,
  description,
  children,
  notice,
  onComplete,
}: PinEntryProps & { onComplete: (pin: string) => string | void }) {
  const theme = useTheme();
  const inputRef = useRef<TextInputInstance>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const message = error ?? (pin ? null : notice);

  function handleChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setError(null);
    if (digits.length < PIN_LENGTH) {
      setPin(digits);
      return;
    }
    const rejection = onComplete(digits);
    if (rejection) {
      setPin('');
      setError(rejection);
    } else {
      setPin(digits);
    }
  }

  return (
    <View style={{ gap: Spacing.three }}>
      <View style={{ gap: Spacing.half }}>
        <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 700 }}>{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {description}
        </ThemedText>
      </View>

      {children}

      <Pressable
        accessible={false}
        onPress={() => inputRef.current?.focus()}
        style={{ alignSelf: 'center', paddingVertical: Spacing.two }}>
        <View style={{ flexDirection: 'row', gap: Spacing.three }}>
          {Array.from({ length: PIN_LENGTH }, (_, index) => {
            const filled = index < pin.length;
            const active = index === pin.length;
            return (
              <View
                key={index}
                style={{
                  width: BOX_WIDTH,
                  height: BOX_HEIGHT,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: Spacing.three - Spacing.one,
                  borderCurve: 'continuous',
                  borderWidth: 1.5,
                  borderColor: error
                    ? theme.negative
                    : active
                      ? theme.textSecondary
                      : theme.backgroundElement,
                  backgroundColor: theme.backgroundElement,
                }}>
                {filled ? (
                  <View
                    style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: theme.text }}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
        {/* Input asli tak terlihat di atas kotak, jadi menekan kotak memunculkan keyboard angka. */}
        <TextInput
          ref={inputRef}
          value={pin}
          onChangeText={handleChange}
          autoFocus
          keyboardType="number-pad"
          maxLength={PIN_LENGTH}
          caretHidden
          contextMenuHidden
          autoComplete="off"
          textContentType="none"
          accessibilityLabel={`PIN ${PIN_LENGTH} digit`}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            opacity: 0,
          }}
        />
      </Pressable>

      {message ? (
        <ThemedText type="small" themeColor="negative" style={{ textAlign: 'center' }}>
          {message}
        </ThemedText>
      ) : null}
    </View>
  );
}
