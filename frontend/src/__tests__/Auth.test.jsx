import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import AppRoutes from '@/routes/AppRoutes';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '@/lib/api';
import { loginRequest, registerRequest } from '@/services/auth.service';

jest.mock('@/services/auth.service', () => ({
  loginRequest: jest.fn(),
  registerRequest: jest.fn(),
}));

jest.mock('@/services/event.service', () => ({
  getUpcomingEvents: jest.fn().mockResolvedValue([]),
  searchEvents: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/services/booking.service', () => ({
  getMyBookings: jest.fn().mockResolvedValue([]),
}));

function createMockJwt(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.signature`;
}

function renderWithAuth(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('Stage 2 - Authentication & Route Protection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  describe('Registration', () => {
    it('shows validation errors for empty/invalid inputs', async () => {
      const user = userEvent.setup();
      renderWithAuth(['/register']);

      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
      expect(registerRequest).not.toHaveBeenCalled();
    });

    it('validates short password and invalid email', async () => {
      const user = userEvent.setup();
      renderWithAuth(['/register']);

      await user.type(screen.getByLabelText(/full name/i), 'Alice');
      await user.type(screen.getByLabelText(/email/i), 'invalid-email');
      await user.type(screen.getByLabelText(/password/i), 'short');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(screen.getByText(/valid email address/i)).toBeInTheDocument();
      expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
      expect(registerRequest).not.toHaveBeenCalled();
    });

    it('registers user, stores JWT, and redirects to home', async () => {
      const user = userEvent.setup();
      const validToken = createMockJwt({
        id: 'u1',
        role: 'user',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      registerRequest.mockResolvedValue({
        id: 'u1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
        token: validToken,
      });

      renderWithAuth(['/register']);

      await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(registerRequest).toHaveBeenCalledWith({
          name: 'Alice Johnson',
          email: 'alice@example.com',
          password: 'Password123!',
        });
      });

      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(validToken);
      expect(
        await screen.findByRole('heading', { name: /discover live events/i })
      ).toBeInTheDocument();
      expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
    });

    it('displays backend error message when registration fails', async () => {
      const user = userEvent.setup();
      registerRequest.mockRejectedValue({
        response: { data: { message: 'Email is already registered' } },
      });

      renderWithAuth(['/register']);

      await user.type(screen.getByLabelText(/full name/i), 'Alice Johnson');
      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByText(/email is already registered/i)).toBeInTheDocument();
    });
  });

  describe('Login', () => {
    it('logs in user, persists session, and redirects to home', async () => {
      const user = userEvent.setup();
      const loginToken = createMockJwt({
        id: 'u1',
        role: 'user',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      loginRequest.mockResolvedValue({
        id: 'u1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
        token: loginToken,
      });

      renderWithAuth(['/login']);

      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(loginRequest).toHaveBeenCalledWith({
          email: 'alice@example.com',
          password: 'Password123!',
        });
      });

      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe(loginToken);
      expect(
        await screen.findByRole('heading', { name: /discover live events/i })
      ).toBeInTheDocument();
      expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
    });

    it('displays invalid-credential error from backend', async () => {
      const user = userEvent.setup();
      loginRequest.mockRejectedValue({
        response: { data: { message: 'Invalid email or password' } },
      });

      renderWithAuth(['/login']);

      await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
      await user.type(screen.getByLabelText(/password/i), 'WrongPass');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
    });
  });

  describe('Protected & Admin Routes and Role-Based Navbar', () => {
    it('redirects unauthenticated users from /bookings to /login', () => {
      renderWithAuth(['/bookings']);

      expect(screen.getByText(/sign in to eventhub/i)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
    });

    it('allows authenticated regular user to access /bookings but restricts /admin', async () => {
      const userToken = createMockJwt({
        id: 'u1',
        role: 'user',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, userToken);
      localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' })
      );

      renderWithAuth(['/bookings']);
      expect(
        await screen.findByRole('heading', { name: /my bookings/i })
      ).toBeInTheDocument();
      expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    });

    it('redirects regular user from /admin to home', async () => {
      const userToken = createMockJwt({
        id: 'u1',
        role: 'user',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, userToken);
      localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' })
      );

      renderWithAuth(['/admin']);
      expect(screen.getByRole('heading', { name: /discover live events/i })).toBeInTheDocument();
      expect(await screen.findByText(/no events found/i)).toBeInTheDocument();
    });

    it('allows admin user to access /admin and shows Admin nav link', async () => {
      const adminToken = createMockJwt({
        id: 'a1',
        role: 'admin',
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, adminToken);
      localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify({ id: 'a1', name: 'Admin User', email: 'admin@example.com', role: 'admin' })
      );

      renderWithAuth(['/admin']);
      expect(
        await screen.findByRole('heading', { name: /admin dashboard/i })
      ).toBeInTheDocument();
      expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /^admin$/i })).toBeInTheDocument();
    });
  });
});
