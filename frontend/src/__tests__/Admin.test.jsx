import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  getUpcomingEvents,
  updateEvent,
} from '@/services/event.service';
import AdminDashboardPage from '@/pages/AdminDashboardPage';
import CreateEventPage from '@/pages/CreateEventPage';
import EditEventPage from '@/pages/EditEventPage';

jest.mock('@/services/event.service', () => ({
  getUpcomingEvents: jest.fn(),
  searchEvents: jest.fn(),
  createEvent: jest.fn(),
  updateEvent: jest.fn(),
  deleteEvent: jest.fn(),
  addEventSeats: jest.fn(),
}));

describe('Stage 5 - Admin Dashboard & Event Mutations', () => {
  const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const sampleEvent = {
    _id: 'e1',
    eventCode: 'CONF-2026',
    name: 'Dev Summit',
    venue: 'Tech Hall',
    category: 'conference',
    dateTime: futureIso,
    ticketPrice: 120,
    totalSeats: 100,
    availableSeats: 80,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders events table and deletes an event after AlertDialog confirmation', async () => {
    getUpcomingEvents
      .mockResolvedValueOnce([sampleEvent])
      .mockResolvedValueOnce([]);
    deleteEvent.mockResolvedValue({ message: 'Event deleted successfully' });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Dev Summit')).toBeInTheDocument();
    expect(screen.getByText('CONF-2026')).toBeInTheDocument();
    expect(screen.getByText('80 / 100')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete dev summit/i }));
    expect(screen.getByText(/delete event\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete event$/i }));

    await waitFor(() => {
      expect(deleteEvent).toHaveBeenCalledWith('e1');
    });
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
  });

  it('adds seats via AddSeatsDialog and refreshes the dashboard', async () => {
    getUpcomingEvents
      .mockResolvedValueOnce([sampleEvent])
      .mockResolvedValueOnce([{ ...sampleEvent, totalSeats: 150, availableSeats: 130 }]);
    addEventSeats.mockResolvedValue({
      ...sampleEvent,
      totalSeats: 150,
      availableSeats: 130,
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /add seats/i }));

    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '50');
    await user.click(screen.getByRole('button', { name: /^add seats$/i }));

    await waitFor(() => {
      expect(addEventSeats).toHaveBeenCalledWith('e1', 50);
    });
    expect(await screen.findByText('130 / 150')).toBeInTheDocument();
  });

  it('validates and creates a new event, and displays duplicate eventCode errors', async () => {
    createEvent.mockRejectedValueOnce({
      response: { data: { message: 'Event code already exists' } },
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/events/new']}>
        <Routes>
          <Route path="/admin/events/new" element={<CreateEventPage />} />
          <Route path="/admin" element={<div>Admin Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(
      screen.getByText(/event code must be between 3 and 30 characters/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'conf-2026');
    await user.type(screen.getByLabelText(/event name/i), 'Dev Summit');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Hall');
    await user.type(screen.getByLabelText(/date & time/i), '2026-12-20T18:00');
    await user.type(screen.getByLabelText(/ticket price/i), '120');
    await user.type(screen.getByLabelText(/total seats/i), '100');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(createEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'CONF-2026',
          name: 'Dev Summit',
          venue: 'Tech Hall',
          ticketPrice: 120,
          totalSeats: 100,
        })
      );
    });

    expect(await screen.findByText(/event code already exists/i)).toBeInTheDocument();
  });

  it('pre-fills and updates an event on EditEventPage', async () => {
    updateEvent.mockResolvedValue({ ...sampleEvent, name: 'Dev Summit Pro' });

    const user = userEvent.setup();
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: '/admin/events/e1/edit', state: { event: sampleEvent } },
        ]}
      >
        <Routes>
          <Route path="/admin/events/:id/edit" element={<EditEventPage />} />
          <Route path="/admin" element={<div>Admin Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    const nameInput = screen.getByLabelText(/event name/i);
    expect(nameInput).toHaveValue('Dev Summit');

    await user.clear(nameInput);
    await user.type(nameInput, 'Dev Summit Pro');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(updateEvent).toHaveBeenCalledWith(
        'e1',
        expect.objectContaining({ name: 'Dev Summit Pro' })
      );
    });
    expect(await screen.findByText('Admin Home')).toBeInTheDocument();
  });
});
