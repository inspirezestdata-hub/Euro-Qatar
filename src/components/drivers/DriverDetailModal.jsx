import { Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';
import { AlertBanner } from '../common/AlertBanner';

const VEHICLE_TYPE_PRESETS = ['Sedan', 'SUV', 'Van', 'Minibus', 'Bus'];

function createInitialDriverState(driver) {
  return {
    name: driver?.name || '',
    mobileNumber: driver?.mobileNumber || '',
    vehicleNumber: driver?.vehicleNumber || '',
    vehicleType: driver?.vehicleType || '',
    notes: driver?.notes || '',
    isActive: driver ? driver.isActive !== false : true,
  };
}

function DriverForm({
  driver = null,
  saving = false,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(driver?.id);
  const [form, setForm] = useState(() => createInitialDriverState(driver));
  const [validationError, setValidationError] = useState('');

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (validationError) setValidationError('');
  }

  async function handleSave() {
    if (!form.name.trim()) {
      setValidationError('Driver name is required.');
      return;
    }
    if (!form.mobileNumber.trim()) {
      setValidationError('Driver mobile number is required.');
      return;
    }
    await onSave(form, driver?.id || null);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {isEditing ? 'Edit Driver' : 'Add New Driver'}
        </Text>
        <Pressable
          onPress={() => (!saving ? onClose() : null)}
          disabled={saving}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close driver modal"
        >
          <X size={22} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {validationError ? (
          <AlertBanner
            variant="error"
            message={validationError}
            onDismiss={() => setValidationError('')}
          />
        ) : null}

        <View style={styles.field}>
          <Text style={styles.label}>Driver Name *</Text>
          <TextInput
            value={form.name}
            onChangeText={(val) => updateField('name', val)}
            placeholder="e.g. Tariq Al-Mansoor"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Mobile Number *</Text>
          <TextInput
            value={form.mobileNumber}
            onChangeText={(val) => updateField('mobileNumber', val)}
            placeholder="e.g. 55112233"
            keyboardType="phone-pad"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Vehicle Number</Text>
          <TextInput
            value={form.vehicleNumber}
            onChangeText={(val) => updateField('vehicleNumber', val)}
            placeholder="e.g. QA-1042"
            autoCapitalize="characters"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Vehicle Type</Text>
          <View style={styles.presetRow}>
            {VEHICLE_TYPE_PRESETS.map((preset) => {
              const selected =
                form.vehicleType.trim().toLowerCase() === preset.toLowerCase();
              return (
                <Pressable
                  key={preset}
                  onPress={() => updateField('vehicleType', preset)}
                  style={[styles.presetChip, selected && styles.presetChipActive]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      selected && styles.presetChipTextActive,
                    ]}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={form.vehicleType}
            onChangeText={(val) => updateField('vehicleType', val)}
            placeholder="Or enter vehicle type (e.g. Toyota HiAce)"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Availability Status</Text>
          <View style={styles.statusRow}>
            <Pressable
              onPress={() => updateField('isActive', true)}
              style={[
                styles.statusBtn,
                form.isActive && styles.statusBtnActiveGreen,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Set driver active"
            >
              <Text
                style={[
                  styles.statusBtnText,
                  form.isActive && styles.statusBtnTextActiveGreen,
                ]}
              >
                Active
              </Text>
            </Pressable>
            <Pressable
              onPress={() => updateField('isActive', false)}
              style={[
                styles.statusBtn,
                !form.isActive && styles.statusBtnActiveMuted,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Set driver inactive"
            >
              <Text
                style={[
                  styles.statusBtnText,
                  !form.isActive && styles.statusBtnTextActiveMuted,
                ]}
              >
                Inactive
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Notes</Text>
          <TextInput
            value={form.notes}
            onChangeText={(val) => updateField('notes', val)}
            placeholder="Shift preferences, route notes, vehicle capacity..."
            placeholderTextColor={COLORS.textMuted}
            style={[styles.input, styles.notesInput]}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {isEditing && onDelete ? (
          <Pressable
            onPress={() => onDelete(driver)}
            disabled={saving}
            style={styles.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel="Delete driver"
          >
            <Trash2 size={18} color={COLORS.danger} />
          </Pressable>
        ) : null}

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={[styles.saveBtn, saving && styles.disabled]}
          accessibilityRole="button"
        >
          <Text style={styles.saveBtnText}>
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Driver'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

export function DriverDetailModal({ visible, saving = false, onClose, ...rest }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => (!saving ? onClose() : null)}
    >
      {visible ? (
        <DriverForm
          key={rest.driver?.id || 'new'}
          saving={saving}
          onClose={onClose}
          {...rest}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  notesInput: {
    minHeight: 80,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  presetChipTextActive: {
    color: COLORS.onPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  statusBtnActiveGreen: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  statusBtnActiveMuted: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderStrong,
  },
  statusBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statusBtnTextActiveGreen: {
    color: COLORS.emeraldText,
    fontWeight: '700',
  },
  statusBtnTextActiveMuted: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  disabled: {
    opacity: 0.6,
  },
});
