import { DEFAULT_TIMEZONE } from '../constants/collections';

export function getTodayDateString(timeZone = DEFAULT_TIMEZONE, now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function getCurrentTimeMinutes(timeZone = DEFAULT_TIMEZONE, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return (hour % 24) * 60 + minute;
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

export function parseTimeToMinutes(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const amPmMatch = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (amPmMatch) {
    let hours = Number(amPmMatch[1]);
    const minutes = Number(amPmMatch[2] || '0');
    const period = amPmMatch[3].toLowerCase();

    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (period === 'am') {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
    return hours * 60 + minutes;
  }

  const twentyFourMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (twentyFourMatch) {
    const hours = Number(twentyFourMatch[1]);
    const minutes = Number(twentyFourMatch[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  return null;
}

export function normalizeTimeForInput(value) {
  const minutes = parseTimeToMinutes(value);
  if (minutes === null) return '';
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatTimeDisplay(value) {
  const minutes = parseTimeToMinutes(value);
  if (minutes === null) {
    return typeof value === 'string' && value.trim() ? value.trim() : '—';
  }
  const hours24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatDutyTimeRange(startTime, endTime) {
  const startLabel = startTime ? formatTimeDisplay(startTime) : '';
  const endLabel = endTime ? formatTimeDisplay(endTime) : '';

  if (startLabel && startLabel !== '—' && endLabel && endLabel !== '—') {
    return `${startLabel} – ${endLabel}`;
  }
  if (startLabel && startLabel !== '—') return startLabel;
  if (endLabel && endLabel !== '—') return `Until ${endLabel}`;
  return 'Time missing';
}

export function compareDutyTimes(aTime, bTime) {
  const aMin = parseTimeToMinutes(aTime);
  const bMin = parseTimeToMinutes(bTime);

  if (aMin === null && bMin === null) return 0;
  if (aMin === null) return 1;
  if (bMin === null) return -1;
  return aMin - bMin;
}

export function formatDisplayDate(dateStr) {
  if (typeof dateStr !== 'string' || !dateStr.trim()) return 'Date missing';
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr.trim();

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(utcDate);
}

export function formatTimestampDisplay(value, timeZone = DEFAULT_TIMEZONE) {
  if (!value) return '—';
  let dateObj = null;

  if (typeof value?.toDate === 'function') {
    dateObj = value.toDate();
  } else if (value instanceof Date) {
    dateObj = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    dateObj = new Date(value);
  }

  if (!dateObj || Number.isNaN(dateObj.getTime())) return '—';

  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(dateObj);
  } catch {
    return dateObj.toLocaleString();
  }
}

export function addDaysToDateString(dateStr, deltaDays) {
  const match = typeof dateStr === 'string' && dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays)
  );
  return dt.toISOString().slice(0, 10);
}

export function getMondayOfWeek(dateStr) {
  const match = typeof dateStr === 'string' && dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const base = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date();
  const utcDay = base.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  base.setUTCDate(base.getUTCDate() + offsetToMonday);
  return base.toISOString().slice(0, 10);
}

export function getWeekDates(mondayYmd) {
  const normalizedMonday = getMondayOfWeek(mondayYmd);
  const shortFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
  });
  const longFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
  });
  const dayNumFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });

  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDaysToDateString(normalizedMonday, i);
    const [y, m, d] = date.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    days.push({
      date,
      weekdayShort: shortFmt.format(utcDate),
      weekdayLong: longFmt.format(utcDate),
      dayLabel: dayNumFmt.format(utcDate),
      dayNumber: String(d),
    });
  }
  return days;
}

export function formatWeekRangeLabel(mondayYmd, sundayYmd) {
  const startMatch = typeof mondayYmd === 'string' && mondayYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const endMatch = typeof sundayYmd === 'string' && sundayYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!startMatch || !endMatch) return '';

  const startUtc = new Date(
    Date.UTC(Number(startMatch[1]), Number(startMatch[2]) - 1, Number(startMatch[3]))
  );
  const endUtc = new Date(
    Date.UTC(Number(endMatch[1]), Number(endMatch[2]) - 1, Number(endMatch[3]))
  );

  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });

  return `${fmt.format(startUtc)} – ${fmt.format(endUtc)}, ${endMatch[1]}`;
}
