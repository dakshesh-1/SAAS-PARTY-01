import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { api } from '../../services/api';

interface ChatMessage {
  _id: string;
  roomId: string;
  senderId: {
    _id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  text: string;
  messageType: 'TEXT' | 'IMAGE' | 'FILE';
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  isEdited: boolean;
  editedAt?: string;
  isDeleted: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatState {
  messages: { [roomId: string]: ChatMessage[] };
  isLoading: boolean;
  error: string | null;
  isConnected: boolean;
}

const initialState: ChatState = {
  messages: {},
  isLoading: false,
  error: null,
  isConnected: false,
};

// Async thunks
export const fetchChatMessages = createAsyncThunk(
  'chat/fetchMessages',
  async (params: {
    roomId: string;
    limit?: number;
    skip?: number;
  }, { rejectWithValue, getState }) => {
    try {
      const { auth } = getState() as { auth: any };
      if (!auth.token) {
        throw new Error('No token available');
      }
      
      const response = await api.get(`/chat/messages`, {
        params,
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      return {
        roomId: params.roomId,
        messages: response.data.data.messages,
      };
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch messages');
    }
  }
);

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setConnectionStatus: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    addMessage: (state, action: PayloadAction<{ roomId: string; message: ChatMessage }>) => {
      const { roomId, message } = action.payload;
      if (!state.messages[roomId]) {
        state.messages[roomId] = [];
      }
      state.messages[roomId].push(message);
    },
    updateMessage: (state, action: PayloadAction<{ roomId: string; messageId: string; updates: Partial<ChatMessage> }>) => {
      const { roomId, messageId, updates } = action.payload;
      if (state.messages[roomId]) {
        const index = state.messages[roomId].findIndex(m => m._id === messageId);
        if (index !== -1) {
          state.messages[roomId][index] = { ...state.messages[roomId][index], ...updates };
        }
      }
    },
    deleteMessage: (state, action: PayloadAction<{ roomId: string; messageId: string }>) => {
      const { roomId, messageId } = action.payload;
      if (state.messages[roomId]) {
        state.messages[roomId] = state.messages[roomId].filter(m => m._id !== messageId);
      }
    },
    clearRoomMessages: (state, action: PayloadAction<string>) => {
      const roomId = action.payload;
      delete state.messages[roomId];
    },
    clearAllMessages: (state) => {
      state.messages = {};
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Messages
      .addCase(fetchChatMessages.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchChatMessages.fulfilled, (state, action) => {
        state.isLoading = false;
        const { roomId, messages } = action.payload;
        state.messages[roomId] = messages;
      })
      .addCase(fetchChatMessages.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      });
  },
});

export const {
  clearError,
  setConnectionStatus,
  addMessage,
  updateMessage,
  deleteMessage,
  clearRoomMessages,
  clearAllMessages,
} = chatSlice.actions;

export default chatSlice.reducer;
