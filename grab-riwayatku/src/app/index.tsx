import { useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, formatRupiah, formatThousands } from '@/lib/format';
import {
  addParkingFee,
  subtractParkingFee,
  useParkingLedger,
  type ParkingEntry,
  type ParkingEntryType,
} from '@/lib/parking-ledger';

const QUICK_AMOUNTS = [2000, 3000, 5000, 10000];
const MAX_DIGITS = 12;
const HISTORY_PREVIEW = 20;

export default function ParkingScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const ledger = useParkingLedger();

  const [digits, setDigits] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const amount = digits ? Number(digits) : 0;
  const canSubmit = amount > 0;

  const insets = {
    ...safeAreaInsets,
    bottom: safeAreaInsets.bottom + BottomTabInset + Spacing.three,
  };
  const contentPlatformStyle = Platform.select({
    android: {
      paddingTop: insets.top + Spacing.three,
      paddingLeft: insets.left,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
    },
    web: {
      paddingTop: Spacing.six + Spacing.four,
      paddingBottom: Spacing.four,
    },
  });

  function handleAmountChange(text: string) {
    setDigits(text.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS));
    setError(null);
  }

  function submit(type: ParkingEntryType) {
    const result = type === 'add' ? addParkingFee(amount, note) : subtractParkingFee(amount, note);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDigits('');
    setNote('');
    setError(null);
    Keyboard.dismiss();
  }

  const inputStyle = {
    backgroundColor: theme.background,
    color: theme.text,
    borderRadius: Spacing.three - Spacing.one,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    fontSize: 16,
  } as const;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentInset={insets}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[
        { flexDirection: 'row', justifyContent: 'center' },
        contentPlatformStyle,
      ]}>
      <View
        style={{
          flexGrow: 1,
          maxWidth: MaxContentWidth,
          paddingHorizontal: Spacing.four,
          gap: Spacing.four,
        }}>
        <View style={{ gap: Spacing.one }}>
          <ThemedText type="subtitle">Biaya Parkir</ThemedText>
          <ThemedText themeColor="textSecondary">
            Catat penambahan dan pengurangan biaya parkir.
          </ThemedText>
        </View>

        {/* Total */}
        <ThemedView
          type="backgroundElement"
          style={{
            padding: Spacing.four,
            borderRadius: Spacing.four,
            borderCurve: 'continuous',
            gap: Spacing.one,
          }}>
          <ThemedText type="small" themeColor="textSecondary">
            Total biaya parkir
          </ThemedText>
          <ThemedText
            selectable
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontSize: 40, lineHeight: 48, fontWeight: 700, fontVariant: ['tabular-nums'] }}>
            {formatRupiah(ledger.balance)}
          </ThemedText>
        </ThemedView>

        {/* Form tambah / kurangi */}
        <ThemedView
          type="backgroundElement"
          style={{
            padding: Spacing.three,
            borderRadius: Spacing.four,
            borderCurve: 'continuous',
            gap: Spacing.three,
          }}>
          <View style={{ gap: Spacing.two }}>
            <ThemedText type="smallBold">Nominal</ThemedText>
            <View
              style={[
                inputStyle,
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: Spacing.two,
                  paddingVertical: 0,
                  borderWidth: error ? 1 : 0,
                  borderColor: theme.negative,
                },
              ]}>
              <ThemedText themeColor="textSecondary" style={{ fontSize: 20, fontWeight: 600 }}>
                Rp
              </ThemedText>
              <TextInput
                value={digits ? formatThousands(amount) : ''}
                onChangeText={handleAmountChange}
                placeholder="0"
                placeholderTextColor={theme.textSecondary}
                keyboardType="number-pad"
                inputMode="numeric"
                returnKeyType="done"
                accessibilityLabel="Nominal biaya parkir"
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
            {error ? (
              <ThemedText selectable type="small" themeColor="negative">
                {error}
              </ThemedText>
            ) : null}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
            {QUICK_AMOUNTS.map((value) => {
              const selected = amount === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => handleAmountChange(String(value))}
                  style={({ pressed }) => ({
                    backgroundColor: selected ? theme.backgroundSelected : theme.background,
                    paddingHorizontal: Spacing.three,
                    paddingVertical: Spacing.two,
                    borderRadius: 999,
                    opacity: pressed ? 0.7 : 1,
                  })}>
                  <ThemedText type="small">{formatThousands(value)}</ThemedText>
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: Spacing.two }}>
            <ThemedText type="smallBold">Catatan (opsional)</ThemedText>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Mis. parkir mall, bandara…"
              placeholderTextColor={theme.textSecondary}
              returnKeyType="done"
              maxLength={80}
              accessibilityLabel="Catatan biaya parkir"
              style={inputStyle}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: Spacing.two }}>
            <ActionButton
              label="− Kurangi"
              color={theme.negative}
              textColor={theme.background}
              disabled={!canSubmit}
              onPress={() => submit('subtract')}
            />
            <ActionButton
              label="+ Tambah"
              color={theme.positive}
              textColor={theme.background}
              disabled={!canSubmit}
              onPress={() => submit('add')}
            />
          </View>
        </ThemedView>

        {/* Last update */}
        <View style={{ gap: Spacing.two }}>
          <LastUpdateCard title="Terakhir ditambah" type="add" entry={ledger.lastAdd} />
          <LastUpdateCard title="Terakhir dikurangi" type="subtract" entry={ledger.lastSubtract} />
        </View>

        {/* Riwayat */}
        <View style={{ gap: Spacing.two }}>
          <ThemedText type="smallBold">Riwayat</ThemedText>
          {ledger.history.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              Belum ada catatan. Masukkan nominal lalu tekan Tambah.
            </ThemedText>
          ) : (
            <ThemedView
              type="backgroundElement"
              style={{ borderRadius: Spacing.three, borderCurve: 'continuous', overflow: 'hidden' }}>
              {ledger.history.slice(0, HISTORY_PREVIEW).map((entry, index) => (
                <HistoryRow key={entry.id} entry={entry} showDivider={index > 0} />
              ))}
            </ThemedView>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

function ActionButton({
  label,
  color,
  textColor,
  disabled,
  onPress,
}: {
  label: string;
  color: string;
  textColor: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
        borderRadius: Spacing.three - Spacing.one,
        borderCurve: 'continuous',
        backgroundColor: color,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}>
      <ThemedText style={{ color: textColor, fontWeight: 700 }}>{label}</ThemedText>
    </Pressable>
  );
}

