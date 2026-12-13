import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '@/lib/api';
import { getUpcomingEvents, searchEvents } from '@/services/event.service';
import HomePage from '@/pages/HomePage';

jest.mock('@/services/event.service', () => ({
  getUpcomingEvents: jest.fn(),
  searchEvents: jest.fn(),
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

function renderHomePage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Stage 3 - Event Discovery & Search', () => {
  const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it('shows sign-in callout for unauthenticated users without fetching events', () => {
    renderHomePage();

    expect(screen.getByRole('link', { name: /sign in to browse events/i })).toBeInTheDocument();
    expect(getUpcomingEvents).not.toHaveBeenCalled();
  });

  it('loads and renders upcoming events for authenticated users', async () => {
    seedAuth();
    getUpcomingEvents.mockResolvedValue([
      {
        _id: 'e1',
        eventCode: 'ROCK-2026',
        name: 'Summer Rock Festival',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureIso,
        ticketPrice: 75,
        totalSeats: 100,
        availableSeats: 40,
      },
      {
        _id: 'e2',
        eventCode: 'SOLD-2026',
        name: 'Sold Out Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureIso,
        ticketPrice: 50,
        totalSeats: 50,
        availableSeats: 0,
      },
      {
        _id: 'e3',
        eventCode: 'PAST-2026',
        name: 'Started Tech Talk',
        venue: 'Main Hall',
        category: 'conference',
        dateTime: pastIso,
        ticketPrice: 25,
        totalSeats: 50,
        availableSeats: 10,
      },
    ]);

    renderHomePage();

    expect(await screen.findByText('Summer Rock Festival')).toBeInTheDocument();
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByText('40 of 100 seats left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book tickets/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('debounces search input and calls searchEvents with filters', async () => {
    seedAuth();
    getUpcomingEvents.mockResolvedValue([]);
    searchEvents.mockResolvedValue([
      {
        _id: 'e1',
        eventCode: 'TECH-2026',
        name: 'React Summit',
        venue: 'Tech Center',
        category: 'conference',
        dateTime: futureIso,
        ticketPrice: 120,
        totalSeats: 200,
        availableSeats: 150,
      },
    ]);

    const user = userEvent.setup();
    renderHomePage();

    await waitFor(() => expect(getUpcomingEvents).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText(/event name/i), 'React');

    await waitFor(
      () => {
        expect(searchEvents).toHaveBeenCalledWith(
          expect.objectContaining({ name: 'React' })
        );
      },
      { timeout: 1500 }
    );

    expect(await screen.findByText('React Summit')).toBeInTheDocument();
  });

  it('displays validation error and skips searchEvents when minPrice exceeds maxPrice', async () => {
    seedAuth();
    getUpcomingEvents.mockResolvedValue([]);

    const user = userEvent.setup();
    renderHomePage();

    await waitFor(() => expect(getUpcomingEvents).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText(/min price/i), '200');
    await user.type(screen.getByLabelText(/max price/i), '50');

    expect(
      await screen.findByText(/minimum price cannot exceed maximum price/i)
    ).toBeInTheDocument();
    expect(searchEvents).not.toHaveBeenCalled();
  });

  it('shows empty state and clears filters when Clear filters is clicked', async () => {
    seedAuth();
    getUpcomingEvents.mockResolvedValue([]);
    searchEvents.mockResolvedValue([]);

    const user = userEvent.setup();
    renderHomePage();

    await waitFor(() => expect(getUpcomingEvents).toHaveBeenCalledTimes(1));

    await user.type(screen.getByLabelText(/venue/i), 'Nonexistent');

    await waitFor(() => expect(searchEvents).toHaveBeenCalled(), { timeout: 1500 });
    expect(await screen.findByText(/no events found/i)).toBeInTheDocument();

    const clearButtons = screen.getAllByRole('button', { name: /clear filters/i });
    await user.click(clearButtons[0]);

    expect(screen.getByLabelText(/venue/i)).toHaveValue('');
  });
});
