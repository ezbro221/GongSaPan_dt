import axios from 'axios';
import Cookies from 'js-cookie';
import { toast } from 'sonner';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
});

api.interceptors.request.use((config) => {
  const token = Cookies.get('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isAuthEndpoint = err.config?.url?.includes('/auth/login') || err.config?.url?.includes('/auth/register') || err.config?.url?.includes('/auth/reapply');
    if (err.response?.status === 401 && !isAuthEndpoint) {
      Cookies.remove('token');
      window.location.href = '/login';
    } else if (err.response?.status !== 401 && !isAuthEndpoint) {
      const msg = err.response?.data?.message;
      const display = Array.isArray(msg) ? msg[0] : (msg || '오류가 발생했습니다.');
      toast.error(display);
    }
    return Promise.reject(err);
  },
);

export default api;
