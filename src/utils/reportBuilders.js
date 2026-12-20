import {
  BOOKING_STATUS,
  BOOKING_STATUS_LABELS,
  DEFAULT_TIMEZONE,
} from '../constants/collections';
import {
  getEffectivePickupLocation,
  matchesDutyTimeWindow,
  sortBookingsByDateAndTime,
} from './bookingFilters';
import {
  compareDutyTimes,
  formatDisplayDate,
  formatDutyTimeRange,
  formatWeekRangeLabel,
  getMondayOfWeek,
  getTodayDateString,
  getWeekDates,
} from './dateTime';

export const REPORT_TYPES = Object.freeze({
  DAILY: 'daily',
  WEEKLY: 'weekly',
  DRIVER: 'driver',
  TIME: 'time',
  LOCATION: 'location',
});

export const REPORT_TYPE_OPTIONS = [
  { key: REPORT_TYPES.DAILY, label: 'Daily' },
  { key: REPORT_TYPES.WEEKLY, label: 'Weekly' },
  { key: REPORT_TYPES.DRIVER, label: 'Driver-wise' },
  { key: REPORT_TYPES.TIME, label: 'Time-wise' },
  { key: REPORT_TYPES.LOCATION, label: 'Location-wise' },
];

const TIME_BUCKETS = [
  { key: 'morning', label: 'Morning Shifts (05:00 - 11:59)' },
  { key: 'afternoon', label: 'Afternoon Shifts (12:00 - 16:59)' },
  { key: 'evening', label: 'Evening Shifts (17:00 - 21:59)' },
  { key: 'night', label: 'Night Shifts (22:00 - 04:59)' },
  { key: 'unassigned_time', label: 'Duty Time Unspecified' },
];

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeFilePart(text) {
  return (
    String(text || 'report')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'report'
  );
}

function toRowModel(booking, driversById) {
  const driver = booking.driverId ? driversById.get(booking.driverId) : null;
  const pickup = getEffectivePickupLocation(booking) || 'Pickup TBA';
  const destination = booking.destination?.trim() || 'Destination TBA';

  return {
    id: booking.id,
    bookingDate: booking.bookingDate || '',
    dateLabel: booking.bookingDate ? formatDisplayDate(booking.bookingDate) : 'Date TBA',
    employeeName: booking.employeeName?.trim() || 'Unnamed Employee',
    employeeMobile: booking.mobileNumber?.trim() || '—',
    shopName: booking.shopName?.trim() || '—',
    pickupLocation: pickup,
    destination,
    dutyTime: formatDutyTimeRange(booking.dutyStartTime, booking.dutyEndTime),
    dutyStartTime: booking.dutyStartTime || '',
    driverId: booking.driverId || '',
    driverName: driver?.name || (booking.driverId ? 'Unlisted Driver' : 'Unassigned'),
    driverMobile: driver?.mobileNumber || '—',
    vehicleNumber: driver?.vehicleNumber || '—',
    vehicleType: driver?.vehicleType || '',
    status: booking.status || BOOKING_STATUS.PENDING_REVIEW,
    statusLabel:
      BOOKING_STATUS_LABELS[booking.status] || booking.status || 'Pending Review',
  };
}

function compareRowsForTimeAndPickup(a, b) {
  const dateCmp = (a.bookingDate || '').localeCompare(b.bookingDate || '');
  if (dateCmp !== 0) return dateCmp;

  const timeCmp = compareDutyTimes(a.dutyStartTime, b.dutyStartTime);
  if (timeCmp !== 0) return timeCmp;

  const pickupCmp = a.pickupLocation.localeCompare(b.pickupLocation);
  if (pickupCmp !== 0) return pickupCmp;

  return a.employeeName.localeCompare(b.employeeName);
}

function filterActiveBookings(bookings = [], includePending = true) {
  return bookings.filter((b) => {
    if (!b || b.status === BOOKING_STATUS.CANCELLED) return false;
    if (!includePending && b.status === BOOKING_STATUS.PENDING_REVIEW) return false;
    return true;
  });
}

