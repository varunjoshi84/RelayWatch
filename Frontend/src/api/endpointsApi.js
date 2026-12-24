import apiClient from './client';

export const fetchEndpoints = () => apiClient.get('/endpoints').then((r) => r.data.endpoints);

export const createEndpoint = (payload) =>
  apiClient.post('/endpoints', payload).then((r) => r.data.endpoint);

export const resetEndpointCircuit = (id) =>
  apiClient.post(`/endpoints/${id}/reset-circuit`).then((r) => r.data.endpoint);

export const deleteEndpoint = (id) =>
  apiClient.delete(`/endpoints/${id}`).then((r) => r.data);
