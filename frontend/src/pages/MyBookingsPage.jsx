import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function MyBookingsPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Bookings</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Booking history and cancellation will be implemented in Stage 4.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
