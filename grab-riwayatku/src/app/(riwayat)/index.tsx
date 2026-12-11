import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState, type ComponentProps } from 'react';
import { AppState, Platform, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateStrip } from '@/components/date-strip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  dayKey,
  formatDayLabel,
  formatRupiah,
  formatSignedRupiah,
  formatTime,
} from '@/lib/format';
import {
  dailyRunningTotals,
  parkingTotalBetween,
  useParkingLedger,
  type ParkingEntry,
} from '@/lib/parking-ledger';
import { addDays, periodOf, startOfDay, type Period, type PeriodMode } from '@/lib/period';
import { useTipsLedger, type TipEntry } from '@/lib/tips-ledger';

/** Strip tanggal selalu bisa digeser minimal sejauh ini ke belakang, walau belum ada catatan lama. */
const MIN_STRIP_DAYS = 30;

type HistoryItem =
  | { kind: 'parking'; key: string; at: number; entry: ParkingEntry }
  | { kind: 'tip'; key: string; at: number; entry: TipEntry };

type HistorySection = { key: string; title: string; data: HistoryItem[] };

type HistoryTab = 'all' | HistoryItem['kind'];

const HISTORY_TABS: { tab: HistoryTab; label: string; subject: string; addLabel: string }[] = [
  { tab: 'all', label: 'Semua', subject: 'catatan', addLabel: 'Add Parking atau Add Tips' },
  { tab: 'parking', label: 'Parkir', subject: 'catatan parkir', addLabel: 'Add Parking' },
  { tab: 'tip', label: 'Tips', subject: 'catatan tips', addLabel: 'Add Tips' },
];

