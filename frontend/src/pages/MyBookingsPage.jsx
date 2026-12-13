import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Loader2, MapPin, RefreshCw, Ticket, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cancelBooking, getMyBookings } from '@/services/booking.service';
import { formatCurrency, formatEventDate } from '@/utils/formatters';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

function isBookingCancellable(booking) {
  if (booking.status !== 'confirmed') {
    return false;
  }
  const eventDate = booking.eventId?.dateTime
    ? new Date(booking.eventId.dateTime)
    : null;
  if (!eventDate || Number.isNaN(eventDate.getTime())) {
    return false;
  }
  return eventDate > new Date();
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await getMyBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load bookings. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  async function handleConfirmCancel() {
    if (!bookingToCancel || isCancelling) {
      return;
    }

    setIsCancelling(true);
    try {
      await cancelBooking(bookingToCancel._id);
      toast.success('Booking cancelled and seats restored');
      setBookingToCancel(null);
      await fetchBookings();
    } catch (err) {
      const message =
        err.response?.data?.message || 'Unable to cancel booking. Please try again.';
      toast.error(message);
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Bookings</h1>
          <p className="mt-1 text-muted-foreground">
            View your ticket reservations and manage eligible cancellations.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/">Browse Events</Link>
        </Button>
      </div>

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
            <Button variant="outline" size="sm" onClick={fetchBookings}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-4" aria-label="Loading bookings">
          {[1, 2].map((item) => (
            <Card key={item}>
              <div className="space-y-3 p-6">
                <Skeleton className="h-6 w-1/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/4" />
              </div>
            </Card>
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Ticket className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-lg font-semibold">No bookings yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              You haven&apos;t booked any event tickets yet. Explore upcoming events to
              reserve your seats.
            </p>
            <Button asChild className="mt-4">
              <Link to="/">Explore Events</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const event = booking.eventId || {};
            const cancellable = isBookingCancellable(booking);
            const isCancelled = booking.status === 'cancelled';

            return (
              <Card key={booking._id} className="overflow-hidden">
                <CardHeader className="flex flex-col gap-3 border-b bg-muted/20 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg">
                        {event.name || 'Event Unavailable'}
                      </CardTitle>
                      {event.eventCode && (
                        <Badge variant="outline" className="font-mono text-xs">
                          {event.eventCode}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Booked on {formatEventDate(booking.bookedAt)}
                    </p>
                  </div>

                  <Badge variant={isCancelled ? 'secondary' : 'default'}>
                    {isCancelled ? 'Cancelled' : 'Confirmed'}
                  </Badge>
                </CardHeader>

                <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="grid grid-cols-1 gap-2.5 text-sm text-muted-foreground sm:grid-cols-2 sm:gap-x-8">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary/70" />
                      <span>{event.venue || 'Venue TBA'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-primary/70" />
                      <span>{formatEventDate(event.dateTime)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-primary/70" />
                      <span>
                        {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="font-semibold text-foreground">
                      Total: {formatCurrency(booking.totalPrice)}
                    </div>
                  </div>

                  {cancellable && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setBookingToCancel(booking)}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Cancel Booking
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AlertDialog
        open={Boolean(bookingToCancel)}
        onOpenChange={(open) => {
          if (!open && !isCancelling) setBookingToCancel(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel your {bookingToCancel?.tickets} ticket(s) for{' '}
              <span className="font-medium text-foreground">
                {bookingToCancel?.eventId?.name || 'this event'}
              </span>{' '}
              and return the seats to availability. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCancelling}>Keep Booking</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmCancel();
              }}
              disabled={isCancelling}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isCancelling ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                'Yes, Cancel Booking'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