function buildSummaryMetrics(rows = []) {
  const driverIds = new Set();
  let assignedCount = 0;
  let pendingCount = 0;
  let completedCount = 0;

  for (const row of rows) {
    if (row.driverId) driverIds.add(row.driverId);
    if (row.status === BOOKING_STATUS.ASSIGNED) assignedCount += 1;
    if (row.status === BOOKING_STATUS.PENDING_REVIEW) pendingCount += 1;
    if (row.status === BOOKING_STATUS.COMPLETED) completedCount += 1;
  }

  return {
    totalTrips: rows.length,
    assignedCount,
    pendingCount,
    completedCount,
    driverCount: driverIds.size,
  };
}

export function buildReportData({
  reportType = REPORT_TYPES.DAILY,
  bookings = [],
  drivers = [],
  settings = {},
  date = '',
  dateScope = 'day', // used for driver-wise report ('day' | 'all')
  weekMonday = '',
  driverId = 'all',
  locationQuery = '',
  includePending = true,
  timeZone = DEFAULT_TIMEZONE,
} = {}) {
  const effectiveTz = settings?.timezone || timeZone || DEFAULT_TIMEZONE;
  const targetDate = date || getTodayDateString(effectiveTz);
  const effectiveWeekMonday = weekMonday || getMondayOfWeek(targetDate);
  const driversById = new Map(drivers.map((d) => [d.id, d]));

  const agencyName =
    settings?.agencyName?.trim() || 'Employee Transportation Agency';
  const agencyAddress = settings?.agencyAddress?.trim() || '';
  const reportHeader =
    settings?.reportHeader?.trim() || 'Employee Transportation Dispatch Sheet';

  const activeBookings = filterActiveBookings(bookings, includePending);

  let title = 'Daily Booking Report';
  let subtitle = formatDisplayDate(targetDate);
  let reportDateLabel = formatDisplayDate(targetDate);
  let fileName = `Daily_Report_${targetDate}.pdf`;
  let showDateColumn = false;
  let sections = [];
  let scopedRows = [];

  if (reportType === REPORT_TYPES.DAILY) {
    const dailyBookings = sortBookingsByDateAndTime(
      activeBookings.filter((b) => b.bookingDate === targetDate)
    );
    scopedRows = dailyBookings.map((b) => toRowModel(b, driversById));
    title = 'Daily Booking Report';
    subtitle = `All active pickups for ${formatDisplayDate(targetDate)}`;
    reportDateLabel = formatDisplayDate(targetDate);
    fileName = `Daily_Report_${targetDate}.pdf`;
    sections =
      scopedRows.length > 0
        ? [
            {
              key: 'daily-all',
              sectionTitle: `Scheduled Pickups (${scopedRows.length})`,
              driverInfo: null,
              rows: scopedRows,
            },
          ]
        : [];
  } else if (reportType === REPORT_TYPES.WEEKLY) {
    const weekDates = getWeekDates(effectiveWeekMonday);
    const validDates = new Set(weekDates.map((d) => d.date));
    const weeklyBookings = sortBookingsByDateAndTime(
      activeBookings.filter((b) => validDates.has(b.bookingDate))
    );
    scopedRows = weeklyBookings.map((b) => toRowModel(b, driversById));
    showDateColumn = true;
    const rangeLabel = formatWeekRangeLabel(effectiveWeekMonday);
    title = 'Weekly Booking Report';
    subtitle = rangeLabel;
    reportDateLabel = rangeLabel;
    fileName = `Weekly_Report_${effectiveWeekMonday}.pdf`;

    sections = weekDates
      .map((day) => {
        const dayRows = scopedRows
          .filter((r) => r.bookingDate === day.date)
          .sort(compareRowsForTimeAndPickup);
        if (dayRows.length === 0) return null;
        return {
          key: `week-${day.date}`,
          sectionTitle: `${day.dayName} · ${formatDisplayDate(day.date)}`,
          driverInfo: null,
          rows: dayRows,
        };
      })
      .filter(Boolean);
  } else if (reportType === REPORT_TYPES.DRIVER) {
    const useAllDates = dateScope === 'all';
    showDateColumn = useAllDates;
    const dateFiltered = useAllDates
      ? activeBookings
      : activeBookings.filter((b) => b.bookingDate === targetDate);

    const driverFiltered =
      driverId && driverId !== 'all'
        ? dateFiltered.filter((b) => b.driverId === driverId)
        : dateFiltered;

    scopedRows = sortBookingsByDateAndTime(driverFiltered).map((b) =>
      toRowModel(b, driversById)
    );

    const selectedDriver = driverId && driverId !== 'all' ? driversById.get(driverId) : null;
    title = selectedDriver
      ? `Driver Trip Sheet · ${selectedDriver.name}`
      : 'Driver-Wise Transportation Report';
    reportDateLabel = useAllDates ? 'All Scheduled Dates' : formatDisplayDate(targetDate);
    subtitle = selectedDriver
      ? `${reportDateLabel} · Vehicle ${selectedDriver.vehicleNumber || 'TBA'}`
      : `${reportDateLabel} · Grouped by Assigned Driver`;
    fileName = selectedDriver
      ? `Driver_${sanitizeFilePart(selectedDriver.name)}_${
          useAllDates ? 'All_Dates' : targetDate
        }.pdf`
      : `Driver_Wise_Report_${useAllDates ? 'All_Dates' : targetDate}.pdf`;

    const driverGroups = new Map();
    const unassignedRows = [];

    for (const row of scopedRows) {
      if (!row.driverId) {
        unassignedRows.push(row);
        continue;
      }
      if (!driverGroups.has(row.driverId)) {
        driverGroups.set(row.driverId, []);
      }
      driverGroups.get(row.driverId).push(row);
    }

    const driverSections = Array.from(driverGroups.entries())
      .map(([dId, rows]) => {
        const drv = driversById.get(dId);
        const sortedRows = [...rows].sort(compareRowsForTimeAndPickup);
        return {
          key: `drv-${dId}`,
          sectionTitle: drv?.name || 'Unlisted Driver',
          driverInfo: {
            driverId: dId,
            name: drv?.name || 'Unlisted Driver',
            mobileNumber: drv?.mobileNumber || '—',
            vehicleNumber: drv?.vehicleNumber || '—',
            vehicleType: drv?.vehicleType || '',
            tripCount: sortedRows.length,
          },
          rows: sortedRows,
        };
      })
      .sort((a, b) => a.sectionTitle.localeCompare(b.sectionTitle));

    if (unassignedRows.length > 0 && (!driverId || driverId === 'all')) {
      driverSections.push({
        key: 'drv-unassigned',
        sectionTitle: 'Unassigned Bookings',
        driverInfo: null,
        rows: [...unassignedRows].sort(compareRowsForTimeAndPickup),
      });
    }

    sections = driverSections;
  } else if (reportType === REPORT_TYPES.TIME) {
    const dailyBookings = sortBookingsByDateAndTime(
      activeBookings.filter((b) => b.bookingDate === targetDate)
    );
    scopedRows = dailyBookings.map((b) => toRowModel(b, driversById));
    title = 'Time-Wise Pickup Report';
    reportDateLabel = formatDisplayDate(targetDate);
    subtitle = `Grouped by duty start window · ${reportDateLabel}`;
    fileName = `Time_Wise_Report_${targetDate}.pdf`;

    sections = TIME_BUCKETS.map((bucket) => {
      const bucketRows = scopedRows
        .filter((row) => matchesDutyTimeWindow(row.dutyStartTime, bucket.key))
        .sort(compareRowsForTimeAndPickup);
      if (bucketRows.length === 0) return null;
      return {
        key: `time-${bucket.key}`,
        sectionTitle: `${bucket.label} (${bucketRows.length})`,
        driverInfo: null,
        rows: bucketRows,
      };
    }).filter(Boolean);
  } else if (reportType === REPORT_TYPES.LOCATION) {
    const normalizedFilter = locationQuery.trim().toLowerCase();
    const dailyBookings = sortBookingsByDateAndTime(
      activeBookings.filter((b) => {
        if (b.bookingDate !== targetDate) return false;
        if (!normalizedFilter) return true;
        const pickup = getEffectivePickupLocation(b).toLowerCase();
        const dest = (b.destination || '').toLowerCase();
        return pickup.includes(normalizedFilter) || dest.includes(normalizedFilter);
      })
    );
    scopedRows = dailyBookings.map((b) => toRowModel(b, driversById));
    title = 'Location-Wise Booking Report';
    reportDateLabel = formatDisplayDate(targetDate);
    subtitle = normalizedFilter
      ? `Filtered by "${locationQuery.trim()}" · ${reportDateLabel}`
      : `Grouped by pickup location · ${reportDateLabel}`;
    fileName = `Location_Wise_Report_${targetDate}.pdf`;

    const locMap = new Map();
    for (const row of scopedRows) {
      const key = row.pickupLocation.toLowerCase();
      if (!locMap.has(key)) {
        locMap.set(key, { label: row.pickupLocation, rows: [] });
      }
      locMap.get(key).rows.push(row);
    }

    sections = Array.from(locMap.entries())
      .map(([key, group]) => ({
        key: `loc-${key}`,
        sectionTitle: `${group.label} (${group.rows.length})`,
        driverInfo: null,
        rows: [...group.rows].sort(compareRowsForTimeAndPickup),
      }))
      .sort((a, b) => a.sectionTitle.localeCompare(b.sectionTitle));
  }

  return {
    reportType,
    title,
    subtitle,
    fileName,
    agencyName,
    agencyAddress,
    reportHeader,
    reportDateLabel,
    generatedDateLabel: formatDisplayDate(getTodayDateString(effectiveTz)),
    showDateColumn,
    summary: buildSummaryMetrics(scopedRows),
    sections,
  };
}

