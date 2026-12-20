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

function createInitialEmployeeState(employee) {
  return {
    name: employee?.name || '',
    mobileNumber: employee?.mobileNumber || '',
    shopName: employee?.shopName || '',
    defaultLivingLocation: employee?.defaultLivingLocation || '',
  };
}

function EmployeeForm({
  employee = null,
  saving = false,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(employee?.id);
  const [form, setForm] = useState(() => createInitialEmployeeState(employee));
  const [validationError, setValidationError] = useState('');

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (validationError) setValidationError('');
  }

  async function handleSave() {
    if (!form.name.trim()) {
      setValidationError('Employee name is required.');
      return;
    }
    if (!form.mobileNumber.trim()) {
      setValidationError('Mobile number is required.');
      return;
    }
    await onSave(form, employee?.id || null);
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {isEditing ? 'Edit Employee Record' : 'Add Employee Record'}
        </Text>
        <Pressable
          onPress={() => (!saving ? onClose() : null)}
          disabled={saving}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close employee modal"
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
          <Text style={styles.label}>Employee Name *</Text>
          <TextInput
            value={form.name}
            onChangeText={(val) => updateField('name', val)}
            placeholder="e.g. SHEINNA REYES"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Mobile Number *</Text>
          <TextInput
            value={form.mobileNumber}
            onChangeText={(val) => updateField('mobileNumber', val)}
            placeholder="e.g. 55780991"
            keyboardType="phone-pad"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Default Shop / Workplace</Text>
          <TextInput
            value={form.shopName}
            onChangeText={(val) => updateField('shopName', val)}
            placeholder="e.g. Rnb Doha mall"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Default Living / Pickup Location</Text>
          <TextInput
            value={form.defaultLivingLocation}
            onChangeText={(val) => updateField('defaultLivingLocation', val)}
            placeholder="e.g. AL EZZ COMPOUND"
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {isEditing && onDelete ? (
          <Pressable
            onPress={() => onDelete(employee)}
            disabled={saving}
            style={styles.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel="Delete employee"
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
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Employee'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

export function EmployeeDetailModal({ visible, saving = false, onClose, ...rest }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => (!saving ? onClose() : null)}
    >
      {visible ? (
        <EmployeeForm
          key={rest.employee?.id || 'new'}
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
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
  },
  deleteBtn: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  disabled: {
    opacity: 0.6,
  },
});
