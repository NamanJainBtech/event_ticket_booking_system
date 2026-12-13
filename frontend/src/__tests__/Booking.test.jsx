import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '@/lib/api';
import { getUpcomingEvents } from '@/services/event.service';
import {
  bookEventTickets,
  cancelBooking,
  getMyBookings,
} from '@/services/booking.service';
import HomePage from '@/pages/HomePage';
import MyBookingsPage from '@/pages/MyBookingsPage';

jest.mock('@/services/event.service', () => ({
  getUpcomingEvents: jest.fn(),
  searchEvents: jest.fn(),
}));

jest.mock('@/services/booking.service', () => ({
  bookEventTickets: jest.fn(),
  getMyBookings: jest.fn(),
  cancelBooking: jest.fn(),
}));

function createValidToken() {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(
    JSON.stringify({ id: 'u1', role: 'user', exp: Math.floor(Date.now() / 1000) + 3600 })
  );
  return `${header}.${body}.sig`;
}

function seedAuth() {
  localStorage.setItem(TOKEN_STORAGE_KEY, createValidToken());
  localStorage.setItem(
    USER_STORAGE_KEY,
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' })
  );
}

describe('Stage 4 - Ticket Booking & My Bookings', () => {
  const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    seedAuth();
  });

  describe('BookingDialog & HomePage integration', () => {
    it('opens booking dialog, validates quantity, books tickets, and updates available seats', async () => {
      getUpcomingEvents.mockResolvedValue([
        {
          _id: 'e1',
          eventCode: 'ROCK-2026',
          name: 'Rock Concert',
          venue: 'City Arena',
          category: 'concert',
          dateTime: futureIso,
          ticketPrice: 50,
          totalSeats: 100,
          availableSeats: 5,
        },
      ]);
      bookEventTickets.mockResolvedValue({
        _id: 'b1',
        tickets: 2,
        ticketPrice: 50,
        totalPrice: 100,
        status: 'confirmed',
      });

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <AuthProvider>
            <HomePage />
          </AuthProvider>
        </MemoryRouter>
      );

      await user.click(await screen.findByRole('button', { name: /book tickets/i }));

      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();
      expect(within(dialog).getAllByText('$50.00').length).toBeGreaterThanOrEqual(1);

      await user.click(within(dialog).getByRole('button', { name: /increase tickets/i }));
      expect(within(dialog).getByText('$100.00')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /confirm booking/i }));

      await waitFor(() => {
        expect(bookEventTickets).toHaveBeenCalledWith('e1', 2);
      });

      expect(await screen.findByText('3 of 100 seats left')).toBeInTheDocument();
    });

    it('shows validation error when requested quantity exceeds available seats', async () => {
      getUpcomingEvents.mockResolvedValue([
        {
          _id: 'e1',
          eventCode: 'ROCK-2026',
          name: 'Rock Concert',
          venue: 'City Arena',
          category: 'concert',
          dateTime: futureIso,
          ticketPrice: 50,
          totalSeats: 100,
          availableSeats: 3,
        },
      ]);

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <AuthProvider>
            <HomePage />
          </AuthProvider>
        </MemoryRouter>
      );

      await user.click(await screen.findByRole('button', { name: /book tickets/i }));

      const input = screen.getByLabelText(/number of tickets/i);
      await user.clear(input);
      await user.type(input, '5');

      expect(screen.getByText(/only 3 seat\(s\) available/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();
      expect(bookEventTickets).not.toHaveBeenCalled();
    });

    it('displays backend error message if booking fails', async () => {
      getUpcomingEvents.mockResolvedValue([
        {
          _id: 'e1',
          eventCode: 'ROCK-2026',
          name: 'Rock Concert',
          venue: 'City Arena',
          category: 'concert',
          dateTime: futureIso,
          ticketPrice: 50,
          totalSeats: 100,
          availableSeats: 5,
        },
      ]);
      bookEventTickets.mockRejectedValue({
        response: { data: { message: 'Insufficient available seats' } },
      });

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <AuthProvider>
            <HomePage />
          </AuthProvider>
        </MemoryRouter>
      );

      await user.click(await screen.findByRole('button', { name: /book tickets/i }));
      await user.click(screen.getByRole('button', { name: /confirm booking/i }));

      expect(
        await screen.findByText(/insufficient available seats/i)
      ).toBeInTheDocument();
    });
  });

  describe('MyBookingsPage & Cancellation', () => {
    it('renders user bookings and cancels an eligible booking via AlertDialog', async () => {
      getMyBookings
        .mockResolvedValueOnce([
          {
            _id: 'b1',
            tickets: 2,
            totalPrice: 100,
            status: 'confirmed',
            bookedAt: new Date().toISOString(),
            eventId: {
              _id: 'e1',
              eventCode: 'ROCK-2026',
              name: 'Rock Concert',
              venue: 'City Arena',
              dateTime: futureIso,
            },
          },
          {
            _id: 'b2',
            tickets: 1,
            totalPrice: 40,
            status: 'confirmed',
            bookedAt: new Date().toISOString(),
            eventId: {
              _id: 'e2',
              eventCode: 'OLD-2025',
              name: 'Past Show',
              venue: 'Old Theater',
              dateTime: pastIso,
            },
          },
        ])
        .mockResolvedValueOnce([
          {
            _id: 'b1',
            tickets: 2,
            totalPrice: 100,
            status: 'cancelled',
            bookedAt: new Date().toISOString(),
            eventId: {
              _id: 'e1',
              eventCode: 'ROCK-2026',
              name: 'Rock Concert',
              venue: 'City Arena',
              dateTime: futureIso,
            },
          },
        ]);
      cancelBooking.mockResolvedValue({ _id: 'b1', status: 'cancelled' });

      const user = userEvent.setup();
      render(
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      );

      expect(await screen.findByText('Rock Concert')).toBeInTheDocument();
      expect(screen.getByText('Past Show')).toBeInTheDocument();

      // Only the future confirmed booking should have a Cancel Booking button
      const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
      expect(cancelButtons).toHaveLength(1);

      await user.click(cancelButtons[0]);

      expect(screen.getByText(/cancel this booking\?/i)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

      await waitFor(() => {
        expect(cancelBooking).toHaveBeenCalledWith('b1');
      });
      await waitFor(() => {
        expect(getMyBookings).toHaveBeenCalledTimes(2);
      });
      expect(await screen.findByText('Cancelled')).toBeInTheDocument();
    });
  });
});
