const OFF_DAY_PATTERN = /\b(day\s*off|off\s*day|weekly\s*off|rest\s*day|no\s*duty|holiday|leave|off)\b/i;

function isOffDayText(text) {
  if (typeof text !== 'string') return false;
  // Avoid false positives on "drop off" or "pick off"
  const cleaned = text.replace(/\b(drop\s*[-]?\s*off|pick\s*[-]?\s*off)\b/gi, '');
  return OFF_DAY_PATTERN.test(cleaned);
}

function parseSingleTimeToken(rawToken) {
  if (typeof rawToken !== 'string') return null;
  const token = rawToken.trim().toLowerCase();
  if (!token) return null;

  if (token === 'noon') {
    return { hh: 12, mm: 0, hasPeriod: true, explicit24h: true };
  }
  if (token === 'midnight') {
    return { hh: 0, mm: 0, hasPeriod: true, explicit24h: true };
  }

  const amPmMatch = token.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)$/i);
  if (amPmMatch) {
    let hh = Number(amPmMatch[1]);
    const mm = Number(amPmMatch[2] || '0');
    const isPm = amPmMatch[3].toLowerCase().startsWith('p');
    if (hh < 1 || hh > 12 || mm < 0 || mm > 59) return null;

    if (isPm) {
      hh = hh === 12 ? 12 : hh + 12;
    } else {
      hh = hh === 12 ? 0 : hh;
    }
    return { hh, mm, hasPeriod: true, explicit24h: false };
  }

  const twentyFourMatch = token.match(/^(\d{1,2})[:.](\d{2})$/);
  if (twentyFourMatch) {
    const hh = Number(twentyFourMatch[1]);
    const mm = Number(twentyFourMatch[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    // Note: 08:00 or 14:30 without am/pm is unambiguous if >= 13 or leading zero 00..09
    return {
      hh,
      mm,
      hasPeriod: hh >= 13 || twentyFourMatch[1].startsWith('0'),
      explicit24h: true,
    };
  }

  const bareHourMatch = token.match(/^(\d{1,2})$/);
  if (bareHourMatch) {
    const hh = Number(bareHourMatch[1]);
    if (hh < 0 || hh > 23) return null;
    return { hh, mm: 0, hasPeriod: hh >= 13, explicit24h: hh >= 13 };
  }

  return null;
}

function formatHm(hh, mm) {
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const TIME_TOKEN_SOURCE =
  '(?:noon|midnight|\\d{1,2}(?:[:.]\\d{2})?\\s*(?:a\\.?m\\.?|p\\.?m\\.?)|\\d{1,2}[:.]\\d{2}|\\d{1,2})';

const TIME_RANGE_REGEX = new RegExp(
  `(${TIME_TOKEN_SOURCE})\\s*(?:to|-|–|—|till|until|\\/)\\s*(${TIME_TOKEN_SOURCE})`,
  'i'
);

const SINGLE_EXPLICIT_TIME_REGEX =
  /\b(noon|midnight|\d{1,2}(?:[:.]\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)|\d{1,2}:\d{2})\b/i;

function parseDutyTimeRange(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return {
      startTime: '',
      endTime: '',
      isOffDay: false,
      uncertain: true,
      matchedText: '',
    };
  }

  if (isOffDayText(text)) {
    return {
      startTime: '',
      endTime: '',
      isOffDay: true,
      uncertain: false,
      matchedText: 'OFF',
    };
  }

  const rangeMatch = text.match(TIME_RANGE_REGEX);
  if (rangeMatch) {
    const startParsed = parseSingleTimeToken(rangeMatch[1]);
    const endParsed = parseSingleTimeToken(rangeMatch[2]);

    if (startParsed && endParsed) {
      let startHh = startParsed.hh;
      const startMm = startParsed.mm;
      let endHh = endParsed.hh;
      const endMm = endParsed.mm;
      let uncertain = false;

      // Avoid matching plain date fragments like 17-12 if neither side has time syntax
      const hasAnyTimeSyntax =
        startParsed.hasPeriod ||
        endParsed.hasPeriod ||
        /[:.]/.test(rangeMatch[1]) ||
        /[:.]/.test(rangeMatch[2]);

      if (hasAnyTimeSyntax) {
        if (!startParsed.hasPeriod && !startParsed.explicit24h && endParsed.hasPeriod) {
          uncertain = true;
          // Heuristic: e.g. "8 to 5pm" -> 8am..5pm (9h), "8 to 12am" -> 8pm..12am (4h)
          const amCandidate = startHh === 12 ? 0 : startHh;
          const pmCandidate = startHh === 12 ? 12 : startHh + 12;
          const endTotal = endHh * 60 + endMm;
          const amDiff = (endTotal - (amCandidate * 60 + startMm) + 1440) % 1440;
          const pmDiff = (endTotal - (pmCandidate * 60 + startMm) + 1440) % 1440;
          startHh = pmDiff > 0 && pmDiff <= 720 ? pmCandidate : amDiff > 0 && amDiff <= 720 ? amCandidate : pmCandidate;
        }

        if (!endParsed.hasPeriod && !endParsed.explicit24h) {
          uncertain = true;
          const amEnd = endHh === 12 ? 0 : endHh;
          const pmEnd = endHh === 12 ? 12 : endHh + 12;
          const startTotal = startHh * 60 + startMm;
          const amDiff = (amEnd * 60 + endMm - startTotal + 1440) % 1440;
          const pmDiff = (pmEnd * 60 + endMm - startTotal + 1440) % 1440;
          endHh = pmDiff > 0 && pmDiff <= 720 ? pmEnd : amDiff > 0 && amDiff <= 720 ? amEnd : pmEnd;
        }

        return {
          startTime: formatHm(startHh, startMm),
          endTime: formatHm(endHh, endMm),
          isOffDay: false,
          uncertain,
          matchedText: rangeMatch[0],
        };
      }
    }
  }

  const singleMatch = text.match(SINGLE_EXPLICIT_TIME_REGEX);
  if (singleMatch) {
    const singleParsed = parseSingleTimeToken(singleMatch[1]);
    if (singleParsed) {
      return {
        startTime: formatHm(singleParsed.hh, singleParsed.mm),
        endTime: '',
        isOffDay: false,
        uncertain: true,
        matchedText: singleMatch[0],
      };
    }
  }

  return {
    startTime: '',
    endTime: '',
    isOffDay: false,
    uncertain: true,
    matchedText: '',
  };
}

module.exports = {
  isOffDayText,
  parseSingleTimeToken,
  parseDutyTimeRange,
};
