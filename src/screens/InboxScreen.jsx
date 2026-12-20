import { FlaskConical, MessageSquareText, RefreshCw, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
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
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { IncomingMessageCard } from '../components/inbox/IncomingMessageCard';
import { MessageDetailModal } from '../components/inbox/MessageDetailModal';
import {
  BOOKING_STATUS,
  DEFAULT_TIMEZONE,
  MESSAGE_PROCESSING_STATUS,
} from '../constants/collections';
import { ROUTES } from '../constants/navigation';
import { useOptionalAuth } from '../context/AuthContext';
import { createBooking } from '../services/bookingsService';
import { fetchDrivers } from '../services/driversService';
import {
  fetchIncomingMessages,
  linkBookingToMessage,
  reprocessIncomingMessage,
  simulateIncomingMessageInDemo,
  updateIncomingMessageStatus,
} from '../services/messagesService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import { getTodayDateString } from '../utils/dateTime';

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW, label: 'Needs Review' },
  { key: MESSAGE_PROCESSING_STATUS.RECEIVED, label: 'Received' },
  { key: MESSAGE_PROCESSING_STATUS.PARSED, label: 'Parsed' },
  { key: MESSAGE_PROCESSING_STATUS.FAILED, label: 'Failed' },
  { key: MESSAGE_PROCESSING_STATUS.DUPLICATE, label: 'Duplicate' },
];

const DEMO_SAMPLE_DAILY = [
  'Name: NADIA HASSAN',
  'Shop Name: Sephora Doha Festival City',
  'Living: Al Wakrah',
  'Destination: Doha Festival City',
  'Duty Time: 10am to 7pm tomorrow',
  'Mobile Number: 55443322',
].join('\n');

const DEMO_SAMPLE_WEEKLY = [
  'Name: KEVIN CRUZ',
  'Shop Name: Mango Villaggio',
  'Living: Al Mansoura',
  'Destination: Villaggio Mall',
  'Mobile: 66778899',
  'Monday: 9am to 6pm',
  'Tuesday: 9am to 6pm',
  'Wednesday: OFF',
  'Thursday: 2pm to 10pm',
  'Friday: 2pm to 10pm',
].join('\n');