function renderStatusBadgeHtml(row) {
  const statusColors = {
    [BOOKING_STATUS.ASSIGNED]: 'background:#ECFDF5;color:#065F46;border-color:#A7F3D0;',
    [BOOKING_STATUS.CONFIRMED]: 'background:#EFF6FF;color:#1E40AF;border-color:#BFDBFE;',
    [BOOKING_STATUS.PENDING_REVIEW]: 'background:#FFFBEB;color:#92400E;border-color:#FDE68A;',
    [BOOKING_STATUS.COMPLETED]: 'background:#F1F5F9;color:#334155;border-color:#CBD5E1;',
  };
  const style = statusColors[row.status] || statusColors[BOOKING_STATUS.PENDING_REVIEW];
  return `<span style="display:inline-block;padding:2px 6px;border-radius:4px;border:1px solid;font-size:10px;font-weight:700;${style}">${escapeHtml(
    row.statusLabel
  )}</span>`;
}

export function buildReportHtml(reportData) {
  const {
    title,
    subtitle,
    agencyName,
    agencyAddress,
    reportHeader,
    reportDateLabel,
    generatedDateLabel,
    showDateColumn,
    summary,
    sections = [],
  } = reportData;

  const sectionsHtml =
    sections.length === 0
      ? `<div class="empty-box">No transportation bookings found for the selected report criteria.</div>`
      : sections
          .map((section) => {
            const driverHeaderHtml = section.driverInfo
              ? `<div class="driver-box">
                  <div><strong>Driver:</strong> ${escapeHtml(section.driverInfo.name)}</div>
                  <div><strong>Mobile:</strong> ${escapeHtml(section.driverInfo.mobileNumber)}</div>
                  <div><strong>Vehicle:</strong> ${escapeHtml(section.driverInfo.vehicleNumber)}${
                    section.driverInfo.vehicleType
                      ? ` (${escapeHtml(section.driverInfo.vehicleType)})`
                      : ''
                  }</div>
                  <div><strong>Assigned Trips:</strong> ${section.driverInfo.tripCount}</div>
                </div>`
              : '';

            const rowsHtml = section.rows
              .map(
                (row, idx) => `<tr>
                  <td class="col-num">${idx + 1}</td>
                  <td>
                    <div class="bold">${escapeHtml(row.employeeName)}</div>
                    <div class="sub">${escapeHtml(row.employeeMobile)}</div>
                  </td>
                  <td>${escapeHtml(row.shopName)}</td>
                  <td>
                    <div class="bold">${escapeHtml(row.pickupLocation)}</div>
                    <div class="sub">&rarr; ${escapeHtml(row.destination)}</div>
                  </td>
                  <td>
                    <div class="bold">${escapeHtml(row.dutyTime)}</div>
                    ${
                      showDateColumn
                        ? `<div class="sub">${escapeHtml(row.dateLabel)}</div>`
                        : ''
                    }
                  </td>
                  ${
                    section.driverInfo
                      ? ''
                      : `<td>
                          <div class="bold">${escapeHtml(row.driverName)}</div>
                          <div class="sub">${escapeHtml(row.vehicleNumber)} · ${escapeHtml(
                            row.driverMobile
                          )}</div>
                        </td>`
                  }
                  <td>${renderStatusBadgeHtml(row)}</td>
                </tr>`
              )
              .join('');

            return `<section class="section">
              <div class="section-head">${escapeHtml(section.sectionTitle)}</div>
              ${driverHeaderHtml}
              <table>
                <thead>
                  <tr>
                    <th class="col-num">#</th>
                    <th>Employee &amp; Mobile</th>
                    <th>Shop Name</th>
                    <th>Pickup &rarr; Destination</th>
                    <th>Duty Time${showDateColumn ? ' &amp; Date' : ''}</th>
                    ${section.driverInfo ? '' : '<th>Driver &amp; Vehicle</th>'}
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </section>`;
          })
          .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      margin: 0;
      padding: 16px;
      font-size: 12px;
      line-height: 1.4;
    }
    .header {
      border-bottom: 2px solid #0F172A;
      padding-bottom: 10px;
      margin-bottom: 12px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .agency-name {
      font-size: 18px;
      font-weight: 800;
      color: #0F172A;
      margin: 0;
    }
    .agency-meta {
      font-size: 11px;
      color: #475569;
      margin-top: 2px;
    }
    .report-meta {
      text-align: right;
    }
    .report-title {
      font-size: 15px;
      font-weight: 700;
      color: #1E40AF;
      margin: 0;
    }
    .report-sub {
      font-size: 11px;
      color: #334155;
      margin-top: 2px;
    }
    .kpi-grid {
      display: flex;
      gap: 8px;
      margin-bottom: 14px;
    }
    .kpi {
      flex: 1;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      padding: 7px 10px;
      background: #F8FAFC;
    }
    .kpi-label {
      font-size: 10px;
      color: #64748B;
      text-transform: uppercase;
      font-weight: 700;
    }
    .kpi-value {
      font-size: 15px;
      font-weight: 800;
      color: #0F172A;
      margin-top: 2px;
    }
    .section {
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .section-head {
      background: #0F172A;
      color: #FFFFFF;
      font-size: 12px;
      font-weight: 700;
      padding: 6px 10px;
      border-radius: 4px 4px 0 0;
    }
    .driver-box {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      border-top: none;
      padding: 7px 10px;
      font-size: 11px;
      color: #1E293B;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #CBD5E1;
    }
    th {
      background: #F1F5F9;
      color: #334155;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      text-align: left;
      padding: 6px 7px;
      border-bottom: 1px solid #CBD5E1;
    }
    td {
      padding: 6px 7px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
      font-size: 11px;
    }
    tr:nth-child(even) td {
      background: #FAFCFF;
    }
    .col-num {
      width: 26px;
      text-align: center;
      color: #64748B;
      font-weight: 700;
    }
    .bold {
      font-weight: 700;
      color: #0F172A;
    }
    .sub {
      font-size: 10px;
      color: #475569;
      margin-top: 1px;
    }
    .empty-box {
      padding: 20px;
      text-align: center;
      border: 1px dashed #CBD5E1;
      border-radius: 6px;
      color: #64748B;
    }
    .footer {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #E2E8F0;
      font-size: 10px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <header class="header">
    <div>
      <h1 class="agency-name">${escapeHtml(agencyName)}</h1>
      ${agencyAddress ? `<div class="agency-meta">${escapeHtml(agencyAddress)}</div>` : ''}
      ${reportHeader ? `<div class="agency-meta">${escapeHtml(reportHeader)}</div>` : ''}
    </div>
    <div class="report-meta">
      <h2 class="report-title">${escapeHtml(title)}</h2>
      <div class="report-sub"><strong>Report Date:</strong> ${escapeHtml(reportDateLabel)}</div>
      <div class="report-sub">${escapeHtml(subtitle)}</div>
    </div>
  </header>

  <div class="kpi-grid">
    <div class="kpi">
      <div class="kpi-label">Total Trips</div>
      <div class="kpi-value">${summary.totalTrips}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Assigned</div>
      <div class="kpi-value">${summary.assignedCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Pending Review</div>
      <div class="kpi-value">${summary.pendingCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Drivers</div>
      <div class="kpi-value">${summary.driverCount}</div>
    </div>
  </div>

  ${sectionsHtml}

  <footer class="footer">
    <span>${escapeHtml(agencyName)} · A4 Printable Dispatch Report</span>
    <span>Generated: ${escapeHtml(generatedDateLabel)}</span>
  </footer>
</body>
</html>`;
}
