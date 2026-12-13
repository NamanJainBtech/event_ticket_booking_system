import { Ticket } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <Ticket className="h-4 w-4 text-primary" />
          <span>EventHub</span>
        </div>
        <p>Event Ticket Booking System &copy; {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}
