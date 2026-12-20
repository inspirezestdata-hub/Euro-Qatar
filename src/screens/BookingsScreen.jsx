import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Plus,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookingCard } from '../components/bookings/BookingCard';
import { BookingDetailModal } from '../components/bookings/BookingDetailModal';
import { BookingFilterModal } from '../components/bookings/BookingFilterModal';
import { AlertBanner } from '../components/common/AlertBanner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABELS,
  DEFAULT_TIMEZONE,
} from '../constants/collections';
import {
  approveBooking,
  cancelBooking,
  createBooking,
  deleteBooking,
  fetchBookings,
  updateBooking,
} from '../services/bookingsService';
import { buildDriversByIdMap, fetchDrivers } from '../services/driversService';
import { fetchEmployees } from '../services/employeesService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import {
  filterBookings,
  getMissingBookingFields,
  paginateItems,
} from '../utils/bookingFilters';
import { formatDisplayDate, getTodayDateString } from '../utils/dateTime';

const DEFAULT_FILTERS = {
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

const QUICK_STATUSES = [
  'all',
  BOOKING_STATUS.PENDING_REVIEW,
  BOOKING_STATUS.CONFIRMED,
  BOOKING_STATUS.ASSIGNED,
  BOOKING_STATUS.COMPLETED,
  BOOKING_STATUS.CANCELLED,
];

export function BookingsScreen({ route }) {
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);
  const [bookings, setBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    ...(route?.params?.initialFilters || {}),
  }));

  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);

  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [savingBooking, setSavingBooking] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [appliedNonce, setAppliedNonce] = useState(route?.params?.filterNonce || null);
  const incomingNonce = route?.params?.filterNonce || null;
  if (incomingNonce && incomingNonce !== appliedNonce) {
    setAppliedNonce(incomingNonce);
    setFilters({
      ...DEFAULT_FILTERS,
      ...(route.params.initialFilters || {}),
    });
    setPage(1);
  }

  const fetchBookingsSnapshot = useCallback(async () => {
    const [settings, bookingItems, driverItems, employeeItems] = await Promise.all([
      fetchAppSettings(),
      fetchBookings({ maxResults: 300 }),
      fetchDrivers(),
      fetchEmployees().catch(() => []),
    ]);
    return { settings, bookingItems, driverItems, employeeItems };
  }, []);

  const loadBookingsData = useCallback(async () => {
    setRefreshing(true);
    setError('');

    try {
      const { settings, bookingItems, driverItems, employeeItems } =
        await fetchBookingsSnapshot();
      setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
      setBookings(bookingItems);
      setDrivers(driverItems);
      setEmployees(employeeItems);
    } catch (err) {
      setError(err?.message || 'Failed to load bookings from Firestore.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchBookingsSnapshot]);

  useEffect(() => {
    let mounted = true;
    fetchBookingsSnapshot()
      .then(({ settings, bookingItems, driverItems, employeeItems }) => {
        if (!mounted) return;
        setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
        setBookings(bookingItems);
        setDrivers(driverItems);
        setEmployees(employeeItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load bookings from Firestore.');
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [fetchBookingsSnapshot]);

  const todayDate = useMemo(() => getTodayDateString(timeZone), [timeZone]);
  const driversById = useMemo(() => buildDriversByIdMap(drivers), [drivers]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (filters.date) count += 1;
    if (filters.driverId !== 'all') count += 1;
    if (filters.employeeId && filters.employeeId !== 'all') count += 1;
    if (filters.dutyTimeWindow !== 'all') count += 1;
    if (filters.shop) count += 1;
    if (filters.pickupLocation) count += 1;
    if (filters.destination) count += 1;
    return count;
  }, [filters]);

  const hasAnyFilter = activeAdvancedCount > 0 || Boolean(filters.search) || filters.status !== 'all';

  const filteredBookings = useMemo(
    () => filterBookings(bookings, filters),
    [bookings, filters]
  );

  const paginated = useMemo(
    () => paginateItems(filteredBookings, page, pageSize),
    [filteredBookings, page, pageSize]
  );

  function updateFilterField(field, value) {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPage(1);
  }

  function handleResetFilters() {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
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
        setFeedback({ variant: 'success', message: 'Booking created successfully.' });
      }
      setDetailModalVisible(false);
      setSelectedBooking(null);
      await loadBookingsData({ isRefresh: true });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Failed to save booking.',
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
        message: `Approved booking for ${booking.employeeName || 'employee'}.`,
      });
      await loadBookingsData({ isRefresh: true });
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
      setDetailModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking deleted.' });
      await loadBookingsData();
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
      setDetailModalVisible(false);
      setSelectedBooking(null);
      setFeedback({ variant: 'success', message: 'Booking cancelled.' });
      await loadBookingsData();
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
    return <LoadingScreen fullScreen label="Loading bookings..." />;
  }

  return (
    <View style={styles.container}>
      {/* Sticky Search & Controls Header */}
      <SafeAreaView edges={['top']} style={styles.controlsHeader}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.pageTitle}>Bookings</Text>
            <Text style={styles.countSub}>
              Showing {filteredBookings.length} of {bookings.length} loaded
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setSelectedBooking(null);
              setDetailModalVisible(true);
            }}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add Booking"
          >
            <Plus size={16} color={COLORS.onPrimary} />
            <Text style={styles.addBtnText}>Add Booking</Text>
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              value={filters.search}
              onChangeText={(val) => updateFilterField('search', val)}
              placeholder="Search name, mobile, or shop..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
              accessibilityLabel="Search bookings"
            />
          </View>

          <Pressable
            onPress={() => setFilterModalVisible(true)}
            style={[styles.filterBtn, activeAdvancedCount > 0 && styles.filterBtnActive]}
            accessibilityRole="button"
            accessibilityLabel="Open booking filters"
          >
            <SlidersHorizontal
              size={16}
              color={activeAdvancedCount > 0 ? COLORS.onPrimary : COLORS.textPrimary}
            />
            <Text
              style={[
                styles.filterBtnText,
                activeAdvancedCount > 0 && styles.filterBtnTextActive,
              ]}
            >
              {activeAdvancedCount > 0 ? `Filters (${activeAdvancedCount})` : 'Filters'}
            </Text>
          </Pressable>

          {hasAnyFilter ? (
            <Pressable
              onPress={handleResetFilters}
              style={styles.resetIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Reset all filters"
            >
              <RotateCcw size={16} color={COLORS.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {QUICK_STATUSES.map((statusVal) => {
            const active = filters.status === statusVal;
            const label =
              statusVal === 'all' ? 'All' : BOOKING_STATUS_LABELS[statusVal];
            return (
              <Pressable
                key={statusVal}
                onPress={() => updateFilterField('status', statusVal)}
                style={[styles.statusChip, active && styles.statusChipActive]}
              >
                <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        data={paginated.items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadBookingsData({ isRefresh: true })}
            colors={[COLORS.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.listHeaderNotices}>
            <DemoModeBanner />
            {error ? (
              <AlertBanner variant="error" title="Could not load bookings" message={error} />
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
            icon={ClipboardList}
            title={
              bookings.length === 0 ? 'No bookings recorded yet' : 'No matching bookings'
            }
            description={
              bookings.length === 0
                ? 'Bookings extracted from WhatsApp messages or added manually appear here.'
                : 'Try adjusting or clearing your search and filter criteria.'
            }
            action={
              bookings.length === 0 ? (
                <Pressable
                  onPress={() => {
                    setSelectedBooking(null);
                    setDetailModalVisible(true);
                  }}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Add First Booking</Text>
                </Pressable>
              ) : (
                <Pressable onPress={handleResetFilters} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Clear All Filters</Text>
                </Pressable>
              )
            }
          />
        }
        renderItem={({ item }) => (
          <BookingCard
            booking={item}
            driver={item.driverId ? driversById.get(item.driverId) : null}
            busy={actionLoadingId === item.id}
            onApprove={handleQuickApprove}
            onCancel={(booking) => setCancelTarget(booking)}
            onEdit={(booking) => {
              setSelectedBooking(booking);
              setDetailModalVisible(true);
            }}
            onDelete={(booking) => setDeleteTarget(booking)}
          />
        )}
        ListFooterComponent={
          filteredBookings.length > 0 ? (
            <View style={styles.paginationBar}>
              <Text style={styles.paginationMeta}>
                {paginated.startIndex}–{paginated.endIndex} of {paginated.totalItems}
              </Text>
              <View style={styles.paginationBtns}>
                <Pressable
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={paginated.currentPage <= 1}
                  style={[styles.pageBtn, paginated.currentPage <= 1 && styles.pageDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Previous page"
                >
                  <ChevronLeft size={16} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.pageLabel}>
                  Page {paginated.currentPage} / {paginated.totalPages}
                </Text>
                <Pressable
                  onPress={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
                  disabled={paginated.currentPage >= paginated.totalPages}
                  style={[
                    styles.pageBtn,
                    paginated.currentPage >= paginated.totalPages && styles.pageDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Next page"
                >
                  <ChevronRight size={16} color={COLORS.textPrimary} />
                </Pressable>
              </View>
            </View>
          ) : null
        }
      />

      <BookingFilterModal
        visible={filterModalVisible}
        filters={filters}
        todayDate={todayDate}
        drivers={drivers}
        employees={employees}
        onApply={(nextFilters) => {
          setFilters(nextFilters);
          setPage(1);
        }}
        onReset={handleResetFilters}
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
  controlsHeader: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  countSub: {
    marginTop: 1,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  addBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 8,
  },
  filterBtn: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
  },
  filterBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  filterBtnTextActive: {
    color: COLORS.onPrimary,
  },
  resetIconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  chipsScroll: {
    gap: 8,
    paddingBottom: 2,
  },
  statusChip: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  statusChipTextActive: {
    color: COLORS.onPrimary,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  listHeaderNotices: {
    gap: 10,
  },
  primaryBtn: {
    minHeight: 44,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  secondaryBtn: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 4,
  },
  paginationMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  paginationBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pageBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageDisabled: {
    opacity: 0.45,
  },
  pageLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
});
