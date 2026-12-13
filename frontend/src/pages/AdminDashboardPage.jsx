import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AdminDashboardPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Event & Seat Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Admin event CRUD and seat management will be implemented in Stage 5.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
