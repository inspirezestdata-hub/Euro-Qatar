import DateTimePicker from '@react-native-community/datetimepicker';
import { Ban, Calendar, Check, Clock, Trash2, X } from 'lucide-react-native';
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
import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABELS,
  DEFAULT_TIMEZONE,
} from '../../constants/collections';
import { COLORS, RADIUS } from '../../theme/tokens';
import { getMissingBookingFields } from '../../utils/bookingFilters';
import {
  formatTimestampDisplay,
  getTodayDateString,
  normalizeTimeForInput,
  parseTimeToMinutes,
} from '../../utils/dateTime';
import { AlertBanner } from '../common/AlertBanner';
import { BookingStatusBadge, ParsingStatusBadge } from '../common/StatusBadge';

function createInitialFormState(booking, defaultDate) {
  if (!booking) {
    return {
      employeeId: '',
      employeeName: '',
      mobileNumber: '',
      shopName: '',
      livingLocation: '',
      pickupLocation: '',
      destination: '',
      bookingDate: defaultDate,
      dutyStartTime: '',
      dutyEndTime: '',
      driverId: '',
      status: BOOKING_STATUS.CONFIRMED,
      notes: '',
      parsingStatus: 'manual',
    };
  }

  return {
    employeeId: booking.employeeId || '',
    employeeName: booking.employeeName || '',
    mobileNumber: booking.mobileNumber || '',
    shopName: booking.shopName || '',
    livingLocation: booking.livingLocation || '',
    pickupLocation: booking.pickupLocation || booking.livingLocation || '',
    destination: booking.destination || '',
    bookingDate: booking.bookingDate || defaultDate,
    dutyStartTime: normalizeTimeForInput(booking.dutyStartTime) || booking.dutyStartTime || '',
    dutyEndTime: normalizeTimeForInput(booking.dutyEndTime) || booking.dutyEndTime || '',
    driverId: booking.driverId || '',
    status: booking.status || BOOKING_STATUS.PENDING_REVIEW,
    notes: booking.notes || '',
    parsingStatus: booking.parsingStatus || 'manual',
  };
}

