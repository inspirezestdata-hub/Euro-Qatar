const { BOOKING_STATUSES } = require('../config/collections');
const {
  DEFAULT_TIMEZONE,
  WEEKDAY_REGEX,
  expandWeekdayRange,
  getDateStringInTimezone,
  parseDateExpression,
} = require('./dateParser');
const { parseDutyTimeRange } = require('./timeParser');

const GREETING_ONLY_REGEX = /^(hi|hello|hey|ok|okay|thanks|thank you|good morning|good evening|noted|sure|yes|no)[!.\s]*$/i;

const MANDATORY_FIELDS = [
  ['employeeName', 'Employee name'],
  ['shopName', 'Shop / Workplace'],
  ['pickupLocation', 'Pickup location'],
  ['destination', 'Destination'],
  ['bookingDate', 'Booking date'],
  ['dutyStartTime', 'Duty start time'],
  ['dutyEndTime', 'Duty end time'],
  ['mobileNumber', 'Mobile number'],
];

const INLINE_SPLIT_REGEX =
  /[,;]\s*(?=(?:employee\s*name|emp\s*name|full\s*name|staff\s*name|name|shop\s*name|workplace|work\s*place|branch|outlet|shop|store|living\s*location|pickup\s*location|pick\s*[-]?\s*up|living|residence|address|from|destination|drop\s*[-]?\s*off|drop\s*location|drop|to|duty\s*time|shift\s*time|duty\s*hours|duty|timing|time|booking\s*date|schedule\s*date|date|mobile\s*number|phone\s*number|contact\s*number|mobile|phone|contact|whatsapp|mob|tel|monday|mon|tuesday|tues|tue|wednesday|weds|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)\s*[:=\-–])/gi;

const LABELED_FIELD_RULES = [
  { key: 'employeeName', regex: /^(?:employee\s*name|emp\s*name|full\s*name|staff\s*name|staff|name)\s*[:=\-–]\s*(.+)$/i },
  { key: 'shopName', regex: /^(?:shop\s*name|work\s*place|workplace|branch|outlet|store|shop)\s*[:=\-–]\s*(.+)$/i },
  { key: 'livingLocation', regex: /^(?:living\s*location|living|residence|home|compound)\s*[:=\-–]\s*(.+)$/i },
  { key: 'pickupLocation', regex: /^(?:pickup\s*location|pick\s*[-]?\s*up(?:\s*location)?|address|from)\s*[:=\-–]\s*(.+)$/i },
  { key: 'destination', regex: /^(?:destination|drop\s*[-]?\s*off(?:\s*location)?|drop\s*location|drop|work\s*location|to)\s*[:=\-–]\s*(.+)$/i },
  { key: 'dutyTimeRaw', regex: /^(?:duty\s*time|shift\s*time|duty\s*hours|duty|shift|timing|time|hours)\s*[:=\-–]\s*(.+)$/i },
  { key: 'dateRaw', regex: /^(?:booking\s*date|schedule\s*date|date|day)\s*[:=\-–]\s*(.+)$/i },
  { key: 'mobileNumber', regex: /^(?:mobile\s*number|phone\s*number|contact\s*number|whatsapp(?:\s*number)?|mobile|phone|contact|mob|tel)\s*[:=\-–]\s*(.+)$/i },
];

function cleanText(raw) {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function normalizePhoneNumber(raw) {
  if (typeof raw !== 'string') return '';
  const stripped = raw.replace(/[^\d+]/g, '');
  const digitsOnly = stripped.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15) return '';
  if (stripped.startsWith('+')) {
    return `+${digitsOnly}`;
  }
  return digitsOnly;
}

function getMissingFieldsForCandidate(candidate) {
  const missing = [];
  for (const [key, label] of MANDATORY_FIELDS) {
    const val = candidate?.[key];
    if (typeof val !== 'string' || !val.trim()) {
      missing.push(label);
    }
  }
  return missing;
}

function splitMessageIntoLogicalLines(text) {
  const rawLines = cleanText(text).split('\n');
  const lines = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const segments = trimmed.split(INLINE_SPLIT_REGEX);
    for (const seg of segments) {
      const cleanSeg = seg.trim();
      if (cleanSeg) {
        lines.push(cleanSeg);
      }
    }
  }

  return lines;
}

