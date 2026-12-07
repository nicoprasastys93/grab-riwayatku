import { router } from 'expo-router';
import { Platform, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { dayKey, formatDateTime, formatDayLabel, formatRupiah, formatTime } from '@/lib/format';
import { useParkingLedger, type ParkingEntry, type ParkingEntryType } from '@/lib/parking-ledger';

type HistorySection = { key: string; title: string; data: ParkingEntry[] };

/** Riwayat sudah urut terbaru dulu, jadi cukup gabungkan entri berurutan yang harinya sama. */
function groupByDay(history: ParkingEntry[]): HistorySection[] {
  const now = Date.now();
  const sections: HistorySection[] = [];
  for (const entry of history) {
    const key = dayKey(entry.at);
    const last = sections[sections.length - 1];
    if (last?.key === key) {
      last.data.push(entry);
    } else {
      sections.push({ key, title: formatDayLabel(entry.at, now), data: [entry] });
    }
  }
  return sections;
}

export default function ParkingScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const ledger = useParkingLedger();
  const sections = groupByDay(ledger.history);

  // Di iOS, safe area bawah dari NativeTabs sudah mencakup tinggi tab bar (iPhone) dan
  // tab bar iPad ada di atas, jadi ruang tambahan untuk tab bar hanya diperlukan di Android.
  const tabInset = Platform.OS === 'android' ? BottomTabInset : 0;
  const footerPaddingBottom =
    Platform.OS === 'web' ? Spacing.three : safeAreaInsets.bottom + tabInset + Spacing.three;

  const listPlatformStyle = Platform.select({
    android: {
      paddingTop: safeAreaInsets.top + Spacing.three,
      paddingBottom: Spacing.three,
    },
    web: {
      paddingTop: Spacing.six + Spacing.four,
      paddingBottom: Spacing.three,
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <SectionList
        style={{ flex: 1 }}
        sections={sections}
        keyExtractor={(entry) => entry.id}
        stickySectionHeadersEnabled={false}
        contentInset={{
          top: safeAreaInsets.top,
          left: safeAreaInsets.left,
          right: safeAreaInsets.right,
          bottom: Spacing.three,
        }}
        contentContainerStyle={[
          {
            width: '100%',
            maxWidth: MaxContentWidth,
            alignSelf: 'center',
            paddingHorizontal: Spacing.four,
          },
          listPlatformStyle,
        ]}
        ListHeaderComponent={
          <View style={{ gap: Spacing.four }}>
            <View style={{ gap: Spacing.one }}>
              <ThemedText type="subtitle">Biaya Parkir</ThemedText>
              <ThemedText themeColor="textSecondary">
                Catat penambahan dan pengurangan biaya parkir.
              </ThemedText>
            </View>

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
                style={{
                  fontSize: 40,
                  lineHeight: 48,
                  fontWeight: 700,
                  fontVariant: ['tabular-nums'],
                }}>
                {formatRupiah(ledger.balance)}
              </ThemedText>
            </ThemedView>

            <View style={{ gap: Spacing.two }}>
              <LastUpdateCard title="Terakhir ditambah" type="add" entry={ledger.lastAdd} />
              <LastUpdateCard
                title="Terakhir dikurangi"
                type="subtract"
                entry={ledger.lastSubtract}
              />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two }}>
              <ThemedText type="smallBold" style={{ fontSize: 18, lineHeight: 24 }}>
                Riwayat
              </ThemedText>
              {ledger.history.length > 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {ledger.history.length} catatan
                </ThemedText>
              ) : null}
            </View>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <ThemedText
            type="smallBold"
            themeColor="textSecondary"
            style={{ paddingTop: Spacing.three, paddingBottom: Spacing.two }}>
            {section.title}
          </ThemedText>
        )}
        renderItem={({ item, index, section }) => (
          <HistoryRow
            entry={item}
            isFirst={index === 0}
            isLast={index === section.data.length - 1}
          />
        )}
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary" style={{ paddingTop: Spacing.two }}>
            Belum ada catatan. Tekan Add Parking untuk mulai mencatat.
          </ThemedText>
        }
      />

      {/* Container statis: selalu menempel di bawah layar */}
      <View
        style={{
          backgroundColor: theme.background,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.backgroundSelected,
          paddingTop: Spacing.three,
          paddingHorizontal: Spacing.four,
          paddingBottom: footerPaddingBottom,
        }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/add-parking')}
          style={({ pressed }) => ({
            width: '100%',
            maxWidth: MaxContentWidth - Spacing.four * 2,
            alignSelf: 'center',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 52,
            borderRadius: Spacing.three - Spacing.one,
            borderCurve: 'continuous',
            backgroundColor: theme.positive,
            opacity: pressed ? 0.75 : 1,
          })}>
          <ThemedText style={{ color: theme.background, fontWeight: 700 }}>+ Add Parking</ThemedText>
        </Pressable>
      </View>
    </View>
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

function HistoryRow({
  entry,
  isFirst,
  isLast,
}: {
  entry: ParkingEntry;
  isFirst: boolean;
  isLast: boolean;
}) {
  const theme = useTheme();
  const isAdd = entry.type === 'add';
  const radius = Spacing.three;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.three,
        paddingHorizontal: Spacing.three,
        paddingVertical: Spacing.two + Spacing.one,
        backgroundColor: theme.backgroundElement,
        borderCurve: 'continuous',
        borderTopLeftRadius: isFirst ? radius : 0,
        borderTopRightRadius: isFirst ? radius : 0,
        borderBottomLeftRadius: isLast ? radius : 0,
        borderBottomRightRadius: isLast ? radius : 0,
        borderTopWidth: isFirst ? 0 : StyleSheet.hairlineWidth,
        borderTopColor: theme.backgroundSelected,
      }}>
      <View style={{ flex: 1, gap: Spacing.half }}>
        <ThemedText type="small" numberOfLines={1} selectable>
          {entry.note || (isAdd ? 'Penambahan' : 'Pengurangan')}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
          {formatTime(entry.at)}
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
