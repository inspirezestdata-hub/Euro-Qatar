import { CheckCircle2, ExternalLink, PlusCircle, RefreshCw, X } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_TIMEZONE, MESSAGE_PROCESSING_STATUS } from '../../constants/collections';
import { COLORS, RADIUS } from '../../theme/tokens';
import { formatTimestampDisplay } from '../../utils/dateTime';
import { AlertBanner } from '../common/AlertBanner';
import { ParsingStatusBadge } from '../common/StatusBadge';

export function MessageDetailModal({
  visible,
  message = null,
  timeZone = DEFAULT_TIMEZONE,
  busy = false,
  onReprocess,
  onMarkStatus,
  onCreateBooking,
  onViewLinkedBookings,
  onClose,
}) {
  if (!visible || !message) {
    return (
      <Modal visible={false} animationType="slide" onRequestClose={onClose}>
        <View />
      </Modal>
    );
  }

  const linkedIds = Array.isArray(message.relatedBookingIds)
    ? message.relatedBookingIds
    : [];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => (!busy ? onClose() : null)}
    >
      <View style={styles.screen}>
        <View style={styles.header}>
          <View style={styles.titleCol}>
            <Text style={styles.headerTitle}>WhatsApp Message Details</Text>
            <ParsingStatusBadge status={message.processingStatus} />
          </View>
          <Pressable
            onPress={() => (!busy ? onClose() : null)}
            disabled={busy}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close message details"
          >
            <X size={22} color={COLORS.textPrimary} />
          </Pressable>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
          {message.errorMessage ? (
            <AlertBanner
              variant="warning"
              title="Processing notice"
              message={message.errorMessage}
            />
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Original WhatsApp Message</Text>
            <Text style={styles.originalText} selectable>
              {message.messageText || '[No text content]'}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Message Metadata</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Sender Name</Text>
              <Text style={styles.metaVal}>{message.senderName || 'Not provided'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Sender ID</Text>
              <Text style={styles.metaVal}>{message.senderId || '—'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Message Type</Text>
              <Text style={styles.metaVal}>{message.messageType || 'text'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Received</Text>
              <Text style={styles.metaVal}>
                {formatTimestampDisplay(message.receivedAt, timeZone)}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>WhatsApp ID</Text>
              <Text style={styles.metaMono} selectable numberOfLines={1}>
                {message.whatsappMessageId || '—'}
              </Text>
            </View>
            <View style={[styles.metaRow, styles.lastMetaRow]}>
              <Text style={styles.metaKey}>Linked Bookings</Text>
              <Text style={styles.metaVal}>
                {linkedIds.length > 0 ? linkedIds.join(', ') : 'None'}
              </Text>
            </View>
          </View>

          {message.parsedSummary ? (
            <View style={styles.card}>
              <Text style={styles.sectionLabel}>Extracted Summary (Phase 4 Parser)</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Type</Text>
                <Text style={styles.metaVal}>
                  {String(message.parsedSummary.messageCategory || 'daily').toUpperCase()}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Employee</Text>
                <Text style={styles.metaVal}>
                  {message.parsedSummary.employeeName || 'Missing'}
                </Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaKey}>Shop</Text>
                <Text style={styles.metaVal}>
                  {message.parsedSummary.shopName || 'Missing'}
                </Text>
              </View>
              <View style={[styles.metaRow, styles.lastMetaRow]}>
                <Text style={styles.metaKey}>Missing Fields</Text>
                <Text style={styles.metaVal}>
                  {message.parsedSummary.missingFieldsSummary?.length
                    ? message.parsedSummary.missingFieldsSummary.join(', ')
                    : 'None'}
                </Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={() => onReprocess(message)}
            disabled={busy}
            style={[styles.footerBtn, styles.secondaryBtn, busy && styles.disabled]}
            accessibilityRole="button"
          >
            <RefreshCw size={15} color={COLORS.textPrimary} />
            <Text style={styles.secondaryText}>Reprocess</Text>
          </Pressable>

          {message.processingStatus !== MESSAGE_PROCESSING_STATUS.PARSED && onMarkStatus ? (
            <Pressable
              onPress={() => onMarkStatus(message, MESSAGE_PROCESSING_STATUS.PARSED)}
              disabled={busy}
              style={[styles.footerBtn, styles.secondaryBtn, busy && styles.disabled]}
              accessibilityRole="button"
            >
              <CheckCircle2 size={15} color={COLORS.emeraldText} />
              <Text style={[styles.secondaryText, { color: COLORS.emeraldText }]}>
                Mark Parsed
              </Text>
            </Pressable>
          ) : null}

          {linkedIds.length > 0 && onViewLinkedBookings ? (
            <Pressable
              onPress={() => onViewLinkedBookings(message)}
              disabled={busy}
              style={[styles.footerBtn, styles.primaryBtn, busy && styles.disabled]}
              accessibilityRole="button"
            >
              <ExternalLink size={15} color={COLORS.onPrimary} />
              <Text style={styles.primaryText}>View Bookings</Text>
            </Pressable>
          ) : onCreateBooking ? (
            <Pressable
              onPress={() => onCreateBooking(message)}
              disabled={busy}
              style={[styles.footerBtn, styles.primaryBtn, busy && styles.disabled]}
              accessibilityRole="button"
            >
              <PlusCircle size={15} color={COLORS.onPrimary} />
              <Text style={styles.primaryText}>New Booking</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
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
  titleCol: {
    flex: 1,
    gap: 6,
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
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: COLORS.textMuted,
  },
  originalText: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    padding: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
    paddingVertical: 8,
  },
  lastMetaRow: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  metaKey: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  metaVal: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    maxWidth: '60%',
    textAlign: 'right',
  },
  metaMono: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    maxWidth: '60%',
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 16,
  },
  footerBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
  },
  primaryText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  disabled: {
    opacity: 0.6,
  },
});
