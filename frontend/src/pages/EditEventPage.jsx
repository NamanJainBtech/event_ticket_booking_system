import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { searchEvents, updateEvent } from '@/services/event.service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import EventForm from '@/components/admin/EventForm';

export default function EditEventPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [eventData, setEventData] = useState(location.state?.event || null);
  const [isLoading, setIsLoading] = useState(!location.state?.event);
  const [loadError, setLoadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (eventData) return;

    let active = true;
    async function loadEvent() {
      setIsLoading(true);
      try {
        const events = await searchEvents({});
        const found = Array.isArray(events)
          ? events.find((item) => item._id === id)
          : null;
        if (!found && active) {
          setLoadError('Event not found.');
        } else if (active) {
          setEventData(found);
        }
      } catch (err) {
        if (active) {
          setLoadError(err.response?.data?.message || 'Failed to load event.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadEvent();
    return () => {
      active = false;
    };
  }, [id, eventData]);

  async function handleSubmit(payload) {
    setIsSubmitting(true);
    setServerError('');
    try {
      const updated = await updateEvent(id, payload);
      toast.success(`Event "${updated.name}" updated!`);
      navigate('/admin');
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Unable to update event. Please try again.'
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
          <CardTitle className="text-2xl">Edit Event</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : loadError ? (
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
          ) : (
            <EventForm
              initialValues={eventData}
              onSubmit={handleSubmit}
              onCancel={() => navigate('/admin')}
              submitLabel="Save Changes"
              isSubmitting={isSubmitting}
              serverError={serverError}
            />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