function parseDateValue(dateStr) {
  const match = typeof dateStr === 'string' && dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function parseTimeValue(timeStr) {
  const mins = parseTimeToMinutes(timeStr);
  const d = new Date();
  if (mins !== null) {
    d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  }
  return d;
}

function formatPickerDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatPickerTime(d) {
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function BookingDetailForm({
  booking = null,
  drivers = [],
  employees = [],
  timeZone = DEFAULT_TIMEZONE,
  saving = false,
  onSave,
  onCancel,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(booking?.id);
  const todayDate = getTodayDateString(timeZone);

  const [form, setForm] = useState(() => createInitialFormState(booking, todayDate));
  const [validationError, setValidationError] = useState('');
  const [pickerState, setPickerState] = useState(null); // null | 'date' | 'start' | 'end'

  const missingInExisting = isEditing ? getMissingBookingFields(form) : [];
  const canCancelBooking =
    isEditing &&
    onCancel &&
    form.status !== BOOKING_STATUS.CANCELLED &&
    form.status !== BOOKING_STATUS.COMPLETED;

  function handleSelectSavedEmployee(emp) {
    setForm((prev) => ({
      ...prev,
      employeeId: emp.id,
      employeeName: emp.name || prev.employeeName,
      mobileNumber: emp.mobileNumber || prev.mobileNumber,
      shopName: emp.shopName || prev.shopName,
      livingLocation: emp.defaultLivingLocation || prev.livingLocation,
      pickupLocation: emp.defaultLivingLocation || prev.pickupLocation,
      destination: emp.shopName || prev.destination,
    }));
    if (validationError) setValidationError('');
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (validationError) setValidationError('');
  }

  function validateForm(requireFullForApproval = false) {
    const missing = getMissingBookingFields(form);

    if (requireFullForApproval && missing.length > 0) {
      return `Complete required fields before approving: ${missing.join(', ')}.`;
    }

    if (!form.employeeName.trim()) {
      return 'Employee name is required.';
    }
    if (!form.bookingDate.trim()) {
      return 'Booking date is required.';
    }

    if (!isEditing && missing.length > 0) {
      return `Please complete required fields: ${missing.join(', ')}.`;
    }

    return '';
  }

  async function handleSave(overrideStatus = null) {
    const isApproving = overrideStatus !== null;
    const errorMsg = validateForm(isApproving);
    if (errorMsg) {
      setValidationError(errorMsg);
      return;
    }

    const nextStatus = overrideStatus
      ? form.driverId
        ? BOOKING_STATUS.ASSIGNED
        : BOOKING_STATUS.CONFIRMED
      : form.status;

    await onSave(
      {
        ...booking,
        ...form,
        status: nextStatus,
        parsingStatus: isApproving ? 'verified' : form.parsingStatus,
      },
      booking?.id || null
    );
  }

  return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>
              {isEditing ? 'Booking Details & Edit' : 'Add Manual Booking'}
            </Text>
            {isEditing ? (
              <View style={styles.badgesRow}>
                <BookingStatusBadge status={form.status} />
                {booking.parsingStatus ? (
                  <ParsingStatusBadge status={booking.parsingStatus} />
                ) : null}
              </View>
            ) : null}
          </View>
          <Pressable
            onPress={() => (!saving ? onClose() : null)}
            disabled={saving}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close booking modal"
          >
            <X size={22} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          {isEditing ? (
            <Text style={styles.metaLine}>
              ID: {booking.id}
              {booking.sourceMessageId ? ` · Msg: ${booking.sourceMessageId}` : ''}
              {booking.updatedAt
                ? ` · Updated ${formatTimestampDisplay(booking.updatedAt, timeZone)}`
                : ''}
            </Text>
          ) : null}

          {isEditing && missingInExisting.length > 0 ? (
            <AlertBanner
              variant="warning"
              title="Incomplete booking details"
              message={`Missing fields: ${missingInExisting.join(', ')}`}
            />
          ) : null}

          {validationError ? (
            <AlertBanner
              variant="error"
              message={validationError}
              onDismiss={() => setValidationError('')}
            />
          ) : null}

          {!isEditing && employees.length > 0 ? (
            <View style={styles.field}>
              <Text style={styles.label}>Reuse Saved Employee (Optional)</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.empChipsScroll}
              >
                {employees.slice(0, 15).map((emp) => {
                  const selected = form.employeeId === emp.id;
                  return (
                    <Pressable
                      key={emp.id}
                      onPress={() => handleSelectSavedEmployee(emp)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {emp.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Employee Name *</Text>
            <TextInput
              value={form.employeeName}
              onChangeText={(val) => updateField('employeeName', val)}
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
            <Text style={styles.label}>Shop / Workplace Name *</Text>
            <TextInput
              value={form.shopName}
              onChangeText={(val) => updateField('shopName', val)}
              placeholder="e.g. Rnb Doha mall"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Booking Date (YYYY-MM-DD) *</Text>
            <View style={styles.pickerRow}>
              <TextInput
                value={form.bookingDate}
                onChangeText={(val) => updateField('bookingDate', val)}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, styles.flexInput]}
              />
              <Pressable
                onPress={() => setPickerState('date')}
                style={styles.pickerBtn}
                accessibilityRole="button"
                accessibilityLabel="Pick booking date"
              >
                <Calendar size={18} color={COLORS.textPrimary} />
              </Pressable>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Pickup Location *</Text>
            <TextInput
              value={form.pickupLocation}
              onChangeText={(val) => updateField('pickupLocation', val)}
              placeholder="e.g. AL EZZ COMPOUND"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Destination *</Text>
            <TextInput
              value={form.destination}
              onChangeText={(val) => updateField('destination', val)}
              placeholder="e.g. Doha mall"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Living Location (Residence)</Text>
            <TextInput
              value={form.livingLocation}
              onChangeText={(val) => updateField('livingLocation', val)}
              placeholder="Optional if same as pickup"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.rowTwo}>
            <View style={[styles.field, styles.halfCol]}>
              <Text style={styles.label}>Duty Start (HH:mm) *</Text>
              <View style={styles.pickerRow}>
                <TextInput
                  value={form.dutyStartTime}
                  onChangeText={(val) => updateField('dutyStartTime', val)}
                  placeholder="20:00"
                  placeholderTextColor={COLORS.textMuted}
                  style={[styles.input, styles.flexInput]}
                />
                <Pressable
                  onPress={() => setPickerState('start')}
                  style={styles.pickerBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Pick duty start time"
                >
                  <Clock size={18} color={COLORS.textPrimary} />
                </Pressable>
              </View>
            </View>

            <View style={[styles.field, styles.halfCol]}>
              <Text style={styles.label}>Duty End (HH:mm) *</Text>
              <View style={styles.pickerRow}>
                <TextInput
                  value={form.dutyEndTime}
                  onChangeText={(val) => updateField('dutyEndTime', val)}
                  placeholder="00:00"
                  placeholderTextColor={COLORS.textMuted}
                  style={[styles.input, styles.flexInput]}
                />
                <Pressable
                  onPress={() => setPickerState('end')}
                  style={styles.pickerBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Pick duty end time"
                >
                  <Clock size={18} color={COLORS.textPrimary} />
                </Pressable>
              </View>
            </View>
          </View>

          {pickerState ? (
            <DateTimePicker
              value={
                pickerState === 'date'
                  ? parseDateValue(form.bookingDate)
                  : parseTimeValue(
                      pickerState === 'start' ? form.dutyStartTime : form.dutyEndTime
                    )
              }
              mode={pickerState === 'date' ? 'date' : 'time'}
              is24Hour
              display="default"
              onChange={(_, selected) => {
                const mode = pickerState;
                setPickerState(null);
                if (!selected) return;
                if (mode === 'date') {
                  updateField('bookingDate', formatPickerDate(selected));
                } else if (mode === 'start') {
                  updateField('dutyStartTime', formatPickerTime(selected));
                } else {
                  updateField('dutyEndTime', formatPickerTime(selected));
                }
              }}
            />
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Booking Status</Text>
            <View style={styles.chipsWrap}>
              {Object.values(BOOKING_STATUS).map((statusVal) => {
                const active = form.status === statusVal;
                return (
                  <Pressable
                    key={statusVal}
                    onPress={() => updateField('status', statusVal)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {BOOKING_STATUS_LABELS[statusVal]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Assigned Driver</Text>
            <View style={styles.chipsWrap}>
              <Pressable
                onPress={() => updateField('driverId', '')}
                style={[styles.chip, !form.driverId && styles.chipActive]}
              >
                <Text style={[styles.chipText, !form.driverId && styles.chipTextActive]}>
                  Unassigned
                </Text>
              </Pressable>
              {drivers.map((driver) => {
                const active = form.driverId === driver.id;
                return (
                  <Pressable
                    key={driver.id}
                    onPress={() => updateField('driverId', driver.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {driver.name}
                      {driver.vehicleNumber ? ` (${driver.vehicleNumber})` : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Manager Notes</Text>
            <TextInput
              value={form.notes}
              onChangeText={(val) => updateField('notes', val)}
              placeholder="Optional pickup notes or correction details..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={[styles.input, styles.textArea]}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {isEditing && onDelete ? (
            <Pressable
              onPress={() => onDelete(booking)}
              disabled={saving}
              style={styles.deleteBtn}
              accessibilityRole="button"
              accessibilityLabel="Delete booking"
            >
              <Trash2 size={18} color={COLORS.danger} />
            </Pressable>
          ) : null}

          {canCancelBooking ? (
            <Pressable
              onPress={() => onCancel(booking)}
              disabled={saving}
              style={styles.cancelBookingBtn}
              accessibilityRole="button"
              accessibilityLabel="Cancel booking"
            >
              <Ban size={18} color={COLORS.amberText} />
            </Pressable>
          ) : null}

          {isEditing && form.status === BOOKING_STATUS.PENDING_REVIEW ? (
            <Pressable
              onPress={() => handleSave(BOOKING_STATUS.CONFIRMED)}
              disabled={saving}
              style={[styles.approveBtn, saving && styles.disabled]}
              accessibilityRole="button"
            >
              <Check size={16} color={COLORS.onPrimary} />
              <Text style={styles.btnWhiteText}>Approve</Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => handleSave(null)}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.disabled]}
            accessibilityRole="button"
          >
            <Text style={styles.btnWhiteText}>
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Booking'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
  );
}

export function BookingDetailModal({ visible, saving = false, onClose, ...rest }) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => (!saving ? onClose() : null)}
    >
      {visible ? (
        <BookingDetailForm
          key={rest.booking?.id || 'new'}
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitleCol: {
    flex: 1,
    gap: 6,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    gap: 14,
  },
  metaLine: {
    fontSize: 11,
    color: COLORS.textMuted,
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
  textArea: {
    minHeight: 80,
    paddingVertical: 10,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flexInput: {
    flex: 1,
  },
  pickerBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  halfCol: {
    flex: 1,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.onPrimary,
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
  cancelBookingBtn: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    backgroundColor: COLORS.amberBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empChipsScroll: {
    gap: 8,
  },
  approveBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    gap: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1.5,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnWhiteText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  disabled: {
    opacity: 0.6,
  },
});