function extractInlineRoute(text) {
  if (typeof text !== 'string') return null;
  // Strip time ranges and dates before checking "A -> B" or "A to B"
  const withoutParens = text.replace(/\([^)]*\)/g, ' ').trim();
  const arrowMatch = withoutParens.match(/^(?:pickup\s*[:=-]\s*)?(.+?)\s*(?:->|=>|→)\s*(.+)$/i);
  if (arrowMatch) {
    return {
      pickupLocation: arrowMatch[1].trim(),
      destination: arrowMatch[2].trim(),
    };
  }
  const toMatch = withoutParens.match(/^(.{3,45}?)\s+\bto\b\s+(.{3,45})$/i);
  if (toMatch && !/\d/.test(toMatch[1]) && !/\d/.test(toMatch[2])) {
    return {
      pickupLocation: toMatch[1].trim(),
      destination: toMatch[2].trim(),
    };
  }
  return null;
}

function extractDayLineOverrides(lineText, timeMatchText, dateMatchText) {
  let remainder = lineText;
  if (dateMatchText) {
    remainder = remainder.replace(dateMatchText, ' ');
  }
  if (timeMatchText) {
    remainder = remainder.replace(timeMatchText, ' ');
  }
  remainder = remainder.replace(/^[\s:\-–|,()]+|[\s:\-–|,()]+$/g, '').trim();
  if (!remainder) return {};

  const overrides = {};
  const pickupMatch = remainder.match(/\b(?:pickup|pick\s*up|living|from)\s*[:=-]\s*([^,;|\->→]+)/i);
  if (pickupMatch) {
    overrides.pickupLocation = pickupMatch[1].trim();
  }
  const destMatch = remainder.match(/\b(?:destination|drop\s*off|drop)\s*[:=-]\s*([^,;|\->→]+)/i);
  if (destMatch) {
    overrides.destination = destMatch[1].trim();
  }
  const shopMatch = remainder.match(/\b(?:shop|store|workplace)\s*[:=-]\s*([^,;|\->→]+)/i);
  if (shopMatch) {
    overrides.shopName = shopMatch[1].trim();
  }

  if (!overrides.pickupLocation || !overrides.destination) {
    const cleaned = remainder
      .replace(/\b(?:pickup|pick\s*up|living|from|destination|drop\s*off|drop)\s*[:=-]\s*/gi, '')
      .trim();
    const route = extractInlineRoute(cleaned);
    if (route) {
      if (!overrides.pickupLocation) overrides.pickupLocation = route.pickupLocation;
      if (!overrides.destination) overrides.destination = route.destination;
    }
  }

  return overrides;
}

function parseScheduleLine(line, { referenceDate, timeZone, anchorYmd }) {
  const rangeDates = expandWeekdayRange(line, anchorYmd);
  const dateParsed = parseDateExpression(line, { referenceDate, timeZone, anchorYmd });
  const hasDayOrExplicitDate =
    rangeDates.length > 0 ||
    dateParsed.source === 'weekday' ||
    dateParsed.source === 'explicit';

  if (!hasDayOrExplicitDate) {
    return null;
  }

  const timeParsed = parseDutyTimeRange(line);
  const hasScheduleSignal =
    timeParsed.isOffDay || Boolean(timeParsed.startTime) || rangeDates.length > 0 || WEEKDAY_REGEX.test(line);

  if (!hasScheduleSignal) {
    return null;
  }

  const overrides = extractDayLineOverrides(line, timeParsed.matchedText, dateParsed.matchedText);
  const dates = rangeDates.length > 0 ? rangeDates : [dateParsed.bookingDate];

  return {
    dates,
    isOffDay: timeParsed.isOffDay,
    dutyStartTime: timeParsed.startTime,
    dutyEndTime: timeParsed.endTime,
    timeUncertain: timeParsed.uncertain,
    rawText: line,
    overrides,
  };
}

function buildBookingCandidate({
  header,
  bookingDate,
  dutyStartTime,
  dutyEndTime,
  overrides = {},
  dateUncertain = false,
  timeUncertain = false,
  inferredFromUnlabeled = false,
  sourceMessageId = '',
}) {
  const pickupLocation =
    (overrides.pickupLocation || header.pickupLocation || header.livingLocation || '').trim();
  const livingLocation = (header.livingLocation || pickupLocation).trim();
  const destination = (overrides.destination || header.destination || '').trim();
  const shopName = (overrides.shopName || header.shopName || '').trim();
  const employeeName = (header.employeeName || '').trim();
  const mobileNumber = (header.mobileNumber || '').trim();

  const candidate = {
    employeeName,
    mobileNumber,
    shopName,
    livingLocation,
    pickupLocation,
    destination,
    bookingDate: bookingDate || '',
    dutyStartTime: dutyStartTime || '',
    dutyEndTime: dutyEndTime || '',
    driverId: '',
    status: BOOKING_STATUSES.PENDING_REVIEW,
    sourceMessageId,
    notes: '',
  };

  const missingFields = getMissingFieldsForCandidate(candidate);
  const uncertain = Boolean(dateUncertain || timeUncertain || inferredFromUnlabeled);

  let parsingStatus = 'parsed';
  if (missingFields.length > 0) {
    parsingStatus = 'incomplete';
  } else if (uncertain) {
    parsingStatus = 'needs_review';
  }

  const uncertaintyReasons = [];
  if (dateUncertain) uncertaintyReasons.push('Booking date not specified; defaulted to today.');
  if (timeUncertain && dutyStartTime && dutyEndTime) {
    uncertaintyReasons.push('Duty time AM/PM was inferred.');
  }
  if (inferredFromUnlabeled) {
    uncertaintyReasons.push('Some fields inferred from unlabeled text.');
  }

  return {
    ...candidate,
    parsingStatus,
    missingFields,
    uncertain,
    uncertaintyReasons,
  };
}

