import { useEffect, useState } from 'react';
import { Loader2, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import { addEventSeats } from '@/services/event.service';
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

export default function AddSeatsDialog({ event, open, onOpenChange, onSeatsAdded }) {
  const [seatsInput, setSeatsInput] = useState('10');
  const [validationError, setValidationError] = useState('');
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSeatsInput('10');
      setValidationError('');
      setServerError('');
    }
  }, [open, event?._id]);

  if (!event) {
    return null;
  }

  function validate(value) {
    const num = Number(value);
    if (!value || !Number.isInteger(num) || num < 1) {
      return 'Please enter a positive whole number of seats';
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errorMsg = validate(seatsInput);
    if (errorMsg) {
      setValidationError(errorMsg);
      return;
    }

    setIsSubmitting(true);
    setServerError('');
    try {
      const updated = await addEventSeats(event._id, Number(seatsInput));
      toast.success(`Added ${seatsInput} seat(s) to ${event.name}`);
      onSeatsAdded?.(updated);
      onOpenChange(false);
    } catch (err) {
      const message =
        err.response?.data?.message || 'Unable to add seats. Please try again.';
      setServerError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-primary" />
            Add Seats
          </DialogTitle>
          <DialogDescription>
            {event.name} ({event.availableSeats} / {event.totalSeats} available)
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="add-seats-input">Seats to Add</Label>
            <Input
              id="add-seats-input"
              type="number"
              min="1"
              step="1"
              value={seatsInput}
              onChange={(e) => {
                setSeatsInput(e.target.value);
                setValidationError(validate(e.target.value));
              }}
              aria-invalid={Boolean(validationError)}
            />
            {validationError && (
              <p role="alert" className="text-xs text-destructive">
                {validationError}
              </p>
            )}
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
                  Adding...
                </>
              ) : (
                'Add Seats'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
