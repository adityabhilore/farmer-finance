import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { CROPS } from '@hishob/shared';
import { saveFarm, useStore } from '../../src/store/store';
import { useI18n } from '../../src/i18n';
import { CropPicker, useCropName } from '../../src/ui/CropPicker';
import { Button, CropPreview, Field, goBack, Page } from '../../src/ui/kit';

/** Adds a farm, or changes one when the page is opened with ?id= */
export default function EditFarm() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams();
  const farm = useStore((s) => s.farms.find((f) => f.id === id));
  const cropName = useCropName();
  const lists = useStore((s) => s.lists);
  // A hidden crop is still offered to the farm that uses it.
  const added = lists.filter((i) => i.kind === 'CROP' && (!i.hiddenAt || i.id === farm?.crop)).map((i) => i.id);
  const [crop, setCrop] = useState(farm?.crop ?? null);
  const [name, setName] = useState(farm?.name ?? '');
  const [acres, setAcres] = useState(farm?.areaAcres ? String(farm.areaAcres) : '');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const fix = (key) => setErrors(({ [key]: _fixed, ...rest }) => rest);

  function chooseCrop(next) {
    // Suggest the crop as the name, unless the farmer typed their own.
    if (!name.trim() || (crop && name === cropName(crop))) {
      setName(next === 'other' ? '' : cropName(next));
      fix('name');
    }
    setCrop(next);
    fix('crop');
  }
  async function submit() {
    setBusy(true);
    const result = await saveFarm({ name, crop, areaAcres: acres.trim() ? Number(acres) || 0 : null }, farm?.id);
    setBusy(false);
    if (result.errors) return setErrors(result.errors);
    useStore.setState({ newFarmId: farm ? null : result.id });
    goBack('/farm');
  }
  return (
    <CropPreview value={crop}>
      <Page title={t(farm ? 'editFarm' : 'addFarm')} footer={<Button title={t('saveFarm')} onPress={submit} busy={busy} />}>
        <CropPicker crops={[...CROPS, ...added, 'other']} title={t('whichCrop')} value={crop} onChange={chooseCrop} error={errors.crop} />
        <Field label={t('farmName')} hint={t('farmNameHint')} value={name} onChangeText={(v) => { setName(v); fix('name'); }} error={errors.name} />
        <Field label={t('farmSize')} value={acres} onChangeText={(v) => { setAcres(v); fix('areaAcres'); }} error={errors.areaAcres} keyboardType="decimal-pad" />
      </Page>
    </CropPreview>
  );
}
