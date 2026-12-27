import { Linking } from 'react-native';
import { useI18n } from '../i18n';
import { Button } from './kit';

const PHONE = process.env.EXPO_PUBLIC_SUPPORT_PHONE?.replace(/[^\d+]/g, '');

/** A button that calls Hishob support. Shown only when the app was given a number. */
export function SupportCall() {
  const { t } = useI18n();
  if (!PHONE) return null;
  return <Button kind="outline" icon="phone" title={`${t('callSupport')} ${PHONE}`} onPress={() => Linking.openURL(`tel:${PHONE}`)} />;
}
