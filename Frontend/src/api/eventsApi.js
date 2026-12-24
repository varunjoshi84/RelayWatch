import apiClient from './client';

export const fetchEvents = (params = {}) =>
  apiClient.get('/events', { params }).then((r) => r.data);

export const fetchEventDetail = (eventId) =>
  apiClient.get(`/events/${eventId}`).then((r) => r.data);

export const replayEvent = (eventId) =>
  apiClient.post(`/events/${eventId}/replay`).then((r) => r.data);

export const fetchDlq = () => apiClient.get('/dlq').then((r) => r.data);

export const replayDlqEvent = (eventId) =>
  apiClient.post(`/dlq/${eventId}/replay`).then((r) => r.data);

export const replayAllDlq = () =>
  apiClient.post('/dlq/replay-all').then((r) => r.data);
