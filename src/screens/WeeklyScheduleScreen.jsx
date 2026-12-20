import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BookingCard } from '../components/bookings/BookingCard';
import { BookingDetailModal } from '../components/bookings/BookingDetailModal';
import { BookingFilterModal } from '../components/bookings/BookingFilterModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { BookingStatusBadge } from '../components/common/StatusBadge';
import { BOOKING_STATUS, DEFAULT_TIMEZONE } from '../constants/collections';
import {
  approveBooking,
  cancelBooking,
  createBooking,
  deleteBooking,
  fetchBookingsByDateRange,
  updateBooking,
} from '../services/bookingsService';
import { buildDriversByIdMap, fetchDrivers } from '../services/driversService';
import { fetchEmployees } from '../services/employeesService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import { filterBookings, getEffectivePickupLocation, getMissingBookingFields } from '../utils/bookingFilters';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatDutyTimeRange,
  formatWeekRangeLabel,
  getMondayOfWeek,
  getTodayDateString,
  getWeekDates,
} from '../utils/dateTime';
import { groupBookingsIntoWeeklyRoster } from '../utils/weeklySchedule';

const DEFAULT_WEEK_FILTERS = {
  search: '',
  date: '',
  status: 'all',
  shop: '',
  pickupLocation: '',
  destination: '',
  dutyTimeWindow: 'all',
  driverId: 'all',
  employeeId: 'all',
};

