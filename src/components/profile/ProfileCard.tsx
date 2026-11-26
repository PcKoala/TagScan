import { Pencil, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { GradientFill } from '@/components/ui/GradientFill';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { MAX_DISPLAY_NAME } from '@/data/profileSync';
import { useAuth } from '@/state/AuthContext';
import { usePreferences } from '@/state/PreferencesContext';
import { palette, spacing } from '@/theme';

const AVATAR = 64;

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

/**
 * Avatar, name and email. The email is the signed-in account's (read-only);
 * the display name is edited inline and saved to the account (profiles).
 */
export function ProfileCard() {
  const { preferences, update } = usePreferences();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(preferences.displayName);

  const startEdit = () => {
    setName(preferences.displayName);
    setEditing(true);
  };

  const save = () => {
    update({ displayName: name.trim() });
    setEditing(false);
  };

  const initials = initialsOf(preferences.displayName);

  return (
    <Card padding="xl">
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <GradientFill
            borderRadius={AVATAR / 2}
            from={{ x: 0, y: 0 }}
            to={{ x: 1, y: 1 }}
            stops={[
              { offset: 0, color: palette.navy900 },
              { offset: 1, color: palette.blue700 },
            ]}
          />
          {initials ? (
            <Text variant="title2" color="textInverse">
              {initials}
            </Text>
          ) : (
            <View>
              <UserRound size={28} color={palette.white} strokeWidth={2} />
            </View>
          )}
        </View>
        <View style={styles.names}>
          <Text variant="title3" color="textHeading" numberOfLines={1}>
            {preferences.displayName || 'Add your name'}
          </Text>
          <Text variant="callout" color="textMuted" numberOfLines={1}>
            {user?.email ?? 'No email'}
          </Text>
        </View>
        {!editing && (
          <Button label="Edit" icon={Pencil} size="sm" variant="secondary" onPress={startEdit} style={styles.edit} />
        )}
      </View>

      {editing && (
        <View style={styles.form}>
          <Input
            label="Display name"
            icon={UserRound}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            helper="Saved to your account."
            returnKeyType="done"
            onSubmitEditing={save}
            maxLength={MAX_DISPLAY_NAME}
          />
          <View style={styles.formActions}>
            <Button label="Cancel" variant="outline" fullWidth onPress={() => setEditing(false)} style={styles.flex} />
            <Button label="Save" fullWidth onPress={save} style={styles.flex} />
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 6px 16px rgba(16, 42, 86, 0.22)',
  },
  names: { flex: 1, gap: 2 },
  edit: { alignSelf: 'center' },
  form: { gap: spacing.lg, marginTop: spacing.xl },
  formActions: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
