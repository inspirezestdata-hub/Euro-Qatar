import {
  addDaysToDateString,
  compareDutyTimes,
  formatDisplayDate,
  formatDutyTimeRange,
  formatTimeDisplay,
  formatWeekRangeLabel,
  getMondayOfWeek,
  getTodayDateString,
  getWeekDates,
  normalizeTimeForInput,
  parseTimeToMinutes,
} from './dateTime';

describe('dateTime utilities', () => {
  it('parses 24h and 12h time strings accurately', () => {
    expect(parseTimeToMinutes('08:30')).toBe(510);
    expect(parseTimeToMinutes('20:00')).toBe(1200);
    expect(parseTimeToMinutes('8pm')).toBe(1200);
    expect(parseTimeToMinutes('12:00 am')).toBe(0);
    expect(parseTimeToMinutes('12pm')).toBe(720);
    expect(parseTimeToMinutes('invalid')).toBeNull();
  });

  it('normalizes time values for HTML time inputs', () => {
    expect(normalizeTimeForInput('8pm')).toBe('20:00');
    expect(normalizeTimeForInput('12am')).toBe('00:00');
    expect(normalizeTimeForInput('09:15')).toBe('09:15');
    expect(normalizeTimeForInput('')).toBe('');
  });

  it('formats time and duty ranges for display', () => {
    expect(formatTimeDisplay('20:00')).toBe('8:00 PM');
    expect(formatTimeDisplay('00:00')).toBe('12:00 AM');
    expect(formatDutyTimeRange('20:00', '00:00')).toBe('8:00 PM – 12:00 AM');
    expect(formatDutyTimeRange('', '')).toBe('Time missing');
  });

  it('compares duty times placing earlier shifts first and missing values last', () => {
    const times = ['20:00', '', '08:00', '14:30'];
    const sorted = [...times].sort(compareDutyTimes);
    expect(sorted).toEqual(['08:00', '14:30', '20:00', '']);
  });

  it('formats YYYY-MM-DD dates deterministically without UTC shift', () => {
    expect(formatDisplayDate('2026-12-15')).toBe('Tue, Dec 15, 2026');
    expect(formatDisplayDate('')).toBe('Date missing');
  });

  it('formats today date string in configured timezone', () => {
    const fixedInstant = new Date('2026-12-15T22:30:00Z');
    // 22:30 UTC is already 2026-12-16 01:30 in Asia/Qatar (UTC+3)
    expect(getTodayDateString('Asia/Qatar', fixedInstant)).toBe('2026-12-16');
    expect(getTodayDateString('UTC', fixedInstant)).toBe('2026-12-15');
  });

  it('computes Monday-Sunday week dates and range labels consistently', () => {
    expect(getMondayOfWeek('2026-12-18')).toBe('2026-12-14'); // Friday -> Monday
    expect(getMondayOfWeek('2026-12-20')).toBe('2026-12-14'); // Sunday -> Monday
    expect(addDaysToDateString('2026-12-14', 6)).toBe('2026-12-20');

    const week = getWeekDates('2026-12-18');
    expect(week).toHaveLength(7);
    expect(week[0].date).toBe('2026-12-14');
    expect(week[0].weekdayShort).toBe('Mon');
    expect(week[6].date).toBe('2026-12-20');
    expect(week[6].weekdayShort).toBe('Sun');

    expect(formatWeekRangeLabel('2026-12-14', '2026-12-20')).toBe('Dec 14 – Dec 20, 2026');
  });

  it('handles year boundaries reliably across addDaysToDateString and getMondayOfWeek', () => {
    expect(addDaysToDateString('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateString('2027-01-01', -1)).toBe('2026-12-31');
    expect(getMondayOfWeek('2027-01-01')).toBe('2026-12-28');
  });
});
