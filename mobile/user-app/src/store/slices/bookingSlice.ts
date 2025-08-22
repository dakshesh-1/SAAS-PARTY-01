import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';

interface Ticket {
  pricingId: string;
  pricingName: string;
  price: number;
  quantity: number;
  subtotal: number;
}

interface Booking {
  _id: string;
  userId: string;
  eventId: {
    _id: string;
    title: string;
    venue: {
      city: string;
      location: string;
      address: string;
    };
    startAt: string;
    images: string[];
    hostId: {
      _id: string;
      name: string;
      email: string;
    };
  };
  tickets: Ticket[];
  totalAmount: number;
  paymentStatus: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  qrCodeUrl?: string;
  bookingCode: string;
  status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface BookingState {
  bookings: Booking[];
  currentBooking: Booking | null;
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

const initialState: BookingState = {
  bookings: [],
  currentBooking: null,
  isLoading: false,
  error: null,
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  },
};

// Async thunks
export const createBooking = createAsyncThunk(
  'bookings/createBooking',
  async (bookingData: {
    eventId: string;
    tickets: Array<{
      pricingId: string;
      quantity: number;
    }>;
    notes?: string;
  }, { rejectWithValue, getState }) => {
    try {
      const { auth } = getState() as { auth: any };
      if (!auth.token) {
        throw new Error('No token available');
      }
      
      const response = await api.post('/bookings', bookingData, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      return response.data.data.booking;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to create booking');
    }
  }
);

export const fetchBookings = createAsyncThunk(
  'bookings/fetchBookings',
  async (params: {
    page?: number;
    limit?: number;
    status?: string;
    paymentStatus?: string;
  } = {}, { rejectWithValue, getState }) => {
    try {
      const { auth } = getState() as { auth: any };
      if (!auth.token) {
        throw new Error('No token available');
      }
      
      const response = await api.get('/bookings', {
        params,
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      return response.data.data;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch bookings');
    }
  }
);

export const fetchBookingById = createAsyncThunk(
  'bookings/fetchBookingById',
  async (bookingId: string, { rejectWithValue, getState }) => {
    try {
      const { auth } = getState() as { auth: any };
      if (!auth.token) {
        throw new Error('No token available');
      }
      
      const response = await api.get(`/bookings/${bookingId}`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      return response.data.data.booking;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch booking');
    }
  }
);

export const cancelBooking = createAsyncThunk(
  'bookings/cancelBooking',
  async (bookingId: string, { rejectWithValue, getState }) => {
    try {
      const { auth } = getState() as { auth: any };
      if (!auth.token) {
        throw new Error('No token available');
      }
      
      const response = await api.put(`/bookings/${bookingId}/cancel`, {}, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      return response.data.data.booking;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to cancel booking');
    }
  }
);

const bookingSlice = createSlice({
  name: 'bookings',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearCurrentBooking: (state) => {
      state.currentBooking = null;
    },
    clearBookings: (state) => {
      state.bookings = [];
      state.pagination = {
        page: 1,
        limit: 10,
        total: 0,
        pages: 0,
      };
    },
  },
  extraReducers: (builder) => {
    builder
      // Create Booking
      .addCase(createBooking.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(createBooking.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentBooking = action.payload;
        state.bookings.unshift(action.payload);
      })
      .addCase(createBooking.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Bookings
      .addCase(fetchBookings.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBookings.fulfilled, (state, action) => {
        state.isLoading = false;
        state.bookings = action.payload.bookings;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchBookings.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Booking by ID
      .addCase(fetchBookingById.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBookingById.fulfilled, (state, action) => {
        state.isLoading = false;
        state.currentBooking = action.payload;
      })
      .addCase(fetchBookingById.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Cancel Booking
      .addCase(cancelBooking.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(cancelBooking.fulfilled, (state, action) => {
        state.isLoading = false;
        const index = state.bookings.findIndex(b => b._id === action.payload._id);
        if (index !== -1) {
          state.bookings[index] = action.payload;
        }
        if (state.currentBooking?._id === action.payload._id) {
          state.currentBooking = action.payload;
        }
      })
      .addCase(cancelBooking.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const { clearError, clearCurrentBooking, clearBookings } = bookingSlice.actions;
export default bookingSlice.reducer;
