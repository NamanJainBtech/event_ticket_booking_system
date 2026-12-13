import { Calendar as CalendarIcon, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CATEGORY_LABELS, EVENT_CATEGORIES } from '@/utils/formatters';

function formatShortDate(isoValue) {
  if (!isoValue) return null;
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export default function EventFilters({ filters, onChange, onClear, validationError }) {
  function updateField(field, value) {
    onChange({ ...filters, [field]: value });
  }

  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs sm:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="filter-name">Event Name</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              id="filter-name"
              placeholder="Search by name..."
              className="pl-9"
              value={filters.name}
              onChange={(e) => updateField('name', e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-venue">Venue</Label>
          <Input
            id="filter-venue"
            placeholder="Search by venue..."
            value={filters.venue}
            onChange={(e) => updateField('venue', e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-category">Category</Label>
          <Select
            value={filters.category}
            onValueChange={(value) => updateField('category', value)}
          >
            <SelectTrigger id="filter-category">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {EVENT_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="filter-min-price">Min Price ($)</Label>
            <Input
              id="filter-min-price"
              type="number"
              min="0"
              step="1"
              placeholder="0"
              value={filters.minPrice}
              onChange={(e) => updateField('minPrice', e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="filter-max-price">Max Price ($)</Label>
            <Input
              id="filter-max-price"
              type="number"
              min="0"
              step="1"
              placeholder="Any"
              value={filters.maxPrice}
              onChange={(e) => updateField('maxPrice', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Start Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-44 justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                  {formatShortDate(filters.startDate) || 'Pick start date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={filters.startDate ? new Date(filters.startDate) : undefined}
                  onSelect={(date) =>
                    updateField('startDate', date ? date.toISOString() : '')
                  }
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1.5">
            <Label>End Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-44 justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                  {formatShortDate(filters.endDate) || 'Pick end date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={filters.endDate ? new Date(filters.endDate) : undefined}
                  onSelect={(date) => {
                    if (!date) {
                      updateField('endDate', '');
                      return;
                    }
                    const endOfDay = new Date(date);
                    endOfDay.setHours(23, 59, 59, 999);
                    updateField('endDate', endOfDay.toISOString());
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <Button type="button" variant="ghost" onClick={onClear} className="self-start sm:self-end">
          <RotateCcw className="mr-2 h-4 w-4" />
          Clear filters
        </Button>
      </div>

      {validationError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {validationError}
        </p>
      )}
    </div>
  );
}
