import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AlertBanner } from '../components/common/AlertBanner';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { isEmulatorEnabled } from '../config/firebase';
import { DEFAULT_TIMEZONE } from '../constants/collections';
import { useAuth } from '../context/AuthContext';
import { getFunctionsBaseUrl } from '../services/messagesService';
import { fetchAppSettings, updateAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';

const TIMEZONE_PRESETS = ['Asia/Qatar', 'Asia/Dubai', 'Asia/Riyadh', 'UTC'];

export function SettingsScreen() {
  const { managerProfile, user, isFirebaseConfigured, isDemoMode } = useAuth();
  const functionsBaseUrl = getFunctionsBaseUrl();

  const [agencyName, setAgencyName] = useState('');
  const [agencyAddress, setAgencyAddress] = useState('');
  const [reportHeader, setReportHeader] = useState('');
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let mounted = true;
    fetchAppSettings()
      .then((loaded) => {
        if (!mounted || !loaded) return;
        setAgencyName(loaded.agencyName || '');
        setAgencyAddress(loaded.agencyAddress || '');
        setReportHeader(loaded.reportHeader || '');
        setTimezone(loaded.timezone || DEFAULT_TIMEZONE);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingSettings(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function handleSaveBranding() {
    setSavingSettings(true);
    setFeedback(null);
    try {
      await updateAppSettings({
        agencyName,
        agencyAddress,
        reportHeader,
        timezone,
      });
      setFeedback({
        variant: 'success',
        message: 'Agency & PDF report settings saved.',
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <DemoModeBanner />
      {feedback ? (
        <AlertBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Agency &amp; PDF Report Branding</Text>
        <Text style={styles.cardHint}>
          Shown at the top of every daily, weekly, and driver-wise PDF report.
        </Text>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Transportation Agency Name</Text>
          <TextInput
            value={agencyName}
            onChangeText={setAgencyName}
            editable={!loadingSettings && !savingSettings}
            placeholder="e.g. Doha Executive Transit"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Agency Address / Contact Line</Text>
          <TextInput
            value={agencyAddress}
            onChangeText={setAgencyAddress}
            editable={!loadingSettings && !savingSettings}
            placeholder="e.g. Al Sadd, Doha, Qatar · +974 5500 0000"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>PDF Report Header / Note</Text>
          <TextInput
            value={reportHeader}
            onChangeText={setReportHeader}
            editable={!loadingSettings && !savingSettings}
            placeholder="e.g. Daily Employee Pickup & Drop-Off Roster"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Business Timezone</Text>
          <View style={styles.tzRow}>
            {TIMEZONE_PRESETS.map((tz) => {
              const selected = timezone.trim() === tz;
              return (
                <Pressable
                  key={tz}
                  onPress={() => setTimezone(tz)}
                  style={[styles.tzChip, selected && styles.tzChipActive]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.tzChipText, selected && styles.tzChipTextActive]}>
                    {tz}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={timezone}
            onChangeText={setTimezone}
            editable={!loadingSettings && !savingSettings}
            placeholder="e.g. Asia/Qatar"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <Pressable
          onPress={handleSaveBranding}
          disabled={loadingSettings || savingSettings}
          style={[
            styles.saveBtn,
            (loadingSettings || savingSettings) && styles.disabled,
          ]}
          accessibilityRole="button"
        >
          <Text style={styles.saveBtnText}>
            {savingSettings ? 'Saving Settings...' : 'Save Agency Settings'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Manager Account</Text>
        <Text style={styles.cardHint}>
          Authenticated operator from Firestore users collection.
        </Text>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Name</Text>
          <Text style={styles.rowValue}>{managerProfile?.name || 'Not set'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Email</Text>
          <Text style={styles.rowValue}>{managerProfile?.email || user?.email || '—'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Role</Text>
          <Text style={styles.rowValue}>{managerProfile?.role || 'manager'}</Text>
        </View>
        <View style={[styles.row, styles.lastRow]}>
          <Text style={styles.rowLabel}>UID</Text>
          <Text style={styles.rowMono} numberOfLines={1}>
            {user?.uid || '—'}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Android &amp; Firebase Environment</Text>
        <Text style={styles.cardHint}>
          Firebase Cloud Functions, authentication, and WhatsApp Business integration state.
        </Text>

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Firebase SDK</Text>
          <Text
            style={[
              styles.rowValue,
              {
                color: isDemoMode
                  ? COLORS.amberText
                  : isFirebaseConfigured
                  ? COLORS.emeraldText
                  : COLORS.amberText,
              },
            ]}
          >
            {isDemoMode
              ? 'Demo Mode (Bypassed)'
              : isFirebaseConfigured
              ? 'Connected'
              : 'Not configured'}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Local Emulator Mode</Text>
          <Text style={styles.rowValue}>{isEmulatorEnabled ? 'Enabled' : 'Disabled'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Default Business Timezone</Text>
          <Text style={styles.rowMono}>{DEFAULT_TIMEZONE}</Text>
        </View>
        <View style={[styles.row, styles.lastRow]}>
          <Text style={styles.rowLabel}>WhatsApp Webhook</Text>
          <Text
            style={[
              styles.rowValue,
              { color: functionsBaseUrl ? COLORS.emeraldText : COLORS.textSecondary },
            ]}
          >
            {functionsBaseUrl ? 'Backend URL Configured' : 'Backend Ready (Set Functions URL)'}
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardHint: {
    marginTop: 3,
    marginBottom: 12,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
    paddingVertical: 10,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  rowLabel: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  rowValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rowMono: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    maxWidth: '58%',
  },
  field: {
    gap: 5,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  tzRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  tzChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  tzChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tzChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tzChipTextActive: {
    color: COLORS.onPrimary,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 2,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  disabled: {
    opacity: 0.6,
  },
});
