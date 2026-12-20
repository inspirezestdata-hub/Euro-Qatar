import { parseBookingMessage } from '../../functions/src/parsers/bookingMessageParser';
import { BOOKING_STATUS, DEFAULT_TIMEZONE, MESSAGE_PROCESSING_STATUS } from '../constants/collections';
import { sortBookingsByDateAndTime } from '../utils/bookingFilters';
import { getMondayOfWeek, getTodayDateString } from '../utils/dateTime';

export const DEMO_MANAGER_USER = Object.freeze({
  uid: 'demo-manager',
  email: 'demo@tms-preview.local',
  displayName: 'Demo Manager',
});

export const DEMO_MANAGER_PROFILE = Object.freeze({
  id: 'demo-manager',
  uid: 'demo-manager',
  name: 'Demo Manager',
  email: 'demo@tms-preview.local',
  role: 'manager',
  isDemo: true,
});

let demoSessionActive = false;
let demoBookings = [];
let demoEmployees = [];
let demoDrivers = [];
let demoAssignments = [];
let demoMessages = [];
let demoSettings = null;
let nextIdCounter = 100;

function addDays(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function seedDemoData() {
  const today = getTodayDateString(DEFAULT_TIMEZONE);
  const tomorrow = addDays(today, 1);
  const weekMonday = getMondayOfWeek(today);
  const now = Date.now();

  demoEmployees = [
    {
      id: 'demo-emp-1',
      employeeId: 'demo-emp-1',
      name: 'SHEINNA REYES',
      mobileNumber: '55780991',
      shopName: 'Rnb Doha mall',
      defaultLivingLocation: 'AL EZZ COMPOUND',
      createdAt: new Date(now - 5 * 86400000),
      updatedAt: new Date(now - 25 * 60 * 1000),
    },
    {
      id: 'demo-emp-2',
      employeeId: 'demo-emp-2',
      name: 'ARJUN NAIR',
      mobileNumber: '66112233',
      shopName: 'Centrepoint City Center',
      defaultLivingLocation: 'Al Sadd',
      createdAt: new Date(now - 10 * 86400000),
      updatedAt: new Date(now - 3 * 60 * 60 * 1000),
    },
    {
      id: 'demo-emp-3',
      employeeId: 'demo-emp-3',
      name: 'MARIA SANTOS',
      mobileNumber: '77445566',
      shopName: 'Zara Villaggio',
      defaultLivingLocation: 'Bin Mahmoud',
      createdAt: new Date(now - 14 * 86400000),
      updatedAt: new Date(now - 60 * 60 * 1000),
    },
    {
      id: 'demo-emp-4',
      employeeId: 'demo-emp-4',
      name: 'FARHAN ALI',
      mobileNumber: '55223344',
      shopName: 'Splash Mall of Qatar',
      defaultLivingLocation: 'Al Waab',
      createdAt: new Date(now - 4 * 86400000),
      updatedAt: new Date(now - 15 * 60 * 1000),
    },
  ];

  demoDrivers = [
    {
      id: 'demo-drv-1',
      driverId: 'demo-drv-1',
      name: 'Ramesh Kumar',
      mobileNumber: '55123401',
      vehicleNumber: 'QA-4421',
      vehicleType: 'Sedan',
      notes: 'Evening Doha Mall route',
      isActive: true,
    },
    {
      id: 'demo-drv-2',
      driverId: 'demo-drv-2',
      name: 'Bilal Ahmed',
      mobileNumber: '55987612',
      vehicleNumber: 'QA-8812',
      vehicleType: 'HiAce Van',
      notes: 'Morning & afternoon mall shifts',
      isActive: true,
    },
    {
      id: 'demo-drv-3',
      driverId: 'demo-drv-3',
      name: 'Tariq Mansoor',
      mobileNumber: '66441122',
      vehicleNumber: 'QA-1904',
      vehicleType: 'SUV',
      notes: 'On leave this week',
      isActive: false,
    },
  ];

  demoBookings = [
    {
      id: 'demo-bk-1',
      bookingId: 'demo-bk-1',
      employeeId: 'demo-emp-1',
      employeeName: 'SHEINNA REYES',
      mobileNumber: '55780991',
      shopName: 'Rnb Doha mall',
      livingLocation: 'AL EZZ COMPOUND',
      pickupLocation: 'AL EZZ COMPOUND',
      destination: 'Doha mall',
      bookingDate: today,
      dutyStartTime: '20:00',
      dutyEndTime: '00:00',
      driverId: '',
      status: BOOKING_STATUS.PENDING_REVIEW,
      sourceMessageId: 'demo-msg-1',
      parsingStatus: 'needs_review',
      notes: 'Sample WhatsApp daily booking awaiting review',
      createdAt: new Date(now - 25 * 60 * 1000),
      updatedAt: new Date(now - 25 * 60 * 1000),
    },
    {
      id: 'demo-bk-2',
      bookingId: 'demo-bk-2',
      employeeId: 'demo-emp-2',
      employeeName: 'ARJUN NAIR',
      mobileNumber: '66112233',
      shopName: 'Centrepoint City Center',
      livingLocation: 'Al Sadd',
      pickupLocation: 'Al Sadd',
      destination: 'City Center Mall',
      bookingDate: today,
      dutyStartTime: '09:00',
      dutyEndTime: '18:00',
      driverId: 'demo-drv-2',
      status: BOOKING_STATUS.ASSIGNED,
      sourceMessageId: 'demo-msg-2',
      parsingStatus: 'parsed',
      notes: '',
      createdAt: new Date(now - 3 * 60 * 60 * 1000),
      updatedAt: new Date(now - 2 * 60 * 60 * 1000),
    },
    {
      id: 'demo-bk-3',
      bookingId: 'demo-bk-3',
      employeeId: 'demo-emp-3',
      employeeName: 'MARIA SANTOS',
      mobileNumber: '77445566',
      shopName: 'Zara Villaggio',
      livingLocation: 'Bin Mahmoud',
      pickupLocation: 'Bin Mahmoud',
      destination: 'Villaggio Mall',
      bookingDate: today,
      dutyStartTime: '14:00',
      dutyEndTime: '22:00',
      driverId: '',
      status: BOOKING_STATUS.CONFIRMED,
      sourceMessageId: 'demo-msg-3',
      parsingStatus: 'verified',
      notes: '',
      createdAt: new Date(now - 90 * 60 * 1000),
      updatedAt: new Date(now - 60 * 60 * 1000),
    },
    {
      id: 'demo-bk-4',
      bookingId: 'demo-bk-4',
      employeeId: 'demo-emp-4',
      employeeName: 'FARHAN ALI',
      mobileNumber: '',
      shopName: 'Splash Mall of Qatar',
      livingLocation: 'Al Waab',
      pickupLocation: 'Al Waab',
      destination: '',
      bookingDate: tomorrow,
      dutyStartTime: '10:00',
      dutyEndTime: '19:00',
      driverId: '',
      status: BOOKING_STATUS.PENDING_REVIEW,
      sourceMessageId: 'demo-msg-4',
      parsingStatus: 'incomplete',
      notes: 'Missing destination & mobile number in message',
      createdAt: new Date(now - 15 * 60 * 1000),
      updatedAt: new Date(now - 15 * 60 * 1000),
    },
    // Weekly roster sample shifts for MARIA SANTOS across Monday-Sunday
    ...[0, 1, 3, 4, 5].map((dayOffset) => {
      const shiftDate = addDays(weekMonday, dayOffset);
      if (shiftDate === today) return null;
      return {
        id: `demo-bk-wk-${dayOffset}`,
        bookingId: `demo-bk-wk-${dayOffset}`,
        employeeId: 'demo-emp-3',
        employeeName: 'MARIA SANTOS',
        mobileNumber: '77445566',
        shopName: 'Zara Villaggio',
        livingLocation: 'Bin Mahmoud',
        pickupLocation: 'Bin Mahmoud',
        destination: 'Villaggio Mall',
        bookingDate: shiftDate,
        dutyStartTime: dayOffset >= 3 ? '14:00' : '09:00',
        dutyEndTime: dayOffset >= 3 ? '22:00' : '18:00',
        driverId: dayOffset === 0 ? 'demo-drv-2' : '',
        status:
          dayOffset === 0
            ? BOOKING_STATUS.ASSIGNED
            : dayOffset === 4
            ? BOOKING_STATUS.PENDING_REVIEW
            : BOOKING_STATUS.CONFIRMED,
        sourceMessageId: 'demo-msg-wk-3',
        parsingStatus: 'parsed',
        notes: 'Weekly WhatsApp schedule shift',
        createdAt: new Date(now - 12 * 60 * 60 * 1000),
        updatedAt: new Date(now - 12 * 60 * 60 * 1000),
      };
    }).filter(Boolean),
  ];

  const assignedGroups = new Map();
  for (const bk of demoBookings) {
    if (!bk.driverId || bk.status !== 'assigned') continue;
    const key = `${bk.driverId}__${bk.bookingDate}`;
    if (!assignedGroups.has(key)) {
      assignedGroups.set(key, {
        driverId: bk.driverId,
        assignmentDate: bk.bookingDate,
        bookingIds: [],
      });
    }
    assignedGroups.get(key).bookingIds.push(bk.id);
  }
  let assignSeq = 1;
  demoAssignments = Array.from(assignedGroups.values()).map((group) => {
    const id = `demo-assign-${assignSeq++}`;
    return {
      id,
      assignmentId: id,
      driverId: group.driverId,
      bookingIds: group.bookingIds,
      assignmentDate: group.assignmentDate,
      notes: 'Scheduled shift assignment',
      status: 'active',
      createdAt: new Date(now - 60 * 60 * 1000),
      updatedAt: new Date(now - 30 * 60 * 1000),
    };
  });

  demoMessages = [
    {
      id: 'demo-msg-1',
      messageId: 'demo-msg-1',
      whatsappMessageId: 'wamid.demo.001',
      senderId: '97455780991',
      senderName: 'Sheinna Reyes',
      messageType: 'text',
      messageText:
        'Name: SHEINNA REYES\nShop Name: Rnb Doha mall\nLiving: AL EZZ COMPOUND\nDestination: Doha mall\nDuty Time: 8pm to 12am today\nMobile Number: 55780991',
      receivedAt: new Date(now - 25 * 60 * 1000),
      processingStatus: MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW,
      errorMessage: '',
      relatedBookingIds: ['demo-bk-1'],
      parsedSummary: {
        messageCategory: 'daily',
        employeeName: 'SHEINNA REYES',
        shopName: 'Rnb Doha mall',
        bookingCount: 1,
        totalLinkedCount: 1,
        missingFieldsSummary: [],
      },
    },
    {
      id: 'demo-msg-2',
      messageId: 'demo-msg-2',
      whatsappMessageId: 'wamid.demo.002',
      senderId: '97466112233',
      senderName: 'Arjun Nair',
      messageType: 'text',
      messageText:
        'Name: ARJUN NAIR, Shop: Centrepoint City Center, Pickup: Al Sadd, Drop: City Center Mall, 9am-6pm today, 66112233',
      receivedAt: new Date(now - 3 * 60 * 60 * 1000),
      processingStatus: MESSAGE_PROCESSING_STATUS.PARSED,
      errorMessage: '',
      relatedBookingIds: ['demo-bk-2'],
      parsedSummary: {
        messageCategory: 'daily',
        employeeName: 'ARJUN NAIR',
        shopName: 'Centrepoint City Center',
        bookingCount: 1,
        totalLinkedCount: 1,
        missingFieldsSummary: [],
      },
    },
  ];
}

export function isDemoSessionActive() {
  return demoSessionActive;
}

export function startDemoSession() {
  seedDemoData();
  demoSessionActive = true;
}

export function stopDemoSession() {
  demoSessionActive = false;
  demoBookings = [];
  demoEmployees = [];
  demoDrivers = [];
  demoAssignments = [];
  demoMessages = [];
  demoSettings = null;
}

export function getDemoEmployees() {
  return [...demoEmployees].sort((a, b) => a.name.localeCompare(b.name));
}

export function createDemoEmployee(data) {
  nextIdCounter += 1;
  const id = `demo-emp-${nextIdCounter}`;
  const now = new Date();
  const record = {
    id,
    employeeId: id,
    name: (data.name || '').trim(),
    mobileNumber: (data.mobileNumber || '').trim(),
    shopName: (data.shopName || '').trim(),
    defaultLivingLocation: (data.defaultLivingLocation || '').trim(),
    createdAt: now,
    updatedAt: now,
  };
  demoEmployees = [record, ...demoEmployees];
  return record;
}

export function updateDemoEmployee(employeeId, updates) {
  const idx = demoEmployees.findIndex((e) => e.id === employeeId);
  if (idx === -1) {
    throw new Error('Demo employee not found.');
  }
  const updated = {
    ...demoEmployees[idx],
    ...updates,
    id: employeeId,
    employeeId,
    updatedAt: new Date(),
  };
  demoEmployees = demoEmployees.map((e) => (e.id === employeeId ? updated : e));
  return updated;
}

export function deleteDemoEmployee(employeeId) {
  demoEmployees = demoEmployees.filter((e) => e.id !== employeeId);
}

export function upsertDemoEmployeeFromBooking(data) {
  const name = (data.employeeName || '').trim();
  const mobileNumber = (data.mobileNumber || '').trim();
  const existing = demoEmployees.find(
    (e) =>
      (data.employeeId && e.id === data.employeeId) ||
      (mobileNumber && e.mobileNumber === mobileNumber) ||
      (name && e.name.toLowerCase() === name.toLowerCase())
  );
  if (existing) {
    return existing.id;
  }
  if (!name && !mobileNumber) return '';
  const created = createDemoEmployee({
    name,
    mobileNumber,
    shopName: data.shopName || '',
    defaultLivingLocation: data.livingLocation || data.pickupLocation || '',
  });
  return created.id;
}

export function getDemoSettings() {
  return {
    agencyName: 'Demo Transit Services',
    agencyAddress: 'Doha, Qatar (Demo Mode)',
    timezone: DEFAULT_TIMEZONE,
    reportHeader: 'Employee Transportation Roster (Demo)',
    defaultBookingStatus: BOOKING_STATUS.PENDING_REVIEW,
    ...(demoSettings || {}),
  };
}

export function updateDemoSettings(updates = {}) {
  const current = getDemoSettings();
  demoSettings = {
    ...current,
    agencyName:
      updates.agencyName !== undefined ? String(updates.agencyName).trim() : current.agencyName,
    agencyAddress:
      updates.agencyAddress !== undefined
        ? String(updates.agencyAddress).trim()
        : current.agencyAddress,
    timezone:
      updates.timezone !== undefined
        ? String(updates.timezone).trim() || DEFAULT_TIMEZONE
        : current.timezone,
    reportHeader:
      updates.reportHeader !== undefined
        ? String(updates.reportHeader).trim()
        : current.reportHeader,
    defaultBookingStatus:
      updates.defaultBookingStatus !== undefined
        ? updates.defaultBookingStatus
        : current.defaultBookingStatus,
    updatedAt: new Date(),
  };
  return { ...demoSettings };
}

export function getDemoDrivers({ activeOnly = false } = {}) {
  const list = activeOnly
    ? demoDrivers.filter((d) => d.isActive !== false)
    : [...demoDrivers];
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export function getDemoMessages(arg = {}) {
  const opts = typeof arg === 'number' ? { maxResults: arg } : arg;
  const { processingStatus = 'all', maxResults = 50 } = opts;

  let list = [...demoMessages];
  if (processingStatus && processingStatus !== 'all') {
    list = list.filter((m) => m.processingStatus === processingStatus);
  }

  return list
    .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())
    .slice(0, maxResults);
}

export function updateDemoMessageStatus(messageId, processingStatus, errorMessage = '') {
  const idx = demoMessages.findIndex((m) => m.id === messageId);
  if (idx === -1) {
    throw new Error('Demo message not found.');
  }
  const updated = {
    ...demoMessages[idx],
    processingStatus,
    errorMessage,
  };
  demoMessages = demoMessages.map((m) => (m.id === messageId ? updated : m));
  return updated;
}

export function linkBookingToDemoMessage(messageId, bookingId) {
  const idx = demoMessages.findIndex((m) => m.id === messageId);
  if (idx === -1) return null;
  const existing = demoMessages[idx];
  const relatedBookingIds = Array.from(
    new Set([...(existing.relatedBookingIds || []), bookingId])
  );
  const updated = {
    ...existing,
    relatedBookingIds,
    processingStatus: MESSAGE_PROCESSING_STATUS.PARSED,
    errorMessage: '',
  };
  demoMessages = demoMessages.map((m) => (m.id === messageId ? updated : m));
  return updated;
}

function runDemoParserForMessage(msg) {
  const parsed = parseBookingMessage(msg.messageText || '', {
    referenceDate: msg.receivedAt instanceof Date ? msg.receivedAt : new Date(),
    timeZone: DEFAULT_TIMEZONE,
    sourceMessageId: msg.id,
  });

  if (!parsed.hasBookingSignal || parsed.bookings.length === 0) {
    return {
      processingStatus: MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW,
      errorMessage: 'No structured booking details detected; manual review required.',
      relatedBookingIds: msg.relatedBookingIds || [],
      parsedSummary: {
        messageCategory: parsed.messageCategory,
        employeeName: parsed.employee?.name || '',
        bookingCount: 0,
        missingFieldsSummary: [],
      },
    };
  }

  const linkedIds = [...(msg.relatedBookingIds || [])];
  let createdCount = 0;

  for (const candidate of parsed.bookings) {
    const duplicate = demoBookings.find(
      (b) =>
        b.status !== BOOKING_STATUS.CANCELLED &&
        b.bookingDate === candidate.bookingDate &&
        b.dutyStartTime === candidate.dutyStartTime &&
        ((b.mobileNumber && candidate.mobileNumber && b.mobileNumber === candidate.mobileNumber) ||
          (b.employeeName &&
            candidate.employeeName &&
            b.employeeName.toLowerCase() === candidate.employeeName.toLowerCase()))
    );

    if (duplicate) {
      if (!linkedIds.includes(duplicate.id)) {
        linkedIds.push(duplicate.id);
      }
      continue;
    }

    const created = createDemoBooking({
      ...candidate,
      status: BOOKING_STATUS.PENDING_REVIEW,
      sourceMessageId: msg.id,
    });
    linkedIds.push(created.id);
    createdCount += 1;
  }

  const needsReview = parsed.uncertain || parsed.missingFieldsSummary.length > 0;
  return {
    processingStatus: needsReview
      ? MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW
      : MESSAGE_PROCESSING_STATUS.PARSED,
    errorMessage:
      parsed.missingFieldsSummary.length > 0
        ? `Missing fields: ${parsed.missingFieldsSummary.join(', ')}.`
        : parsed.uncertain
        ? 'Extracted with uncertain date/time; please review.'
        : '',
    relatedBookingIds: linkedIds,
    parsedSummary: {
      messageCategory: parsed.messageCategory,
      employeeName: parsed.employee?.name || '',
      shopName: parsed.employee?.shopName || '',
      bookingCount: createdCount,
      totalLinkedCount: linkedIds.length,
      skippedOffDaysCount: parsed.skippedOffDays.length,
      missingFieldsSummary: parsed.missingFieldsSummary,
    },
  };
}

export function simulateDemoIncomingMessage({
  messageText,
  senderName = 'Demo Employee',
  senderId = '97455000000',
}) {
  nextIdCounter += 1;
  const id = `demo-msg-${nextIdCounter}`;
  const msg = {
    id,
    messageId: id,
    whatsappMessageId: `wamid.demo.${nextIdCounter}`,
    senderId,
    senderName,
    messageType: 'text',
    messageText: String(messageText || ''),
    receivedAt: new Date(),
    processingStatus: MESSAGE_PROCESSING_STATUS.RECEIVED,
    errorMessage: '',
    relatedBookingIds: [],
    parsedSummary: null,
  };

  const outcome = runDemoParserForMessage(msg);
  const finalMsg = { ...msg, ...outcome };
  demoMessages = [finalMsg, ...demoMessages];
  return finalMsg;
}

export function reprocessDemoMessage(messageId) {
  const idx = demoMessages.findIndex((m) => m.id === messageId);
  if (idx === -1) {
    throw new Error('Demo message not found.');
  }
  const msg = demoMessages[idx];
  const outcome = runDemoParserForMessage(msg);
  const updated = {
    ...msg,
    ...outcome,
  };
  demoMessages = demoMessages.map((m) => (m.id === messageId ? updated : m));
  return updated;
}

export function getDemoBookings({
  date = '',
  startDate = '',
  endDate = '',
  pendingOnly = false,
  maxResults = 250,
} = {}) {
  let items = [...demoBookings];
  if (date) {
    items = items.filter((b) => b.bookingDate === date);
  }
  if (startDate) {
    items = items.filter((b) => (b.bookingDate || '') >= startDate);
  }
  if (endDate) {
    items = items.filter((b) => (b.bookingDate || '') <= endDate);
  }
  if (pendingOnly) {
    items = items.filter((b) => b.status === BOOKING_STATUS.PENDING_REVIEW);
  }
  return sortBookingsByDateAndTime(items, date || startDate || pendingOnly ? 'asc' : 'desc').slice(0, maxResults);
}

export function createDemoBooking(data) {
  nextIdCounter += 1;
  const id = `demo-bk-${nextIdCounter}`;
  const now = new Date();
  const driverId = typeof data.driverId === 'string' ? data.driverId.trim() : '';
  let status = data.status || BOOKING_STATUS.CONFIRMED;
  if (driverId && status === BOOKING_STATUS.CONFIRMED) {
    status = BOOKING_STATUS.ASSIGNED;
  }

  const record = {
    id,
    bookingId: id,
    employeeId: (data.employeeId || '').trim(),
    employeeName: (data.employeeName || '').trim(),
    mobileNumber: (data.mobileNumber || '').trim(),
    shopName: (data.shopName || '').trim(),
    livingLocation: (data.livingLocation || data.pickupLocation || '').trim(),
    pickupLocation: (data.pickupLocation || data.livingLocation || '').trim(),
    destination: (data.destination || '').trim(),
    dutyStartTime: (data.dutyStartTime || '').trim(),
    dutyEndTime: (data.dutyEndTime || '').trim(),
    bookingDate: (data.bookingDate || '').trim(),
    driverId,
    status,
    sourceMessageId: (data.sourceMessageId || '').trim(),
    parsingStatus: (data.parsingStatus || 'manual').trim(),
    notes: (data.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
  };

  demoBookings = [record, ...demoBookings];
  return record;
}

export function updateDemoBooking(bookingId, updates) {
  const idx = demoBookings.findIndex((b) => b.id === bookingId);
  if (idx === -1) {
    throw new Error('Demo booking not found.');
  }

  const driverId = typeof updates.driverId === 'string' ? updates.driverId.trim() : '';
  let status = updates.status || demoBookings[idx].status;
  if (driverId && status === BOOKING_STATUS.CONFIRMED) {
    status = BOOKING_STATUS.ASSIGNED;
  }

  const updated = {
    ...demoBookings[idx],
    ...updates,
    id: bookingId,
    bookingId,
    driverId,
    status,
    updatedAt: new Date(),
  };

  demoBookings = demoBookings.map((b) => (b.id === bookingId ? updated : b));
  return updated;
}

export function approveDemoBooking(bookingId, existingDriverId = '') {
  const nextStatus = existingDriverId
    ? BOOKING_STATUS.ASSIGNED
    : BOOKING_STATUS.CONFIRMED;
  updateDemoBooking(bookingId, {
    status: nextStatus,
    parsingStatus: 'verified',
  });
  return nextStatus;
}

export function deleteDemoBooking(bookingId) {
  demoBookings = demoBookings.filter((b) => b.id !== bookingId);
  demoAssignments = demoAssignments
    .map((a) => ({
      ...a,
      bookingIds: (a.bookingIds || []).filter((id) => id !== bookingId),
    }))
    .filter((a) => a.bookingIds.length > 0);
}

export function createDemoDriver(driverData = {}) {
  const id = `demo-drv-${nextIdCounter++}`;
  const nowDate = new Date();
  const next = {
    id,
    driverId: id,
    name: (driverData.name || '').trim(),
    mobileNumber: (driverData.mobileNumber || '').trim(),
    vehicleNumber: (driverData.vehicleNumber || '').trim(),
    vehicleType: (driverData.vehicleType || '').trim(),
    notes: (driverData.notes || '').trim(),
    isActive: driverData.isActive !== false,
    createdAt: nowDate,
    updatedAt: nowDate,
  };
  demoDrivers = [...demoDrivers, next];
  return next;
}

export function updateDemoDriver(driverId, updates = {}) {
  let updated = null;
  demoDrivers = demoDrivers.map((d) => {
    if (d.id !== driverId) return d;
    updated = {
      ...d,
      name: updates.name !== undefined ? String(updates.name).trim() : d.name,
      mobileNumber:
        updates.mobileNumber !== undefined ? String(updates.mobileNumber).trim() : d.mobileNumber,
      vehicleNumber:
        updates.vehicleNumber !== undefined
          ? String(updates.vehicleNumber).trim()
          : d.vehicleNumber,
      vehicleType:
        updates.vehicleType !== undefined ? String(updates.vehicleType).trim() : d.vehicleType,
      notes: updates.notes !== undefined ? String(updates.notes).trim() : d.notes,
      isActive: updates.isActive !== undefined ? Boolean(updates.isActive) : d.isActive,
      updatedAt: new Date(),
    };
    return updated;
  });

  if (!updated) {
    throw new Error('Driver record not found.');
  }
  return updated;
}

export function toggleDemoDriverStatus(driverId, isActive) {
  return updateDemoDriver(driverId, { isActive: Boolean(isActive) });
}

export function deleteDemoDriver(driverId) {
  demoDrivers = demoDrivers.filter((d) => d.id !== driverId);
  demoAssignments = demoAssignments.filter((a) => a.driverId !== driverId);
  demoBookings = demoBookings.map((b) => {
    if (b.driverId !== driverId) return b;
    return {
      ...b,
      driverId: '',
      status: b.status === 'assigned' ? 'confirmed' : b.status,
      updatedAt: new Date(),
    };
  });
}

export function getDemoAssignments({ assignmentDate = '', driverId = 'all' } = {}) {
  let result = [...demoAssignments];
  if (driverId && driverId !== 'all') {
    result = result.filter((a) => a.driverId === driverId);
  }
  if (assignmentDate) {
    result = result.filter((a) => a.assignmentDate === assignmentDate);
  }
  return result.sort((a, b) => (a.assignmentDate || '').localeCompare(b.assignmentDate || ''));
}

export function assignDemoBookingsToDriver({
  driverId,
  bookingIds = [],
  assignmentDate = '',
  notes = '',
} = {}) {
  if (!driverId) {
    throw new Error('Driver is required for assignment.');
  }
  const uniqueIds = Array.from(new Set(bookingIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one booking to assign.');
  }

  const idSet = new Set(uniqueIds);
  const nowDate = new Date();
  const dateGroups = new Map();

  demoBookings = demoBookings.map((b) => {
    if (!idSet.has(b.id)) return b;
    const nextStatus =
      b.status === 'pending_review' || b.status === 'confirmed' || b.status === 'assigned'
        ? 'assigned'
        : b.status;
    const bkDate = b.bookingDate || assignmentDate;
    if (!dateGroups.has(bkDate)) {
      dateGroups.set(bkDate, []);
    }
    dateGroups.get(bkDate).push(b.id);
    return {
      ...b,
      driverId,
      status: nextStatus,
      updatedAt: nowDate,
    };
  });

  // Remove reassigned bookings from other active driver/date assignments.
  demoAssignments = demoAssignments
    .map((a) => ({
      ...a,
      bookingIds: (a.bookingIds || []).filter((id) => !idSet.has(id)),
    }))
    .filter((a) => a.bookingIds.length > 0);

  const createdOrUpdated = [];
  for (const [dateKey, idsForDate] of dateGroups.entries()) {
    const existingIdx = demoAssignments.findIndex(
      (a) => a.driverId === driverId && a.assignmentDate === dateKey && a.status !== 'cancelled'
    );
    if (existingIdx >= 0) {
      const existing = demoAssignments[existingIdx];
      const mergedIds = Array.from(new Set([...(existing.bookingIds || []), ...idsForDate]));
      const updatedAssign = {
        ...existing,
        bookingIds: mergedIds,
        notes: notes.trim() ? notes.trim() : existing.notes,
        updatedAt: nowDate,
      };
      demoAssignments[existingIdx] = updatedAssign;
      createdOrUpdated.push(updatedAssign);
    } else {
      const id = `demo-assign-${nextIdCounter++}`;
      const createdAssign = {
        id,
        assignmentId: id,
        driverId,
        bookingIds: idsForDate,
        assignmentDate: dateKey,
        notes: notes.trim(),
        status: 'active',
        createdAt: nowDate,
        updatedAt: nowDate,
      };
      demoAssignments = [...demoAssignments, createdAssign];
      createdOrUpdated.push(createdAssign);
    }
  }

  return createdOrUpdated;
}

export function unassignDemoBooking(bookingId) {
  const nowDate = new Date();
  let updatedBooking = null;

  demoBookings = demoBookings.map((b) => {
    if (b.id !== bookingId) return b;
    updatedBooking = {
      ...b,
      driverId: '',
      status: b.status === 'assigned' ? 'confirmed' : b.status,
      updatedAt: nowDate,
    };
    return updatedBooking;
  });

  demoAssignments = demoAssignments
    .map((a) => ({
      ...a,
      bookingIds: (a.bookingIds || []).filter((id) => id !== bookingId),
      updatedAt: nowDate,
    }))
    .filter((a) => a.bookingIds.length > 0);

  return updatedBooking;
}
