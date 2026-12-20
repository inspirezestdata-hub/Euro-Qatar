import DateTimePicker from '@react-native-community/datetimepicker';
import {
  ArrowDownUp,
  ArrowRight,
  Calendar,
  Car,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  FileText,
  MapPin,
  Phone,
  RefreshCw,
  Square,
  Store,
  UserCheck,
  UserMinus,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BookingDetailModal } from '../components/bookings/BookingDetailModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { BookingStatusBadge } from '../components/common/StatusBadge';
import { BOOKING_STATUS, DEFAULT_TIMEZONE } from '../constants/collections';
import { ROUTES } from '../constants/navigation';
import {
  assignBookingsToDriver,
  fetchAssignments,
  unassignBookingFromDriver,
} from '../services/assignmentsService';
import {
  cancelBooking,
  createBooking,
  deleteBooking,
  fetchBookings,
  updateBooking,
} from '../services/bookingsService';
import { fetchDrivers } from '../services/driversService';
import { fetchEmployees } from '../services/employeesService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import {
  computeDriverBookingCounts,
  groupDriverSchedules,
  partitionBookingsByAssignment,
} from '../utils/assignmentUtils';
import {
  getEffectivePickupLocation,
  getMissingBookingFields,
} from '../utils/bookingFilters';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatDutyTimeRange,
  getTodayDateString,
} from '../utils/dateTime';

