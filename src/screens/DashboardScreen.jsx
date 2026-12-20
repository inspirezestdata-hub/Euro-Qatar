import {
  AlertTriangle,
  CalendarClock,
  CarFront,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  MessageSquareText,
  Plus,
  RefreshCw,
  Route,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BookingDetailModal } from '../components/bookings/BookingDetailModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { BookingStatusBadge, ParsingStatusBadge } from '../components/common/StatusBadge';
import { SummaryCard } from '../components/dashboard/SummaryCard';
import { BOOKING_STATUS, DEFAULT_TIMEZONE } from '../constants/collections';
import { ROUTES } from '../constants/navigation';
import {
  approveBooking,
  cancelBooking,
  createBooking,
  deleteBooking,
  fetchPendingReviewBookings,
  fetchTodayBookings,
  updateBooking,
} from '../services/bookingsService';
import { buildDriversByIdMap, fetchDrivers } from '../services/driversService';
import { fetchEmployees } from '../services/employeesService';
import { fetchRecentIncomingMessages } from '../services/messagesService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import {
  bookingRequiresAttention,
  computeDashboardMetrics,
  getEffectivePickupLocation,
  getMissingBookingFields,
  getUpcomingTodayBookings,
} from '../utils/bookingFilters';
import {
  formatDisplayDate,
  formatDutyTimeRange,
  formatTimestampDisplay,
  getTodayDateString,
} from '../utils/dateTime';

