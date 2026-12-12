import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const BACKEND_ORIGIN = API_BASE.startsWith('http')
  ? API_BASE.replace(/\/api\/?$/, '')
  : '';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('vp_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const url = error.config?.url || '';
      const code = error.response?.data?.code || '';
      const isAuthRoute = url.includes('/auth/login') || url.includes('/auth/register');
      const isUpstreamProviderError =
        code.startsWith('AI_') || url.includes('/ai-chat/') || url.includes('/disease/');
      if (!isAuthRoute && !isUpstreamProviderError) {
        localStorage.removeItem('vp_token');
        localStorage.removeItem('vp_user');
        if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export function resolveImageUrl(photoUrl) {
  if (!photoUrl) return '/uploads/defaults/money-plant.jpg';
  if (photoUrl.startsWith('http://') || photoUrl.startsWith('https://') || photoUrl.startsWith('data:')) {
    return photoUrl;
  }
  return `${BACKEND_ORIGIN}${photoUrl}`;
}

export default api;
