import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5094/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint = error.config?.url?.includes('/Auth/');

    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      if (window.location.pathname !== '/auth') {
        window.location.href = '/auth';
      }
    }

    const data = error.response?.data;
    const validationErrors = data?.errors
      ? Object.values(data.errors).flat().join(' ')
      : null;

    const fallbackMessage =
      error.response?.status === 401 && isAuthEndpoint
        ? 'E-posta veya şifre hatalı.'
        : error.response?.status === 403
          ? 'Bu işlem için yetkiniz bulunmuyor.'
          : 'Sunucu ile iletişim kurulurken bir hata oluştu.';

    const message =
      data?.error ||
      validationErrors ||
      data?.detail ||
      data?.message ||
      data?.title ||
      fallbackMessage;

    return Promise.reject(new Error(message));
  }
);