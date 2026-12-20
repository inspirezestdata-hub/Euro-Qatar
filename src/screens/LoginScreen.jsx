import { Eye, EyeOff, FlaskConical, Lock, Mail, Route, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertBanner } from '../components/common/AlertBanner';
import { useAuth } from '../context/AuthContext';
import { mapAuthError } from '../services/authService';
import { COLORS, RADIUS } from '../theme/tokens';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginScreen() {
  const {
    login,
    loginDemo,
    authError,
    clearAuthError,
    isFirebaseConfigured,
    isDemoEnabled,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    return () => {
      clearAuthError();
    };
  }, [clearAuthError]);

  const displayedError = formError || authError;

  async function handleSubmit() {
    setFormError('');
    clearAuthError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError('Please enter your manager email address.');
      return;
    }

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    if (!password) {
      setFormError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
    } catch (error) {
      setFormError(mapAuthError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandHeader}>
            <View style={styles.logoBox}>
              <Route size={26} color={COLORS.onPrimary} />
            </View>
            <Text style={styles.title}>TMS Manager</Text>
            <Text style={styles.subtitle}>Employee Transportation Management</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Sign in to your account</Text>
                <Text style={styles.cardSubtitle}>Authorized agency owner &amp; manager access</Text>
              </View>
              <ShieldCheck size={20} color={COLORS.textMuted} />
            </View>

            {!isFirebaseConfigured ? (
              <AlertBanner
                variant="warning"
                title="Firebase configuration required"
                message="Copy .env.example to .env.local and add your EXPO_PUBLIC_FIREBASE_* values from Firebase Console, then restart Expo."
                style={styles.bannerSpacing}
              />
            ) : null}

            {displayedError ? (
              <AlertBanner
                variant="error"
                message={displayedError}
                onDismiss={() => {
                  setFormError('');
                  clearAuthError();
                }}
                style={styles.bannerSpacing}
              />
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email address</Text>
              <View style={styles.inputWrap}>
                <Mail size={16} color={COLORS.textMuted} style={styles.leftIcon} />
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="manager@agency.com"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  editable={isFirebaseConfigured && !submitting}
                  style={[styles.input, !isFirebaseConfigured && styles.inputDisabled]}
                  accessibilityLabel="Email address"
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <Lock size={16} color={COLORS.textMuted} style={styles.leftIcon} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  editable={isFirebaseConfigured && !submitting}
                  style={[
                    styles.input,
                    styles.passwordInput,
                    !isFirebaseConfigured && styles.inputDisabled,
                  ]}
                  accessibilityLabel="Password"
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  disabled={!isFirebaseConfigured || submitting}
                  hitSlop={8}
                  style={styles.eyeBtn}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={18} color={COLORS.textMuted} />
                  )}
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={handleSubmit}
              disabled={!isFirebaseConfigured || submitting}
              style={[
                styles.submitBtn,
                (!isFirebaseConfigured || submitting) && styles.submitDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Sign in to Portal"
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.onPrimary} />
              ) : (
                <Text style={styles.submitText}>Sign in to Portal</Text>
              )}
            </Pressable>

            {isDemoEnabled ? (
              <View style={styles.demoSection}>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.dividerLine} />
                </View>

                <Pressable
                  onPress={loginDemo}
                  disabled={submitting}
                  style={styles.demoBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Preview in Demo Mode"
                >
                  <FlaskConical size={16} color={COLORS.textPrimary} />
                  <Text style={styles.demoBtnText}>Preview in Demo Mode</Text>
                </Pressable>
                <Text style={styles.demoHint}>
                  Explore Dashboard and Bookings immediately with local sample data (no Firebase
                  needed).
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.footerNote}>
            Single-owner mobile portal. Drivers receive trip lists via WhatsApp.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 20,
  },
  brandHeader: {
    alignItems: 'center',
  },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 14,
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.textMuted,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
    paddingBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  bannerSpacing: {
    marginBottom: 2,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    minHeight: 46,
  },
  leftIcon: {
    marginLeft: 12,
  },
  input: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  passwordInput: {
    paddingRight: 40,
  },
  inputDisabled: {
    color: COLORS.textMuted,
  },
  eyeBtn: {
    padding: 10,
  },
  submitBtn: {
    marginTop: 6,
    minHeight: 48,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: {
    backgroundColor: '#94A3B8',
  },
  submitText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  demoSection: {
    marginTop: 4,
    gap: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  demoBtn: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
  },
  demoBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  demoHint: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textMuted,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