function parseDateValue(dateStr) {
  const match = typeof dateStr === 'string' && dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function formatPickerDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function AssignmentsScreen({ navigation, route }) {
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);
  const [bookings, setBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [dateScope, setDateScope] = useState('day'); // 'day' | 'all'
  const [selectedDate, setSelectedDate] = useState(() =>
    getTodayDateString(DEFAULT_TIMEZONE)
  );
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [activeTab, setActiveTab] = useState(
    () => route?.params?.initialTab || (route?.params?.driverId ? 'schedules' : 'unassigned')
  );
  const [selectedBookingIds, setSelectedBookingIds] = useState([]);
  const [targetDriverId, setTargetDriverId] = useState('');
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [scheduleDriverFilter, setScheduleDriverFilter] = useState(
    () => route?.params?.driverId || 'all'
  );
  const [sortBy, setSortBy] = useState('time'); // 'time' | 'pickup'

  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [savingBooking, setSavingBooking] = useState(false);

  const [unassignTarget, setUnassignTarget] = useState(null);
  const [unassigning, setUnassigning] = useState(false);
  const [completingId, setCompletingId] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const reportNonceRef = useRef(0);
  const [appliedNonce, setAppliedNonce] = useState(route?.params?.filterNonce || null);
  const incomingNonce = route?.params?.filterNonce || null;
  if (incomingNonce && incomingNonce !== appliedNonce) {
    setAppliedNonce(incomingNonce);
    setScheduleDriverFilter(route.params.driverId || 'all');
    setActiveTab(
      route.params.initialTab || (route.params.driverId ? 'schedules' : 'unassigned')
    );
  }

  const fetchSnapshot = useCallback(async () => {
    const [settings, bookingItems, driverItems, assignmentItems, employeeItems] =
      await Promise.all([
        fetchAppSettings(),
        fetchBookings({ maxResults: 300 }),
        fetchDrivers({ maxResults: 200 }),
        fetchAssignments({ maxResults: 200 }),
        fetchEmployees({ maxResults: 250 }).catch(() => []),
      ]);
    return { settings, bookingItems, driverItems, assignmentItems, employeeItems };
  }, []);

  const loadAssignmentsData = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const { settings, bookingItems, driverItems, assignmentItems, employeeItems } =
        await fetchSnapshot();
      const tz = settings?.timezone || DEFAULT_TIMEZONE;
      setTimeZone(tz);
      setBookings(bookingItems);
      setDrivers(driverItems);
      setAssignments(assignmentItems);
      setEmployees(employeeItems);
    } catch (err) {
      setError(err?.message || 'Failed to load assignments data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchSnapshot]);

  useEffect(() => {
    let mounted = true;
    fetchSnapshot()
      .then(({ settings, bookingItems, driverItems, assignmentItems, employeeItems }) => {
        if (!mounted) return;
        const tz = settings?.timezone || DEFAULT_TIMEZONE;
        setTimeZone(tz);
        setSelectedDate(getTodayDateString(tz));
        setBookings(bookingItems);
        setDrivers(driverItems);
        setAssignments(assignmentItems);
        setEmployees(employeeItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load assignments data.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [fetchSnapshot]);

  const todayDate = useMemo(() => getTodayDateString(timeZone), [timeZone]);

  const scopedBookings = useMemo(() => {
    if (dateScope === 'all') return bookings;
    return bookings.filter((b) => b.bookingDate === selectedDate);
  }, [bookings, dateScope, selectedDate]);

  const scopedAssignments = useMemo(() => {
    if (dateScope === 'all') return assignments;
    return assignments.filter((a) => a.assignmentDate === selectedDate);
  }, [assignments, dateScope, selectedDate]);

  const { unassigned: unassignedBookings, assigned: activeAssignedBookings } = useMemo(
    () => partitionBookingsByAssignment(scopedBookings),
    [scopedBookings]
  );

  const activeDrivers = useMemo(
    () => drivers.filter((d) => d.isActive !== false),
    [drivers]
  );

  const effectiveTargetDriverId = useMemo(() => {
    if (targetDriverId && activeDrivers.some((d) => d.id === targetDriverId)) {
      return targetDriverId;
    }
    return activeDrivers[0]?.id || '';
  }, [activeDrivers, targetDriverId]);

  const driverCounts = useMemo(
    () => computeDriverBookingCounts(scopedBookings, selectedDate),
    [scopedBookings, selectedDate]
  );

  const driverSchedules = useMemo(
    () =>
      groupDriverSchedules(scopedBookings, drivers, scopedAssignments, {
        sortBy,
        driverIdFilter: scheduleDriverFilter,
      }),
    [scopedBookings, drivers, scopedAssignments, sortBy, scheduleDriverFilter]
  );

  const visibleSelectedIds = useMemo(() => {
    const validIds = new Set(unassignedBookings.map((b) => b.id));
    return selectedBookingIds.filter((id) => validIds.has(id));
  }, [selectedBookingIds, unassignedBookings]);

  const allUnassignedSelected =
    unassignedBookings.length > 0 && visibleSelectedIds.length === unassignedBookings.length;

  function toggleBookingSelection(bookingId) {
    setSelectedBookingIds((prev) =>
      prev.includes(bookingId) ? prev.filter((id) => id !== bookingId) : [...prev, bookingId]
    );
  }

  function handleToggleSelectAll() {
    if (allUnassignedSelected) {
      setSelectedBookingIds([]);
    } else {
      setSelectedBookingIds(unassignedBookings.map((b) => b.id));
    }
  }

  function handleStepDate(deltaDays) {
    setDateScope('day');
    setSelectedDate((prev) => addDaysToDateString(prev, deltaDays));
    setSelectedBookingIds([]);
  }

  async function handleAssignSelected() {
    if (!effectiveTargetDriverId || visibleSelectedIds.length === 0) return;

    setAssigning(true);
    setFeedback(null);
    try {
      await assignBookingsToDriver({
        driverId: effectiveTargetDriverId,
        bookingIds: visibleSelectedIds,
        bookings: unassignedBookings,
        assignmentDate: dateScope === 'day' ? selectedDate : '',
        notes: assignmentNotes,
      });
      const driverName =
        activeDrivers.find((d) => d.id === effectiveTargetDriverId)?.name || 'driver';
      const count = visibleSelectedIds.length;
      setSelectedBookingIds([]);
      setAssignmentNotes('');
      setFeedback({
        variant: 'success',
        message: `Assigned ${count} booking${count === 1 ? '' : 's'} to ${driverName}.`,
      });
      await loadAssignmentsData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to assign selected bookings.',
      });
    } finally {
      setAssigning(false);
    }
  }

  async function handleConfirmUnassign() {
    if (!unassignTarget) return;
    setUnassigning(true);
    setFeedback(null);
    try {
      await unassignBookingFromDriver({
        booking: unassignTarget,
        assignmentId: unassignTarget.assignmentId,
      });
      setFeedback({
        variant: 'success',
        message: `Removed ${unassignTarget.employeeName || 'booking'} from driver schedule.`,
      });
      setUnassignTarget(null);
      await loadAssignmentsData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to unassign booking.',
      });
    } finally {
      setUnassigning(false);
    }
  }

  async function handleMarkCompleted(booking) {
    setCompletingId(booking.id);
    setFeedback(null);
    try {
      await updateBooking(booking.id, {
        ...booking,
        status: BOOKING_STATUS.COMPLETED,
      });
      setFeedback({
        variant: 'success',
        message: `Marked ${booking.employeeName || 'trip'} as completed.`,
      });
      await loadAssignmentsData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to update booking status.',
      });
    } finally {
      setCompletingId('');
    }
  }

  async function handleSaveBooking(payload, bookingId) {
    setSavingBooking(true);
    setFeedback(null);
    try {
      if (bookingId) {
        await updateBooking(bookingId, payload);
        setFeedback({ variant: 'success', message: 'Booking updated.' });
      } else {
        await createBooking(payload);
        setFeedback({ variant: 'success', message: 'Booking created.' });
      }
      setDetailModalVisible(false);
      setSelectedBooking(null);
      await loadAssignmentsData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save booking.',
      });
    } finally {
      setSavingBooking(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget.id);
      setCancelTarget(null);
      setDetailModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking cancelled.' });
      await loadAssignmentsData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to cancel booking.',
      });
    } finally {
      setCancelling(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBooking(deleteTarget.id);
      setDeleteTarget(null);
      setDetailModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking deleted.' });
      await loadAssignmentsData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to delete booking.',
      });
    } finally {
      setDeleting(false);
    }
  }

  const handleOpenDriverReport = useCallback(
    (driverId) => {
      reportNonceRef.current += 1;
      navigation?.navigate?.(ROUTES.REPORTS, {
        reportType: 'driver',
        driverId,
        date: dateScope === 'day' ? selectedDate : todayDate,
        reportNonce: reportNonceRef.current,
      });
    },
    [dateScope, navigation, selectedDate, todayDate]
  );

  if (loading) {
    return <LoadingScreen fullScreen label="Loading driver assignments..." />;
  }

  return (
    <View style={styles.container}>
      {/* Sticky Date & Mode Header */}
      <View style={styles.header}>
        <View style={styles.dateBar}>
          <Pressable
            onPress={() => handleStepDate(-1)}
            style={styles.dateNavBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous day"
          >
            <ChevronLeft size={16} color={COLORS.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              setDateScope('day');
              setShowDatePicker(true);
            }}
            style={[styles.dateCenterBtn, dateScope === 'day' && styles.dateCenterActive]}
            accessibilityRole="button"
            accessibilityLabel="Pick assignment date"
          >
            <Calendar
              size={14}
              color={dateScope === 'day' ? COLORS.accent : COLORS.textMuted}
            />
            <Text
              style={[
                styles.dateCenterText,
                dateScope === 'day' && styles.dateCenterTextActive,
              ]}
            >
              {selectedDate === todayDate
                ? `Today · ${formatDisplayDate(selectedDate)}`
                : formatDisplayDate(selectedDate)}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleStepDate(1)}
            style={styles.dateNavBtn}
            accessibilityRole="button"
            accessibilityLabel="Next day"
          >
            <ChevronRight size={16} color={COLORS.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              setDateScope((prev) => (prev === 'all' ? 'day' : 'all'));
              setSelectedBookingIds([]);
            }}
            style={[styles.allDatesChip, dateScope === 'all' && styles.allDatesChipActive]}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.allDatesText,
                dateScope === 'all' && styles.allDatesTextActive,
              ]}
            >
              All Dates
            </Text>
          </Pressable>

          <Pressable
            onPress={loadAssignmentsData}
            disabled={refreshing}
            style={styles.dateNavBtn}
            accessibilityRole="button"
            accessibilityLabel="Refresh assignments"
          >
            <RefreshCw size={15} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.tabsRow}>
          <Pressable
            onPress={() => setActiveTab('unassigned')}
            style={[styles.tabBtn, activeTab === 'unassigned' && styles.tabBtnActive]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.tabText, activeTab === 'unassigned' && styles.tabTextActive]}
            >
              Unassigned ({unassignedBookings.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('schedules')}
            style={[styles.tabBtn, activeTab === 'schedules' && styles.tabBtnActive]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.tabText, activeTab === 'schedules' && styles.tabTextActive]}
            >
              Driver Schedules ({activeAssignedBookings.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {showDatePicker ? (
        <DateTimePicker
          value={parseDateValue(selectedDate)}
          mode="date"
          display="default"
          onChange={(event, pickedDate) => {
            if (Platform.OS !== 'ios') {
              setShowDatePicker(false);
            }
            if (event?.type === 'dismissed' || !pickedDate) return;
            setDateScope('day');
            setSelectedDate(formatPickerDate(pickedDate));
            setSelectedBookingIds([]);
          }}
        />
      ) : null}

      {activeTab === 'unassigned' ? (
        <View style={styles.tabBody}>
          {/* Driver Picker & Bulk Assign Bar */}
          <View style={styles.assignPanel}>
            <View style={styles.assignPanelTop}>
              <Text style={styles.assignPanelTitle}>
                1. Select Active Driver ({activeDrivers.length})
              </Text>
              {unassignedBookings.length > 0 ? (
                <Pressable
                  onPress={handleToggleSelectAll}
                  style={styles.selectAllBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.selectAllText}>
                    {allUnassignedSelected ? 'Clear Selection' : 'Select All'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {activeDrivers.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.driverChipsRow}
              >
                {activeDrivers.map((drv) => {
                  const selected = drv.id === effectiveTargetDriverId;
                  const tripCount = driverCounts[drv.id]?.total || 0;
                  return (
                    <Pressable
                      key={drv.id}
                      onPress={() => setTargetDriverId(drv.id)}
                      style={[styles.driverChip, selected && styles.driverChipActive]}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.driverChipName,
                          selected && styles.driverChipNameActive,
                        ]}
                      >
                        {drv.name}
                      </Text>
                      <Text
                        style={[
                          styles.driverChipMeta,
                          selected && styles.driverChipMetaActive,
                        ]}
                      >
                        {drv.vehicleNumber || 'No Plate'} · {tripCount} trip
                        {tripCount === 1 ? '' : 's'}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Pressable
                onPress={() =>
                  navigation?.navigate?.(ROUTES.MAIN_TABS, { screen: ROUTES.DRIVERS })
                }
                style={styles.noDriverBanner}
                accessibilityRole="button"
              >
                <Text style={styles.noDriverText}>
                  No active drivers available. Tap here to add or activate a driver.
                </Text>
              </Pressable>
            )}

            {visibleSelectedIds.length > 0 ? (
              <View style={styles.assignActionRow}>
                <TextInput
                  value={assignmentNotes}
                  onChangeText={setAssignmentNotes}
                  placeholder="Optional route note..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.noteInput}
                />
                <Pressable
                  onPress={handleAssignSelected}
                  disabled={assigning || !effectiveTargetDriverId}
                  style={[
                    styles.assignCtaBtn,
                    (assigning || !effectiveTargetDriverId) && styles.disabled,
                  ]}
                  accessibilityRole="button"
                >
                  <UserCheck size={15} color={COLORS.onPrimary} />
                  <Text style={styles.assignCtaText}>
                    {assigning
                      ? 'Assigning...'
                      : `Assign ${visibleSelectedIds.length} Booking${
                          visibleSelectedIds.length === 1 ? '' : 's'
                        }`}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          <FlatList
            data={unassignedBookings}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={loadAssignmentsData} />
            }
            ListHeaderComponent={
              <View style={styles.banners}>
                <DemoModeBanner />
                {error ? (
                  <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
                ) : null}
                {feedback ? (
                  <AlertBanner
                    variant={feedback.variant}
                    message={feedback.message}
                    onDismiss={() => setFeedback(null)}
                  />
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <EmptyState
                icon={UserCheck}
                title="No unassigned bookings"
                message={
                  dateScope === 'day'
                    ? `All active bookings for ${formatDisplayDate(selectedDate)} already have drivers assigned, or switch to All Dates.`
                    : 'All active bookings currently have assigned drivers.'
                }
                actionLabel={dateScope === 'day' ? 'Show All Dates' : 'View Schedules'}
                onAction={() => {
                  if (dateScope === 'day') setDateScope('all');
                  else setActiveTab('schedules');
                }}
              />
            }
            renderItem={({ item }) => {
              const checked = visibleSelectedIds.includes(item.id);
              const missing = getMissingBookingFields(item);
              const pickup = getEffectivePickupLocation(item);
              return (
                <Pressable
                  onPress={() => toggleBookingSelection(item.id)}
                  style={[styles.bookingCard, checked && styles.bookingCardSelected]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                >
                  <View style={styles.bookingTop}>
                    <View style={styles.checkWrap}>
                      {checked ? (
                        <CheckSquare size={20} color={COLORS.accent} />
                      ) : (
                        <Square size={20} color={COLORS.textMuted} />
                      )}
                      <View style={styles.bookingTitleCol}>
                        <Text style={styles.empName}>
                          {item.employeeName || 'Unnamed Employee'}
                        </Text>
                        <Text style={styles.shopText}>
                          {item.shopName || 'Shop not specified'}
                        </Text>
                      </View>
                    </View>
                    <BookingStatusBadge status={item.status} />
                  </View>

                  <View style={styles.bookingMetaGrid}>
                    <View style={styles.metaLine}>
                      <Clock size={13} color={COLORS.textMuted} />
                      <Text style={styles.metaText}>
                        {formatDutyTimeRange(item.dutyStartTime, item.dutyEndTime)}
                        {dateScope === 'all' && item.bookingDate
                          ? ` · ${formatDisplayDate(item.bookingDate)}`
                          : ''}
                      </Text>
                    </View>

                    <View style={styles.metaLine}>
                      <MapPin size={13} color={COLORS.textMuted} />
                      <Text style={styles.metaText} numberOfLines={2}>
                        {pickup || 'Pickup TBA'} → {item.destination || 'Destination TBA'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bookingBottomRow}>
                    <View style={styles.phoneWrap}>
                      <Phone size={12} color={COLORS.textMuted} />
                      <Text style={styles.phoneText}>{item.mobileNumber || 'No mobile'}</Text>
                      {missing.length > 0 ? (
                        <Text style={styles.missingText}>
                          · Missing {missing.length} field{missing.length === 1 ? '' : 's'}
                        </Text>
                      ) : null}
                    </View>

                    <Pressable
                      onPress={() => {
                        setSelectedBooking(item);
                        setDetailModalVisible(true);
                      }}
                      style={styles.inlineEditBtn}
                      accessibilityRole="button"
                    >
                      <Edit3 size={12} color={COLORS.textSecondary} />
                      <Text style={styles.inlineEditText}>Edit</Text>
                    </Pressable>
                  </View>
                </Pressable>
              );
            }}
          />
        </View>
      ) : (
        <View style={styles.tabBody}>
          {/* Schedules Controls: Driver Filter & Sort Toggle */}
          <View style={styles.scheduleControls}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              <Pressable
                onPress={() => setScheduleDriverFilter('all')}
                style={[
                  styles.filterChip,
                  scheduleDriverFilter === 'all' && styles.filterChipActive,
                ]}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.filterChipText,
                    scheduleDriverFilter === 'all' && styles.filterChipTextActive,
                  ]}
                >
                  All Drivers
                </Text>
              </Pressable>

              {drivers.map((drv) => {
                const selected = scheduleDriverFilter === drv.id;
                const count = driverCounts[drv.id]?.total || 0;
                return (
                  <Pressable
                    key={drv.id}
                    onPress={() => setScheduleDriverFilter(drv.id)}
                    style={[styles.filterChip, selected && styles.filterChipActive]}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selected && styles.filterChipTextActive,
                      ]}
                    >
                      {drv.name} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>Order Stops:</Text>
              <Pressable
                onPress={() => setSortBy('time')}
                style={[styles.sortPill, sortBy === 'time' && styles.sortPillActive]}
                accessibilityRole="button"
              >
                <Clock
                  size={12}
                  color={sortBy === 'time' ? COLORS.onPrimary : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.sortPillText,
                    sortBy === 'time' && styles.sortPillTextActive,
                  ]}
                >
                  By Duty Time
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSortBy('pickup')}
                style={[styles.sortPill, sortBy === 'pickup' && styles.sortPillActive]}
                accessibilityRole="button"
              >
                <ArrowDownUp
                  size={12}
                  color={sortBy === 'pickup' ? COLORS.onPrimary : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.sortPillText,
                    sortBy === 'pickup' && styles.sortPillTextActive,
                  ]}
                >
                  By Pickup Location
                </Text>
              </Pressable>
            </View>
          </View>

          <FlatList
            data={driverSchedules}
            keyExtractor={(item) => item.driver.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={loadAssignmentsData} />
            }
            ListHeaderComponent={
              <View style={styles.banners}>
                <DemoModeBanner />
                {error ? (
                  <AlertBanner variant="error" message={error} onDismiss={() => setError('')} />
                ) : null}
                {feedback ? (
                  <AlertBanner
                    variant={feedback.variant}
                    message={feedback.message}
                    onDismiss={() => setFeedback(null)}
                  />
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <EmptyState
                icon={Car}
                title="No assigned driver schedules"
                message={
                  scheduleDriverFilter !== 'all'
                    ? 'This driver has no scheduled trips in the selected date range.'
                    : 'Select unassigned bookings and assign them to an active driver.'
                }
                actionLabel={
                  scheduleDriverFilter !== 'all' ? 'Show All Drivers' : 'Assign Bookings'
                }
                onAction={() => {
                  if (scheduleDriverFilter !== 'all') {
                    setScheduleDriverFilter('all');
                  } else {
                    setActiveTab('unassigned');
                  }
                }}
              />
            }
            renderItem={({ item: schedule }) => (
              <View style={styles.driverScheduleCard}>
                <View style={styles.scheduleCardHeader}>
                  <View style={styles.driverHeaderInfo}>
                    <Text style={styles.scheduleDriverName}>{schedule.driver.name}</Text>
                    <Text style={styles.scheduleDriverSub}>
                      {[
                        schedule.driver.vehicleNumber || 'No Plate',
                        schedule.driver.vehicleType,
                        schedule.driver.mobileNumber,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>

                  <View style={styles.scheduleHeaderRight}>
                    <View style={styles.tripTotalPill}>
                      <Text style={styles.tripTotalText}>
                        {schedule.totalCount} trip{schedule.totalCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => handleOpenDriverReport(schedule.driver.id)}
                      style={styles.pdfBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Open PDF report for ${schedule.driver.name}`}
                    >
                      <FileText size={13} color={COLORS.accent} />
                      <Text style={styles.pdfBtnText}>PDF</Text>
                    </Pressable>
                  </View>
                </View>

                {schedule.assignmentNotes ? (
                  <View style={styles.notesBanner}>
                    <Text style={styles.notesBannerText}>Note: {schedule.assignmentNotes}</Text>
                  </View>
                ) : null}

                <View style={styles.stopsList}>
                  {schedule.bookings.map((bk, index) => {
                    const pickup = getEffectivePickupLocation(bk);
                    const isCompleted = bk.status === BOOKING_STATUS.COMPLETED;
                    const isCompleting = completingId === bk.id;

                    return (
                      <View
                        key={bk.id}
                        style={[styles.stopRow, index > 0 && styles.stopRowDivider]}
                      >
                        <View style={styles.stopHeader}>
                          <View style={styles.stopTitleGroup}>
                            <View style={styles.stopIndexBadge}>
                              <Text style={styles.stopIndexText}>{index + 1}</Text>
                            </View>
                            <View style={styles.stopTitleTextCol}>
                              <Text style={styles.stopEmpName}>
                                {bk.employeeName || 'Unnamed Employee'}
                              </Text>
                              <View style={styles.stopSubRow}>
                                <Store size={12} color={COLORS.textMuted} />
                                <Text style={styles.stopSubText}>
                                  {bk.shopName || 'No shop'} · {bk.mobileNumber || 'No mobile'}
                                </Text>
                              </View>
                            </View>
                          </View>
                          <BookingStatusBadge status={bk.status} />
                        </View>

                        <View style={styles.stopRouteBox}>
                          <View style={styles.metaLine}>
                            <Clock size={12} color={COLORS.textMuted} />
                            <Text style={styles.stopRouteText}>
                              {formatDutyTimeRange(bk.dutyStartTime, bk.dutyEndTime)}
                              {dateScope === 'all' && bk.bookingDate
                                ? ` · ${formatDisplayDate(bk.bookingDate)}`
                                : ''}
                            </Text>
                          </View>

                          <View style={styles.metaLine}>
                            <MapPin size={12} color={COLORS.textMuted} />
                            <Text style={styles.stopRouteText} numberOfLines={2}>
                              {pickup || 'Pickup TBA'}
                            </Text>
                            <ArrowRight size={12} color={COLORS.textMuted} />
                            <Text style={styles.stopRouteText} numberOfLines={2}>
                              {bk.destination || 'Destination TBA'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.stopActions}>
                          <Pressable
                            onPress={() => {
                              setSelectedBooking(bk);
                              setDetailModalVisible(true);
                            }}
                            style={styles.stopActionBtn}
                            accessibilityRole="button"
                          >
                            <Edit3 size={13} color={COLORS.textPrimary} />
                            <Text style={styles.stopActionText}>Edit</Text>
                          </Pressable>

                          {!isCompleted ? (
                            <Pressable
                              onPress={() => handleMarkCompleted(bk)}
                              disabled={isCompleting}
                              style={[
                                styles.stopCompleteBtn,
                                isCompleting && styles.disabled,
                              ]}
                              accessibilityRole="button"
                            >
                              <Check size={13} color={COLORS.emeraldText} />
                              <Text style={styles.stopCompleteText}>
                                {isCompleting ? '...' : 'Complete'}
                              </Text>
                            </Pressable>
                          ) : null}

                          {!isCompleted ? (
                            <Pressable
                              onPress={() => setUnassignTarget(bk)}
                              style={styles.stopUnassignBtn}
                              accessibilityRole="button"
                            >
                              <UserMinus size={13} color={COLORS.amberText} />
                              <Text style={styles.stopUnassignText}>Unassign</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          />
        </View>
      )}

      <BookingDetailModal
        visible={detailModalVisible}
        booking={selectedBooking}
        drivers={drivers}
        employees={employees}
        timeZone={timeZone}
        saving={savingBooking}
        onSave={handleSaveBooking}
        onCancel={(target) => setCancelTarget(target)}
        onDelete={(target) => setDeleteTarget(target)}
        onClose={() => {
          if (!savingBooking) {
            setDetailModalVisible(false);
            setSelectedBooking(null);
          }
        }}
      />

      <ConfirmDialog
        visible={Boolean(unassignTarget)}
        title="Unassign Booking"
        message={`Remove ${unassignTarget?.employeeName || 'this booking'} from this driver's schedule and return it to Confirmed?`}
        confirmLabel="Unassign"
        variant="primary"
        loading={unassigning}
        onConfirm={handleConfirmUnassign}
        onCancel={() => (!unassigning ? setUnassignTarget(null) : null)}
      />

      <ConfirmDialog
        visible={Boolean(cancelTarget)}
        title="Cancel booking?"
        message={`Mark the booking for ${cancelTarget?.employeeName || 'this employee'} as Cancelled?`}
        confirmLabel="Cancel Booking"
        variant="primary"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => (!cancelling ? setCancelTarget(null) : null)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete booking?"
        message={`Delete the booking for ${deleteTarget?.employeeName || 'this employee'}? This action cannot be undone.`}
        confirmLabel="Delete Booking"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => (!deleting ? setDeleteTarget(null) : null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateNavBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenterBtn: {
    flex: 1,
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 8,
  },
  dateCenterActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.blueBorder,
  },
  dateCenterText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  dateCenterTextActive: {
    color: COLORS.accent,
  },
  allDatesChip: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allDatesChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  allDatesText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  allDatesTextActive: {
    color: COLORS.onPrimary,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.onPrimary,
  },
  tabBody: {
    flex: 1,
  },
  assignPanel: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  assignPanelTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  assignPanelTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  selectAllBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  selectAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
  },
  driverChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  driverChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    gap: 2,
  },
  driverChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  driverChipName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  driverChipNameActive: {
    color: COLORS.onPrimary,
  },
  driverChipMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  driverChipMetaActive: {
    color: '#CBD5E1',
  },
  noDriverBanner: {
    padding: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
  },
  noDriverText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.amberText,
  },
  assignActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 4,
  },
  noteInput: {
    flex: 1,
    height: 38,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  assignCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accent,
  },
  assignCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  banners: {
    gap: 8,
  },
  bookingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 8,
  },
  bookingCardSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentSoft,
  },
  bookingTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  checkWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bookingTitleCol: {
    flex: 1,
    gap: 2,
  },
  empName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  shopText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  bookingMetaGrid: {
    gap: 4,
    paddingLeft: 30,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  bookingBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 30,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  phoneWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  phoneText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  missingText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.amberText,
  },
  inlineEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  inlineEditText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  scheduleControls: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  filterChipsRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.onPrimary,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sortLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  sortPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  sortPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  sortPillTextActive: {
    color: COLORS.onPrimary,
  },
  driverScheduleCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  scheduleCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  driverHeaderInfo: {
    flex: 1,
    gap: 3,
  },
  scheduleDriverName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  scheduleDriverSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  scheduleHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tripTotalPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tripTotalText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.blueBorder,
  },
  pdfBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accent,
  },
  notesBanner: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  notesBannerText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  stopsList: {
    gap: 10,
  },
  stopRow: {
    gap: 8,
  },
  stopRowDivider: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  stopHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  stopTitleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  stopIndexBadge: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stopIndexText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  stopTitleTextCol: {
    flex: 1,
    gap: 2,
  },
  stopEmpName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  stopSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stopSubText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  stopRouteBox: {
    paddingLeft: 30,
    gap: 3,
  },
  stopRouteText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  stopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 30,
  },
  stopActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  stopActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  stopCompleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    backgroundColor: COLORS.emeraldBg,
  },
  stopCompleteText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
  stopUnassignBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    backgroundColor: COLORS.amberBg,
  },
  stopUnassignText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.amberText,
  },
  disabled: {
    opacity: 0.6,
  },
});
