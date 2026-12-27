import { useState } from 'react';
import { View } from 'react-native';
import { todayIST } from '@hishob/shared';
import { useI18n } from '../i18n';
import { Choices, IconButton, styles, T } from './kit';

/** The month, year or "all time" a report covers. `prefix` matches the start of a date. */
export function usePeriod(first) {
  const [thisYear, thisMonth] = todayIST().split('-').map(Number);
  const [mode, setMode] = useState(first);
  const [year, setYear] = useState(thisYear);
  const [month, setMonth] = useState(thisMonth);
  return {
    mode, year, month,
    prefix: mode === 'all' ? '' : mode === 'year' ? String(year) : `${year}-${String(month).padStart(2, '0')}`,
    atEnd: year === thisYear && (mode !== 'month' || month === thisMonth),
    atStart: year <= 2000,
    move(by) {
      if (mode === 'year') return setYear(year + by);
      const index = year * 12 + month - 1 + by;
      setYear(Math.floor(index / 12));
      setMonth((index % 12) + 1);
    },
    changeMode(next) {
      setMode(next);
      if (next === 'month' && year === thisYear && month > thisMonth) setMonth(thisMonth);
    },
  };
}

export function PeriodPicker({ period, modes, label }) {
  const { t, monthLong } = useI18n();
  const { mode, year, month, atStart, atEnd, move, changeMode } = period;
  return (
    <View style={{ gap: 14 }}>
      <Choices label={label} value={mode} onChange={changeMode} options={modes.map((m) => ({ value: m, label: t(m === 'all' ? 'allTime' : m) }))} />
      {mode !== 'all' ? (
        <View style={styles.between}>
          <IconButton name="back" label={t('previous')} onPress={() => !atStart && move(-1)} />
          <T display size={25}>{mode === 'month' ? `${monthLong(month)} ${year}` : year}</T>
          <View style={{ opacity: atEnd ? 0.3 : 1 }}><IconButton name="next" label={t('next')} onPress={() => !atEnd && move(1)} /></View>
        </View>
      ) : null}
    </View>
  );
}
