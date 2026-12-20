import {
  AlertTriangle,
  Clock,
  Eye,
  Link2,
  Phone,
  PlusCircle,
  RefreshCw,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_TIMEZONE, MESSAGE_PROCESSING_STATUS } from '../../constants/collections';
import { COLORS, RADIUS } from '../../theme/tokens';
import { formatTimestampDisplay } from '../../utils/dateTime';
import { ParsingStatusBadge } from '../common/StatusBadge';

export function IncomingMessageCard({
  message,
  timeZone = DEFAULT_TIMEZONE,
  busy = false,
  onViewDetails,
  onReprocess,
  onCreateBooking,
}) {
  const needsAttention =
    message.processingStatus === MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW ||
    message.processingStatus === MESSAGE_PROCESSING_STATUS.FAILED;

  const canReprocess =
    message.processingStatus === MESSAGE_PROCESSING_STATUS.FAILED ||
    message.processingStatus === MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW ||
    message.processingStatus === MESSAGE_PROCESSING_STATUS.RECEIVED;

  const linkedCount = Array.isArray(message.relatedBookingIds)
    ? message.relatedBookingIds.length
    : 0;

  return (
    <View style={[styles.card, needsAttention && styles.attentionCard]}>
      <View style={styles.topRow}>
        <View style={styles.senderCol}>
          <Text style={styles.senderName} numberOfLines={1}>
            {message.senderName || message.senderId || 'Unknown Sender'}
          </Text>
          <View style={styles.metaRow}>
            <Phone size={12} color={COLORS.textMuted} />
            <Text style={styles.metaText}>{message.senderId || 'No sender ID'}</Text>
            <Text style={styles.dot}>·</Text>
            <Clock size={12} color={COLORS.textMuted} />
            <Text style={styles.metaText}>
              {formatTimestampDisplay(message.receivedAt, timeZone)}
            </Text>
          </View>
        </View>
        <ParsingStatusBadge status={message.processingStatus} />
      </View>

      <View style={styles.messageBox}>
        <Text style={styles.messageText} numberOfLines={4}>
          {message.messageText || `[${message.messageType || 'non-text'} message — no text body]`}
        </Text>
      </View>

      {message.parsedSummary ? (
        <View style={styles.parsedSummaryBox}>
          <Text style={styles.parsedSummaryTitle}>
            Extracted ({String(message.parsedSummary.messageCategory || 'booking').toUpperCase()})
          </Text>
          <Text style={styles.parsedSummaryText}>
            {[
              message.parsedSummary.employeeName,
              message.parsedSummary.shopName,
              typeof message.parsedSummary.totalLinkedCount === 'number'
                ? `${message.parsedSummary.totalLinkedCount} booking(s)`
                : typeof message.parsedSummary.bookingCount === 'number'
                ? `${message.parsedSummary.bookingCount} booking(s)`
                : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Review extracted fields'}
          </Text>
        </View>
      ) : null}

      {message.errorMessage ? (
        <View style={styles.errorRow}>
          <AlertTriangle size={13} color={COLORS.amberText} />
          <Text style={styles.errorText} numberOfLines={2}>
            {message.errorMessage}
          </Text>
        </View>
      ) : null}

      <View style={styles.linkRow}>
        <Link2 size={13} color={linkedCount > 0 ? COLORS.emeraldText : COLORS.textMuted} />
        <Text
          style={[
            styles.linkText,
            linkedCount > 0 && { color: COLORS.emeraldText, fontWeight: '600' },
          ]}
        >
          {linkedCount > 0
            ? `${linkedCount} booking${linkedCount > 1 ? 's' : ''} linked`
            : 'No booking linked yet'}
        </Text>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => onViewDetails(message)}
          disabled={busy}
          style={[styles.btn, styles.secondaryBtn, busy && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel={`View details for message from ${
            message.senderName || message.senderId || 'sender'
          }`}
        >
          <Eye size={14} color={COLORS.textPrimary} />
          <Text style={styles.secondaryText}>Details</Text>
        </Pressable>

        {canReprocess && onReprocess ? (
          <Pressable
            onPress={() => onReprocess(message)}
            disabled={busy}
            style={[styles.btn, styles.secondaryBtn, busy && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Reprocess message from ${
              message.senderName || message.senderId || 'sender'
            }`}
          >
            <RefreshCw size={14} color={COLORS.textPrimary} />
            <Text style={styles.secondaryText}>{busy ? 'Working...' : 'Reprocess'}</Text>
          </Pressable>
        ) : null}

        {linkedCount === 0 && onCreateBooking ? (
          <Pressable
            onPress={() => onCreateBooking(message)}
            disabled={busy}
            style={[styles.btn, styles.primaryBtn, busy && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`Create booking from message from ${
              message.senderName || message.senderId || 'sender'
            }`}
          >
            <PlusCircle size={14} color={COLORS.onPrimary} />
            <Text style={styles.primaryText}>Create Booking</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
  },
  attentionCard: {
    borderColor: COLORS.amberBorder,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  senderCol: {
    flex: 1,
    gap: 3,
  },
  senderName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  dot: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  messageBox: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 10,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textPrimary,
  },
  parsedSummaryBox: {
    backgroundColor: COLORS.blueBg,
    borderWidth: 1,
    borderColor: COLORS.blueBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  parsedSummaryTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.blueText,
    letterSpacing: 0.4,
  },
  parsedSummaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  errorRow: {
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
  errorText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.amberText,
    fontWeight: '500',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linkText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingTop: 10,
  },
  btn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 11,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
  },
  primaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  disabled: {
    opacity: 0.55,
  },
});