/** Entri parkir dan/atau tips (masing-masing urut terbaru dulu) sebagai satu daftar urut waktu. */
function toHistoryItems(tab: HistoryTab, parking: ParkingEntry[], tips: TipEntry[]): HistoryItem[] {
  const parkingItems: HistoryItem[] =
    tab === 'tip'
      ? []
      : parking.map((entry) => ({ kind: 'parking', key: `p-${entry.id}`, at: entry.at, entry }));
  const tipItems: HistoryItem[] =
    tab === 'parking'
      ? []
      : tips.map((entry) => ({ kind: 'tip', key: `t-${entry.id}`, at: entry.at, entry }));

  // Gabungkan dua daftar yang sudah urut.
  const items: HistoryItem[] = [];
  let p = 0;
  let t = 0;
  while (p < parkingItems.length || t < tipItems.length) {
    if (t >= tipItems.length || (p < parkingItems.length && parkingItems[p].at >= tipItems[t].at)) {
      items.push(parkingItems[p++]);
    } else {
      items.push(tipItems[t++]);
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

export default function RiwayatScreen() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const ledger = useParkingLedger();
  const tips = useTipsLedger();

  const [today, setToday] = useState(() => startOfDay(Date.now()));
  const [mode, setMode] = useState<PeriodMode>('day');
  // Hari acuan yang dipilih; null berarti ikut hari ini (juga setelah lewat tengah malam).
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [historyTab, setHistoryTab] = useState<HistoryTab>('all');

  // Perbarui "hari ini" saat app dibuka lagi, mis. keesokan harinya.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(startOfDay(Date.now()));
    });
    return () => subscription.remove();
  }, []);

  // Juga saat app tetap terbuka melewati tengah malam: cek tiap menit apakah harinya berganti.
  useEffect(() => {
    const timer = setInterval(() => {
      const now = startOfDay(Date.now());
      setToday((current) => (current === now ? current : now));
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  const period = periodOf(mode, selectedDay ?? today);
  const isCurrentPeriod = period.end > today;
  // Catatan baru selalu tercatat sekarang, jadi hanya boleh ditambah saat yang dipilih hari ini.
  const canAdd = mode === 'day' && isCurrentPeriod;

  function selectPeriod(next: Period) {
    // Di mode mingguan, minggu lampau diwakili hari terakhirnya agar Harian membuka hari itu.
    setSelectedDay(next.end > today ? null : addDays(next.end, -1));
  }

  function openAddSheet(kind: HistoryItem['kind']) {
    if (!canAdd) return;
    // Bila tab yang terbuka khusus jenis lain, pindah ke tab jenis catatan ini
    // supaya entri barunya terlihat.
    setHistoryTab((current) => (current === 'all' ? 'all' : kind));
    router.push(kind === 'parking' ? '/add-parking' : '/add-tips');
  }

  const stripFrom = Math.min(
    addDays(today, -(MIN_STRIP_DAYS - 1)),
    ledger.history[ledger.history.length - 1]?.at ?? Infinity,
    tips.history[tips.history.length - 1]?.at ?? Infinity,
  );

  const inPeriod = (at: number) => at >= period.start && at < period.end;
  const parkingInPeriod = ledger.history.filter((e) => inPeriod(e.at));
  const tipsInPeriod = tips.history.filter((e) => inPeriod(e.at));

  // Total parkir dihitung per periode yang dipilih (seperti tips), bukan saldo sejak awal.
  const parkingTotal = parkingTotalBetween(ledger.history, period.start, period.end);
  const runningTotals = dailyRunningTotals(ledger.history);
  const parkingTotalAfter = new Map(ledger.history.map((e, i) => [e.id, runningTotals[i]]));
  const tipsTotal = tipsInPeriod.reduce((sum, e) => sum + e.amount, 0);

  const sections = groupByDay(toHistoryItems(historyTab, parkingInPeriod, tipsInPeriod));
  const activeTab = HISTORY_TABS.find((t) => t.tab === historyTab) ?? HISTORY_TABS[0];
  const hasAnyEntryOfTab =
    (historyTab !== 'tip' && ledger.history.length > 0) ||
    (historyTab !== 'parking' && tips.history.length > 0);

  const footerPaddingBottom =
    Platform.OS === 'web' ? Spacing.three : safeAreaInsets.bottom + Spacing.three;

  const listPlatformStyle = Platform.select({
    android: {
      paddingTop: safeAreaInsets.top + Spacing.three,
      paddingBottom: Spacing.three,
    },
    web: {
      paddingTop: Spacing.four,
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
              accessory={
                <IconButton
                  icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
                  color={theme.textSecondary}
                  accessibilityLabel="Ganti PIN"
                  onPress={() => router.push('/change-pin')}
                />
              }
            />

            <View style={{ flexDirection: 'row', gap: Spacing.two }}>
              <TotalTile
                label="Total biaya parkir"
                amount={parkingTotal}
                color={parkingTotal < 0 ? theme.negative : theme.text}
              />
              <TotalTile
                label="Total tips"
                amount={tipsTotal}
                color={tipsTotal < 0 ? theme.negative : theme.tip}
              />
            </View>

            <HistoryTabs
              value={historyTab}
              onChange={setHistoryTab}
              counts={{
                all: parkingInPeriod.length + tipsInPeriod.length,
                parking: parkingInPeriod.length,
                tip: tipsInPeriod.length,
              }}
            />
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
            parkingTotalAfter={item.kind === 'parking' ? parkingTotalAfter.get(item.entry.id) : undefined}
            isFirst={index === 0}
            isLast={index === section.data.length - 1}
            onEdit={() =>
              router.push({
                pathname: item.kind === 'parking' ? '/add-parking' : '/add-tips',
                params: { id: item.entry.id },
              })
            }
            onDelete={() =>
              router.push({
                pathname: '/delete-entry',
                params: { kind: item.kind, id: item.entry.id },
              })
            }
          />
        )}
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary" style={{ paddingTop: Spacing.two }}>
            {hasAnyEntryOfTab
              ? `Tidak ada ${activeTab.subject} di ${mode === 'day' ? 'tanggal' : 'minggu'} ini.`
              : `Belum ada ${activeTab.subject}. Tekan ${activeTab.addLabel} untuk mulai mencatat.`}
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
          gap: Spacing.two,
        }}>
        {canAdd ? null : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: Spacing.two,
            }}>
            <ThemedText type="small" themeColor="textSecondary">
              Catatan hanya bisa ditambah di hari ini.
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              hitSlop={Spacing.two}
              onPress={() => {
                setMode('day');
                setSelectedDay(null);
              }}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <ThemedText type="smallBold" style={{ color: theme.positive }}>
                Ke hari ini
              </ThemedText>
            </Pressable>
          </View>
        )}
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
            disabled={!canAdd}
            onPress={() => openAddSheet('parking')}
          />
          <FooterButton
            label="+ Add Tips"
            color={theme.tip}
            disabled={!canAdd}
            onPress={() => openAddSheet('tip')}
          />
        </View>
      </View>
    </View>
  );
}