function parseBookingMessage(messageText, options = {}) {
  const {
    referenceDate = new Date(),
    timeZone = DEFAULT_TIMEZONE,
    sourceMessageId = '',
  } = options;

  const cleanedText = cleanText(messageText);
  const todayYmd = getDateStringInTimezone(referenceDate, timeZone);

  if (!cleanedText || GREETING_ONLY_REGEX.test(cleanedText)) {
    return {
      messageCategory: 'unrecognized',
      hasBookingSignal: false,
      employee: null,
      bookings: [],
      skippedOffDays: [],
      missingFieldsSummary: [],
      uncertain: true,
    };
  }

  const lines = splitMessageIntoLogicalLines(cleanedText);
  const header = {
    employeeName: '',
    mobileNumber: '',
    shopName: '',
    livingLocation: '',
    pickupLocation: '',
    destination: '',
    dutyStartTime: '',
    dutyEndTime: '',
    bookingDate: '',
    dateUncertain: false,
    timeUncertain: false,
    inferredFromUnlabeled: false,
  };

  const scheduleEntries = [];
  const unlabeledLines = [];
  let labeledCount = 0;

  // Track monotonically advancing anchor for sequential weekly day lines
  let sequenceAnchorYmd = todayYmd;

  for (const line of lines) {
    let matchedLabel = false;
    for (const rule of LABELED_FIELD_RULES) {
      const m = line.match(rule.regex);
      if (!m) continue;
      matchedLabel = true;
      labeledCount += 1;
      const val = m[1].trim();

      if (rule.key === 'employeeName' && !header.employeeName) {
        header.employeeName = val;
      } else if (rule.key === 'shopName' && !header.shopName) {
        header.shopName = val;
      } else if (rule.key === 'livingLocation' && !header.livingLocation) {
        header.livingLocation = val;
      } else if (rule.key === 'pickupLocation' && !header.pickupLocation) {
        header.pickupLocation = val;
      } else if (rule.key === 'destination' && !header.destination) {
        header.destination = val;
      } else if (rule.key === 'mobileNumber' && !header.mobileNumber) {
        header.mobileNumber = normalizePhoneNumber(val) || val;
      } else if (rule.key === 'dateRaw') {
        const parsedDate = parseDateExpression(val, { referenceDate, timeZone });
        if (parsedDate.bookingDate) {
          header.bookingDate = parsedDate.bookingDate;
        }
      } else if (rule.key === 'dutyTimeRaw') {
        const parsedTime = parseDutyTimeRange(val);
        if (parsedTime.startTime) {
          header.dutyStartTime = parsedTime.startTime;
          header.dutyEndTime = parsedTime.endTime;
          header.timeUncertain = parsedTime.uncertain;
        }
        const inlineDate = parseDateExpression(val, { referenceDate, timeZone });
        if (inlineDate.bookingDate && !header.bookingDate) {
          header.bookingDate = inlineDate.bookingDate;
        }
      }
      break;
    }

    if (matchedLabel) continue;

    // Check if this line is a weekly/dated schedule entry
    const scheduleItem = parseScheduleLine(line, {
      referenceDate,
      timeZone,
      anchorYmd: sequenceAnchorYmd,
    });

    if (scheduleItem) {
      scheduleEntries.push(scheduleItem);
      const lastDate = scheduleItem.dates[scheduleItem.dates.length - 1];
      if (lastDate) {
        sequenceAnchorYmd = lastDate;
      }
      continue;
    }

    unlabeledLines.push(line);
  }

  // Fallback inspection for unlabeled lines
  for (const line of unlabeledLines) {
    if (!header.mobileNumber) {
      const phoneMatch = line.match(/(?:\+?\d[\d\s\-]{6,13}\d)/);
      if (phoneMatch && !/:/.test(phoneMatch[0])) {
        const norm = normalizePhoneNumber(phoneMatch[0]);
        if (norm) {
          header.mobileNumber = norm;
          continue;
        }
      }
    }

    if (!header.dutyStartTime) {
      const t = parseDutyTimeRange(line);
      if (t.startTime) {
        header.dutyStartTime = t.startTime;
        header.dutyEndTime = t.endTime;
        header.timeUncertain = t.uncertain;
        const d = parseDateExpression(line, { referenceDate, timeZone });
        if (d.bookingDate && !header.bookingDate) {
          header.bookingDate = d.bookingDate;
        }
        continue;
      }
    }

    if (!header.bookingDate) {
      const d = parseDateExpression(line, { referenceDate, timeZone });
      if (d.bookingDate && line.length <= 24) {
        header.bookingDate = d.bookingDate;
        continue;
      }
    }

    if (!header.pickupLocation && !header.destination) {
      const route = extractInlineRoute(line);
      if (route) {
        header.pickupLocation = route.pickupLocation;
        header.destination = route.destination;
        header.inferredFromUnlabeled = true;
        continue;
      }
    }

    if (
      !header.employeeName &&
      !GREETING_ONLY_REGEX.test(line) &&
      !/\d/.test(line) &&
      line.length >= 3 &&
      line.length <= 45
    ) {
      header.employeeName = line;
      header.inferredFromUnlabeled = true;
      continue;
    }

    if (!header.shopName && line.length >= 3 && line.length <= 50 && !/\d{7,}/.test(line)) {
      header.shopName = line;
      header.inferredFromUnlabeled = true;
    }
  }

  // Normalize pickup / living consistency
  if (!header.pickupLocation && header.livingLocation) {
    header.pickupLocation = header.livingLocation;
  }
  if (!header.livingLocation && header.pickupLocation) {
    header.livingLocation = header.pickupLocation;
  }

  const bookings = [];
  const skippedOffDays = [];

  if (scheduleEntries.length > 0) {
    for (const entry of scheduleEntries) {
      for (const dateStr of entry.dates) {
        if (entry.isOffDay) {
          skippedOffDays.push({ bookingDate: dateStr, rawText: entry.rawText });
          continue;
        }
        bookings.push(
          buildBookingCandidate({
            header,
            bookingDate: dateStr,
            dutyStartTime: entry.dutyStartTime || header.dutyStartTime,
            dutyEndTime: entry.dutyEndTime || header.dutyEndTime,
            overrides: entry.overrides,
            dateUncertain: !dateStr,
            timeUncertain: entry.timeUncertain,
            inferredFromUnlabeled: header.inferredFromUnlabeled,
            sourceMessageId,
          })
        );
      }
    }
  } else {
    const hasMeaningfulBookingContent =
      labeledCount >= 1 ||
      Boolean(header.dutyStartTime) ||
      (Boolean(header.pickupLocation) && Boolean(header.destination)) ||
      (Boolean(header.employeeName) && Boolean(header.mobileNumber));

    if (hasMeaningfulBookingContent) {
      let bookingDate = header.bookingDate;
      let dateUncertain = header.dateUncertain;
      if (!bookingDate) {
        bookingDate = todayYmd;
        dateUncertain = true;
      }

      bookings.push(
        buildBookingCandidate({
          header,
          bookingDate,
          dutyStartTime: header.dutyStartTime,
          dutyEndTime: header.dutyEndTime,
          dateUncertain,
          timeUncertain: header.timeUncertain,
          inferredFromUnlabeled: header.inferredFromUnlabeled,
          sourceMessageId,
        })
      );
    }
  }

  const hasBookingSignal = bookings.length > 0 || skippedOffDays.length > 0;
  const messageCategory = !hasBookingSignal
    ? 'unrecognized'
    : scheduleEntries.length >= 2 || bookings.length > 1 || skippedOffDays.length > 0
    ? 'weekly'
    : 'daily';

  const missingSet = new Set();
  let anyUncertain = false;
  for (const bk of bookings) {
    if (bk.uncertain || bk.missingFields.length > 0) {
      anyUncertain = true;
    }
    for (const f of bk.missingFields) {
      missingSet.add(f);
    }
  }

  const employee = hasBookingSignal
    ? {
        name: header.employeeName,
        mobileNumber: header.mobileNumber,
        shopName: header.shopName,
        defaultLivingLocation: header.livingLocation || header.pickupLocation,
      }
    : null;

  return {
    messageCategory,
    hasBookingSignal,
    employee,
    bookings,
    skippedOffDays,
    missingFieldsSummary: Array.from(missingSet),
    uncertain: anyUncertain || !hasBookingSignal,
  };
}

module.exports = {
  MANDATORY_FIELDS,
  cleanText,
  normalizePhoneNumber,
  getMissingFieldsForCandidate,
  parseBookingMessage,
};
