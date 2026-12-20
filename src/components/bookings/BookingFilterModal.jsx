import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BOOKING_STATUS, BOOKING_STATUS_LABELS } from '../../constants/collections';
import { COLORS, RADIUS } from '../../theme/tokens';

const DUTY_WINDOWS = [
  { key: 'all', label: 'All Times' },
  { key: 'morning', label: 'Morning (5a–12p)' },
  { key: 'afternoon', label: 'Afternoon (12p–5p)' },
  { key: 'evening', label: 'Evening (5p–10p)' },
  { key: 'night', label: 'Night (10p–5a)' },
];

function parseDateValue(dateStr) {
  const match = typeof dateStr === 'string' && dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatDateFromPicker(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function BookingFilterForm({
  filters,
  todayDate,
  drivers = [],
  employees = [],
  onApply,
  onReset,
  onClose,
}) {
  const [draft, setDraft] = useState(filters);
  const [showDatePicker, setShowDatePicker] = useState(false);

  function updateDraft(field, value) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Filter Bookings</Text>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close filter modal"
          >
            <X size={22} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          <View style={styles.section}>
            <Text style={styles.label}>Booking Date (YYYY-MM-DD)</Text>
            <View style={styles.dateRow}>
              <TextInput
                value={draft.date}
                onChangeText={(val) => updateDraft('date', val)}
                placeholder="All dates"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, styles.dateInput]}
              />
              <Pressable
                onPress={() => setShowDatePicker(true)}
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel="Open calendar date picker"
              >
                <Calendar size={18} color={COLORS.textPrimary} />
              </Pressable>
              {todayDate ? (
                <Pressable
                  onPress={() =>
                    updateDraft('date', draft.date === todayDate ? '' : todayDate)
                  }
                  style={[
                    styles.quickChip,
                    draft.date === todayDate && styles.quickChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.quickChipText,
                      draft.date === todayDate && styles.quickChipTextActive,
                    ]}
                  >
                    Today
                  </Text>
                </Pressable>
              ) : null}
            </View>
            {showDatePicker ? (
              <DateTimePicker
                value={parseDateValue(draft.date)}
                mode="date"
                display="default"
                onChange={(_, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) {
                    updateDraft('date', formatDateFromPicker(selectedDate));
                  }
                }}
              />
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Booking Status</Text>
            <View style={styles.chipsWrap}>
              {['all', ...Object.values(BOOKING_STATUS)].map((statusVal) => {
                const active = draft.status === statusVal;
                const label =
                  statusVal === 'all' ? 'All Statuses' : BOOKING_STATUS_LABELS[statusVal];
                return (
                  <Pressable
                    key={statusVal}
                    onPress={() => updateDraft('status', statusVal)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Duty Time Window</Text>
            <View style={styles.chipsWrap}>
              {DUTY_WINDOWS.map((win) => {
                const active = draft.dutyTimeWindow === win.key;
                return (
                  <Pressable
                    key={win.key}
                    onPress={() => updateDraft('dutyTimeWindow', win.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {win.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Assigned Driver</Text>
            <View style={styles.chipsWrap}>
              <Pressable
                onPress={() => updateDraft('driverId', 'all')}
                style={[styles.chip, draft.driverId === 'all' && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, draft.driverId === 'all' && styles.chipTextActive]}
                >
                  All Drivers
                </Text>
              </Pressable>
              <Pressable
                onPress={() => updateDraft('driverId', 'unassigned')}
                style={[styles.chip, draft.driverId === 'unassigned' && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    draft.driverId === 'unassigned' && styles.chipTextActive,
                  ]}
                >
                  Unassigned
                </Text>
              </Pressable>
              {drivers.map((driver) => {
                const active = draft.driverId === driver.id;
                return (
                  <Pressable
                    key={driver.id}
                    onPress={() => updateDraft('driverId', driver.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {driver.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {employees.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.label}>Employee</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => updateDraft('employeeId', 'all')}
                  style={[
                    styles.chip,
                    (!draft.employeeId || draft.employeeId === 'all') && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      (!draft.employeeId || draft.employeeId === 'all') && styles.chipTextActive,
                    ]}
                  >
                    All Employees
                  </Text>
                </Pressable>
                {employees.slice(0, 20).map((emp) => {
                  const active = draft.employeeId === emp.id;
                  return (
                    <Pressable
                      key={emp.id}
                      onPress={() => updateDraft('employeeId', emp.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {emp.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.label}>Shop / Workplace</Text>
            <TextInput
              value={draft.shop}
              onChangeText={(val) => updateDraft('shop', val)}
              placeholder="Filter by shop name..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Pickup Location</Text>
            <TextInput
              value={draft.pickupLocation}
              onChangeText={(val) => updateDraft('pickupLocation', val)}
              placeholder="Filter by pickup area..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Destination</Text>
            <TextInput
              value={draft.destination}
              onChangeText={(val) => updateDraft('destination', val)}
              placeholder="Filter by destination..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={() => {
              onReset();
              onClose();
            }}
            style={styles.resetBtn}
            accessibilityRole="button"
          >
            <Text style={styles.resetText}>Reset All</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onApply(draft);
              onClose();
            }}
            style={styles.applyBtn}
            accessibilityRole="button"
          >
            <Text style={styles.applyText}>Apply Filters</Text>
          </Pressable>
        </View>
      </View>
  );
}

export function BookingFilterModal({ visible, onClose, ...rest }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <BookingFilterForm onClose={onClose} {...rest} /> : null}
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
    gap: 18,
  },
  section: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateInput: {
    flex: 1,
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
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  quickChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  quickChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  quickChipTextActive: {
    color: COLORS.onPrimary,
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
    paddingVertical: 8,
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
    gap: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
  },
  resetBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  applyBtn: {
    flex: 2,
    minHeight: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
});
