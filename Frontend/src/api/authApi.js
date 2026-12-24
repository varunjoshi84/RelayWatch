import apiClient from './client';

export const loginUser = (payload) => apiClient.post('/auth/login', payload).then((r) => r.data);

export const registerUser = (payload) =>
  apiClient.post('/auth/register', payload).then((r) => r.data);

export const logoutUser = (refreshToken) =>
  apiClient.post('/auth/logout', { refreshToken }).then((r) => r.data);

export const logoutAllSessions = () =>
  apiClient.post('/auth/logout-all').then((r) => r.data);

export const fetchCurrentUser = () => apiClient.get('/auth/me').then((r) => r.data.user);

export const fetchSessions = () => apiClient.get('/auth/sessions').then((r) => r.data);

export const revokeSession = (sessionId) =>
  apiClient.delete(`/auth/sessions/${sessionId}`).then((r) => r.data);

export const fetchApiKeys = () => apiClient.get('/api-keys').then((r) => r.data.apiKeys);

export const createApiKey = (payload) =>
  apiClient.post('/api-keys', payload).then((r) => r.data.apiKey);

export const rotateApiKey = (id) =>
  apiClient.post(`/api-keys/${id}/rotate`).then((r) => r.data);

export const revokeApiKey = (id) =>
  apiClient.post(`/api-keys/${id}/revoke`).then((r) => r.data);
