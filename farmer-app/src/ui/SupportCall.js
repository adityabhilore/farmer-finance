import { Linking } from 'react-native';
import { useStore } from '../store/store';
import { useI18n } from '../i18n';
import { Button } from './kit';

/** A button that calls Hishob support. Shown only when an admin has filled in a number. */
export function SupportCall() {
  const { t } = useI18n();
  const phone = useStore((s) => s.info?.supportPhone);
  if (!phone) return null;
  return <Button kind="outline" icon="phone" title={`${t('callSupport')} ${phone}`} onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`)} />;
}
