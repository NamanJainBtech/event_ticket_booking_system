import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX, RefreshCw, Sparkles, Ticket } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { getUpcomingEvents, searchEvents } from '@/services/event.service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import EventCard from '@/components/events/EventCard';
import EventFilters from '@/components/events/EventFilters';
import BookingDialog from '@/components/events/BookingDialog';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: 'all',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

function hasActiveFilters(filters) {
  return Boolean(
    filters.name.trim() ||
      filters.venue.trim() ||
      (filters.category && filters.category !== 'all') ||
      filters.startDate ||
      filters.endDate ||
      filters.minPrice !== '' ||
      filters.maxPrice !== ''
  );
}

function validateFilters(filters) {
  if (filters.startDate && filters.endDate) {
    if (new Date(filters.startDate) > new Date(filters.endDate)) {
      return 'Start date cannot be after end date';
    }
  }

  if (filters.minPrice !== '' && Number(filters.minPrice) < 0) {
    return 'Minimum price cannot be negative';
  }
  if (filters.maxPrice !== '' && Number(filters.maxPrice) < 0) {
    return 'Maximum price cannot be negative';
  }
  if (
    filters.minPrice !== '' &&
    filters.maxPrice !== '' &&
    Number(filters.minPrice) > Number(filters.maxPrice)
  ) {
    return 'Minimum price cannot exceed maximum price';
  }

  return '';
}

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const debouncedFilters = useDebounce(filters, 300);
  const filterValidationError = useMemo(
    () => validateFilters(debouncedFilters),
    [debouncedFilters]
  );

  const fetchEvents = useCallback(async () => {
    if (!isAuthenticated || filterValidationError) {
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const data = hasActiveFilters(debouncedFilters)
        ? await searchEvents(debouncedFilters)
        : await getUpcomingEvents();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load events. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, debouncedFilters, filterValidationError]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  function handleBookingSuccess(eventId, booking) {
    setEvents((prev) =>
      prev.map((item) =>
        item._id === eventId
          ? {
              ...item,
              availableSeats: Math.max(0, item.availableSeats - booking.tickets),
            }
          : item
      )
    );
  }

  if (!isAuthenticated) {
    return (
      <section className="space-y-8 py-4">
        <div className="rounded-2xl border bg-card p-8 shadow-xs sm:p-12">
          <Badge variant="secondary" className="mb-4 gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            Upcoming Events
          </Badge>
          <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            Discover Live Events
          </h1>
          <p className="mt-3 max-w-xl text-base text-muted-foreground">
            Browse concerts, conferences, sports, and theatre experiences. Sign in or
            create an account to explore upcoming events and book tickets instantly.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/login">
                <Ticket className="mr-2 h-4 w-4" />
                Sign in to browse events
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/register">Create account</Link>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="secondary" className="mb-2 gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            Upcoming Events
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight">Discover Live Events</h1>
          <p className="mt-1 text-muted-foreground">
            Search by name, venue, category, date range, or ticket price.
          </p>
        </div>
      </div>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onClear={() => setFilters(INITIAL_FILTERS)}
        validationError={filterValidationError}
      />

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
            <Button variant="outline" size="sm" onClick={fetchEvents}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div
          className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          aria-label="Loading events"
        >
          {[1, 2, 3].map((item) => (
            <Card key={item} className="overflow-hidden">
              <Skeleton className="h-12 w-full rounded-none" />
              <div className="space-y-3 p-6">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-9 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <CalendarX className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-lg font-semibold">No events found</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {hasActiveFilters(filters)
                ? 'Try adjusting or clearing your search filters to see more events.'
                : 'There are no upcoming events scheduled right now.'}
            </p>
            {hasActiveFilters(filters) && (
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setFilters(INITIAL_FILTERS)}
              >
                Clear filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event._id}
              event={event}
              onBook={(chosenEvent) => setSelectedEvent(chosenEvent)}
            />
          ))}
        </div>
      )}

      <BookingDialog
        event={selectedEvent}
        open={Boolean(selectedEvent)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedEvent(null);
        }}
        onBooked={handleBookingSuccess}
      />
    </section>
  );
}