function LastUpdateCard({
  title,
  type,
  entry,
}: {
  title: string;
  type: ParkingEntryType;
  entry: ParkingEntry | null;
}) {
  const theme = useTheme();
  const accent = type === 'add' ? theme.positive : theme.negative;
  const sign = type === 'add' ? '+' : '−';

  return (
    <ThemedView
      type="backgroundElement"
      style={{
        padding: Spacing.three,
        borderRadius: Spacing.three,
        borderCurve: 'continuous',
        gap: Spacing.half,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent }} />
        <ThemedText type="smallBold" style={{ flex: 1 }}>
          {title}
        </ThemedText>
        {entry ? (
          <ThemedText
            selectable
            type="smallBold"
            style={{ color: accent, fontVariant: ['tabular-nums'] }}>
            {sign}
            {formatRupiah(entry.amount)}
          </ThemedText>
        ) : null}
      </View>
      {entry ? (
        <>
          <ThemedText selectable type="small" themeColor="textSecondary">
            Last update: {formatDateTime(entry.at)}
          </ThemedText>
          {entry.note ? (
            <ThemedText selectable type="small" themeColor="textSecondary" numberOfLines={1}>
              {entry.note}
            </ThemedText>
          ) : null}
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Belum ada
        </ThemedText>
      )}
    </ThemedView>
  );
}

function HistoryRow({ entry, showDivider }: { entry: ParkingEntry; showDivider: boolean }) {
  const theme = useTheme();
  const isAdd = entry.type === 'add';

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.three,
        paddingHorizontal: Spacing.three,
        paddingVertical: Spacing.two + Spacing.one,
        borderTopWidth: showDivider ? 1 : 0,
        borderTopColor: theme.backgroundSelected,
      }}>
      <View style={{ flex: 1, gap: Spacing.half }}>
        <ThemedText type="small" numberOfLines={1}>
          {entry.note || (isAdd ? 'Penambahan' : 'Pengurangan')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12, lineHeight: 16 }}>
          {formatDateTime(entry.at)}
        </ThemedText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: Spacing.half }}>
        <ThemedText
          selectable
          type="smallBold"
          style={{ color: isAdd ? theme.positive : theme.negative, fontVariant: ['tabular-nums'] }}>
          {isAdd ? '+' : '−'}
          {formatRupiah(entry.amount)}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
          Total {formatRupiah(entry.balanceAfter)}
        </ThemedText>
      </View>
    </View>
  );
}
