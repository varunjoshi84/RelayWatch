import apiClient from './client';

export const fetchOverview = () => apiClient.get('/analytics/overview').then((r) => r.data);

export const fetchAnalyticsSummary = () => apiClient.get('/analytics/summary').then((r) => r.data);

export const fetchWorkersAndQueue = () => apiClient.get('/workers').then((r) => r.data);
