import { getDemoBookings, startDemoSession, stopDemoSession } from '../demo/demoStore';
import {
  fetchIncomingMessages,
  linkBookingToMessage,
  reprocessIncomingMessage,
  simulateIncomingMessageInDemo,
} from './messagesService';

describe('messagesService (Demo Mode integration)', () => {
  afterEach(() => {
    stopDemoSession();
  });

  it('fetches, reprocesses, and links bookings on incoming messages in Demo Mode', async () => {
    startDemoSession();

    const allMessages = await fetchIncomingMessages();
    expect(allMessages.length).toBeGreaterThanOrEqual(2);

    const needsReview = await fetchIncomingMessages({ processingStatus: 'needs_review' });
    expect(needsReview).toHaveLength(1);
    expect(needsReview[0].id).toBe('demo-msg-1');

    const reprocessed = await reprocessIncomingMessage('demo-msg-1');
    expect(reprocessed.processingStatus).toBe('parsed');

    await linkBookingToMessage('demo-msg-1', 'demo-bk-999');
    const parsedList = await fetchIncomingMessages({ processingStatus: 'parsed' });
    const updatedMsg = parsedList.find((m) => m.id === 'demo-msg-1');
    expect(updatedMsg).toBeDefined();
    expect(updatedMsg.relatedBookingIds).toContain('demo-bk-999');
  });

  it('parses simulated weekly WhatsApp messages into multiple pending bookings in Demo Mode', () => {
    startDemoSession();
    const initialCount = getDemoBookings().length;

    const msg = simulateIncomingMessageInDemo({
      senderName: 'Kevin Cruz',
      senderId: '97466778899',
      messageText: [
        'Name: KEVIN CRUZ',
        'Shop Name: Mango Villaggio',
        'Living: Al Mansoura',
        'Destination: Villaggio Mall',
        'Mobile: 66778899',
        'Monday: 9am to 6pm',
        'Tuesday: OFF',
        'Wednesday: 2pm to 10pm',
      ].join('\n'),
    });

    expect(msg.processingStatus).toBe('parsed');
    expect(msg.parsedSummary.messageCategory).toBe('weekly');
    expect(msg.parsedSummary.bookingCount).toBe(2);
    expect(getDemoBookings().length).toBe(initialCount + 2);
  });
});
