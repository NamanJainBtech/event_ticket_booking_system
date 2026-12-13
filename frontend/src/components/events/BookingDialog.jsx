import { useEffect, useState } from 'react';
import { Loader2, Minus, Plus, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import { bookEventTickets } from '@/services/booking.service';
import { formatCurrency, formatEventDate } from '@/utils/formatters';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function BookingDialog({ event, open, onOpenChange, onBooked }) {
  const [ticketsInput, setTicketsInput] = useState('1');
  const [validationError, setValidationError] = useState('');
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTicketsInput('1');
      setValidationError('');
      setServerError('');
    }
  }, [open, event?._id]);

  if (!event) {
    return null;
  }

  const parsedTickets = Number(ticketsInput);
  const isValidCount =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.availableSeats;
  const estimatedTotal = isValidCount ? parsedTickets * event.ticketPrice : 0;

  function validateCount(value) {
    const num = Number(value);
    if (!value || !Number.isInteger(num) || num < 1) {
      return 'Please enter a whole number of at least 1 ticket';
    }
    if (num > event.availableSeats) {
      return `Only ${event.availableSeats} seat(s) available`;
    }
    return '';
  }

  function handleTicketsChange(nextValue) {
    setTicketsInput(nextValue);
    setValidationError(validateCount(nextValue));
    setServerError('');
  }

  function adjustTickets(delta) {
    const current = Number.isInteger(parsedTickets) ? parsedTickets : 1;
    const next = Math.min(event.availableSeats, Math.max(1, current + delta));
    handleTicketsChange(String(next));
  }

  async function handleConfirm(e) {
    e.preventDefault();
    const errorMsg = validateCount(ticketsInput);
    if (errorMsg) {
      setValidationError(errorMsg);
      return;
    }

    setIsSubmitting(true);
    setServerError('');
    try {
      const booking = await bookEventTickets(event._id, parsedTickets);
      toast.success(
        `Booked ${booking.tickets} ticket(s) for ${event.name}!`
      );
      onBooked?.(event._id, booking);
      onOpenChange(false);
    } catch (error) {
      const message =
        error.response?.data?.message || 'Booking failed. Please try again.';
      setServerError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-primary" />
            Book Tickets
          </DialogTitle>
          <DialogDescription>
            {event.name} &middot; {event.venue}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-3.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Date &amp; Time</span>
              <span className="font-medium">{formatEventDate(event.dateTime)}</span>
            </div>
            <div className="mt-1.5 flex justify-between">
              <span className="text-muted-foreground">Price per ticket</span>
              <span className="font-medium">{formatCurrency(event.ticketPrice)}</span>
            </div>
            <div className="mt-1.5 flex justify-between">
              <span className="text-muted-foreground">Available seats</span>
              <span className="font-medium">{event.availableSeats}</span>
            </div>
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="booking-tickets">Number of Tickets</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Decrease tickets"
                onClick={() => adjustTickets(-1)}
                disabled={isSubmitting || parsedTickets <= 1}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                id="booking-tickets"
                type="number"
                min={1}
                max={event.availableSeats}
                step={1}
                value={ticketsInput}
                onChange={(e) => handleTicketsChange(e.target.value)}
                className="text-center font-medium"
                aria-invalid={Boolean(validationError)}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Increase tickets"
                onClick={() => adjustTickets(1)}
                disabled={isSubmitting || parsedTickets >= event.availableSeats}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {validationError && (
              <p role="alert" className="text-xs text-destructive">
                {validationError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg bg-primary/5 px-4 py-3">
            <span className="text-sm font-medium text-muted-foreground">
              Estimated Total
            </span>
            <span className="text-xl font-bold text-primary">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || Boolean(validationError)}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Confirming...
                </>
              ) : (
                'Confirm Booking'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
