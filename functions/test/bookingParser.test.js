const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { parseBookingMessage } = require('../src/parsers/bookingMessageParser');
const { parseDateExpression } = require('../src/parsers/dateParser');
const { parseDutyTimeRange } = require('../src/parsers/timeParser');

describe('Time & Date Parsers', () => {
  it('parses 12h, 24h, dot-minute, and OFF day strings cleanly', () => {
    const t1 = parseDutyTimeRange('8pm to 12am today');
    assert.equal(t1.startTime, '20:00');
    assert.equal(t1.endTime, '00:00');
    assert.equal(t1.uncertain, false);

    const t2 = parseDutyTimeRange('10.30am - 7.30pm');
    assert.equal(t2.startTime, '10:30');
    assert.equal(t2.endTime, '19:30');
    assert.equal(t2.uncertain, false);

    const t3 = parseDutyTimeRange('Wednesday: Day Off');
    assert.equal(t3.isOffDay, true);

    const t4 = parseDutyTimeRange('Drop off Doha Mall 9am to 6pm');
    assert.equal(t4.isOffDay, false);
    assert.equal(t4.startTime, '09:00');
    assert.equal(t4.endTime, '18:00');

    const t5 = parseDutyTimeRange('8 to 5pm');
    assert.equal(t5.startTime, '08:00');
    assert.equal(t5.endTime, '17:00');
    assert.equal(t5.uncertain, true);
  });

  it('parses relative, numeric, month-name, and weekday dates in Asia/Qatar timezone', () => {
    // 2026-12-17T22:00:00Z is already 2026-12-18 01:00 in Asia/Qatar (UTC+3)
    const ref = new Date('2026-12-17T22:00:00Z');
    const todayRes = parseDateExpression('today', { referenceDate: ref, timeZone: 'Asia/Qatar' });
    assert.equal(todayRes.bookingDate, '2026-12-18');

    const tmrwRes = parseDateExpression('tomorrow', { referenceDate: ref, timeZone: 'Asia/Qatar' });
    assert.equal(tmrwRes.bookingDate, '2026-12-19');

    const dmyRes = parseDateExpression('20/12/2026', { referenceDate: ref });
    assert.equal(dmyRes.bookingDate, '2026-12-20');

    const monthRes = parseDateExpression('21 Dec 2026', { referenceDate: ref });
    assert.equal(monthRes.bookingDate, '2026-12-21');
  });
});

describe('Booking Message Parser', () => {
  const REF_DATE = new Date('2026-12-14T08:00:00Z'); // Monday Dec 14, 2026 11:00 Qatar

  it('parses the PRD daily booking sample accurately', () => {
    const msg = [
      'Name: SHEINNA REYES',
      'Shop Name: Rnb Doha mall',
      'Living: AL EZZ COMPOUND',
      'Destination: Doha mall',
      'Duty Time: 8pm to 12am today',
      'Mobile Number: 55780991',
    ].join('\n');

    const result = parseBookingMessage(msg, {
      referenceDate: REF_DATE,
      timeZone: 'Asia/Qatar',
      sourceMessageId: 'msg-1',
    });

    assert.equal(result.messageCategory, 'daily');
    assert.equal(result.hasBookingSignal, true);
    assert.equal(result.bookings.length, 1);

    const bk = result.bookings[0];
    assert.equal(bk.employeeName, 'SHEINNA REYES');
    assert.equal(bk.shopName, 'Rnb Doha mall');
    assert.equal(bk.livingLocation, 'AL EZZ COMPOUND');
    assert.equal(bk.pickupLocation, 'AL EZZ COMPOUND');
    assert.equal(bk.destination, 'Doha mall');
    assert.equal(bk.dutyStartTime, '20:00');
    assert.equal(bk.dutyEndTime, '00:00');
    assert.equal(bk.bookingDate, '2026-12-14');
    assert.equal(bk.mobileNumber, '55780991');
    assert.equal(bk.parsingStatus, 'parsed');
    assert.equal(bk.status, 'pending_review');
    assert.deepEqual(bk.missingFields, []);
  });

  it('parses comma-separated inline daily bookings', () => {
    const msg =
      'Name: ARJUN NAIR, Shop: Centrepoint City Center, Pickup: Al Sadd, Destination: City Center Mall, Duty Time: 9am-6pm tomorrow, Mobile: +974 6611 2233';

    const result = parseBookingMessage(msg, { referenceDate: REF_DATE, timeZone: 'Asia/Qatar' });
    assert.equal(result.messageCategory, 'daily');
    assert.equal(result.bookings.length, 1);
    assert.equal(result.bookings[0].bookingDate, '2026-12-15');
    assert.equal(result.bookings[0].dutyStartTime, '09:00');
    assert.equal(result.bookings[0].dutyEndTime, '18:00');
    assert.equal(result.bookings[0].mobileNumber, '+97466112233');
    assert.equal(result.bookings[0].parsingStatus, 'parsed');
  });

  it('parses weekly work schedules with OFF days and per-day pickup/destination overrides', () => {
    const msg = [
      'Name: MARIA SANTOS',
      'Shop Name: Zara Villaggio',
      'Living: Bin Mahmoud',
      'Destination: Villaggio Mall',
      'Mobile: 77445566',
      '',
      'Monday: 9am to 6pm',
      'Tuesday: 9am to 6pm',
      'Wednesday: OFF',
      'Thursday: 2pm to 10pm',
      'Friday: Pickup: Al Sadd -> Doha Festival City (1pm to 10pm)',
      'Saturday: 10am to 7pm',
      'Sunday: Day off',
    ].join('\n');

    const result = parseBookingMessage(msg, { referenceDate: REF_DATE, timeZone: 'Asia/Qatar' });
    assert.equal(result.messageCategory, 'weekly');
    assert.equal(result.bookings.length, 5);
    assert.equal(result.skippedOffDays.length, 2);

    assert.deepEqual(
      result.bookings.map((b) => b.bookingDate),
      ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18', '2026-12-19']
    );

    const fridayBooking = result.bookings[3];
    assert.equal(fridayBooking.pickupLocation, 'Al Sadd');
    assert.equal(fridayBooking.destination, 'Doha Festival City');
    assert.equal(fridayBooking.dutyStartTime, '13:00');
    assert.equal(fridayBooking.dutyEndTime, '22:00');
    assert.equal(fridayBooking.parsingStatus, 'parsed');
  });

  it('preserves incomplete bookings and flags missing mandatory fields without auto-approving', () => {
    const msg = [
      'Name: FARHAN ALI',
      'Pickup: Al Waab',
      'Duty Time: 8pm',
    ].join('\n');

    const result = parseBookingMessage(msg, { referenceDate: REF_DATE, timeZone: 'Asia/Qatar' });
    assert.equal(result.hasBookingSignal, true);
    assert.equal(result.bookings.length, 1);

    const bk = result.bookings[0];
    assert.equal(bk.status, 'pending_review');
    assert.equal(bk.parsingStatus, 'incomplete');
    assert.ok(bk.missingFields.includes('Shop / Workplace'));
    assert.ok(bk.missingFields.includes('Destination'));
    assert.ok(bk.missingFields.includes('Duty end time'));
    assert.ok(bk.missingFields.includes('Mobile number'));
  });

  it('flags conversational non-booking text as unrecognized without creating empty bookings', () => {
    const result = parseBookingMessage('Okay thank you!', { referenceDate: REF_DATE });
    assert.equal(result.messageCategory, 'unrecognized');
    assert.equal(result.hasBookingSignal, false);
    assert.equal(result.bookings.length, 0);
  });
});
