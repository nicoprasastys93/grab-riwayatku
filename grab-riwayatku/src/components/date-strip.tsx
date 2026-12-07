import { useCallback, useState, type ReactNode } from 'react';
import { FlatList, Pressable, View, type ListViewToken } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateLong, formatDayShort, formatMonthLabel, formatMonthShort } from '@/lib/format';
import { addDays, listPeriods, type Period, type PeriodMode } from '@/lib/period';

const MODES: { mode: PeriodMode; label: string }[] = [
  { mode: 'day', label: 'Harian' },
  { mode: 'week', label: 'Mingguan' },
];

const ITEM_HEIGHT = 68;
const MARK_SIZE = 40;
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 60 };

/** Hari yang menentukan nama bulan sebuah periode: hari itu sendiri, atau Kamis untuk satu minggu. */
function monthAnchor(period: Period) {
  const isWeek = period.end - period.start > 36 * 60 * 60 * 1000;
  return isWeek ? addDays(period.start, 3) : period.start;
}

type DateStripProps = {
  mode: PeriodMode;
  onModeChange: (mode: PeriodMode) => void;
  selected: Period;
  onSelect: (period: Period) => void;
  /** Waktu paling lama yang bisa dipilih. */
  from: number;
  /** Tengah malam hari ini; strip berakhir di periode yang memuat hari ini. */
  today: number;
  /** Tombol kecil di ujung kanan baris atas, setelah nama bulan. */
  accessory?: ReactNode;
};

/** Pilihan Harian/Mingguan, nama bulan, dan deretan tanggal yang bisa digeser dan ditekan. */
export function DateStrip({
  mode,
  onModeChange,
  selected,
  onSelect,
  from,
  today,
  accessory,
}: DateStripProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [monthDate, setMonthDate] = useState(selected.start);

  const periods = listPeriods(mode, from, today);
  const visibleCount =
    mode === 'day' ? Math.max(7, Math.floor(width / 64)) : Math.max(4, Math.floor(width / 96));
  const itemWidth = width / visibleCount;

  // Taruh periode terpilih di tengah; periode terbaru menempel di kanan.
  const selectedIndex = periods.findIndex((p) => p.start === selected.start);
  const initialIndex = Math.min(
    Math.max(0, selectedIndex - Math.floor(visibleCount / 2)),
    Math.max(0, periods.length - visibleCount),
  );

  // FlatList tidak menerima onViewableItemsChanged yang berganti, jadi callback ini harus stabil.
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      const middle = viewableItems[Math.floor(viewableItems.length / 2)];
      if (middle?.item) setMonthDate(monthAnchor(middle.item as Period));
    },
    [],
  );

  return (
    <View style={{ gap: Spacing.three }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: Spacing.one }}>
          {MODES.map((option) => {
            const active = option.mode === mode;
            return (
              <Pressable
                key={option.mode}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => onModeChange(option.mode)}
                style={({ pressed }) => ({
                  paddingHorizontal: Spacing.two + Spacing.one,
                  paddingVertical: Spacing.two,
                  borderRadius: 999,
                  backgroundColor: active ? theme.backgroundElement : 'transparent',
                  opacity: pressed ? 0.7 : 1,
                })}>
                <ThemedText
                  type="small"
                  style={{
                    color: active ? theme.positive : theme.textSecondary,
                    fontWeight: 600,
                    letterSpacing: 0.3,
                    textTransform: 'uppercase',
                  }}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <ThemedText
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ flex: 1, textAlign: 'right', fontSize: 18, lineHeight: 24, fontWeight: 700 }}>
          {formatMonthLabel(monthDate, today)}
        </ThemedText>
        {/* Margin negatif agar ikon sejajar dengan tepi konten, bukan tepi area sentuhnya. */}
        {accessory ? <View style={{ marginRight: -Spacing.two }}>{accessory}</View> : null}
      </View>

      <View
        style={{ height: ITEM_HEIGHT }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <FlatList
            key={`${mode}:${width}`}
            horizontal
            data={periods}
            extraData={selected.start}
            keyExtractor={(period) => String(period.start)}
            showsHorizontalScrollIndicator={false}
            getItemLayout={(_, index) => ({ length: itemWidth, offset: itemWidth * index, index })}
            initialScrollIndex={initialIndex}
            viewabilityConfig={VIEWABILITY_CONFIG}
            onViewableItemsChanged={onViewableItemsChanged}
            renderItem={({ item }) => (
              <PeriodButton
                period={item}
                mode={mode}
                width={itemWidth}
                selected={item.start === selected.start}
                current={item.end > today}
                onPress={() => onSelect(item)}
              />
            )}
          />
        ) : null}
      </View>
    </View>
  );
}

function PeriodButton({
  period,
  mode,
  width,
  selected,
  current,
  onPress,
}: {
  period: Period;
  mode: PeriodMode;
  width: number;
  selected: boolean;
  /** Periode yang memuat hari ini. */
  current: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const lastDay = addDays(period.end, -1);
  const first = new Date(period.start);
  const last = new Date(lastDay);

  let caption: string;
  let mark: string;
  let accessibilityLabel: string;
  if (mode === 'day') {
    caption = formatDayShort(period.start);
    mark = String(first.getDate());
    accessibilityLabel = formatDateLong(period.start);
  } else {
    caption =
      first.getMonth() === last.getMonth()
        ? formatMonthShort(period.start)
        : `${formatMonthShort(period.start)}–${formatMonthShort(lastDay)}`;
    mark = `${first.getDate()}–${last.getDate()}`;
    accessibilityLabel = `${formatDateLong(period.start)} sampai ${formatDateLong(lastDay)}`;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        width,
        height: ITEM_HEIGHT,
        alignItems: 'center',
        justifyContent: 'space-between',
        opacity: pressed ? 0.6 : 1,
      })}>
      <ThemedText type="small" numberOfLines={1} style={{ color: selected ? theme.positive : theme.text }}>
        {caption}
      </ThemedText>
      <View
        style={{
          minWidth: MARK_SIZE,
          height: MARK_SIZE,
          borderRadius: MARK_SIZE / 2,
          borderCurve: 'continuous',
          paddingHorizontal: mode === 'week' ? Spacing.two + Spacing.one : 0,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? theme.positive : 'transparent',
        }}>
        <ThemedText
          numberOfLines={1}
          style={{
            fontSize: 18,
            lineHeight: 24,
            fontWeight: selected ? 700 : 500,
            fontVariant: ['tabular-nums'],
            color: selected ? theme.background : current ? theme.positive : theme.text,
          }}>
          {mark}
        </ThemedText>
      </View>
    </Pressable>
  );
}
