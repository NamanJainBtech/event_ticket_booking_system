import api from '@/lib/api';

export async function getUpcomingEvents() {
  const response = await api.get('/events');
  return response.data;
}

export async function searchEvents(filters = {}) {
  const params = {};

  if (filters.name?.trim()) params.name = filters.name.trim();
  if (filters.venue?.trim()) params.venue = filters.venue.trim();
  if (filters.category && filters.category !== 'all') params.category = filters.category;
  if (filters.startDate) params.startDate = filters.startDate;
  if (filters.endDate) params.endDate = filters.endDate;
  if (filters.minPrice !== '' && filters.minPrice !== undefined) {
    params.minPrice = filters.minPrice;
  }
  if (filters.maxPrice !== '' && filters.maxPrice !== undefined) {
    params.maxPrice = filters.maxPrice;
  }

  const response = await api.get('/events/search', { params });
  return response.data;
}

export async function createEvent(data) {
  const response = await api.post('/events', data);
  return response.data;
}

export async function updateEvent(eventId, data) {
  const response = await api.put(`/events/${eventId}`, data);
  return response.data;
}

export async function deleteEvent(eventId) {
  const response = await api.delete(`/events/${eventId}`);
  return response.data;
}

export async function addEventSeats(eventId, seats) {
  const response = await api.post(`/events/${eventId}/add-seats`, { seats });
  return response.data;
}