export function DashboardScreen({ navigation }) {
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);
  const [todayBookings, setTodayBookings] = useState([]);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [recentMessages, setRecentMessages] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [savingBooking, setSavingBooking] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchDashboardSnapshot = useCallback(async () => {
    const settings = await fetchAppSettings();
    const activeTimeZone = settings?.timezone || DEFAULT_TIMEZONE;
    const todayDate = getTodayDateString(activeTimeZone);

    const [todayItems, pendingItems, driverItems, messageItems, employeeItems] =
      await Promise.all([
        fetchTodayBookings(todayDate),
        fetchPendingReviewBookings(30),
        fetchDrivers(),
        fetchRecentIncomingMessages(5),
        fetchEmployees().catch(() => []),
      ]);

    return { activeTimeZone, todayItems, pendingItems, driverItems, messageItems, employeeItems };
  }, []);

  const loadDashboardData = useCallback(async () => {
    setRefreshing(true);
    setError('');

    try {
      const data = await fetchDashboardSnapshot();
      setTimeZone(data.activeTimeZone);
      setTodayBookings(data.todayItems);
      setPendingBookings(data.pendingItems);
      setDrivers(data.driverItems);
      setRecentMessages(data.messageItems);
      setEmployees(data.employeeItems);
    } catch (err) {
      setError(err?.message || 'Failed to load dashboard data from Firestore.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchDashboardSnapshot]);

  useEffect(() => {
    let mounted = true;
    fetchDashboardSnapshot()
      .then((data) => {
        if (!mounted) return;
        setTimeZone(data.activeTimeZone);
        setTodayBookings(data.todayItems);
        setPendingBookings(data.pendingItems);
        setDrivers(data.driverItems);
        setRecentMessages(data.messageItems);
        setEmployees(data.employeeItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load dashboard data from Firestore.');
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [fetchDashboardSnapshot]);

  const todayDate = useMemo(() => getTodayDateString(timeZone), [timeZone]);
  const activeDrivers = useMemo(
    () => drivers.filter((driver) => driver.isActive !== false),
    [drivers]
  );
  const driversById = useMemo(() => buildDriversByIdMap(drivers), [drivers]);

  const metrics = useMemo(
    () => computeDashboardMetrics(todayBookings, pendingBookings, activeDrivers),
    [todayBookings, pendingBookings, activeDrivers]
  );

  const upcomingPickups = useMemo(
    () => getUpcomingTodayBookings(todayBookings, timeZone),
    [todayBookings, timeZone]
  );

  const attentionItems = useMemo(() => {
    const merged = new Map();
    for (const b of pendingBookings) {
      merged.set(b.id, b);
    }
    for (const b of todayBookings) {
      if (bookingRequiresAttention(b)) {
        merged.set(b.id, b);
      }
    }
    return Array.from(merged.values()).slice(0, 8);
  }, [pendingBookings, todayBookings]);

  function openFilteredBookings(initialFilters) {
    navigation.navigate(ROUTES.BOOKINGS, {
      initialFilters,
      filterNonce: Date.now(),
    });
  }

  async function handleSaveBooking(payload, bookingId) {
    setSavingBooking(true);
    setFeedback(null);
    try {
      if (bookingId) {
        await updateBooking(bookingId, payload);
        setFeedback({ variant: 'success', message: 'Booking updated successfully.' });
      } else {
        await createBooking(payload);
        setFeedback({ variant: 'success', message: 'New booking created.' });
      }
      setModalVisible(false);
      setSelectedBooking(null);
      await loadDashboardData({ isRefresh: true });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save booking changes.',
      });
    } finally {
      setSavingBooking(false);
    }
  }

  async function handleQuickApprove(booking) {
    const missing = getMissingBookingFields(booking);
    if (missing.length > 0) {
      setSelectedBooking(booking);
      setModalVisible(true);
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
        message: `Booking for ${booking.employeeName || 'employee'} approved.`,
      });
      await loadDashboardData({ isRefresh: true });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Failed to approve booking.',
      });
    } finally {
      setActionLoadingId('');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteBooking(deleteTarget.id);
      setDeleteTarget(null);
      setModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking deleted.' });
      await loadDashboardData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to delete booking.',
      });
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    setFeedback(null);
    try {
      await cancelBooking(cancelTarget.id);
      setCancelTarget(null);
      setModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking cancelled.' });
      await loadDashboardData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to cancel booking.',
      });
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return <LoadingScreen fullScreen label="Loading operations dashboard..." />;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboardData({ isRefresh: true })}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Top Bar */}
        <View style={styles.topHeader}>
          <View style={styles.headerMeta}>
            <Text style={styles.pageTitle}>Operations Dashboard</Text>
            <Text style={styles.dateSubtitle}>
              {formatDisplayDate(todayDate)} · {timeZone}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => loadDashboardData({ isRefresh: true })}
              disabled={refreshing}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Refresh dashboard"
            >
              <RefreshCw size={18} color={COLORS.textPrimary} />
            </Pressable>
            <Pressable
              onPress={() => {
                setSelectedBooking(null);
                setModalVisible(true);
              }}
              style={styles.addBtn}
              accessibilityRole="button"
              accessibilityLabel="Add Booking"
            >
              <Plus size={16} color={COLORS.onPrimary} />
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>

        {error ? (
          <AlertBanner variant="error" title="Could not load dashboard" message={error} />
        ) : null}

        <DemoModeBanner />

        {feedback ? (
          <AlertBanner
            variant={feedback.variant}
            message={feedback.message}
            onDismiss={() => setFeedback(null)}
          />
        ) : null}

        {/* Summary Cards */}
        <View style={styles.kpiGrid}>
          <SummaryCard
            title="Bookings Today"
            value={metrics.totalToday}
            subtitle="Excludes cancelled"
            icon={ClipboardList}
            onPress={() => openFilteredBookings({ date: todayDate })}
            style={styles.kpiHalf}
          />
          <SummaryCard
            title="Pending Review"
            value={metrics.pendingReview}
            subtitle="Needs confirmation"
            icon={AlertTriangle}
            accentTone="amber"
            onPress={() => openFilteredBookings({ status: BOOKING_STATUS.PENDING_REVIEW })}
            style={styles.kpiHalf}
          />
          <SummaryCard
            title="Confirmed"
            value={metrics.confirmed}
            subtitle="Ready for dispatch"
            icon={CheckCircle2}
            accentTone="blue"
            onPress={() =>
              openFilteredBookings({ date: todayDate, status: BOOKING_STATUS.CONFIRMED })
            }
            style={styles.kpiHalf}
          />
          <SummaryCard
            title="Assigned"
            value={metrics.assigned}
            subtitle="Linked to drivers"
            icon={Route}
            accentTone="indigo"
            onPress={() =>
              openFilteredBookings({ date: todayDate, status: BOOKING_STATUS.ASSIGNED })
            }
            style={styles.kpiHalf}
          />
        </View>

        <SummaryCard
          title="Active Drivers"
          value={metrics.activeDrivers}
          subtitle="Available in fleet roster"
          icon={CarFront}
          accentTone="emerald"
          onPress={() => navigation.navigate(ROUTES.DRIVERS)}
        />

        {/* Quick Actions */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Quick Actions</Text>
          <View style={styles.quickActionsRow}>
            <Pressable
              onPress={() => openFilteredBookings({})}
              style={styles.quickBtn}
              accessibilityRole="button"
            >
              <ClipboardList size={15} color={COLORS.textPrimary} />
              <Text style={styles.quickBtnText}>All Bookings</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                openFilteredBookings({ status: BOOKING_STATUS.PENDING_REVIEW })
              }
              style={[styles.quickBtn, styles.quickBtnAmber]}
              accessibilityRole="button"
            >
              <ClipboardCheck size={15} color={COLORS.amberText} />
              <Text style={[styles.quickBtnText, { color: COLORS.amberText }]}>
                Pending ({metrics.pendingReview})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate(ROUTES.INBOX)}
              style={styles.quickBtn}
              accessibilityRole="button"
            >
              <MessageSquareText size={15} color={COLORS.textPrimary} />
              <Text style={styles.quickBtnText}>WhatsApp Inbox</Text>
            </Pressable>
          </View>
        </View>

        {/* Bookings Requiring Attention */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <AlertTriangle size={16} color={COLORS.amberText} />
              <Text style={styles.cardTitle}>Bookings Requiring Attention</Text>
            </View>
            <Pressable
              onPress={() =>
                openFilteredBookings({ status: BOOKING_STATUS.PENDING_REVIEW })
              }
            >
              <Text style={styles.linkText}>Queue</Text>
            </Pressable>
          </View>

          {attentionItems.length === 0 ? (
            <Text style={styles.mutedBody}>
              All active bookings are verified and complete.
            </Text>
          ) : (
            <View style={styles.itemsList}>
              {attentionItems.map((booking) => {
                const missing = getMissingBookingFields(booking);
                const isBusy = actionLoadingId === booking.id;
                return (
                  <View key={booking.id} style={styles.attentionRow}>
                    <View style={styles.attentionInfo}>
                      <Text style={styles.rowTitle}>
                        {booking.employeeName || 'Missing Employee Name'}
                      </Text>
                      <Text style={styles.rowSubtitle}>
                        {formatDisplayDate(booking.bookingDate)} ·{' '}
                        {formatDutyTimeRange(booking.dutyStartTime, booking.dutyEndTime)}
                      </Text>
                      {missing.length > 0 ? (
                        <Text style={styles.missingText}>
                          Missing: {missing.join(', ')}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.attentionBtns}>
                      {booking.status === BOOKING_STATUS.PENDING_REVIEW ? (
                        <Pressable
                          onPress={() => handleQuickApprove(booking)}
                          disabled={isBusy}
                          style={styles.miniApproveBtn}
                          accessibilityRole="button"
                        >
                          <Check size={14} color={COLORS.emeraldText} />
                          <Text style={styles.miniApproveText}>Approve</Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => {
                          setSelectedBooking(booking);
                          setModalVisible(true);
                        }}
                        style={styles.miniEditBtn}
                        accessibilityRole="button"
                      >
                        <Text style={styles.miniEditText}>Edit</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Today's Booking Timeline */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <CalendarClock size={16} color={COLORS.textPrimary} />
              <Text style={styles.cardTitle}>Today&apos;s Booking Timeline</Text>
            </View>
            <Pressable onPress={() => openFilteredBookings({ date: todayDate })}>
              <Text style={styles.linkText}>View all</Text>
            </Pressable>
          </View>

          {todayBookings.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarClock}
              title="No bookings scheduled for today"
              description="Bookings for today received via WhatsApp or added manually appear here."
              action={
                <Pressable
                  onPress={() => {
                    setSelectedBooking(null);
                    setModalVisible(true);
                  }}
                  style={styles.primarySmallBtn}
                >
                  <Text style={styles.primarySmallText}>Add Today&apos;s Booking</Text>
                </Pressable>
              }
            />
          ) : (
            <View style={styles.itemsList}>
              {todayBookings.map((booking) => {
                const driver = booking.driverId ? driversById.get(booking.driverId) : null;
                const pickup = getEffectivePickupLocation(booking);
                return (
                  <Pressable
                    key={booking.id}
                    onPress={() => {
                      setSelectedBooking(booking);
                      setModalVisible(true);
                    }}
                    style={styles.timelineRow}
                    accessibilityRole="button"
                  >
                    <View style={styles.timelineTop}>
                      <View style={styles.timeBadge}>
                        <Clock size={12} color={COLORS.textPrimary} />
                        <Text style={styles.timeBadgeText}>
                          {formatDutyTimeRange(booking.dutyStartTime, booking.dutyEndTime)}
                        </Text>
                      </View>
                      <BookingStatusBadge status={booking.status} />
                    </View>

                    <Text style={styles.rowTitle}>
                      {booking.employeeName || 'Unnamed Employee'}
                      {booking.shopName ? ` · ${booking.shopName}` : ''}
                    </Text>
                    <Text style={styles.rowSubtitle} numberOfLines={1}>
                      {pickup || 'Pickup missing'} → {booking.destination || 'Destination missing'}
                    </Text>
                    <Text style={styles.driverLine}>
                      Driver: {driver ? driver.name : 'Unassigned'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Upcoming Pickup Schedules */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Clock size={16} color={COLORS.textPrimary} />
              <Text style={styles.cardTitle}>Upcoming Pickup Schedules</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{upcomingPickups.length}</Text>
            </View>
          </View>

          {upcomingPickups.length === 0 ? (
            <Text style={styles.mutedBody}>
              No remaining upcoming pickups for {formatDisplayDate(todayDate)}.
            </Text>
          ) : (
            <View style={styles.itemsList}>
              {upcomingPickups.slice(0, 5).map((booking) => (
                <View key={booking.id} style={styles.upcomingRow}>
                  <View style={styles.upcomingInfo}>
                    <Text style={styles.rowTitle}>
                      {booking.employeeName || 'Unnamed'}
                    </Text>
                    <Text style={styles.rowSubtitle} numberOfLines={1}>
                      {getEffectivePickupLocation(booking) || 'Pickup TBD'} →{' '}
                      {booking.destination || 'Destination TBD'}
                    </Text>
                  </View>
                  <Text style={styles.upcomingTime}>
                    {formatDutyTimeRange(booking.dutyStartTime, booking.dutyEndTime)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Recent WhatsApp Messages */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <MessageSquareText size={16} color={COLORS.textPrimary} />
              <Text style={styles.cardTitle}>Recent WhatsApp Messages</Text>
            </View>
            <Pressable onPress={() => navigation.navigate(ROUTES.INBOX)}>
              <Text style={styles.linkText}>Open Inbox</Text>
            </Pressable>
          </View>

          {recentMessages.length === 0 ? (
            <EmptyState
              compact
              icon={MessageSquareText}
              title="No WhatsApp messages yet"
              description="Incoming WhatsApp Business booking messages will appear here once Phase 3 webhook is connected."
            />
          ) : (
            <View style={styles.itemsList}>
              {recentMessages.map((msg) => (
                <View key={msg.id} style={styles.msgRow}>
                  <View style={styles.msgHeader}>
                    <Text style={styles.rowTitle}>
                      {msg.senderName || msg.senderId || 'Unknown Sender'}
                    </Text>
                    <ParsingStatusBadge status={msg.processingStatus} />
                  </View>
                  <Text style={styles.rowSubtitle} numberOfLines={2}>
                    {msg.messageText || 'Empty message content'}
                  </Text>
                  <Text style={styles.msgTime}>
                    {formatTimestampDisplay(msg.receivedAt, timeZone)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <BookingDetailModal
        visible={modalVisible}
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
            setModalVisible(false);
            setSelectedBooking(null);
          }
        }}
      />

      <ConfirmDialog
        visible={Boolean(cancelTarget)}
        title="Cancel booking?"
        message={`Mark the booking for ${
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
        message={`Remove the booking for ${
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
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerMeta: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dateSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiHalf: {
    width: '48.5%',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: COLORS.textMuted,
  },
  quickActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
  },
  quickBtnAmber: {
    borderColor: COLORS.amberBorder,
    backgroundColor: COLORS.amberBg,
  },
  quickBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.accent,
  },
  mutedBody: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  itemsList: {
    gap: 10,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    backgroundColor: COLORS.amberBg,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  attentionInfo: {
    flex: 1,
    gap: 2,
  },
  attentionBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  miniApproveBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
  },
  miniApproveText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.emeraldText,
  },
  miniEditBtn: {
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
  },
  miniEditText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  missingText: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.amberText,
  },
  timelineRow: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
    gap: 4,
  },
  timelineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  timeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rowSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  driverLine: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  primarySmallBtn: {
    minHeight: 40,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  primarySmallText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  countPill: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  upcomingInfo: {
    flex: 1,
    gap: 2,
  },
  upcomingTime: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  msgRow: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
    gap: 4,
  },
  msgHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  msgTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
