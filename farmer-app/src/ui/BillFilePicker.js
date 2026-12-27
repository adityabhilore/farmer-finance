import { useState } from 'react';
import { Platform, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { MAX_BILL_FILE_BYTES } from '@hishob/shared';
import { useI18n } from '../i18n';
import { isPdf } from '../store/store';
import { C } from '../theme';
import { Icon } from './icons';
import { Button, ErrorText, T } from './kit';

const PHOTO = { mediaTypes: ['images'], quality: 0.6 };
const choose = {
  camera: () => ImagePicker.launchCameraAsync(PHOTO),
  gallery: () => ImagePicker.launchImageLibraryAsync(PHOTO),
  pdf: () => DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true }),
};

/** Asks for one bill photo or PDF. `picked` is the file chosen so far, which can be taken off again. */
export function BillFilePicker({ onPick, picked }) {
  const { t } = useI18n();
  const [error, setError] = useState(null);
  async function pick(source) {
    setError(null);
    if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setError('photoNoAccess');
    const result = await choose[source]();
    if (result.canceled) return;
    const [file] = result.assets;
    if (source === 'pdf' && !isPdf(file)) return setError('BAD_PHOTO');
    // Checked here too, because without internet the server would refuse it only much later.
    if ((file.size ?? file.fileSize ?? 0) > MAX_BILL_FILE_BYTES) return setError('fileTooBig');
    onPick(file);
  }
  if (picked) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderLeftWidth: 5, borderLeftColor: C.paid, paddingLeft: 14 }}>
        <Icon name="check" color={C.paid} weight={2.6} />
        <View style={{ flex: 1, paddingVertical: 10 }}>
          <T weight="semi">{t(isPdf(picked) ? 'pdfReady' : 'photoReady')}</T>
          {isPdf(picked) && picked.name ? <T size={15} color={C.soft} numberOfLines={1} ellipsizeMode="middle">{picked.name}</T> : null}
        </View>
        <Button kind="quiet" title={t('removeProduct')} onPress={() => onPick(null)} />
      </View>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Platform.OS !== 'web' ? <Button kind="outline" icon="camera" title={t('takePhoto')} onPress={() => pick('camera')} style={{ flexGrow: 1 }} /> : null}
        <Button kind="outline" icon="image" title={t('choosePhoto')} onPress={() => pick('gallery')} style={{ flexGrow: 1 }} />
        <Button kind="outline" icon="file" title={t('choosePdf')} onPress={() => pick('pdf')} style={{ flexGrow: 1 }} />
      </View>
      <ErrorText code={error} />
    </View>
  );
}
