import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { saveShop, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { Button, Field, goBack, Page } from '../../src/ui/kit';

const LABELS = { name: 'shopName', ownerName: 'ownerName', mobile: 'shopMobile', address: 'address', notes: 'notes' };

/** Adds a shop, or changes one when the page is opened with ?id= */
export default function EditShop() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams();
  const shop = useStore((s) => s.shops.find((x) => x.id === id));
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(LABELS).map((k) => [k, shop?.[k] ?? ''])));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    const result = await saveShop(form, shop?.id);
    setBusy(false);
    if (result.errors) return setErrors(result.errors);
    useStore.setState({ newShopId: shop ? null : result.id });
    goBack('/shops');
  }
  return (
    <Page title={t(shop ? 'editShop' : 'newShop')} footer={<Button title={t('saveShop')} onPress={submit} busy={busy} />}>
      <View style={{ gap: 16 }}>
        {Object.entries(LABELS).map(([key, label]) => (
          <Field
            key={key}
            label={t(label)}
            value={form[key]}
            error={errors[key]}
            onChangeText={(v) => {
              setForm((f) => ({ ...f, [key]: v }));
              setErrors(({ [key]: _fixed, ...rest }) => rest);
            }}
            keyboardType={key === 'mobile' ? 'phone-pad' : 'default'}
            multiline={key === 'notes'}
          />
        ))}
      </View>
    </Page>
  );
}
