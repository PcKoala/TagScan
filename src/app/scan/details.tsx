import { router } from 'expo-router';
import { ArrowRight, Plus, X } from 'lucide-react-native';
import { createElement, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BottomActionBar } from '@/components/layout/BottomActionBar';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { categoryIcon } from '@/components/scan/CategoryIcon';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { getCategory, type FormField } from '@/domain/categories';
import { pickImagesFromLibrary } from '@/lib/pickImage';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, radius, spacing } from '@/theme';

/** Main photo plus up to 5 extra. */
const MAX_PHOTOS = 6;

const CURRENT_YEAR = new Date().getFullYear();

type Errors = Record<string, string | undefined>;

const openCategoryPicker = () => router.push({ pathname: '/scan', params: { change: '1' } });

/**
 * Scan step 4: Item Description.
 *
 * Shared fields for every category: description (required), year and model
 * (optional), minus / defects (required). The selected category (from Choose
 * Category) adds its own optional fields and sets placeholders and defect
 * shortcuts, all from `category.itemForm`. Continue validates, keeps the
 * answers in the scan draft, and starts the (simulated) analysis.
 */
export default function ItemDescriptionScreen() {
  const { photos, submission, setSubmission, categoryId, addPhotos, removePhoto } = useScanDraft();
  const [picking, setPicking] = useState(false);
  const addMorePhotos = async () => {
    setPicking(true);
    try {
      const uris = await pickImagesFromLibrary(MAX_PHOTOS - photos.length);
      if (uris.length) addPhotos(uris);
    } finally {
      setPicking(false);
    }
  };
  // Saved answers come back only if they belong to the same category.
  const prev = submission && submission.categoryId === categoryId ? submission : null;
  const [description, setDescription] = useState(submission?.description ?? '');
  const [year, setYear] = useState(submission?.year ? String(submission.year) : '');
  const [model, setModel] = useState(submission?.model ?? '');
  const [defects, setDefects] = useState(submission?.defects ?? '');
  const [extras, setExtras] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(prev?.extras ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [errors, setErrors] = useState<Errors>({});

  if (!categoryId) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ScreenHeader title="Item details" back />
        <EmptyState
          icon={Plus}
          title="Choose a category first"
          description="The category decides which details we ask for."
          action={{ label: 'Choose category', onPress: openCategoryPicker }}
        />
      </Screen>
    );
  }

  const category = getCategory(categoryId);
  const form = category.itemForm;
  const clearError = (key: string) => errors[key] && setErrors((e) => ({ ...e, [key]: undefined }));
  const setExtra = (key: string, value: string) => {
    setExtras((x) => ({ ...x, [key]: value }));
    clearError(key);
  };

  const addDefect = (phrase: string) => {
    if (/^no defects$/i.test(phrase)) {
      setDefects('No defects.');
    } else {
      setDefects((cur) => {
        const base = cur.trim().replace(/^no defects\.?$/i, '');
        return base ? `${base.replace(/[.,;]?$/, ',')} ${phrase.toLowerCase()}` : phrase;
      });
    }
    clearError('defects');
  };

  const validate = (): Errors => {
    const next: Errors = {};
    if (description.trim().length < 3) next.description = 'Describe the item: brand, name, color, size or storage.';
    if (year.trim()) {
      const y = Number(year);
      if (!/^\d{4}$/.test(year.trim()) || y < 1950 || y > CURRENT_YEAR + 1) {
        next.year = `Enter a year between 1950 and ${CURRENT_YEAR + 1}, or leave it empty.`;
      }
    }
    for (const f of form.extraFields) {
      const v = extras[f.key]?.trim();
      if (!v || (f.type !== 'number' && f.type !== 'percent')) continue;
      const n = Number(v);
      if (Number.isNaN(n) || n < (f.min ?? 0) || (f.max != null && n > f.max)) {
        next[f.key] = f.max != null ? `Enter a number from ${f.min ?? 0} to ${f.max}.` : 'Enter a valid number.';
      }
    }
    if (!defects.trim()) next.defects = 'This field is required. Describe any defects, or write “No defects”.';
    return next;
  };

  const submit = () => {
    const next = validate();
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const cleanExtras: Record<string, string | number> = {};
    for (const f of form.extraFields) {
      const v = extras[f.key]?.trim();
      if (v) cleanExtras[f.key] = f.type === 'number' || f.type === 'percent' ? Number(v) : v;
    }
    setSubmission({
      categoryId,
      description: description.trim(),
      model: model.trim() || undefined,
      year: year.trim() ? Number(year) : undefined,
      defects: defects.trim(),
      extras: Object.keys(cleanExtras).length ? cleanExtras : undefined,
    });
    router.push('/scan/scanning');
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top']}>
        <ScreenHeader title="Item details" subtitle="Describe the item and its condition." back />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.photosScroller}
          contentContainerStyle={styles.photos}
        >
          {photos.map((p, i) =>
            p.isPrimary || i === 0 ? (
              <Pressable
                key={p.id}
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel="Main item photo. Go back to retake or replace it"
              >
                <Image source={{ uri: p.uri }} style={styles.thumb} />
              </Pressable>
            ) : (
              <View key={p.id}>
                <Image source={{ uri: p.uri }} style={styles.thumb} accessibilityLabel={`Extra photo ${i}`} />
                <Pressable
                  onPress={() => removePhoto(p.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove extra photo ${i}`}
                  style={styles.removeBadge}
                >
                  <X size={12} color={colors.textInverse} strokeWidth={3} />
                </Pressable>
              </View>
            ),
          )}
          {photos.length < MAX_PHOTOS && (
            <Pressable
              onPress={addMorePhotos}
              disabled={picking}
              accessibilityRole="button"
              accessibilityLabel={`Add more photos, ${MAX_PHOTOS - photos.length} left`}
              style={({ pressed }) => [styles.thumb, styles.addTile, pressed && styles.addTilePressed]}
            >
              <Plus size={22} color={colors.textSubtle} />
            </Pressable>
          )}
        </ScrollView>

        <View style={styles.form}>
          {/* Selected category, with a way back to change it */}
          <Card variant="tinted" padding="md">
            <View style={styles.categoryRow}>
              <View style={styles.categoryIcon}>
                {createElement(categoryIcon(category.id), { size: 18, color: colors.textInverse, strokeWidth: 2.2 })}
              </View>
              <View style={styles.categoryText}>
                <Text variant="caption" color="textMuted">
                  Category
                </Text>
                <Text variant="headline" color="textHeading">
                  {category.label}
                </Text>
              </View>
              <Button label="Change" size="sm" variant="ghost" onPress={openCategoryPicker} />
            </View>
          </Card>

          <Card>
            <View style={styles.fields}>
              <Input
                label="Item description *"
                value={description}
                onChangeText={(v) => {
                  setDescription(v);
                  clearError('description');
                }}
                placeholder={form.descriptionPlaceholder}
                multiline
                maxLength={300}
                error={errors.description}
                autoCapitalize="sentences"
              />
              <View style={styles.row}>
                <View style={styles.yearCol}>
                  <Input
                    label="Year"
                    value={year}
                    onChangeText={(v) => {
                      setYear(v.replace(/[^0-9]/g, '').slice(0, 4));
                      clearError('year');
                    }}
                    placeholder={String(CURRENT_YEAR - 2)}
                    keyboardType="number-pad"
                    maxLength={4}
                    helper="Optional"
                    error={errors.year}
                  />
                </View>
                <View style={styles.modelCol}>
                  <Input
                    label="Model"
                    value={model}
                    onChangeText={setModel}
                    placeholder={form.modelPlaceholder}
                    helper="Optional"
                    maxLength={80}
                  />
                </View>
              </View>

              {/* Category-specific optional fields */}
              {form.extraFields.map((f) => (
                <ExtraField
                  key={`${category.id}-${f.key}`}
                  field={f}
                  value={extras[f.key] ?? ''}
                  error={errors[f.key]}
                  onChange={(v) => setExtra(f.key, v)}
                />
              ))}
            </View>
          </Card>

          <Card>
            <View style={styles.fields}>
              <Input
                label="Minus / Defects *"
                value={defects}
                onChangeText={(v) => {
                  setDefects(v);
                  clearError('defects');
                }}
                placeholder={form.defectsPlaceholder}
                multiline
                maxLength={400}
                error={errors.defects}
                autoCapitalize="sentences"
              />
              <View style={styles.shortcuts}>
                <Text variant="caption" color="textMuted">
                  Quick add (optional)
                </Text>
                <View style={styles.chips}>
                  {form.defectShortcuts.map((d) => (
                    <Chip
                      key={d}
                      size="sm"
                      label={d}
                      selected={/^no defects$/i.test(d) && /^no defects\.?$/i.test(defects.trim())}
                      onPress={() => addDefect(d)}
                    />
                  ))}
                </View>
              </View>
            </View>
          </Card>

          <Text variant="caption" color="textMuted" style={styles.note}>
            * Required. Honest details give a more realistic price reference.
          </Text>
        </View>
      </Screen>

      <BottomActionBar>
        <Button
          label="Continue"
          icon={ArrowRight}
          iconPosition="trailing"
          size="lg"
          fullWidth
          onPress={submit}
          style={styles.flex}
          accessibilityHint="Checks your details and starts the price analysis"
        />
      </BottomActionBar>
    </KeyboardAvoidingView>
  );
}

/** Renders one optional category field from config (text, number or percent input, or select chips). */
function ExtraField({
  field,
  value,
  error,
  onChange,
}: {
  field: FormField;
  value: string;
  error?: string;
  onChange: (v: string) => void;
}) {
  if (field.type === 'select' && field.options) {
    return (
      <View style={styles.shortcuts}>
        <Text variant="captionMedium" color="textSecondary">
          {field.label}
        </Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {field.options.map((o) => (
            <Chip
              key={o.value}
              size="sm"
              label={o.label}
              selected={value === o.value}
              onPress={() => onChange(value === o.value ? '' : o.value)}
            />
          ))}
        </View>
        <Text variant="caption" color="textMuted">
          Optional
        </Text>
      </View>
    );
  }

  const numeric = field.type === 'number' || field.type === 'percent';
  return (
    <Input
      label={field.label}
      value={value}
      onChangeText={(v) => onChange(numeric ? v.replace(/[^0-9]/g, '').slice(0, 9) : v)}
      placeholder={field.placeholder}
      keyboardType={numeric ? 'number-pad' : 'default'}
      suffix={field.unit}
      helper={field.helper ? `Optional · ${field.helper}` : 'Optional'}
      error={error}
      maxLength={numeric ? 9 : 60}
    />
  );
}

const THUMB = 76;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  // Room at the top/right so the remove badges aren't clipped by the scroller.
  photosScroller: { flexGrow: 0, marginBottom: spacing.xl - spacing.sm, marginTop: -spacing.sm },
  photos: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.sm, paddingRight: spacing.sm },
  addTilePressed: { backgroundColor: colors.surfaceSunken },
  removeBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.navy,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  addTile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  form: { gap: spacing.lg },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  categoryIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryText: { flex: 1, minWidth: 0 },
  fields: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  yearCol: { flex: 2 },
  modelCol: { flex: 3 },
  shortcuts: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  note: { paddingHorizontal: spacing.xs },
  flex: { flex: 1 },
});
