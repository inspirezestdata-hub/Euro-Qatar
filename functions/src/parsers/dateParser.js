const DEFAULT_TIMEZONE = 'Asia/Qatar';

const WEEKDAY_MAP = Object.freeze({
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  weds: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
});

const MONTH_MAP = Object.freeze({
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
});

function getDateStringInTimezone(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const safeDate =
    date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(safeDate);
  } catch {
    return safeDate.toISOString().slice(0, 10);
  }
}

function addDaysToYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getWeekdayOfYmd(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function buildValidYmd(year, month, day) {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return '';
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day
  ) {
    return '';
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function resolveWeekdayYmd(weekdayIndex, anchorYmd) {
  const anchorDay = getWeekdayOfYmd(anchorYmd);
  const diff = (weekdayIndex - anchorDay + 7) % 7;
  return addDaysToYmd(anchorYmd, diff);
}

const WEEKDAY_REGEX =
  /\b(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\b/i;

const MONTH_NAMES = Object.keys(MONTH_MAP).join('|');
const DAY_MONTH_REGEX = new RegExp(
  `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAMES})(?:[\\s,]+(\\d{4}))?\\b`,
  'i'
);
const MONTH_DAY_REGEX = new RegExp(
  `\\b(${MONTH_NAMES})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[\\s,]+(\\d{4}))?\\b`,
  'i'
);

function parseDateExpression(text, { referenceDate = new Date(), timeZone = DEFAULT_TIMEZONE, anchorYmd = null } = {}) {
  const todayYmd = getDateStringInTimezone(referenceDate, timeZone);
  const activeAnchor = anchorYmd || todayYmd;
  const currentYear = Number(todayYmd.slice(0, 4));

  if (typeof text !== 'string' || !text.trim()) {
    return { bookingDate: '', matchedText: '', source: 'none', weekdayIndex: null };
  }

  // 1. ISO YYYY-MM-DD
  const isoMatch = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const ymd = buildValidYmd(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (ymd) {
      return { bookingDate: ymd, matchedText: isoMatch[0], source: 'explicit', weekdayIndex: null };
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmyFullMatch = text.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/);
  if (dmyFullMatch) {
    const day = Number(dmyFullMatch[1]);
    const month = Number(dmyFullMatch[2]);
    let year = Number(dmyFullMatch[3]);
    if (year < 100) year += 2000;
    const ymd = buildValidYmd(year, month, day);
    if (ymd) {
      return { bookingDate: ymd, matchedText: dmyFullMatch[0], source: 'explicit', weekdayIndex: null };
    }
  }

  // 3. Day + MonthName (e.g. 17 Dec, 17 December 2026)
  const dayMonthMatch = text.match(DAY_MONTH_REGEX);
  if (dayMonthMatch) {
    const day = Number(dayMonthMatch[1]);
    const month = MONTH_MAP[dayMonthMatch[2].toLowerCase()];
    const year = dayMonthMatch[3] ? Number(dayMonthMatch[3]) : currentYear;
    const ymd = buildValidYmd(year, month, day);
    if (ymd) {
      return { bookingDate: ymd, matchedText: dayMonthMatch[0], source: 'explicit', weekdayIndex: null };
    }
  }

  // 4. MonthName + Day (e.g. Dec 17, Dec 17 2026)
  const monthDayMatch = text.match(MONTH_DAY_REGEX);
  if (monthDayMatch) {
    const month = MONTH_MAP[monthDayMatch[1].toLowerCase()];
    const day = Number(monthDayMatch[2]);
    const year = monthDayMatch[3] ? Number(monthDayMatch[3]) : currentYear;
    const ymd = buildValidYmd(year, month, day);
    if (ymd) {
      return { bookingDate: ymd, matchedText: monthDayMatch[0], source: 'explicit', weekdayIndex: null };
    }
  }

  // 5. DD/MM without year (avoid matching time ranges like 8/12am)
  const dmMatch = text.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?=\s|$|,)/);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = Number(dmMatch[2]);
    const ymd = buildValidYmd(currentYear, month, day);
    if (ymd) {
      return { bookingDate: ymd, matchedText: dmMatch[0].trim(), source: 'explicit', weekdayIndex: null };
    }
  }

  // 6. Relative words: today / tonight / tomorrow
  if (/\b(today|tonight|2day)\b/i.test(text)) {
    const match = text.match(/\b(today|tonight|2day)\b/i);
    return {
      bookingDate: todayYmd,
      matchedText: match[0],
      source: 'relative',
      weekdayIndex: null,
    };
  }

  if (/\b(tomorrow|tmrw|tommorow|tomorow|2mrw)\b/i.test(text)) {
    const match = text.match(/\b(tomorrow|tmrw|tommorow|tomorow|2mrw)\b/i);
    return {
      bookingDate: addDaysToYmd(todayYmd, 1),
      matchedText: match[0],
      source: 'relative',
      weekdayIndex: null,
    };
  }

  // 7. Weekday name
  const weekdayMatch = text.match(WEEKDAY_REGEX);
  if (weekdayMatch) {
    const weekdayIndex = WEEKDAY_MAP[weekdayMatch[1].toLowerCase()];
    if (typeof weekdayIndex === 'number') {
      return {
        bookingDate: resolveWeekdayYmd(weekdayIndex, activeAnchor),
        matchedText: weekdayMatch[0],
        source: 'weekday',
        weekdayIndex,
      };
    }
  }

  return { bookingDate: '', matchedText: '', source: 'none', weekdayIndex: null };
}

function expandWeekdayRange(text, anchorYmd) {
  const rangeRegex = new RegExp(
    `\\b(${Object.keys(WEEKDAY_MAP).join('|')})\\s*(?:to|-|–|—)\\s*(${Object.keys(WEEKDAY_MAP).join('|')})\\b`,
    'i'
  );
  const match = text.match(rangeRegex);
  if (!match) return [];

  const startIdx = WEEKDAY_MAP[match[1].toLowerCase()];
  const endIdx = WEEKDAY_MAP[match[2].toLowerCase()];
  if (startIdx === undefined || endIdx === undefined) return [];

  const dates = [];
  let cursorYmd = resolveWeekdayYmd(startIdx, anchorYmd);
  let steps = 0;
  while (steps < 7) {
    dates.push(cursorYmd);
    if (getWeekdayOfYmd(cursorYmd) === endIdx) break;
    cursorYmd = addDaysToYmd(cursorYmd, 1);
    steps += 1;
  }
  return dates;
}

module.exports = {
  DEFAULT_TIMEZONE,
  WEEKDAY_MAP,
  WEEKDAY_REGEX,
  getDateStringInTimezone,
  addDaysToYmd,
  getWeekdayOfYmd,
  resolveWeekdayYmd,
  parseDateExpression,
  expandWeekdayRange,
};
