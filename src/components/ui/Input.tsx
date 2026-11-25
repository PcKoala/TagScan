import type { LucideIcon } from 'lucide-react-native';
import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
import { Text } from './Text';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  helper?: string;
  error?: string;
  icon?: LucideIcon;
  /** Unit or suffix shown inside the field, e.g. "km" or "%". */
  suffix?: string;
  /** Marks a value pre-filled by AI recognition (shows a small "AI" tag). */
  aiFilled?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

// React 19: `ref` is a normal prop, so no forwardRef.
export function Input({
  label,
  helper,
  error,
  icon: Icon,
  suffix,
  aiFilled,
  onFocus,
  onBlur,
  multiline,
  ref,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.borderFocus : colors.border;

  return (
    <View style={styles.wrapper}>
      {label && (
        <View style={styles.labelRow}>
          <Text variant="captionMedium" color="textSecondary">
            {label}
          </Text>
          {aiFilled && (
            <View style={styles.aiTag}>
              <Text variant="overline" color="primary" style={styles.aiText}>
                AI
              </Text>
            </View>
          )}
        </View>
      )}
      <View
        style={[
          styles.field,
          multiline && styles.multiline,
          { borderColor },
          focused && styles.focused,
        ]}
      >
        {Icon && <Icon size={18} color={focused ? colors.primary : colors.textSubtle} />}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textSubtle}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.inputMultiline]}
          accessibilityLabel={label}
          {...rest}
        />
        {suffix && (
          <Text variant="calloutMedium" color="textMuted">
            {suffix}
          </Text>
        )}
      </View>
      {(error || helper) && (
        <Text variant="caption" color={error ? 'danger' : 'textMuted'}>
          {error ?? helper}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs + 2 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  aiTag: {
    backgroundColor: colors.primarySofter,
    borderRadius: radius.xs,
    paddingHorizontal: 5,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  aiText: { fontSize: 9, lineHeight: 13 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 50,
    paddingHorizontal: spacing.lg - 2,
    borderRadius: radius.md,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
  },
  focused: { boxShadow: '0px 0px 0px 4px rgba(37, 99, 235, 0.12)' },
  multiline: { alignItems: 'flex-start', paddingVertical: spacing.md },
  input: {
    flex: 1,
    minWidth: 0, // lets the input shrink, so suffixes like "km" stay inside the field
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.md,
  },
  inputMultiline: { minHeight: 72, paddingVertical: 0, textAlignVertical: 'top' },
});
