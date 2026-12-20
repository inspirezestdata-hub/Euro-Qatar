import {
  AlertTriangle,
  Ban,
  Calendar,
  CarFront,
  Check,
  Clock,
  Edit3,
  MapPin,
  Phone,
  Store,
  Trash2,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BOOKING_STATUS } from '../../constants/collections';
import { COLORS, RADIUS } from '../../theme/tokens';
import { getEffectivePickupLocation, getMissingBookingFields } from '../../utils/bookingFilters';
import { formatDisplayDate, formatDutyTimeRange } from '../../utils/dateTime';
import { BookingStatusBadge } from '../common/StatusBadge';

export function BookingCard({
  booking,
  driver = null,
  onEdit,
  onApprove,
  onCancel,
  onDelete,
  busy = false,
}) {
  const missingFields = getMissingBookingFields(booking);
  const pickup = getEffectivePickupLocation(booking);
  const isPending = booking.status === BOOKING_STATUS.PENDING_REVIEW;
  const canCancel =
    booking.status !== BOOKING_STATUS.CANCELLED &&
    booking.status !== BOOKING_STATUS.COMPLETED;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.identityCol}>
          <Text style={styles.employeeName}>
            {booking.employeeName || 'Name missing'}
          </Text>
          <View style={styles.inlineMeta}>
            <Phone size={12} color={COLORS.textMuted} />
            <Text style={styles.metaText}>{booking.mobileNumber || 'No mobile'}</Text>
          </View>
        </View>
        <BookingStatusBadge status={booking.status} />
      </View>

      {missingFields.length > 0 ? (
        <View style={styles.warningPill}>
          <AlertTriangle size={13} color={COLORS.amberText} />
          <Text style={styles.warningText}>
            Missing: {missingFields.join(', ')}
          </Text>
        </View>
      ) : null}

      <View style={styles.detailsGrid}>
        <View style={styles.detailRow}>
          <Clock size={14} color={COLORS.textMuted} />
          <Text style={styles.detailStrong}>
            {formatDutyTimeRange(booking.dutyStartTime, booking.dutyEndTime)}
          </Text>
          <Text style={styles.dotSep}>·</Text>
          <Calendar size={14} color={COLORS.textMuted} />
          <Text style={styles.detailText}>{formatDisplayDate(booking.bookingDate)}</Text>
        </View>

        <View style={styles.detailRow}>
          <Store size={14} color={COLORS.textMuted} />
          <Text style={styles.detailText} numberOfLines={1}>
            {booking.shopName || 'Shop missing'}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <MapPin size={14} color={COLORS.textMuted} />
          <Text style={styles.detailText} numberOfLines={2}>
            {pickup || 'Pickup missing'} → {booking.destination || 'Destination missing'}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <CarFront size={14} color={COLORS.textMuted} />
          <Text style={driver ? styles.detailStrong : styles.unassignedText}>
            {driver
              ? `${driver.name}${driver.vehicleNumber ? ` (${driver.vehicleNumber})` : ''}`
              : 'Unassigned driver'}
          </Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        {isPending && onApprove ? (
          <Pressable
            onPress={() => onApprove(booking)}
            disabled={busy}
            style={[styles.actionBtn, styles.approveBtn, busy && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Approve booking for ${booking.employeeName || 'employee'}`}
          >
            <Check size={15} color={COLORS.emeraldText} />
            <Text style={styles.approveText}>Approve</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => onEdit(booking)}
          disabled={busy}
          style={[styles.actionBtn, styles.editBtn, busy && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel={`Edit booking for ${booking.employeeName || 'employee'}`}
        >
          <Edit3 size={15} color={COLORS.textPrimary} />
          <Text style={styles.editText}>Edit</Text>
        </Pressable>

        {canCancel && onCancel ? (
          <Pressable
            onPress={() => onCancel(booking)}
            disabled={busy}
            style={[styles.cancelActionBtn, busy && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Cancel booking for ${booking.employeeName || 'employee'}`}
          >
            <Ban size={15} color={COLORS.amberText} />
          </Pressable>
        ) : null}

        {onDelete ? (
          <Pressable
            onPress={() => onDelete(booking)}
            disabled={busy}
            style={[styles.iconActionBtn, busy && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Delete booking for ${booking.employeeName || 'employee'}`}
          >
            <Trash2 size={16} color={COLORS.danger} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  identityCol: {
    flex: 1,
    gap: 3,
  },
  employeeName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  warningPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.amberText,
  },
  detailsGrid: {
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingTop: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  detailStrong: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  detailText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  unassignedText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  dotSep: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingTop: 10,
  },
  actionBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  approveBtn: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  approveText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.emeraldText,
  },
  editBtn: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderStrong,
  },
  editText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  iconActionBtn: {
    minHeight: 40,
    minWidth: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
  },
  cancelActionBtn: {
    minHeight: 40,
    minWidth: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    backgroundColor: COLORS.amberBg,
  },
  disabled: {
    opacity: 0.55,
  },
});
