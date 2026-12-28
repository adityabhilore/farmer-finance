import { View } from 'react-native';
import { todayIST } from '@hishob/shared';
import { useStore } from '../store/store';
import { useI18n } from '../i18n';
import { C } from '../theme';
import { LANGUAGE_OPTIONS } from '../../app/index';
import { Heading, T } from './kit';

const LABEL = { name: 'fullName', crop: 'myFarm' };

/** What support did to this account, newest first. Nothing is shown when they did nothing. */
export function SupportChanges() {
  const { t, date } = useI18n();
  const history = useStore((s) => s.history);
  const rows = history.filter((h) => h.entity === 'ACCOUNT').reverse();
  if (!rows.length) return null;
  const say = (key, value) => (key === 'crop' ? t(value) : key === 'language' ? LANGUAGE_OPTIONS.find((o) => o.value === value)?.label : value);
  return (
    <View style={{ gap: 10 }}>
      <Heading>{t('supportChanges')}</Heading>
      {rows.map((h) => (
        <View key={h.id} style={{ backgroundColor: C.white, padding: 14, borderLeftWidth: 5, borderLeftColor: C.soft }}>
          <T weight="semi">{t(`hACCOUNT_${h.action}`)}</T>
          {Object.keys(h.after ?? {}).map((key) => (
            <T key={key} size={16}>{t('wasNow', { what: t(LABEL[key] ?? key), before: say(key, h.before[key]), after: say(key, h.after[key]) })}</T>
          ))}
          <T size={15} color={C.soft}>{date(todayIST(new Date(h.createdAt)))}</T>
        </View>
      ))}
    </View>
  );
}
