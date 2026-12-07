import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateStrip } from '@/components/date-strip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  dayKey,
  formatDate,
  formatDateTime,
  formatDayLabel,
  formatRupiah,
  formatSignedRupiah,
  formatTime,
} from '@/lib/format';
import { useParkingLedger, type ParkingEntry, type ParkingEntryType } from '@/lib/parking-ledger';
import { addDays, periodOf, startOfDay, type Period, type PeriodMode } from '@/lib/period';
import { useTipsLedger, type TipEntry } from '@/lib/tips-ledger';

/** Strip tanggal selalu bisa digeser minimal sejauh ini ke belakang, walau belum ada catatan lama. */
const MIN_STRIP_DAYS = 30;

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

/** Total biaya parkir tepat sebelum `time`: saldo setelah transaksi terakhir sebelum waktu itu. */
function parkingBalanceBefore(history: ParkingEntry[], time: number) {
  const entry = history.find((e) => e.at < time);
  if (entry) return entry.balanceAfter;
  // Tidak ada transaksi tersimpan sebelum `time`: pakai saldo sebelum transaksi tertua.
  const oldest = history[history.length - 1];
  if (!oldest) return 0;
  return oldest.type === 'add'
    ? oldest.balanceAfter - oldest.amount
    : oldest.balanceAfter + oldest.amount;
}

export default function RiwayatScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const ledger = useParkingLedger();
  const tips = useTipsLedger();

  const [today, setToday] = useState(() => startOfDay(Date.now()));
  const [mode, setMode] = useState<PeriodMode>('day');
  // Hari acuan yang dipilih; null berarti ikut hari ini (juga setelah lewat tengah malam).
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  // Perbarui "hari ini" saat app dibuka lagi, mis. keesokan harinya.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(startOfDay(Date.now()));
    });
    return () => subscription.remove();
  }, []);

  const period = periodOf(mode, selectedDay ?? today);
  const isCurrentPeriod = period.end > today;

  function selectPeriod(next: Period) {
    // Di mode mingguan, minggu lampau diwakili hari terakhirnya agar Harian membuka hari itu.
    setSelectedDay(next.end > today ? null : addDays(next.end, -1));
  }

  function openAddSheet(href: '/add-parking' | '/add-tips') {
    // Catatan baru selalu tercatat hari ini, jadi tampilkan periode yang memuat hari ini.
    setSelectedDay(null);
    router.push(href);
  }

  const stripFrom = Math.min(
    addDays(today, -(MIN_STRIP_DAYS - 1)),
    ledger.history[ledger.history.length - 1]?.at ?? Infinity,
    tips.history[tips.history.length - 1]?.at ?? Infinity,
  );

  const inPeriod = (at: number) => at >= period.start && at < period.end;
  const parkingInPeriod = ledger.history.filter((e) => inPeriod(e.at));
  const tipsInPeriod = tips.history.filter((e) => inPeriod(e.at));

  const parkingBalance = parkingBalanceBefore(ledger.history, period.end);
  const lastAdd = parkingInPeriod.find((e) => e.type === 'add') ?? null;
  const lastSubtract = parkingInPeriod.find((e) => e.type === 'subtract') ?? null;
  const tipsTotal = tipsInPeriod.reduce((sum, e) => sum + e.amount, 0);
  const lastTip = tipsInPeriod[0] ?? null;

  const history = mergeHistory(parkingInPeriod, tipsInPeriod);
  const sections = groupByDay(history);
  const hasAnyEntry = ledger.history.length > 0 || tips.history.length > 0;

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
        // Tanpa ini iOS mulai di offset 0, sehingga baris paling atas tertutup status bar.
        contentOffset={Platform.OS === 'ios' ? { x: 0, y: -safeAreaInsets.top } : undefined}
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
            <DateStrip
              mode={mode}
              onModeChange={setMode}
              selected={period}
              onSelect={selectPeriod}
              from={stripFrom}
              today={today}
            />

            <ThemedView
              type="backgroundElement"
              style={{
                padding: Spacing.four,
                borderRadius: Spacing.four,
                borderCurve: 'continuous',
                gap: Spacing.one,
              }}>
              <ThemedText type="small" themeColor="textSecondary">
                {isCurrentPeriod
                  ? 'Total biaya parkir'
                  : `Total biaya parkir s.d. ${formatDate(addDays(period.end, -1))}`}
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
                {formatRupiah(parkingBalance)}
              </ThemedText>
            </ThemedView>

            <View style={{ gap: Spacing.two }}>
              <LastUpdateCard title="Terakhir ditambah" type="add" entry={lastAdd} />
              <LastUpdateCard title="Terakhir dikurangi" type="subtract" entry={lastSubtract} />
              <TipsCard total={tipsTotal} last={lastTip} />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two }}>
              <ThemedText type="smallBold" style={{ fontSize: 18, lineHeight: 24 }}>
                Catatan
              </ThemedText>
              {history.length > 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {history.length} entri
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
            {!hasAnyEntry
              ? 'Belum ada catatan. Tekan Add Parking atau Add Tips untuk mulai mencatat.'
              : mode === 'day'
                ? 'Tidak ada catatan di tanggal ini.'
                : 'Tidak ada catatan di minggu ini.'}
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
            onPress={() => openAddSheet('/add-parking')}
          />
          <FooterButton
            label="+ Add Tips"
            color={theme.tip}
            onPress={() => openAddSheet('/add-tips')}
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

function TipsCard({ total, last }: { total: number; last: TipEntry | null }) {
  const theme = useTheme();
  const totalColor = total < 0 ? theme.negative : theme.tip;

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
          {formatRupiah(total)}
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
