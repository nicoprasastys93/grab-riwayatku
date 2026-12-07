import { router } from 'expo-router';
import { Platform, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  dayKey,
  formatDateTime,
  formatDayLabel,
  formatRupiah,
  formatSignedRupiah,
  formatTime,
} from '@/lib/format';
import { useParkingLedger, type ParkingEntry, type ParkingEntryType } from '@/lib/parking-ledger';
import { useTipsLedger, type TipEntry, type TipsLedger } from '@/lib/tips-ledger';

type HistoryItem =
  | { kind: 'parking'; key: string; at: number; entry: ParkingEntry }
  | { kind: 'tip'; key: string; at: number; entry: TipEntry };

type HistorySection = { key: string; title: string; data: HistoryItem[] };

/** Gabungkan riwayat parkir dan tips (keduanya urut terbaru dulu) menjadi satu daftar urut waktu. */
function mergeHistory(parking: ParkingEntry[], tips: TipEntry[]): HistoryItem[] {
  const items: HistoryItem[] = [];
  let p = 0;
  let t = 0;
  while (p < parking.length || t < tips.length) {
    const nextParking = parking[p];
    const nextTip = tips[t];
    if (nextParking && (!nextTip || nextParking.at >= nextTip.at)) {
      items.push({ kind: 'parking', key: `p-${nextParking.id}`, at: nextParking.at, entry: nextParking });
      p++;
    } else {
      items.push({ kind: 'tip', key: `t-${nextTip.id}`, at: nextTip.at, entry: nextTip });
      t++;
    }
  }
  return items;
}

/** Riwayat sudah urut terbaru dulu, jadi cukup gabungkan entri berurutan yang harinya sama. */
function groupByDay(history: HistoryItem[]): HistorySection[] {
  const now = Date.now();
  const sections: HistorySection[] = [];
  for (const item of history) {
    const key = dayKey(item.at);
    const last = sections[sections.length - 1];
    if (last?.key === key) {
      last.data.push(item);
    } else {
      sections.push({ key, title: formatDayLabel(item.at, now), data: [item] });
    }
  }
  return sections;
}

export default function ParkingScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const ledger = useParkingLedger();
  const tips = useTipsLedger();
  const history = mergeHistory(ledger.history, tips.history);
  const sections = groupByDay(history);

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
        keyExtractor={(item) => item.key}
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
                Catat biaya parkir dan tips dari penumpang.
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
              <TipsCard tips={tips} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two }}>
              <ThemedText type="smallBold" style={{ fontSize: 18, lineHeight: 24 }}>
                Riwayat
              </ThemedText>
              {history.length > 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {history.length} catatan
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
            item={item}
            isFirst={index === 0}
            isLast={index === section.data.length - 1}
          />
        )}
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary" style={{ paddingTop: Spacing.two }}>
            Belum ada catatan. Tekan Add Parking atau Add Tips untuk mulai mencatat.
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
        <View
          style={{
            flexDirection: 'row',
            gap: Spacing.two,
            width: '100%',
            maxWidth: MaxContentWidth - Spacing.four * 2,
            alignSelf: 'center',
          }}>
          <FooterButton
            label="+ Add Parking"
            color={theme.positive}
            onPress={() => router.push('/add-parking')}
          />
          <FooterButton
            label="+ Add Tips"
            color={theme.tip}
            onPress={() => router.push('/add-tips')}
          />
        </View>
      </View>
    </View>
  );
}

function FooterButton({
  label,
  color,
  onPress,
}: {
  label: string;
  color: string;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 52,
        paddingHorizontal: Spacing.two,
        borderRadius: Spacing.three - Spacing.one,
        borderCurve: 'continuous',
        backgroundColor: color,
        opacity: pressed ? 0.75 : 1,
      })}>
      <ThemedText numberOfLines={1} style={{ color: theme.background, fontWeight: 700 }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function TipsCard({ tips }: { tips: TipsLedger }) {
  const theme = useTheme();
  const last = tips.lastTip;
  const totalColor = tips.total < 0 ? theme.negative : theme.tip;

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
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.tip }} />
        <ThemedText type="smallBold" style={{ flex: 1 }}>
          Total tips
        </ThemedText>
        <ThemedText
          selectable
          type="smallBold"
          style={{ color: totalColor, fontVariant: ['tabular-nums'] }}>
          {formatRupiah(tips.total)}
        </ThemedText>
      </View>
      {last ? (
        <ThemedText selectable type="small" themeColor="textSecondary">
          Terakhir {formatSignedRupiah(last.amount)} · {formatDateTime(last.at)}
        </ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Belum ada
        </ThemedText>
      )}
    </ThemedView>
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
  item,
  isFirst,
  isLast,
}: {
  item: HistoryItem;
  isFirst: boolean;
  isLast: boolean;
}) {
  const theme = useTheme();
  const radius = Spacing.three;

  let title: string;
  let amountText: string;
  let amountColor: string;
  let detail: string;
  if (item.kind === 'tip') {
    title = 'Tips';
    amountText = formatSignedRupiah(item.entry.amount);
    amountColor = item.entry.amount < 0 ? theme.negative : theme.tip;
    detail = `${formatRupiah(item.entry.given)} − ${formatRupiah(item.entry.price)}`;
  } else {
    const isAdd = item.entry.type === 'add';
    title = item.entry.note || (isAdd ? 'Penambahan' : 'Pengurangan');
    amountText = `${isAdd ? '+' : '−'}${formatRupiah(item.entry.amount)}`;
    amountColor = isAdd ? theme.positive : theme.negative;
    detail = `Total ${formatRupiah(item.entry.balanceAfter)}`;
  }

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
          {title}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
          {formatTime(item.at)}
        </ThemedText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: Spacing.half }}>
        <ThemedText
          selectable
          type="smallBold"
          style={{ color: amountColor, fontVariant: ['tabular-nums'] }}>
          {amountText}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
          {detail}
        </ThemedText>
      </View>
    </View>
  );
}
