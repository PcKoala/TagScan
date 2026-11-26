import { router, useLocalSearchParams } from 'expo-router';
import { AtSign, LockKeyhole, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { LogoMark } from '@/components/brand/Logo';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import type { AuthReason } from '@/hooks/useRequireAuth';
import { useAuth } from '@/state/AuthContext';
import { colors, radius, spacing } from '@/theme';

type Mode = 'sign-in' | 'sign-up';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6; // Supabase's default minimum

const REASONS: Record<AuthReason, string> = {
  scan: 'Sign in to start a price check.',
  history: 'Sign in to see your scan history.',
  saved: 'Sign in to see the items you saved.',
  result: 'Sign in to open this result.',
  profile: 'Sign in to scan items and keep your price checks.',
};

interface FieldErrors {
  email?: string;
  password?: string;
  confirm?: string;
}

/**
 * Sign in / Create account, one screen with a Chip toggle. Opens as a modal
 * over the screen the guest was on (login on demand).
 *
 * After success the Stack.Protected guard removes this screen and the root
 * layout continues to the pending destination, if there is one. Closing it
 * (button, swipe or back) discards the pending destination.
 */
export default function AuthScreen() {
  const params = useLocalSearchParams<{ reason?: string; mode?: string }>();
  const { signIn, signUp, notice, clearNotice, setPendingHref, isSignedIn } = useAuth();

  const [mode, setMode] = useState<Mode>(params.mode === 'sign-up' ? 'sign-up' : 'sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [busy, setBusy] = useState(false);

  const reason = REASONS[params.reason as AuthReason] ?? REASONS.profile;
  const isSignUp = mode === 'sign-up';

  // Leaving without signing in (close button, swipe down, Android back) drops
  // the destination, so a later sign-in never jumps somewhere unexpected.
  // Checked a tick after unmount, so a StrictMode remount doesn't count.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      setTimeout(() => {
        if (mounted.current) return;
        if (!isSignedIn()) setPendingHref(null);
        clearNotice();
      }, 0);
    };
  }, [isSignedIn, setPendingHref, clearNotice]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const switchMode = (next: Mode) => {
    setMode(next);
    setErrors({});
    setFormError(undefined);
    setInfo(undefined);
    setConfirm('');
  };

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email, like name@example.com';
    if (!password) e.password = 'Enter your password';
    else if (isSignUp && password.length < MIN_PASSWORD) e.password = `Use at least ${MIN_PASSWORD} characters`;
    if (isSignUp && confirm !== password) e.confirm = 'Passwords don’t match';
    return e;
  };

  const submit = async () => {
    if (busy) return;
    const e = validate();
    setErrors(e);
    setFormError(undefined);
    setInfo(undefined);
    if (Object.keys(e).length) return;

    setBusy(true);
    const outcome = isSignUp ? await signUp(email, password) : await signIn(email, password);
    setBusy(false);

    if (outcome.ok) return; // the guard closes this screen; the layout continues
    if (outcome.kind === 'confirm-email') {
      switchMode('sign-in'); // clears the form state, then show the message
      setInfo(outcome.message);
      return;
    }
    if (outcome.field) setErrors({ [outcome.field]: outcome.message });
    else setFormError(outcome.message);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.topBar}>
          <IconButton icon={X} onPress={close} accessibilityLabel="Close" />
        </View>

        <View style={styles.header}>
          <LogoMark size={56} />
          <Text variant="title1" color="textHeading" align="center" accessibilityRole="header">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </Text>
          <Text variant="body" color="textMuted" align="center">
            {reason}
          </Text>
        </View>

        <View style={styles.toggle} accessibilityRole="radiogroup">
          <Chip label="Sign in" selected={!isSignUp} onPress={() => switchMode('sign-in')} />
          <Chip label="Create account" selected={isSignUp} onPress={() => switchMode('sign-up')} />
        </View>

        {notice === 'session-expired' && !info && (
          <View style={[styles.banner, styles.bannerWarning]} accessibilityLiveRegion="polite">
            <Text variant="calloutMedium" color="warning">
              Your session expired. Please sign in again.
            </Text>
          </View>
        )}
        {info && (
          <View style={[styles.banner, styles.bannerInfo]} accessibilityLiveRegion="polite">
            <Text variant="calloutMedium" color="primaryOnSoft">
              {info}
            </Text>
          </View>
        )}
        {formError && (
          <View style={[styles.banner, styles.bannerError]} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text variant="calloutMedium" color="danger">
              {formError}
            </Text>
          </View>
        )}

        <View style={styles.form}>
          <Input
            label="Email"
            icon={AtSign}
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
            }}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType={isSignUp ? 'username' : 'emailAddress'}
            error={errors.email}
            returnKeyType="next"
            editable={!busy}
          />
          <Input
            label="Password"
            icon={LockKeyhole}
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
            }}
            placeholder={isSignUp ? `At least ${MIN_PASSWORD} characters` : 'Your password'}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            textContentType={isSignUp ? 'newPassword' : 'password'}
            error={errors.password}
            returnKeyType={isSignUp ? 'next' : 'go'}
            onSubmitEditing={isSignUp ? undefined : submit}
            editable={!busy}
          />
          {isSignUp && (
            <Input
              label="Confirm password"
              icon={LockKeyhole}
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined }));
              }}
              placeholder="Type it again"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              error={errors.confirm}
              returnKeyType="go"
              onSubmitEditing={submit}
              editable={!busy}
            />
          )}

          <Button
            label={isSignUp ? 'Create account' : 'Sign in'}
            size="lg"
            fullWidth
            loading={busy}
            onPress={submit}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingTop: spacing.md },
  header: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  toggle: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.xxl },
  banner: { marginTop: spacing.xl, padding: spacing.md, borderRadius: radius.md },
  bannerWarning: { backgroundColor: colors.warningSoft },
  bannerInfo: { backgroundColor: colors.primarySofter },
  bannerError: { backgroundColor: colors.dangerSoft },
  form: { gap: spacing.lg, marginTop: spacing.xl },
});
