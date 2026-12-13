import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '@/utils/formatters';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

function toLocalDateTimeInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export default function EventForm({
  initialValues,
  onSubmit,
  onCancel,
  submitLabel = 'Save Event',
  isSubmitting = false,
  serverError = '',
}) {
  const [form, setForm] = useState({
    eventCode: initialValues?.eventCode || '',
    name: initialValues?.name || '',
    venue: initialValues?.venue || '',
    category: initialValues?.category || 'concert',
    dateTime: toLocalDateTimeInput(initialValues?.dateTime),
    ticketPrice:
      initialValues?.ticketPrice !== undefined ? String(initialValues.ticketPrice) : '',
    totalSeats:
      initialValues?.totalSeats !== undefined ? String(initialValues.totalSeats) : '',
  });
  const [errors, setErrors] = useState({});

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  }

  function validate() {
    const nextErrors = {};
    const code = form.eventCode.trim();
    const name = form.name.trim();
    const venue = form.venue.trim();
    const price = Number(form.ticketPrice);
    const seats = Number(form.totalSeats);

    if (!code || code.length < 3 || code.length > 30) {
      nextErrors.eventCode = 'Event code must be between 3 and 30 characters';
    }
    if (!name || name.length < 2 || name.length > 150) {
      nextErrors.name = 'Event name must be between 2 and 150 characters';
    }
    if (!venue || venue.length > 150) {
      nextErrors.venue = 'Venue is required (max 150 characters)';
    }
    if (!EVENT_CATEGORIES.includes(form.category)) {
      nextErrors.category = 'Please select a valid category';
    }
    if (!form.dateTime || Number.isNaN(new Date(form.dateTime).getTime())) {
      nextErrors.dateTime = 'Valid event date and time are required';
    }
    if (!Number.isFinite(price) || price <= 0) {
      nextErrors.ticketPrice = 'Ticket price must be greater than 0';
    }
    if (!Number.isInteger(seats) || seats < 1) {
      nextErrors.totalSeats = 'Total seats must be a positive whole number';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      eventCode: form.eventCode.trim().toUpperCase(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      totalSeats: Number(form.totalSeats),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="event-code">Event Code</Label>
          <Input
            id="event-code"
            placeholder="CONF-2026"
            value={form.eventCode}
            onChange={(e) => updateField('eventCode', e.target.value)}
            aria-invalid={Boolean(errors.eventCode)}
          />
          {errors.eventCode && (
            <p role="alert" className="text-xs text-destructive">
              {errors.eventCode}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="event-category">Category</Label>
          <Select
            value={form.category}
            onValueChange={(value) => updateField('category', value)}
          >
            <SelectTrigger id="event-category">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {EVENT_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.category && (
            <p role="alert" className="text-xs text-destructive">
              {errors.category}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="event-name">Event Name</Label>
        <Input
          id="event-name"
          placeholder="Summer Music Festival"
          value={form.name}
          onChange={(e) => updateField('name', e.target.value)}
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && (
          <p role="alert" className="text-xs text-destructive">
            {errors.name}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="event-venue">Venue</Label>
        <Input
          id="event-venue"
          placeholder="Madison Square Garden"
          value={form.venue}
          onChange={(e) => updateField('venue', e.target.value)}
          aria-invalid={Boolean(errors.venue)}
        />
        {errors.venue && (
          <p role="alert" className="text-xs text-destructive">
            {errors.venue}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="event-datetime">Date &amp; Time</Label>
          <Input
            id="event-datetime"
            type="datetime-local"
            value={form.dateTime}
            onChange={(e) => updateField('dateTime', e.target.value)}
            aria-invalid={Boolean(errors.dateTime)}
          />
          {errors.dateTime && (
            <p role="alert" className="text-xs text-destructive">
              {errors.dateTime}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="event-price">Ticket Price ($)</Label>
          <Input
            id="event-price"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="49.99"
            value={form.ticketPrice}
            onChange={(e) => updateField('ticketPrice', e.target.value)}
            aria-invalid={Boolean(errors.ticketPrice)}
          />
          {errors.ticketPrice && (
            <p role="alert" className="text-xs text-destructive">
              {errors.ticketPrice}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="event-seats">Total Seats</Label>
          <Input
            id="event-seats"
            type="number"
            min="1"
            step="1"
            placeholder="200"
            value={form.totalSeats}
            onChange={(e) => updateField('totalSeats', e.target.value)}
            aria-invalid={Boolean(errors.totalSeats)}
          />
          {errors.totalSeats && (
            <p role="alert" className="text-xs text-destructive">
              {errors.totalSeats}
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </form>
  );
}
