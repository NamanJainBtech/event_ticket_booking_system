const Event = require('../../../src/models/Event');

async function getValidationError(doc) {
  try {
    await doc.validate();
    return null;
  } catch (error) {
    return error;
  }
}

describe('Event Model Schema Validation', () => {
  const validEventData = {
    eventCode: 'CONCERT-2026',
    name: 'Summer Rock Festival',
    venue: 'Madison Square Garden',
    category: 'concert',
    dateTime: new Date('2026-08-15T19:00:00.000Z'),
    ticketPrice: 75.5,
    totalSeats: 500,
    availableSeats: 500,
  };

  describe('Valid data and normalization', () => {
    it('validates a valid event', async () => {
      const event = new Event(validEventData);
      const error = await getValidationError(event);

      expect(error).toBeNull();
    });

    it('accepts all five approved categories', async () => {
      const categories = ['concert', 'conference', 'sports', 'theatre', 'other'];

      for (const category of categories) {
        const event = new Event({ ...validEventData, category });
        const error = await getValidationError(event);

        expect(error).toBeNull();
      }
    });

    it('trims and uppercases eventCode, trims name and venue, and trims/lowercases category', async () => {
      const event = new Event({
        ...validEventData,
        eventCode: '  evt-99  ',
        name: '  Tech Summit  ',
        venue: '  Convention Center  ',
        category: '  CONFERENCE  ',
      });
      const error = await getValidationError(event);

      expect(error).toBeNull();
      expect(event.eventCode).toBe('EVT-99');
      expect(event.name).toBe('Tech Summit');
      expect(event.venue).toBe('Convention Center');
      expect(event.category).toBe('conference');
    });
  });

  describe('Required fields', () => {
    const requiredFields = [
      'eventCode',
      'name',
      'venue',
      'category',
      'dateTime',
      'ticketPrice',
      'totalSeats',
      'availableSeats',
    ];

    it.each(requiredFields)('requires %s', async (field) => {
      const data = { ...validEventData };
      delete data[field];

      const event = new Event(data);
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors[field]).toBeDefined();
    });
  });

  describe('Field boundaries and invalid values', () => {
    it('rejects eventCode shorter than 3 characters', async () => {
      const event = new Event({ ...validEventData, eventCode: 'AB' });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.eventCode).toBeDefined();
    });

    it('rejects eventCode longer than 30 characters', async () => {
      const event = new Event({ ...validEventData, eventCode: 'A'.repeat(31) });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.eventCode).toBeDefined();
    });

    it('accepts eventCode at 3 and 30 character boundaries', async () => {
      const minEvent = new Event({ ...validEventData, eventCode: 'ABC' });
      const maxEvent = new Event({ ...validEventData, eventCode: 'A'.repeat(30) });

      expect(await getValidationError(minEvent)).toBeNull();
      expect(await getValidationError(maxEvent)).toBeNull();
    });

    it('rejects name shorter than 2 characters', async () => {
      const event = new Event({ ...validEventData, name: 'A' });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.name).toBeDefined();
    });

    it('rejects name longer than 150 characters', async () => {
      const event = new Event({ ...validEventData, name: 'A'.repeat(151) });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.name).toBeDefined();
    });

    it('accepts name at 2 and 150 character boundaries', async () => {
      const minEvent = new Event({ ...validEventData, name: 'AB' });
      const maxEvent = new Event({ ...validEventData, name: 'A'.repeat(150) });

      expect(await getValidationError(minEvent)).toBeNull();
      expect(await getValidationError(maxEvent)).toBeNull();
    });

    it('rejects venue longer than 150 characters', async () => {
      const event = new Event({ ...validEventData, venue: 'V'.repeat(151) });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.venue).toBeDefined();
    });

    it('rejects invalid category values', async () => {
      const event = new Event({ ...validEventData, category: 'workshop' });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.category).toBeDefined();
    });

    it('allows past dateTime values at the schema level', async () => {
      const event = new Event({
        ...validEventData,
        dateTime: new Date('2020-01-01T10:00:00.000Z'),
      });
      const error = await getValidationError(event);

      expect(error).toBeNull();
    });

    it('rejects invalid dateTime values', async () => {
      const event = new Event({ ...validEventData, dateTime: 'not-a-valid-date' });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.dateTime).toBeDefined();
    });

    it('rejects non-positive or non-finite ticketPrice values', async () => {
      const invalidPrices = [0, -10, Infinity, -Infinity, NaN];

      for (const ticketPrice of invalidPrices) {
        const event = new Event({ ...validEventData, ticketPrice });
        const error = await getValidationError(event);

        expect(error).not.toBeNull();
        expect(error.errors.ticketPrice).toBeDefined();
      }
    });

    it('rejects totalSeats that are zero, negative, or non-integer', async () => {
      const invalidTotals = [0, -5, 10.5];

      for (const totalSeats of invalidTotals) {
        const event = new Event({
          ...validEventData,
          totalSeats,
          availableSeats: 0,
        });
        const error = await getValidationError(event);

        expect(error).not.toBeNull();
        expect(error.errors.totalSeats).toBeDefined();
      }
    });

    it('rejects availableSeats that are negative or non-integer', async () => {
      const invalidAvailable = [-1, 2.5];

      for (const availableSeats of invalidAvailable) {
        const event = new Event({ ...validEventData, availableSeats });
        const error = await getValidationError(event);

        expect(error).not.toBeNull();
        expect(error.errors.availableSeats).toBeDefined();
      }
    });

    it('allows availableSeats of 0 (sold out) and equal to totalSeats', async () => {
      const soldOutEvent = new Event({
        ...validEventData,
        totalSeats: 100,
        availableSeats: 0,
      });
      const fullEvent = new Event({
        ...validEventData,
        totalSeats: 100,
        availableSeats: 100,
      });

      expect(await getValidationError(soldOutEvent)).toBeNull();
      expect(await getValidationError(fullEvent)).toBeNull();
    });

    it('rejects availableSeats exceeding totalSeats', async () => {
      const event = new Event({
        ...validEventData,
        totalSeats: 100,
        availableSeats: 101,
      });
      const error = await getValidationError(event);

      expect(error).not.toBeNull();
      expect(error.errors.availableSeats).toBeDefined();
    });
  });

  describe('Schema options', () => {
    it('configures eventCode with unique: true', () => {
      const eventCodePath = Event.schema.path('eventCode');

      expect(eventCodePath.options.unique).toBe(true);
    });

    it('enables Mongoose timestamps', () => {
      expect(Event.schema.options.timestamps).toBe(true);
    });
  });
});
