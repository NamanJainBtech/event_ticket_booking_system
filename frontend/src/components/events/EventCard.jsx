import {
  Calendar,
  Drama,
  MapPin,
  Music,
  Presentation,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { CATEGORY_LABELS, formatCurrency, formatEventDate } from '@/utils/formatters';

const CATEGORY_META = {
  concert: {
    icon: Music,
    bg: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  },
  conference: {
    icon: Presentation,
    bg: 'bg-sky-50 text-sky-700 border-sky-100',
  },
  sports: {
    icon: Trophy,
    bg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  },
  theatre: {
    icon: Drama,
    bg: 'bg-amber-50 text-amber-700 border-amber-100',
  },
  other: {
    icon: Sparkles,
    bg: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export default function EventCard({ event, onBook }) {
  const isSoldOut = event.availableSeats <= 0;
  const hasStarted = new Date(event.dateTime) <= new Date();
  const isBookDisabled = isSoldOut || hasStarted;

  const meta = CATEGORY_META[event.category] || CATEGORY_META.other;
  const CategoryIcon = meta.icon;

  return (
    <Card className="flex flex-col justify-between overflow-hidden transition-shadow hover:shadow-md">
      <div>
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${meta.bg}`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
            <CategoryIcon className="h-4 w-4" />
            {CATEGORY_LABELS[event.category] || event.category}
          </span>
          <Badge variant="outline" className="bg-background/80 font-mono text-xs">
            {event.eventCode}
          </Badge>
        </div>

        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="line-clamp-2 text-lg leading-snug">
              {event.name}
            </CardTitle>
            <span className="shrink-0 text-lg font-bold text-primary">
              {formatCurrency(event.ticketPrice)}
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-2.5 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-primary/70" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-primary/70" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-primary/70" />
              <span>
                {event.availableSeats} of {event.totalSeats} seats left
              </span>
            </span>
            {isSoldOut && <Badge variant="destructive">Sold out</Badge>}
            {!isSoldOut && hasStarted && <Badge variant="secondary">Started</Badge>}
          </div>
        </CardContent>
      </div>

      <CardFooter className="border-t bg-muted/20 pt-4">
        <Button
          className="w-full"
          disabled={isBookDisabled}
          onClick={() => onBook?.(event)}
        >
          <Ticket className="mr-2 h-4 w-4" />
          {isSoldOut
            ? 'Sold Out'
            : hasStarted
              ? 'Event Started'
              : 'Book Tickets'}
        </Button>
      </CardFooter>
    </Card>
  );
}