export function InboxScreen({ navigation }) {
  const auth = useOptionalAuth();
  const isDemoMode = Boolean(auth?.isDemoMode);

  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);
  const [messages, setMessages] = useState([]);
  const [drivers, setDrivers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [selectedMessage, setSelectedMessage] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [busyMessageId, setBusyMessageId] = useState('');

  const [bookingDraft, setBookingDraft] = useState(null);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [savingBooking, setSavingBooking] = useState(false);

  const [simModalVisible, setSimModalVisible] = useState(false);
  const [simText, setSimText] = useState(DEMO_SAMPLE_WEEKLY);

  const fetchInboxSnapshot = useCallback(async () => {
    const [settings, messageItems, driverItems] = await Promise.all([
      fetchAppSettings(),
      fetchIncomingMessages({ maxResults: 150 }),
      fetchDrivers(),
    ]);
    return { settings, messageItems, driverItems };
  }, []);

  const loadInbox = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const { settings, messageItems, driverItems } = await fetchInboxSnapshot();
      setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
      setMessages(messageItems);
      setDrivers(driverItems);
    } catch (err) {
      setError(err?.message || 'Failed to load incoming WhatsApp messages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchInboxSnapshot]);

  useEffect(() => {
    let mounted = true;
    fetchInboxSnapshot()
      .then(({ settings, messageItems, driverItems }) => {
        if (!mounted) return;
        setTimeZone(settings?.timezone || DEFAULT_TIMEZONE);
        setMessages(messageItems);
        setDrivers(driverItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load incoming WhatsApp messages.');
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [fetchInboxSnapshot]);

  const counts = useMemo(() => {
    let attention = 0;
    let parsed = 0;
    for (const msg of messages) {
      if (
        msg.processingStatus === MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW ||
        msg.processingStatus === MESSAGE_PROCESSING_STATUS.FAILED
      ) {
        attention += 1;
      } else if (msg.processingStatus === MESSAGE_PROCESSING_STATUS.PARSED) {
        parsed += 1;
      }
    }
    return { attention, parsed };
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (statusFilter !== 'all' && msg.processingStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        msg.senderName,
        msg.senderId,
        msg.messageText,
        msg.whatsappMessageId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [messages, statusFilter, searchQuery]);

  async function handleReprocess(msg) {
    setBusyMessageId(msg.id);
    setFeedback(null);
    try {
      const updated = await reprocessIncomingMessage(msg.id);
      setFeedback({
        variant: 'success',
        message: `Message reprocessed (${updated?.processingStatus || 'updated'}).`,
      });
      await loadInbox();
      if (selectedMessage?.id === msg.id && updated) {
        setSelectedMessage((prev) => (prev ? { ...prev, ...updated } : prev));
      }
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to reprocess message.',
      });
    } finally {
      setBusyMessageId('');
    }
  }

  async function handleMarkStatus(msg, nextStatus) {
    setBusyMessageId(msg.id);
    setFeedback(null);
    try {
      await updateIncomingMessageStatus(msg.id, nextStatus, '');
      setDetailVisible(false);
      setSelectedMessage(null);
      setFeedback({
        variant: 'success',
        message: `Message marked as ${nextStatus}.`,
      });
      await loadInbox();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Failed to update message status.',
      });
    } finally {
      setBusyMessageId('');
    }
  }

  function handleOpenCreateBookingFromMessage(msg) {
    setDetailVisible(false);
    setBookingDraft({
      employeeName: msg.senderName || '',
      mobileNumber: msg.senderId || '',
      shopName: '',
      livingLocation: '',
      pickupLocation: '',
      destination: '',
      bookingDate: getTodayDateString(timeZone),
      dutyStartTime: '',
      dutyEndTime: '',
      driverId: '',
      status: BOOKING_STATUS.CONFIRMED,
      sourceMessageId: msg.id,
      parsingStatus: 'manual',
      notes: msg.messageText || '',
    });
    setBookingModalVisible(true);
  }

  async function handleSaveBookingFromMessage(payload) {
    setSavingBooking(true);
    setFeedback(null);
    try {
      const created = await createBooking(payload);
      if (payload.sourceMessageId && created?.id) {
        await linkBookingToMessage(payload.sourceMessageId, created.id);
      }
      setBookingModalVisible(false);
      setBookingDraft(null);
      setFeedback({
        variant: 'success',
        message: 'Booking created and linked to incoming WhatsApp message.',
      });
      await loadInbox();
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to create booking from message.',
      });
    } finally {
      setSavingBooking(false);
    }
  }

  function handleViewLinkedBookings(msg) {
    setDetailVisible(false);
    setSelectedMessage(null);
    const searchName = msg.parsedSummary?.employeeName || msg.senderName || '';
    navigation?.navigate?.(ROUTES.MAIN_TABS, {
      screen: ROUTES.BOOKINGS,
      params: {
        initialFilters: searchName ? { search: searchName } : {},
        filterNonce: Date.now(),
      },
    });
  }

  async function handleSimulateDemoParse() {
    if (!simText.trim()) return;
    const result = simulateIncomingMessageInDemo({
      messageText: simText,
      senderName: 'WhatsApp Test Sender',
      senderId: '97455009988',
    });
    setSimModalVisible(false);
    setFeedback({
      variant: result.processingStatus === MESSAGE_PROCESSING_STATUS.PARSED ? 'success' : 'warning',
      message: `Parsed ${result.parsedSummary?.messageCategory || 'message'}: ${
        result.parsedSummary?.bookingCount || 0
      } booking(s) created (${result.processingStatus}).`,
    });
    await loadInbox();
  }

  if (loading) {
    return <LoadingScreen fullScreen label="Loading WhatsApp Inbox..." />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.controlsHeader}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryText}>
              Needs Attention: <Text style={styles.bold}>{counts.attention}</Text>
            </Text>
          </View>
          <View style={[styles.summaryPill, styles.parsedPill]}>
            <Text style={[styles.summaryText, { color: COLORS.emeraldText }]}>
              Parsed: <Text style={styles.bold}>{counts.parsed}</Text>
            </Text>
          </View>
          <View style={styles.rightControls}>
            {isDemoMode ? (
              <Pressable
                onPress={() => setSimModalVisible(true)}
                style={styles.simBtn}
                accessibilityRole="button"
                accessibilityLabel="Test Message Parser"
              >
                <FlaskConical size={14} color={COLORS.onPrimary} />
                <Text style={styles.simBtnText}>Test Parser</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={loadInbox}
              disabled={refreshing}
              style={styles.refreshBtn}
              accessibilityRole="button"
              accessibilityLabel="Refresh WhatsApp Inbox"
            >
              <RefreshCw size={16} color={COLORS.textPrimary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search sender, phone, or message text..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            accessibilityLabel="Search incoming WhatsApp messages"
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {STATUS_FILTERS.map((filter) => {
            const active = statusFilter === filter.key;
            return (
              <Pressable
                key={filter.key}
                onPress={() => setStatusFilter(filter.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredMessages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadInbox}
            colors={[COLORS.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.notices}>
            <DemoModeBanner />
            {error ? (
              <AlertBanner variant="error" title="Could not load inbox" message={error} />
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
            icon={MessageSquareText}
            title={
              messages.length === 0
                ? 'No WhatsApp messages received yet'
                : 'No messages match your filters'
            }
            description={
              messages.length === 0
                ? 'Deploy the whatsappWebhook Cloud Function and connect your Meta WhatsApp Business webhook to receive incoming booking messages automatically.'
                : 'Clear or adjust your status filter or search query.'
            }
          />
        }
        renderItem={({ item }) => (
          <IncomingMessageCard
            message={item}
            timeZone={timeZone}
            busy={busyMessageId === item.id}
            onViewDetails={(msg) => {
              setSelectedMessage(msg);
              setDetailVisible(true);
            }}
            onReprocess={handleReprocess}
            onCreateBooking={handleOpenCreateBookingFromMessage}
          />
        )}
      />

      <MessageDetailModal
        visible={detailVisible}
        message={selectedMessage}
        timeZone={timeZone}
        busy={Boolean(selectedMessage && busyMessageId === selectedMessage.id)}
        onReprocess={handleReprocess}
        onMarkStatus={handleMarkStatus}
        onCreateBooking={handleOpenCreateBookingFromMessage}
        onViewLinkedBookings={handleViewLinkedBookings}
        onClose={() => {
          setDetailVisible(false);
          setSelectedMessage(null);
        }}
      />

      {isDemoMode ? (
        <Modal
          visible={simModalVisible}
          animationType="slide"
          onRequestClose={() => setSimModalVisible(false)}
        >
          <View style={styles.simModalScreen}>
            <View style={styles.simModalHeader}>
              <Text style={styles.simModalTitle}>Test WhatsApp Parser (Demo Mode)</Text>
              <Pressable onPress={() => setSimModalVisible(false)} hitSlop={10}>
                <X size={22} color={COLORS.textPrimary} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.simModalBody}>
              <Text style={styles.simLabel}>Load Sample Format:</Text>
              <View style={styles.simPresetRow}>
                <Pressable
                  onPress={() => setSimText(DEMO_SAMPLE_DAILY)}
                  style={styles.presetBtn}
                >
                  <Text style={styles.presetBtnText}>Daily Booking</Text>
                </Pressable>
                <Pressable
                  onPress={() => setSimText(DEMO_SAMPLE_WEEKLY)}
                  style={styles.presetBtn}
                >
                  <Text style={styles.presetBtnText}>Weekly Schedule</Text>
                </Pressable>
              </View>
              <Text style={styles.simLabel}>WhatsApp Message Text:</Text>
              <TextInput
                value={simText}
                onChangeText={setSimText}
                multiline
                numberOfLines={10}
                textAlignVertical="top"
                style={styles.simInput}
              />
            </ScrollView>
            <View style={styles.simFooter}>
              <Pressable onPress={handleSimulateDemoParse} style={styles.simRunBtn}>
                <Text style={styles.simRunBtnText}>Run Parser &amp; Create Bookings</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}

      <BookingDetailModal
        visible={bookingModalVisible}
        booking={bookingDraft}
        drivers={drivers}
        timeZone={timeZone}
        saving={savingBooking}
        onSave={handleSaveBookingFromMessage}
        onClose={() => {
          if (!savingBooking) {
            setBookingModalVisible(false);
            setBookingDraft(null);
          }
        }}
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
    paddingVertical: 12,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryPill: {
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  parsedPill: {
    backgroundColor: COLORS.emeraldBg,
    borderColor: COLORS.emeraldBorder,
  },
  summaryText: {
    fontSize: 12,
    color: COLORS.amberText,
  },
  bold: {
    fontWeight: '700',
  },
  rightControls: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simBtn: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
  },
  simBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  simModalScreen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  simModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  simModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  simModalBody: {
    padding: 16,
    gap: 12,
  },
  simLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  simPresetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  simInput: {
    minHeight: 190,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    padding: 12,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textPrimary,
  },
  simFooter: {
    padding: 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  simRunBtn: {
    minHeight: 46,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simRunBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.onPrimary,
  },
  searchBox: {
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
  chipsRow: {
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  listContent: {
    padding: 16,
    gap: 12,
  },
  notices: {
    gap: 10,
  },
});
