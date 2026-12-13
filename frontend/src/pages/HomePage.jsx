import { Calendar, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function HomePage() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge variant="secondary" className="mb-2 gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            Upcoming Events
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight">Discover Live Events</h1>
          <p className="mt-1 text-muted-foreground">
            Browse concerts, conferences, sports, and theatre experiences.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="h-5 w-5 text-primary" />
            Events Discovery
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Event listing, search, and filters will be connected in Stage 3.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
