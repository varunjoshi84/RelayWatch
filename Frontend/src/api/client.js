import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('rw_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry) {
      const refreshToken = localStorage.getItem('rw_refresh_token');
      if (!refreshToken) return Promise.reject(error);

      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
            .then((r) => {
              localStorage.setItem('rw_token', r.data.token);
              localStorage.setItem('rw_refresh_token', r.data.refreshToken);
              return r.data.token;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const newToken = await refreshPromise;
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      } catch {
        localStorage.removeItem('rw_token');
        localStorage.removeItem('rw_refresh_token');
        window.dispatchEvent(new Event('rw:auth-expired'));
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