export function WeeklyScheduleScreen() {
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);
  const [weekMonday, setWeekMonday] = useState(() =>
    getMondayOfWeek(getTodayDateString(DEFAULT_TIMEZONE))
  );
  const [viewMode, setViewMode] = useState('employee'); // 'employee' | 'day'
  const [selectedDay, setSelectedDay] = useState(() => getTodayDateString(DEFAULT_TIMEZONE));

  const [bookings, setBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState(DEFAULT_WEEK_FILTERS);
  const [filterModalVisible, setFilterModalVisible] = useState(false);

  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [savingBooking, setSavingBooking] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday]);
  const weekSunday = weekDates[6]?.date || addDaysToDateString(weekMonday, 6);
  const todayDate = useMemo(() => getTodayDateString(timeZone), [timeZone]);
  const driversById = useMemo(() => buildDriversByIdMap(drivers), [drivers]);

  const fetchWeekData = useCallback(async (mondayYmd) => {
    const sundayYmd = addDaysToDateString(mondayYmd, 6);
    const [settings, weekBookings, driverItems, employeeItems] = await Promise.all([
      fetchAppSettings(),
      fetchBookingsByDateRange(mondayYmd, sundayYmd, 500),
      fetchDrivers(),
      fetchEmployees().catch(() => []),
    ]);
    return { settings, weekBookings, driverItems, employeeItems };
  }, []);

  const loadWeek = useCallback(
    async (targetMonday = weekMonday) => {
      setRefreshing(true);
      setError('');
      try {
        const { settings, weekBookings, driverItems, employeeItems } =
          await fetchWeekData(targetMonday);
        setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
        setBookings(weekBookings);
        setDrivers(driverItems);
        setEmployees(employeeItems);
      } catch (err) {
        setError(err?.message || 'Failed to load weekly schedule.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchWeekData, weekMonday]
  );

  useEffect(() => {
    let mounted = true;
    fetchWeekData(weekMonday)
      .then(({ settings, weekBookings, driverItems, employeeItems }) => {
        if (!mounted) return;
        const activeTz = settings?.timezone || DEFAULT_TIMEZONE;
        setTimeZone(activeTz);
        setBookings(weekBookings);
        setDrivers(driverItems);
        setEmployees(employeeItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load weekly schedule.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [fetchWeekData, weekMonday]);

  function handleChangeWeek(deltaDays) {
    const nextMonday = addDaysToDateString(weekMonday, deltaDays);
    setWeekMonday(nextMonday);
    setSelectedDay(nextMonday);
  }

  function handleJumpCurrentWeek() {
    const currentMon = getMondayOfWeek(todayDate);
    setWeekMonday(currentMon);
    setSelectedDay(todayDate);
  }

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.status !== 'all') count += 1;
    if (filters.driverId !== 'all') count += 1;
    if (filters.employeeId && filters.employeeId !== 'all') count += 1;
    if (filters.dutyTimeWindow !== 'all') count += 1;
    if (filters.shop) count += 1;
    if (filters.pickupLocation) count += 1;
    if (filters.destination) count += 1;
    return count;
  }, [filters]);

  const filteredBookings = useMemo(
    () => filterBookings(bookings, { ...filters, date: '' }),
    [bookings, filters]
  );

  const roster = useMemo(
    () => groupBookingsIntoWeeklyRoster(filteredBookings, weekDates),
    [filteredBookings, weekDates]
  );

  const activeSelectedDay = weekDates.some((d) => d.date === selectedDay)
    ? selectedDay
    : weekDates[0]?.date || weekMonday;

  const selectedDayBookings = useMemo(
    () => filteredBookings.filter((b) => b.bookingDate === activeSelectedDay),
    [filteredBookings, activeSelectedDay]
  );

  async function handleSaveBooking(payload, bookingId) {
    setSavingBooking(true);
    setFeedback(null);
    try {
      if (bookingId) {
        await updateBooking(bookingId, payload);
        setFeedback({ variant: 'success', message: 'Booking updated.' });
      } else {
        await createBooking(payload);
        setFeedback({ variant: 'success', message: 'Booking added to schedule.' });
      }
      setDetailModalVisible(false);
      setSelectedBooking(null);
      await loadWeek(weekMonday);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save booking.',
      });
    } finally {
      setSavingBooking(false);
    }
  }

  async function handleQuickApprove(booking) {
    const missing = getMissingBookingFields(booking);
    if (missing.length > 0) {
      setSelectedBooking(booking);
      setDetailModalVisible(true);
      setFeedback({
        variant: 'warning',
        message: `Complete missing fields (${missing.join(', ')}) before approving.`,
      });
      return;
    }

    setActionLoadingId(booking.id);
    setFeedback(null);
    try {
      await approveBooking(booking.id, booking.driverId);
      setFeedback({
        variant: 'success',
        message: `Approved shift for ${booking.employeeName || 'employee'}.`,
      });
      await loadWeek(weekMonday);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Failed to approve shift.',
      });
    } finally {
      setActionLoadingId('');
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    setFeedback(null);
    try {
      await cancelBooking(cancelTarget.id);
      setCancelTarget(null);
      setDetailModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking cancelled.' });
      await loadWeek(weekMonday);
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
    setFeedback(null);
    try {
      await deleteBooking(deleteTarget.id);
      setDeleteTarget(null);
      setDetailModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking deleted.' });
      await loadWeek(weekMonday);
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to delete booking.',
      });
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <LoadingScreen fullScreen label="Loading weekly schedule..." />;
  }

  return (
    <View style={styles.container}>
      {/* Week Switcher & Controls Header */}
      <View style={styles.header}>
        <View style={styles.weekBar}>
          <Pressable
            onPress={() => handleChangeWeek(-7)}
            style={styles.navIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
          >
            <ChevronLeft size={18} color={COLORS.textPrimary} />
          </Pressable>

          <Pressable
            onPress={handleJumpCurrentWeek}
            style={styles.weekCenter}
            accessibilityRole="button"
            accessibilityLabel="Jump to current week"
          >
            <Text style={styles.weekLabel}>
              {formatWeekRangeLabel(weekMonday, weekSunday)}
            </Text>
            <Text style={styles.weekSub}>
              Mon – Sun · {roster.summary.employeeCount} staff · {roster.summary.totalShifts} shift
              {roster.summary.totalShifts === 1 ? '' : 's'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => handleChangeWeek(7)}
            style={styles.navIconBtn}
            accessibilityRole="button"
            accessibilityLabel="Next week"
          >
            <ChevronRight size={18} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={15} color={COLORS.textMuted} />
            <TextInput
              value={filters.search}
              onChangeText={(val) => setFilters((prev) => ({ ...prev, search: val }))}
              placeholder="Search employee, shop, or area..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
              accessibilityLabel="Search weekly schedule"
            />
          </View>

          <Pressable
            onPress={() => setFilterModalVisible(true)}
            style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
            accessibilityRole="button"
            accessibilityLabel="Filter weekly schedule"
          >
            <SlidersHorizontal
              size={15}
              color={activeFilterCount > 0 ? COLORS.onPrimary : COLORS.textPrimary}
            />
          </Pressable>

          {activeFilterCount > 0 || filters.search ? (
            <Pressable
              onPress={() => setFilters(DEFAULT_WEEK_FILTERS)}
              style={styles.filterBtn}
              accessibilityRole="button"
              accessibilityLabel="Reset weekly filters"
            >
              <RotateCcw size={15} color={COLORS.textSecondary} />
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => loadWeek(weekMonday)}
            disabled={refreshing}
            style={styles.filterBtn}
            accessibilityRole="button"
            accessibilityLabel="Refresh weekly schedule"
          >
            <RefreshCw size={15} color={COLORS.textPrimary} />
          </Pressable>

          <Pressable
            onPress={() => {
              setSelectedBooking({
                bookingDate: viewMode === 'day' ? activeSelectedDay : todayDate,
                status: BOOKING_STATUS.CONFIRMED,
              });
              setDetailModalVisible(true);
            }}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add shift"
          >
            <Plus size={16} color={COLORS.onPrimary} />
          </Pressable>
        </View>

        <View style={styles.modeRow}>
          <View style={styles.modeTabs}>
            <Pressable
              onPress={() => setViewMode('employee')}
              style={[styles.modeTab, viewMode === 'employee' && styles.modeTabActive]}
              accessibilityRole="button"
            >
              <Text
                style={[styles.modeTabText, viewMode === 'employee' && styles.modeTabTextActive]}
              >
                By Employee (Mon–Sun)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('day')}
              style={[styles.modeTab, viewMode === 'day' && styles.modeTabActive]}
              accessibilityRole="button"
            >
              <Text style={[styles.modeTabText, viewMode === 'day' && styles.modeTabTextActive]}>
                By Day
              </Text>
            </Pressable>
          </View>

          {roster.summary.pendingCount > 0 ? (
            <View style={styles.pendingChip}>
              <Text style={styles.pendingChipText}>
                {roster.summary.pendingCount} Pending
              </Text>
            </View>
          ) : null}
        </View>

        {viewMode === 'day' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStrip}
          >
            {weekDates.map((d) => {
              const selected = d.date === activeSelectedDay;
              const counts = roster.dayCounts[d.date] || { total: 0, pending: 0 };
              const isToday = d.date === todayDate;
              return (
                <Pressable
                  key={d.date}
                  onPress={() => setSelectedDay(d.date)}
                  style={[styles.dayPill, selected && styles.dayPillActive]}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.weekdayLong} ${d.dayLabel}`}
                >
                  <Text style={[styles.dayPillWeek, selected && styles.dayPillTextActive]}>
                    {d.weekdayShort}
                    {isToday ? ' •' : ''}
                  </Text>
                  <Text style={[styles.dayPillNum, selected && styles.dayPillTextActive]}>
                    {d.dayNumber}
                  </Text>
                  <Text
                    style={[
                      styles.dayPillCount,
                      selected && styles.dayPillCountActive,
                    ]}
                  >
                    {counts.total} shift{counts.total === 1 ? '' : 's'}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {viewMode === 'employee' ? (
        <FlatList
          data={roster.employeeRows}
          keyExtractor={(row) => row.employeeKey}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadWeek(weekMonday)}
              colors={[COLORS.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.notices}>
              <DemoModeBanner />
              {error ? (
                <AlertBanner variant="error" title="Could not load schedule" message={error} />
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
              icon={CalendarDays}
              title="No bookings scheduled for this week"
              description="Weekly WhatsApp schedules or daily bookings for Monday through Sunday will appear grouped by employee here."
            />
          }
          renderItem={({ item: row }) => (
            <View style={styles.employeeCard}>
              <View style={styles.employeeHeader}>
                <View style={styles.employeeIdentity}>
                  <Text style={styles.employeeName}>{row.employeeName}</Text>
                  <Text style={styles.employeeSub}>
                    {[row.shopName, row.mobileNumber].filter(Boolean).join(' · ') ||
                      'Details pending'}
                  </Text>
                </View>
                <View style={styles.shiftCountBadge}>
                  <Text style={styles.shiftCountText}>
                    {row.totalShifts} day{row.totalShifts === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>

              <View style={styles.daysList}>
                {weekDates.map((dayInfo) => {
                  const dayBookings = row.daysMap[dayInfo.date] || [];
                  const isToday = dayInfo.date === todayDate;

                  if (dayBookings.length === 0) {
                    return (
                      <View key={dayInfo.date} style={styles.offDayRow}>
                        <Text style={[styles.dayColLabel, isToday && styles.todayLabel]}>
                          {dayInfo.weekdayShort} {dayInfo.dayNumber}
                        </Text>
                        <Text style={styles.offDayText}>No shift / Off</Text>
                      </View>
                    );
                  }

                  return (
                    <View key={dayInfo.date} style={styles.activeDayBlock}>
                      <Text style={[styles.dayColLabel, isToday && styles.todayLabel]}>
                        {dayInfo.weekdayShort} {dayInfo.dayNumber}
                      </Text>
                      <View style={styles.dayShiftsCol}>
                        {dayBookings.map((bk) => {
                          const pickup = getEffectivePickupLocation(bk);
                          const isPending = bk.status === BOOKING_STATUS.PENDING_REVIEW;
                          const isBusy = actionLoadingId === bk.id;
                          return (
                            <Pressable
                              key={bk.id}
                              onPress={() => {
                                setSelectedBooking(bk);
                                setDetailModalVisible(true);
                              }}
                              style={styles.shiftBox}
                              accessibilityRole="button"
                            >
                              <View style={styles.shiftTopRow}>
                                <View style={styles.shiftTimeWrap}>
                                  <Clock size={12} color={COLORS.textPrimary} />
                                  <Text style={styles.shiftTimeText}>
                                    {formatDutyTimeRange(bk.dutyStartTime, bk.dutyEndTime)}
                                  </Text>
                                </View>
                                <BookingStatusBadge status={bk.status} />
                              </View>

                              <View style={styles.shiftRouteRow}>
                                <MapPin size={12} color={COLORS.textMuted} />
                                <Text style={styles.shiftRouteText} numberOfLines={1}>
                                  {pickup || 'Pickup missing'} →{' '}
                                  {bk.destination || 'Destination missing'}
                                </Text>
                              </View>

                              {isPending ? (
                                <View style={styles.shiftInlineActions}>
                                  <Pressable
                                    onPress={() => handleQuickApprove(bk)}
                                    disabled={isBusy}
                                    style={styles.inlineApproveBtn}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Approve ${bk.employeeName} on ${dayInfo.weekdayShort}`}
                                  >
                                    <Check size={12} color={COLORS.emeraldText} />
                                    <Text style={styles.inlineApproveText}>Approve</Text>
                                  </Pressable>
                                </View>
                              ) : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={selectedDayBookings}
          keyExtractor={(bk) => bk.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadWeek(weekMonday)}
              colors={[COLORS.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.notices}>
              <DemoModeBanner />
              {error ? (
                <AlertBanner variant="error" title="Could not load schedule" message={error} />
              ) : null}
              {feedback ? (
                <AlertBanner
                  variant={feedback.variant}
                  message={feedback.message}
                  onDismiss={() => setFeedback(null)}
                />
              ) : null}
              <Text style={styles.selectedDayHeading}>
                {formatDisplayDate(activeSelectedDay)}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              compact
              icon={CalendarDays}
              title={`No shifts on ${formatDisplayDate(activeSelectedDay)}`}
              description="Tap + to add a booking for this day or select another day above."
            />
          }
          renderItem={({ item }) => (
            <BookingCard
              booking={item}
              driver={item.driverId ? driversById.get(item.driverId) : null}
              busy={actionLoadingId === item.id}
              onApprove={handleQuickApprove}
              onCancel={(bk) => setCancelTarget(bk)}
              onEdit={(bk) => {
                setSelectedBooking(bk);
                setDetailModalVisible(true);
              }}
              onDelete={(bk) => setDeleteTarget(bk)}
            />
          )}
        />
      )}

      <BookingFilterModal
        visible={filterModalVisible}
        filters={filters}
        todayDate={todayDate}
        drivers={drivers}
        employees={employees}
        onApply={(nextFilters) => setFilters(nextFilters)}
        onReset={() => setFilters(DEFAULT_WEEK_FILTERS)}
        onClose={() => setFilterModalVisible(false)}
      />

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
        visible={Boolean(cancelTarget)}
        title="Cancel booking?"
        message={`Mark the shift for ${
          cancelTarget?.employeeName || 'this employee'
        } on ${formatDisplayDate(cancelTarget?.bookingDate)} as Cancelled?`}
        confirmLabel="Cancel Booking"
        variant="primary"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => (!cancelling ? setCancelTarget(null) : null)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete booking?"
        message={`Delete the booking for ${
          deleteTarget?.employeeName || 'this employee'
        } on ${formatDisplayDate(deleteTarget?.bookingDate)}? This action cannot be undone.`}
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  weekBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekCenter: {
    flex: 1,
    alignItems: 'center',
  },
  weekLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  weekSub: {
    marginTop: 1,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  searchBox: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    paddingVertical: 6,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    padding: 3,
    gap: 3,
  },
  modeTab: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  modeTabActive: {
    backgroundColor: COLORS.surface,
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  modeTabTextActive: {
    color: COLORS.textPrimary,
  },
  pendingChip: {
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: RADIUS.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pendingChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.amberText,
  },
  dayStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  dayPill: {
    minWidth: 74,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
  dayPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dayPillWeek: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  dayPillNum: {
    marginTop: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dayPillTextActive: {
    color: COLORS.onPrimary,
  },
  dayPillCount: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dayPillCountActive: {
    color: '#CBD5E1',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  notices: {
    gap: 10,
  },
  selectedDayHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  employeeCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
  },
  employeeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
    paddingBottom: 8,
  },
  employeeIdentity: {
    flex: 1,
    gap: 2,
  },
  employeeName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  employeeSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  shiftCountBadge: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  shiftCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  daysList: {
    gap: 6,
  },
  offDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: COLORS.bg,
  },
  dayColLabel: {
    width: 62,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  todayLabel: {
    color: COLORS.accent,
  },
  offDayText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  activeDayBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingTop: 2,
  },
  dayShiftsCol: {
    flex: 1,
    gap: 6,
  },
  shiftBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    padding: 9,
    gap: 5,
  },
  shiftTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  shiftTimeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shiftTimeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  shiftRouteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shiftRouteText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  shiftInlineActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  inlineApproveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    backgroundColor: COLORS.emeraldBg,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inlineApproveText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.emeraldText,
  },
});
