import {
  ClipboardList,
  Edit3,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
  Users,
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
import { EmployeeDetailModal } from '../components/employees/EmployeeDetailModal';
import { ROUTES } from '../constants/navigation';
import {
  createEmployee,
  deleteEmployee,
  fetchEmployees,
  updateEmployee,
} from '../services/employeesService';
import { COLORS, RADIUS } from '../theme/tokens';

export function EmployeesScreen({ navigation }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const filterNonceRef = useRef(0);

  const loadEmployees = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const items = await fetchEmployees({ maxResults: 300 });
      setEmployees(items);
    } catch (err) {
      setError(err?.message || 'Failed to load employees.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchEmployees({ maxResults: 300 })
      .then((items) => {
        if (mounted) setEmployees(items);
      })
      .catch((err) => {
        if (mounted) setError(err?.message || 'Failed to load employees.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) =>
      [emp.name, emp.mobileNumber, emp.shopName, emp.defaultLivingLocation]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [employees, searchQuery]);

  async function handleSaveEmployee(payload, employeeId) {
    setSaving(true);
    setFeedback(null);
    try {
      if (employeeId) {
        await updateEmployee(employeeId, payload);
        setFeedback({ variant: 'success', message: 'Employee record updated.' });
      } else {
        await createEmployee(payload);
        setFeedback({ variant: 'success', message: 'Employee record created.' });
      }
      setModalVisible(false);
      setSelectedEmployee(null);
      await loadEmployees();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save employee record.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteEmployee(deleteTarget.id);
      setDeleteTarget(null);
      setModalVisible(false);
      setSelectedEmployee(null);
      setFeedback({ variant: 'success', message: 'Employee record deleted.' });
      await loadEmployees();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to delete employee record.',
      });
    } finally {
      setDeleting(false);
    }
  }

  const handleOpenEmployeeBookings = useCallback(
    (employee) => {
      filterNonceRef.current += 1;
      navigation?.navigate?.(ROUTES.MAIN_TABS, {
        screen: ROUTES.BOOKINGS,
        params: {
          initialFilters: { employeeId: employee.id },
          filterNonce: filterNonceRef.current,
        },
      });
    },
    [navigation]
  );

  if (loading) {
    return <LoadingScreen fullScreen label="Loading employee records..." />;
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
              placeholder="Search name, phone, shop, or area..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.searchInput}
              accessibilityLabel="Search employees"
            />
          </View>
          <Pressable
            onPress={loadEmployees}
            disabled={refreshing}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Refresh employees"
          >
            <RefreshCw size={16} color={COLORS.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => {
              setSelectedEmployee(null);
              setModalVisible(true);
            }}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add Employee"
          >
            <Plus size={16} color={COLORS.onPrimary} />
            <Text style={styles.addBtnText}>Add</Text>
          </Pressable>
        </View>
        <Text style={styles.countText}>
          {filteredEmployees.length} reusable employee record
          {filteredEmployees.length === 1 ? '' : 's'}
        </Text>
      </View>

      <FlatList
        data={filteredEmployees}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadEmployees}
            colors={[COLORS.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.notices}>
            <DemoModeBanner />
            {error ? (
              <AlertBanner variant="error" title="Could not load employees" message={error} />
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
            icon={Users}
            title={
              employees.length === 0 ? 'No employee records yet' : 'No matching employees'
            }
            description={
              employees.length === 0
                ? 'Employee profiles are created automatically when WhatsApp bookings arrive or when you add one manually.'
                : 'Adjust or clear your search query.'
            }
          />
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.empName}>{item.name || 'Unnamed Employee'}</Text>
              <View style={styles.phoneRow}>
                <Phone size={12} color={COLORS.textMuted} />
                <Text style={styles.phoneText}>{item.mobileNumber || 'No mobile'}</Text>
              </View>
            </View>

            <View style={styles.metaList}>
              <View style={styles.metaItem}>
                <Store size={14} color={COLORS.textMuted} />
                <Text style={styles.metaText}>{item.shopName || 'Default shop not set'}</Text>
              </View>
              <View style={styles.metaItem}>
                <MapPin size={14} color={COLORS.textMuted} />
                <Text style={styles.metaText}>
                  {item.defaultLivingLocation || 'Default living location not set'}
                </Text>
              </View>
            </View>

            <View style={styles.cardActions}>
              <Pressable
                onPress={() => handleOpenEmployeeBookings(item)}
                style={styles.secondaryBtn}
                accessibilityRole="button"
                accessibilityLabel={`View bookings for ${item.name || 'employee'}`}
              >
                <ClipboardList size={14} color={COLORS.textPrimary} />
                <Text style={styles.secondaryText}>Bookings</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setSelectedEmployee(item);
                  setModalVisible(true);
                }}
                style={styles.secondaryBtn}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${item.name || 'employee'}`}
              >
                <Edit3 size={14} color={COLORS.textPrimary} />
                <Text style={styles.secondaryText}>Edit</Text>
              </Pressable>

              <Pressable
                onPress={() => setDeleteTarget(item)}
                style={styles.deleteIconBtn}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${item.name || 'employee'}`}
              >
                <Trash2 size={15} color={COLORS.danger} />
              </Pressable>
            </View>
          </View>
        )}
      />

      <EmployeeDetailModal
        visible={modalVisible}
        employee={selectedEmployee}
        saving={saving}
        onSave={handleSaveEmployee}
        onDelete={(target) => setDeleteTarget(target)}
        onClose={() => {
          if (!saving) {
            setModalVisible(false);
            setSelectedEmployee(null);
          }
        }}
      />

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete employee record?"
        message={`Remove ${
          deleteTarget?.name || 'this employee'
        } from saved employee records? Existing historical bookings will remain intact.`}
        confirmLabel="Delete Employee"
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
    paddingVertical: 12,
    gap: 8,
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
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  countText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  notices: {
    gap: 10,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
  },
  cardTop: {
    gap: 3,
  },
  empName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  phoneText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  metaList: {
    gap: 5,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingTop: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingTop: 10,
  },
  secondaryBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
    backgroundColor: COLORS.surface,
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  deleteIconBtn: {
    minHeight: 38,
    minWidth: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
