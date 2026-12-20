import DateTimePicker from '@react-native-community/datetimepicker';
import {
  ArrowRight,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  MapPin,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Share2,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { AlertBanner } from '../components/common/AlertBanner';
import { DemoModeBanner } from '../components/common/DemoModeBanner';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { BookingStatusBadge } from '../components/common/StatusBadge';
import { DEFAULT_TIMEZONE } from '../constants/collections';
import { ROUTES } from '../constants/navigation';
import { fetchBookings } from '../services/bookingsService';
import { fetchDrivers } from '../services/driversService';
import {
  generateReportPdfFile,
  previewAndPrintReportHtml,
  savePdfToDeviceFolder,
  sharePdfFile,
} from '../services/pdfReportService';
import { fetchAppSettings } from '../services/settingsService';
import { COLORS, RADIUS } from '../theme/tokens';
import {
  addDaysToDateString,
  formatDisplayDate,
  formatWeekRangeLabel,
  getMondayOfWeek,
  getTodayDateString,
} from '../utils/dateTime';
import {
  REPORT_TYPE_OPTIONS,
  REPORT_TYPES,
  buildReportData,
  buildReportHtml,
} from '../utils/reportBuilders';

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

export function ReportsScreen({ navigation, route }) {
  const [settings, setSettings] = useState({ timezone: DEFAULT_TIMEZONE });
  const [bookings, setBookings] = useState([]);
  const [drivers, setDrivers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [reportType, setReportType] = useState(
    () => route?.params?.reportType || REPORT_TYPES.DAILY
  );
  const [selectedDate, setSelectedDate] = useState(
    () => route?.params?.date || getTodayDateString(DEFAULT_TIMEZONE)
  );
  const [weekMonday, setWeekMonday] = useState(() =>
    getMondayOfWeek(route?.params?.date || getTodayDateString(DEFAULT_TIMEZONE))
  );
  const [driverScope, setDriverScope] = useState('day'); // 'day' | 'all' for driver report
  const [selectedDriverId, setSelectedDriverId] = useState(
    () => route?.params?.driverId || 'all'
  );
  const [locationQuery, setLocationQuery] = useState('');
  const [includePending, setIncludePending] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [busyAction, setBusyAction] = useState(''); // '' | 'share' | 'save' | 'print'
  const [lastPdfFile, setLastPdfFile] = useState(null);

  const [appliedNonce, setAppliedNonce] = useState(route?.params?.reportNonce || null);
  const incomingNonce = route?.params?.reportNonce || null;
  if (incomingNonce && incomingNonce !== appliedNonce) {
    setAppliedNonce(incomingNonce);
    if (route.params.reportType) {
      setReportType(route.params.reportType);
    }
    if (route.params.driverId) {
      setSelectedDriverId(route.params.driverId);
    }
    if (route.params.date) {
      setSelectedDate(route.params.date);
      setWeekMonday(getMondayOfWeek(route.params.date));
    }
    setLastPdfFile(null);
  }

  const timeZone = settings?.timezone || DEFAULT_TIMEZONE;

  const fetchSnapshot = useCallback(async () => {
    const [appSettings, bookingItems, driverItems] = await Promise.all([
      fetchAppSettings(),
      fetchBookings({ maxResults: 350 }),
      fetchDrivers({ maxResults: 200 }),
    ]);
    return { appSettings, bookingItems, driverItems };
  }, []);

  const loadReportsData = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const { appSettings, bookingItems, driverItems } = await fetchSnapshot();
      setSettings(appSettings);
      setBookings(bookingItems);
      setDrivers(driverItems);
    } catch (err) {
      setError(err?.message || 'Failed to load data for PDF reports.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchSnapshot]);

  useEffect(() => {
    let mounted = true;
    fetchSnapshot()
      .then(({ appSettings, bookingItems, driverItems }) => {
        if (!mounted) return;
        setSettings(appSettings);
        setBookings(bookingItems);
        setDrivers(driverItems);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err?.message || 'Failed to load data for PDF reports.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [fetchSnapshot]);

  const reportData = useMemo(
    () =>
      buildReportData({
        reportType,
        bookings,
        drivers,
        settings,
        date: selectedDate,
        dateScope: reportType === REPORT_TYPES.DRIVER ? driverScope : 'day',
        weekMonday,
        driverId: selectedDriverId,
        locationQuery,
        includePending,
        timeZone,
      }),
    [
      reportType,
      bookings,
      drivers,
      settings,
      selectedDate,
      driverScope,
      weekMonday,
      selectedDriverId,
      locationQuery,
      includePending,
      timeZone,
    ]
  );

  const reportHtml = useMemo(() => buildReportHtml(reportData), [reportData]);

  function handleSelectType(nextType) {
    setReportType(nextType);
    setLastPdfFile(null);
  }

  function handleStepDate(deltaDays) {
    const nextDate = addDaysToDateString(selectedDate, deltaDays);
    setSelectedDate(nextDate);
    setWeekMonday(getMondayOfWeek(nextDate));
    setDriverScope('day');
    setLastPdfFile(null);
  }

  function handleStepWeek(deltaWeeks) {
    setWeekMonday((prev) => addDaysToDateString(prev, deltaWeeks * 7));
    setLastPdfFile(null);
  }

  async function handlePreviewOrPrint() {
    setBusyAction('print');
    setFeedback(null);
    try {
      await previewAndPrintReportHtml({ html: reportHtml });
      setFeedback({
        variant: 'info',
        message: 'Opened Android A4 print & PDF preview dialog.',
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to open PDF print preview.',
      });
    } finally {
      setBusyAction('');
    }
  }

  async function handleSharePdf() {
    setBusyAction('share');
    setFeedback(null);
    try {
      const pdf = await generateReportPdfFile({
        html: reportHtml,
        fileName: reportData.fileName,
      });
      setLastPdfFile(pdf);
      await sharePdfFile({ uri: pdf.uri, fileName: pdf.fileName });
      setFeedback({
        variant: 'success',
        message: `Prepared ${pdf.fileName} for sharing via WhatsApp / Android Share.`,
      });
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to generate and share PDF.',
      });
    } finally {
      setBusyAction('');
    }
  }

  async function handleSavePdf() {
    setBusyAction('save');
    setFeedback(null);
    try {
      const pdf = await generateReportPdfFile({
        html: reportHtml,
        fileName: reportData.fileName,
      });
      setLastPdfFile(pdf);
      const saved = await savePdfToDeviceFolder({
        uri: pdf.uri,
        fileName: pdf.fileName,
      });
      if (saved?.cancelled) {
        setFeedback({
          variant: 'info',
          message: `PDF ready (${pdf.fileName}). Folder selection cancelled.`,
        });
      } else {
        setFeedback({
          variant: 'success',
          message: `Saved ${saved.fileName} to your selected device folder.`,
        });
      }
    } catch (err) {
      setFeedback({
        variant: 'error',
        message: err?.message || 'Unable to save PDF report to device storage.',
      });
    } finally {
      setBusyAction('');
    }
  }

  if (loading) {
    return <LoadingScreen fullScreen label="Loading report data..." />;
  }

  const isBusy = Boolean(busyAction);
  const todayDate = getTodayDateString(timeZone);

  return (
    <View style={styles.container}>
      {/* Sticky Controls Header */}
      <View style={styles.controlsHeader}>
        {/* 5 Report Types */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeChipsRow}
        >
          {REPORT_TYPE_OPTIONS.map((opt) => {
            const active = reportType === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => handleSelectType(opt.key)}
                style={[styles.typeChip, active && styles.typeChipActive]}
                accessibilityRole="button"
              >
                <Text
                  style={[styles.typeChipText, active && styles.typeChipTextActive]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Date or Week Navigation */}
        {reportType === REPORT_TYPES.WEEKLY ? (
          <View style={styles.dateBar}>
            <Pressable
              onPress={() => handleStepWeek(-1)}
              style={styles.dateNavBtn}
              accessibilityRole="button"
              accessibilityLabel="Previous week"
            >
              <ChevronLeft size={16} color={COLORS.textPrimary} />
            </Pressable>
            <View style={[styles.dateCenterBtn, styles.dateCenterActive]}>
              <Calendar size={14} color={COLORS.accent} />
              <Text style={[styles.dateCenterText, styles.dateCenterTextActive]}>
                {formatWeekRangeLabel(weekMonday)}
              </Text>
            </View>
            <Pressable
              onPress={() => handleStepWeek(1)}
              style={styles.dateNavBtn}
              accessibilityRole="button"
              accessibilityLabel="Next week"
            >
              <ChevronRight size={16} color={COLORS.textPrimary} />
            </Pressable>
            <Pressable
              onPress={loadReportsData}
              disabled={refreshing}
              style={styles.dateNavBtn}
              accessibilityRole="button"
              accessibilityLabel="Refresh report data"
            >
              <RefreshCw size={15} color={COLORS.textPrimary} />
            </Pressable>
          </View>
        ) : (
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
                setDriverScope('day');
                setShowDatePicker(true);
              }}
              style={[
                styles.dateCenterBtn,
                (reportType !== REPORT_TYPES.DRIVER || driverScope === 'day') &&
                  styles.dateCenterActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Pick report date"
            >
              <Calendar
                size={14}
                color={
                  reportType !== REPORT_TYPES.DRIVER || driverScope === 'day'
                    ? COLORS.accent
                    : COLORS.textMuted
                }
              />
              <Text
                style={[
                  styles.dateCenterText,
                  (reportType !== REPORT_TYPES.DRIVER || driverScope === 'day') &&
                    styles.dateCenterTextActive,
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

            {reportType === REPORT_TYPES.DRIVER ? (
              <Pressable
                onPress={() => {
                  setDriverScope((prev) => (prev === 'all' ? 'day' : 'all'));
                  setLastPdfFile(null);
                }}
                style={[
                  styles.allDatesChip,
                  driverScope === 'all' && styles.allDatesChipActive,
                ]}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.allDatesText,
                    driverScope === 'all' && styles.allDatesTextActive,
                  ]}
                >
                  All Dates
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={loadReportsData}
              disabled={refreshing}
              style={styles.dateNavBtn}
              accessibilityRole="button"
              accessibilityLabel="Refresh report data"
            >
              <RefreshCw size={15} color={COLORS.textPrimary} />
            </Pressable>
          </View>
        )}

        {/* Context filter: Driver selector or Location filter */}
        {reportType === REPORT_TYPES.DRIVER ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.typeChipsRow}
          >
            <Pressable
              onPress={() => {
                setSelectedDriverId('all');
                setLastPdfFile(null);
              }}
              style={[
                styles.subChip,
                selectedDriverId === 'all' && styles.subChipActive,
              ]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.subChipText,
                  selectedDriverId === 'all' && styles.subChipTextActive,
                ]}
              >
                All Drivers
              </Text>
            </Pressable>
            {drivers.map((drv) => {
              const active = selectedDriverId === drv.id;
              return (
                <Pressable
                  key={drv.id}
                  onPress={() => {
                    setSelectedDriverId(drv.id);
                    setLastPdfFile(null);
                  }}
                  style={[styles.subChip, active && styles.subChipActive]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.subChipText, active && styles.subChipTextActive]}
                  >
                    {drv.name}
                    {drv.vehicleNumber ? ` (${drv.vehicleNumber})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {reportType === REPORT_TYPES.LOCATION ? (
          <View style={styles.locationSearchBox}>
            <Search size={14} color={COLORS.textMuted} />
            <TextInput
              value={locationQuery}
              onChangeText={setLocationQuery}
              placeholder="Filter pickup or destination location..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.locationSearchInput}
              accessibilityLabel="Filter report location"
            />
          </View>
        ) : null}

        {/* Status Scope + PDF Action Buttons */}
        <View style={styles.optionsAndBrandingRow}>
          <Pressable
            onPress={() => setIncludePending((prev) => !prev)}
            style={[
              styles.togglePill,
              includePending && styles.togglePillActive,
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.togglePillText,
                includePending && styles.togglePillTextActive,
              ]}
            >
              {includePending ? 'Including Pending Review' : 'Confirmed & Assigned Only'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => navigation?.navigate?.(ROUTES.SETTINGS)}
            style={styles.brandingLinkBtn}
            accessibilityRole="button"
          >
            <Settings size={13} color={COLORS.accent} />
            <Text style={styles.brandingLinkText}>Edit Agency Header</Text>
          </Pressable>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            onPress={handlePreviewOrPrint}
            disabled={isBusy}
            style={[styles.secondaryBtn, isBusy && styles.disabled]}
            accessibilityRole="button"
          >
            <Printer size={15} color={COLORS.textPrimary} />
            <Text style={styles.secondaryBtnText}>
              {busyAction === 'print' ? 'Opening...' : 'Print / Preview'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSavePdf}
            disabled={isBusy}
            style={[styles.secondaryBtn, isBusy && styles.disabled]}
            accessibilityRole="button"
          >
            <Download size={15} color={COLORS.textPrimary} />
            <Text style={styles.secondaryBtnText}>
              {busyAction === 'save' ? 'Saving...' : 'Save PDF'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSharePdf}
            disabled={isBusy}
            style={[styles.primaryShareBtn, isBusy && styles.disabled]}
            accessibilityRole="button"
          >
            <Share2 size={15} color={COLORS.onPrimary} />
            <Text style={styles.primaryShareText}>
              {busyAction === 'share' ? 'Preparing...' : 'Share PDF'}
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
            const nextDate = formatPickerDate(pickedDate);
            setSelectedDate(nextDate);
            setWeekMonday(getMondayOfWeek(nextDate));
            setDriverScope('day');
            setLastPdfFile(null);
          }}
        />
      ) : null}

      <FlatList
        data={reportData.sections}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadReportsData} />
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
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

            {lastPdfFile ? (
              <View style={styles.generatedFileBanner}>
                <FileText size={15} color={COLORS.emeraldText} />
                <Text style={styles.generatedFileText} numberOfLines={1}>
                  Ready: {lastPdfFile.fileName} ({lastPdfFile.numberOfPages} page
                  {lastPdfFile.numberOfPages === 1 ? '' : 's'})
                </Text>
              </View>
            ) : null}

            {/* A4 Letterhead Preview Card */}
            <View style={styles.previewLetterhead}>
              <Text style={styles.agencyTitle}>{reportData.agencyName}</Text>
              {reportData.agencyAddress ? (
                <Text style={styles.agencySub}>{reportData.agencyAddress}</Text>
              ) : null}
              {reportData.reportHeader ? (
                <Text style={styles.agencySub}>{reportData.reportHeader}</Text>
              ) : null}

              <View style={styles.letterheadDivider} />

              <View style={styles.reportTitleRow}>
                <View style={styles.reportTitleCol}>
                  <Text style={styles.reportHeading}>{reportData.title}</Text>
                  <Text style={styles.reportSub}>
                    Report Date: {reportData.reportDateLabel}
                  </Text>
                </View>
                <View style={styles.a4Badge}>
                  <Text style={styles.a4BadgeText}>A4 PDF Ready</Text>
                </View>
              </View>

              <View style={styles.kpiRow}>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Trips</Text>
                  <Text style={styles.kpiVal}>{reportData.summary.totalTrips}</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Assigned</Text>
                  <Text style={styles.kpiVal}>{reportData.summary.assignedCount}</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Pending</Text>
                  <Text style={styles.kpiVal}>{reportData.summary.pendingCount}</Text>
                </View>
                <View style={styles.kpiBox}>
                  <Text style={styles.kpiLabel}>Drivers</Text>
                  <Text style={styles.kpiVal}>{reportData.summary.driverCount}</Text>
                </View>
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon={FileText}
            title="No bookings in this report"
            message="Adjust the date, driver, location filter, or status toggle above to preview and export a PDF."
          />
        }
        renderItem={({ item: section }) => (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderBar}>
              <Text style={styles.sectionHeaderTitle}>{section.sectionTitle}</Text>
            </View>

            {section.driverInfo ? (
              <View style={styles.driverMetaBar}>
                <View style={styles.driverMetaLine}>
                  <Car size={13} color={COLORS.accent} />
                  <Text style={styles.driverMetaText}>
                    Vehicle: {section.driverInfo.vehicleNumber}
                    {section.driverInfo.vehicleType
                      ? ` (${section.driverInfo.vehicleType})`
                      : ''}
                  </Text>
                </View>
                <Text style={styles.driverMetaText}>
                  Mobile: {section.driverInfo.mobileNumber} · {section.driverInfo.tripCount} trip
                  {section.driverInfo.tripCount === 1 ? '' : 's'}
                </Text>
              </View>
            ) : null}

            <View style={styles.rowsContainer}>
              {section.rows.map((row, idx) => (
                <View
                  key={`${section.key}_${row.id}`}
                  style={[styles.previewRow, idx > 0 && styles.previewRowBorder]}
                >
                  <View style={styles.previewRowTop}>
                    <View style={styles.previewNameCol}>
                      <Text style={styles.rowEmpName}>
                        {idx + 1}. {row.employeeName}
                      </Text>
                      <Text style={styles.rowSubText}>
                        {row.shopName} · {row.employeeMobile}
                      </Text>
                    </View>
                    <BookingStatusBadge status={row.status} />
                  </View>

                  <View style={styles.rowDetailLine}>
                    <Clock size={12} color={COLORS.textMuted} />
                    <Text style={styles.rowDetailText}>
                      {row.dutyTime}
                      {reportData.showDateColumn ? ` · ${row.dateLabel}` : ''}
                    </Text>
                  </View>

                  <View style={styles.rowDetailLine}>
                    <MapPin size={12} color={COLORS.textMuted} />
                    <Text style={styles.rowDetailText} numberOfLines={2}>
                      {row.pickupLocation}
                    </Text>
                    <ArrowRight size={12} color={COLORS.textMuted} />
                    <Text style={styles.rowDetailText} numberOfLines={2}>
                      {row.destination}
                    </Text>
                  </View>

                  {!section.driverInfo ? (
                    <View style={styles.rowDetailLine}>
                      <Car size={12} color={COLORS.textMuted} />
                      <Text style={styles.rowDriverText}>
                        {row.driverName}
                        {row.vehicleNumber !== '—' ? ` · ${row.vehicleNumber}` : ''}
                        {row.driverMobile !== '—' ? ` · ${row.driverMobile}` : ''}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        )}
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 9,
  },
  typeChipsRow: {
    gap: 8,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  typeChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  typeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  typeChipTextActive: {
    color: COLORS.onPrimary,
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
  subChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  subChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accent,
  },
  subChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  subChipTextActive: {
    color: COLORS.accent,
    fontWeight: '700',
  },
  locationSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
  },
  locationSearchInput: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  optionsAndBrandingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  togglePill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  togglePillActive: {
    backgroundColor: COLORS.amberBg,
    borderColor: COLORS.amberBorder,
  },
  togglePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  togglePillTextActive: {
    color: COLORS.amberText,
    fontWeight: '700',
  },
  brandingLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  brandingLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accent,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  primaryShareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
  },
  primaryShareText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 12,
  },
  listHeader: {
    gap: 10,
  },
  generatedFileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.emeraldBg,
    borderWidth: 1,
    borderColor: COLORS.emeraldBorder,
  },
  generatedFileText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.emeraldText,
  },
  previewLetterhead: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 4,
  },
  agencyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  agencySub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  letterheadDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 8,
  },
  reportTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  reportTitleCol: {
    flex: 1,
    gap: 2,
  },
  reportHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.accent,
  },
  reportSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  a4Badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  a4BadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  sectionHeaderBar: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  driverMetaBar: {
    backgroundColor: COLORS.accentSoft,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.blueBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 2,
  },
  driverMetaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  driverMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rowsContainer: {
    padding: 12,
    gap: 10,
  },
  previewRow: {
    gap: 4,
  },
  previewRowBorder: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  previewRowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewNameCol: {
    flex: 1,
    gap: 1,
  },
  rowEmpName: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rowSubText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  rowDetailLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  rowDetailText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flexShrink: 1,
  },
  rowDriverText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  disabled: {
    opacity: 0.6,
  },
});
