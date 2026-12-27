import { useState } from 'react';
import { Platform, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useI18n } from '../i18n';
import { Button, ErrorText } from './kit';

/** Asks for one bill photo from the camera or the gallery. */
export function PhotoPicker({ onPick, picked }) {
  const { t } = useI18n();
  const [error, setError] = useState(null);
  async function pick(source) {
    setError(null);
    const options = { mediaTypes: ['images'], quality: 0.6 };
    if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setError('photoNoAccess');
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled) onPick(result.assets[0]);
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Platform.OS !== 'web' ? <Button kind="outline" icon={picked ? 'check' : 'camera'} title={t(picked ? 'photoReady' : 'takePhoto')} onPress={() => pick('camera')} style={{ flexGrow: 1 }} /> : null}
        <Button kind="outline" icon={picked && Platform.OS === 'web' ? 'check' : 'image'} title={t(picked && Platform.OS === 'web' ? 'photoReady' : 'choosePhoto')} onPress={() => pick('gallery')} style={{ flexGrow: 1 }} />
      </View>
      <ErrorText code={error} />
    </View>
  );
}
