import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { createEvent } from '@/services/event.service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import EventForm from '@/components/admin/EventForm';

export default function CreateEventPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const navigate = useNavigate();

  async function handleSubmit(payload) {
    setIsSubmitting(true);
    setServerError('');
    try {
      const created = await createEvent(payload);
      toast.success(`Event "${created.name}" created!`);
      navigate('/admin');
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Unable to create event. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link to="/admin">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Admin Dashboard
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create New Event</CardTitle>
        </CardHeader>
        <CardContent>
          <EventForm
            onSubmit={handleSubmit}
            onCancel={() => navigate('/admin')}
            submitLabel="Create Event"
            isSubmitting={isSubmitting}
            serverError={serverError}
          />
        </CardContent>
      </Card>
    </section>
  );
}
