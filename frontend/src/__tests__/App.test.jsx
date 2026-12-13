import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from '@/routes/AppRoutes';
import App from '../App';

describe('Stage 1 - App Layout and Routing', () => {
  it('renders the shared navigation bar and home page', () => {
    render(<App />);

    expect(screen.getByRole('link', { name: /eventhub/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /discover live events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /events/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders the login page on /login', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText(/sign in to eventhub/i)).toBeInTheDocument();
  });

  it('renders the 404 page on unknown routes', () => {
    render(
      <MemoryRouter initialEntries={['/non-existent-route']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
