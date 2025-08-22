import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

// Create axios instance
export const api = axios.create({
  baseURL: 'http://localhost:5000/api', // Change this to your backend URL
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await SecureStore.getItemAsync('authToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error getting auth token:', error);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Handle 401 errors (unauthorized)
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Try to refresh token
        const refreshToken = await SecureStore.getItemAsync('refreshToken');
        if (refreshToken) {
          const response = await axios.post('http://localhost:5000/api/auth/refresh', {
            refreshToken,
          });

          const { token, refreshToken: newRefreshToken } = response.data.data;

          // Store new tokens
          await SecureStore.setItemAsync('authToken', token);
          await SecureStore.setItemAsync('refreshToken', newRefreshToken);

          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, clear tokens and redirect to login
        await SecureStore.deleteItemAsync('authToken');
        await SecureStore.deleteItemAsync('refreshToken');
        
        // You can dispatch a logout action here if you have access to the store
        console.log('Token refresh failed, user needs to login again');
      }
    }

    return Promise.reject(error);
  }
);

// API helper functions
export const apiService = {
  // Auth
  login: (credentials: { email: string; password: string }) =>
    api.post('/auth/login', credentials),

  register: (userData: { name: string; email: string; password: string; role?: string }) =>
    api.post('/auth/register', userData),

  getProfile: () => api.get('/auth/me'),

  updateProfile: (profileData: { name?: string; phone?: string; avatar?: string }) =>
    api.put('/auth/profile', profileData),

  logout: () => api.post('/auth/logout'),

  // Events
  getEvents: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    city?: string;
    featured?: boolean;
    startDate?: string;
    endDate?: string;
  }) => api.get('/events', { params }),

  getEventById: (eventId: string) => api.get(`/events/${eventId}`),

  // Bookings
  createBooking: (bookingData: {
    eventId: string;
    tickets: Array<{
      pricingId: string;
      quantity: number;
    }>;
    notes?: string;
  }) => api.post('/bookings', bookingData),

  getBookings: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    paymentStatus?: string;
  }) => api.get('/bookings', { params }),

  getBookingById: (bookingId: string) => api.get(`/bookings/${bookingId}`),

  cancelBooking: (bookingId: string) => api.put(`/bookings/${bookingId}/cancel`),

  // Chat
  getChatMessages: (params: {
    roomId: string;
    limit?: number;
    skip?: number;
  }) => api.get('/chat/messages', { params }),

  // Uploads
  uploadFile: (file: any) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/uploads/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  getSignedUrl: (fileData: {
    fileName: string;
    fileType: string;
    fileSize: number;
  }) => api.post('/uploads/signed-url', fileData),
};

// Token management
export const tokenService = {
  setTokens: async (token: string, refreshToken: string) => {
    await SecureStore.setItemAsync('authToken', token);
    await SecureStore.setItemAsync('refreshToken', refreshToken);
  },

  getToken: async () => {
    return await SecureStore.getItemAsync('authToken');
  },

  getRefreshToken: async () => {
    return await SecureStore.getItemAsync('refreshToken');
  },

  clearTokens: async () => {
    await SecureStore.deleteItemAsync('authToken');
    await SecureStore.deleteItemAsync('refreshToken');
  },
};
