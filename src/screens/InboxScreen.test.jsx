import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MESSAGE_PROCESSING_STATUS } from '../constants/collections';
import * as bookingsService from '../services/bookingsService';
import * as driversService from '../services/driversService';
import * as messagesService from '../services/messagesService';
import * as settingsService from '../services/settingsService';
import { InboxScreen } from './InboxScreen';

jest.mock('../services/settingsService');
jest.mock('../services/messagesService');
jest.mock('../services/driversService');
jest.mock('../services/bookingsService');

const SAMPLE_MESSAGES = [
  {
    id: 'msg-1',
    whatsappMessageId: 'wamid.1',
    senderId: '97455780991',
    senderName: 'Sheinna Reyes',
    messageType: 'text',
    messageText: 'Name: SHEINNA REYES\nShop Name: Rnb Doha mall',
    receivedAt: new Date('2026-12-15T06:00:00Z'),
    processingStatus: MESSAGE_PROCESSING_STATUS.NEEDS_REVIEW,
    errorMessage: 'Duty time unclear',
    relatedBookingIds: [],
  },
  {
    id: 'msg-2',
    whatsappMessageId: 'wamid.2',
    senderId: '97466112233',
    senderName: 'Arjun Nair',
    messageType: 'text',
    messageText: 'Name: ARJUN NAIR\nCity Center 9am-6pm',
    receivedAt: new Date('2026-12-15T05:00:00Z'),
    processingStatus: MESSAGE_PROCESSING_STATUS.PARSED,
    errorMessage: '',
    relatedBookingIds: ['bk-2'],
  },
];

describe('InboxScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    settingsService.fetchAppSettings.mockResolvedValue({ timezone: 'Asia/Qatar' });
    messagesService.fetchIncomingMessages.mockResolvedValue(SAMPLE_MESSAGES);
    driversService.fetchDrivers.mockResolvedValue([]);
  });

  it('displays incoming messages, filters by status/search, opens details, and triggers reprocess', async () => {
    messagesService.reprocessIncomingMessage.mockResolvedValue({
      id: 'msg-1',
      processingStatus: MESSAGE_PROCESSING_STATUS.RECEIVED,
      errorMessage: '',
    });

    await render(<InboxScreen />);

    await waitFor(() => {
      expect(screen.getByText('Sheinna Reyes')).toBeOnTheScreen();
    });
    expect(screen.getByText('Arjun Nair')).toBeOnTheScreen();
    expect(screen.getByText('Duty time unclear')).toBeOnTheScreen();
    expect(screen.getByText('1 booking linked')).toBeOnTheScreen();

    // Filter by Needs Review chip
    await fireEvent.press(screen.getAllByText('Needs Review')[0]);
    expect(screen.getByText('Sheinna Reyes')).toBeOnTheScreen();
    expect(screen.queryByText('Arjun Nair')).toBeNull();

    // Trigger Reprocess
    await fireEvent.press(screen.getByLabelText('Reprocess message from Sheinna Reyes'));
    await waitFor(() => {
      expect(messagesService.reprocessIncomingMessage).toHaveBeenCalledWith('msg-1');
    });

    // Open Details modal
    await fireEvent.press(screen.getByLabelText('View details for message from Sheinna Reyes'));
    expect(screen.getByText('WhatsApp Message Details')).toBeOnTheScreen();
    expect(screen.getByText('wamid.1')).toBeOnTheScreen();
  });

  it('creates and links a booking from an incoming message', async () => {
    bookingsService.createBooking.mockResolvedValue({ id: 'bk-new' });
    messagesService.linkBookingToMessage.mockResolvedValue(undefined);

    await render(<InboxScreen />);

    await waitFor(() => {
      expect(screen.getByText('Sheinna Reyes')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByLabelText('Create booking from message from Sheinna Reyes'));
    expect(screen.getByText('Add Manual Booking')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Rnb Doha mall'), 'Rnb Doha mall');
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. AL EZZ COMPOUND'), 'AL EZZ COMPOUND');
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. Doha mall'), 'Doha mall');
    await fireEvent.changeText(screen.getByPlaceholderText('20:00'), '20:00');
    await fireEvent.changeText(screen.getByPlaceholderText('00:00'), '00:00');

    const createButtons = screen.getAllByText('Create Booking');
    await fireEvent.press(createButtons[createButtons.length - 1]);

    await waitFor(() => {
      expect(bookingsService.createBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          employeeName: 'Sheinna Reyes',
          sourceMessageId: 'msg-1',
        })
      );
      expect(messagesService.linkBookingToMessage).toHaveBeenCalledWith('msg-1', 'bk-new');
    });
  });
});
