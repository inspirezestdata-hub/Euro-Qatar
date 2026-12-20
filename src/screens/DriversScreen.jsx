import {
  CalendarClock,
  Car,
  Edit3,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertBanner } from '../components/common/AlertBanner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { DriverDetailModal } from '../components/drivers/DriverDetailModal';
import { DEFAULT_TIMEZONE } from '../constants/collections';
import { ROUTES } from '../constants/navigation';
import { fetchBookings } from '../services/bookingsService';
import {
  createDriver,
  deleteDriver,
  fetchDrivers,
  setDriverActiveStatus,
  updateDriver,
} from '../services/driversService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import { computeDriverBookingCounts } from '../utils/assignmentUtils';
import { getTodayDateString } from '../utils/dateTime';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
];

export function DriversScreen({ navigation }) {
  const [drivers, setDrivers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const scheduleNonceRef = useRef(0);

  const fetchSnapshot = useCallback(async () => {
    const [settings, driverItems, bookingItems] = await Promise.all([
      fetchAppSettings(),
      fetchDrivers({ maxResults: 200 }),
      fetchBookings({ maxResults: 300 }).catch(() => []),
    ]);
    return { settings, driverItems, bookingItems };
  }, []);

  const loadDriversData = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const { settings, driverItems, bookingItems } = await fetchSnapshot();
      setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
      setDrivers(driverItems);
      setBookings(bookingItems);
    } catch (err) {
      setError(err?.message || 'Failed to load drivers.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchSnapshot]);

  useEffect(() => {
    let mounted = true;
    fetchSnapshot()
      .then(({ settings, driverItems, bookingItems }) => {
        if (!mounted) return;
        setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
        setDrivers(driverItems);
        setBookings(bookingItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load drivers.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [fetchSnapshot]);

  const todayDate = useMemo(() => getTodayDateString(timeZone), [timeZone]);
  const countsByDriver = useMemo(
    () => computeDriverBookingCounts(bookings, todayDate),
    [bookings, todayDate]
  );

  const driverStats = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const drv of drivers) {
      if (drv.isActive !== false) active += 1;
      else inactive += 1;
    }
    return { total: drivers.length, active, inactive };
  }, [drivers]);

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return drivers.filter((drv) => {
      if (statusFilter === 'active' && drv.isActive === false) return false;
      if (statusFilter === 'inactive' && drv.isActive !== false) return false;

      if (!q) return true;
      return [
        drv.name,
        drv.mobileNumber,
        drv.vehicleNumber,
        drv.vehicleType,
        drv.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [drivers, searchQuery, statusFilter]);

  async function handleSaveDriver(payload, driverId) {
    setSaving(true);
    setFeedback(null);
    try {
      if (driverId) {
        await updateDriver(driverId, payload);
        setFeedback({ variant: 'success', message: 'Driver updated.' });
      } else {
        await createDriver(payload);
        setFeedback({ variant: 'success', message: 'Driver added.' });
      }
      setModalVisible(false);
      setSelectedDriver(null);
      await loadDriversData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save driver record.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(driver) {
    const nextActive = driver.isActive === false;
    setTogglingId(driver.id);
    setFeedback(null);
    try {
      await setDriverActiveStatus(driver.id, nextActive);
      setFeedback({
        variant: 'success',
        message: `${driver.name} marked as ${nextActive ? 'Active' : 'Inactive'}.`,
      });
      await loadDriversData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to update driver status.',
      });
    } finally {
      setTogglingId('');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteDriver(deleteTarget.id);
      setDeleteTarget(null);
      setModalVisible(false);
      setSelectedDriver(null);
      setFeedback({ variant: 'success', message: 'Driver deleted.' });
      await loadDriversData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to delete driver.',
      });
    } finally {
      setDeleting(false);
    }
  }

  const handleOpenDriverSchedule = useCallback(
    (driver) => {
      scheduleNonceRef.current += 1;
      navigation?.navigate?.(ROUTES.ASSIGNMENTS, {
        driverId: driver.id,
        initialTab: 'schedules',
        filterNonce: scheduleNonceRef.current,
      });
    },
    [navigation]
  );

  const handleOpenAssignments = useCallback(() => {
    scheduleNonceRef.current += 1;
    navigation?.navigate?.(ROUTES.ASSIGNMENTS, {
      initialTab: 'unassigned',
      filterNonce: scheduleNonceRef.current,
    });
  }, [navigation]);

  if (loading) {
    return <LoadingScreen fullScreen label="Loading drivers..." />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search name, phone, vehicle, or notes..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
              accessibilityLabel="Search drivers"
            />
          </View>
          <Pressable
            onPress={loadDriversData}
            disabled={refreshing}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Refresh drivers"
          >
            <RefreshCw size={16} color={COLORS.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => {
              setSelectedDriver(null);
              setModalVisible(true);
            }}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add Driver"
          >
            <Plus size={16} color={COLORS.onPrimary} />
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.key;
            const count =
              f.key === 'all'
                ? driverStats.total
                : f.key === 'active'
                  ? driverStats.active
                  : driverStats.inactive;
            return (
              <Pressable
                key={f.key}
                onPress={() => setStatusFilter(f.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {f.label} ({count})
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            onPress={handleOpenAssignments}
            style={styles.assignShortcutBtn}
            accessibilityRole="button"
          >
            <CalendarClock size={14} color={COLORS.accent} />
            <Text style={styles.assignShortcutText}>Assign Trips</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={filteredDrivers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadDriversData} />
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
            title={
              searchQuery.trim() || statusFilter !== 'all'
                ? 'No drivers match your filter'
                : 'No drivers added yet'
            }
            message={
              searchQuery.trim() || statusFilter !== 'all'
                ? 'Try clearing your search or switching the status filter.'
                : 'Add drivers with their mobile number and vehicle details to assign transportation schedules.'
            }
            actionLabel={
              searchQuery.trim() || statusFilter !== 'all' ? 'Reset Filter' : 'Add Driver'
            }
            onAction={() => {
              if (searchQuery.trim() || statusFilter !== 'all') {
                setSearchQuery('');
                setStatusFilter('all');
              } else {
                setSelectedDriver(null);
                setModalVisible(true);
              }
            }}
          />
        }
        renderItem={({ item }) => {
          const isActive = item.isActive !== false;
          const driverCounts = countsByDriver[item.id] || {
            total: 0,
            active: 0,
            today: 0,
          };
          const isToggling = togglingId === item.id;

          return (
            <View style={[styles.card, !isActive && styles.cardInactive]}>
              <View style={styles.cardTop}>
                <View style={styles.titleBlock}>
                  <Text style={styles.name}>{item.name || 'Unnamed Driver'}</Text>
                  <View style={styles.metaRow}>
                    <Phone size={13} color={COLORS.textMuted} />
                    <Text style={styles.metaText}>
                      {item.mobileNumber || 'No mobile'}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    isActive ? styles.statusPillActive : styles.statusPillInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      isActive ? styles.statusPillTextActive : styles.statusPillTextInactive,
                    ]}
                  >
                    {isActive ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                <View style={styles.vehicleRow}>
                  <Car size={14} color={COLORS.textMuted} />
                  <Text style={styles.vehicleText}>
                    {[item.vehicleNumber || 'No Plate', item.vehicleType || 'Vehicle']
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>

                <View style={styles.tripCountRow}>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      Today: {driverCounts.today} trip{driverCounts.today === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      Active: {driverCounts.active} assigned
                    </Text>
                  </View>
                </View>

                {item.notes ? (
                  <Text style={styles.notesText} numberOfLines={2}>
                    {item.notes}
                  </Text>
                ) : null}
              </View>

              <View style={styles.cardFooter}>
                <Pressable
                  onPress={() => handleOpenDriverSchedule(item)}
                  style={styles.scheduleBtn}
                  accessibilityRole="button"
                >
                  <CalendarClock size={14} color={COLORS.accent} />
                  <Text style={styles.scheduleBtnText}>Schedule</Text>
                </Pressable>

                <Pressable
                  onPress={() => handleToggleStatus(item)}
                  disabled={isToggling}
                  style={[styles.toggleBtn, isToggling && styles.disabled]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isActive ? `Deactivate ${item.name}` : `Activate ${item.name}`
                  }
                >
                  <Power
                    size={14}
                    color={isActive ? COLORS.amberText : COLORS.emeraldText}
                  />
                  <Text
                    style={[
                      styles.toggleBtnText,
                      { color: isActive ? COLORS.amberText : COLORS.emeraldText },
                    ]}
                  >
                    {isToggling ? '...' : isActive ? 'Deactivate' : 'Activate'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    setSelectedDriver(item);
                    setModalVisible(true);
                  }}
                  style={styles.smallActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${item.name}`}
                >
                  <Edit3 size={14} color={COLORS.textPrimary} />
                </Pressable>

                <Pressable
                  onPress={() => setDeleteTarget(item)}
                  style={styles.deleteIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${item.name}`}
                >
                  <Trash2 size={14} color={COLORS.danger} />
                </Pressable>
              </View>
            </View>
          );
        }}
      />

      <DriverDetailModal
        visible={modalVisible}
        driver={selectedDriver}
        saving={saving}
        onSave={handleSaveDriver}
        onDelete={(drv) => setDeleteTarget(drv)}
        onClose={() => {
          setModalVisible(false);
          setSelectedDriver(null);
        }}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Driver"
        message={`Remove ${deleteTarget?.name || 'this driver'}? Any active assigned trips for this driver will return to Confirmed status.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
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
    paddingVertical: 12,
    gap: 10,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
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
  assignShortcutBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.blueBorder,
    backgroundColor: COLORS.accentSoft,
  },
  assignShortcutText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  banners: {
    gap: 10,
    marginBottom: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  cardInactive: {
    opacity: 0.78,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleBlock: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  statusPillActive: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  statusPillInactive: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.border,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: COLORS.emeraldText,
  },
  statusPillTextInactive: {
    color: COLORS.textMuted,
  },
  detailsGrid: {
    gap: 6,
  },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vehicleText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tripCountRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  notesText: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  scheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.blueBorder,
    backgroundColor: COLORS.accentSoft,
  },
  scheduleBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    marginRight: 'auto',
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  smallActionBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
});