function FooterButton({
  label,
  color,
  disabled,
  onPress,
}: {
  label: string;
  color: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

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
        minHeight: 52,
        paddingHorizontal: Spacing.two,
        borderRadius: Spacing.three - Spacing.one,
        borderCurve: 'continuous',
        backgroundColor: color,
        opacity: disabled ? 0.35 : pressed ? 0.75 : 1,
      })}>
      <ThemedText numberOfLines={1} style={{ color: theme.background, fontWeight: 700 }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function HistoryTabs({
  value,
  onChange,
  counts,
}: {
  value: HistoryTab;
  onChange: (tab: HistoryTab) => void;
  counts: Record<HistoryTab, number>;
}) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: theme.backgroundElement,
        borderRadius: Spacing.three - Spacing.one,
        borderCurve: 'continuous',
        padding: Spacing.half,
      }}>
      {HISTORY_TABS.map((option) => {
        const selected = option.tab === value;
        const accent = { all: theme.text, parking: theme.positive, tip: theme.tip }[option.tab];
        const count = counts[option.tab];
        return (
          <Pressable
            key={option.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.label}, ${count} entri`}
            onPress={() => onChange(option.tab)}
            style={({ pressed }) => ({
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: Spacing.one + Spacing.half,
              paddingVertical: Spacing.two,
              borderRadius: Spacing.two + Spacing.one,
              borderCurve: 'continuous',
              backgroundColor: selected ? theme.background : 'transparent',
              boxShadow: selected ? '0 1px 2px rgba(0, 0, 0, 0.08)' : undefined,
              opacity: pressed ? 0.7 : 1,
            })}>
            <ThemedText type="smallBold" style={{ color: selected ? accent : theme.textSecondary }}>
              {option.label}
            </ThemedText>
            {count > 0 ? (
              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={{ fontVariant: ['tabular-nums'] }}>
                {count}
              </ThemedText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function TotalTile({ label, amount, color }: { label: string; amount: number; color: string }) {
  return (
    <ThemedView
      type="backgroundElement"
      style={{
        flex: 1,
        padding: Spacing.three,
        borderRadius: Spacing.three,
        borderCurve: 'continuous',
        gap: Spacing.one,
      }}>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {label}
      </ThemedText>
      <ThemedText
        selectable
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ color, fontSize: 28, lineHeight: 34, fontWeight: 700, fontVariant: ['tabular-nums'] }}>
        {formatRupiah(amount)}
      </ThemedText>
    </ThemedView>
  );
}

function HistoryRow({
  item,
  parkingTotalAfter,
  isFirst,
  isLast,
  onEdit,
  onDelete,
}: {
  item: HistoryItem;
  /** Total biaya parkir hari itu setelah transaksi ini. */
  parkingTotalAfter?: number;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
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
    detail = `Total ${formatRupiah(parkingTotalAfter ?? item.entry.balanceAfter)}`;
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
      <View style={{ flexDirection: 'row', marginRight: -Spacing.one }}>
        <IconButton
          icon={{ ios: 'pencil', android: 'edit', web: 'edit' }}
          color={theme.textSecondary}
          accessibilityLabel={`Edit ${title}`}
          onPress={onEdit}
        />
        <IconButton
          icon={{ ios: 'trash', android: 'delete', web: 'delete' }}
          color={theme.negative}
          accessibilityLabel={`Hapus ${title}`}
          onPress={onDelete}
        />
      </View>
    </View>
  );
}

function IconButton({
  icon,
  color,
  accessibilityLabel,
  onPress,
}: {
  icon: ComponentProps<typeof SymbolView>['name'];
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={Spacing.one}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 18,
        opacity: pressed ? 0.5 : 1,
      })}>
      <SymbolView name={icon} tintColor={color} size={18} />
    </Pressable>
  );
}
