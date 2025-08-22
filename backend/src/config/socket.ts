import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { ChatMessage } from '../models/ChatMessage';
import { User } from '../models/User';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userRole?: string;
}

export const setupSocketIO = (io: Server): void => {
  // Authentication middleware
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
      const user = await User.findById(decoded.userId).select('_id role');
      
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.userId = user._id.toString();
      socket.userRole = user.role;
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`🔌 User connected: ${socket.userId}`);

    // Join event room
    socket.on('join-event', (eventId: string) => {
      socket.join(`event-${eventId}`);
      console.log(`👥 User ${socket.userId} joined event ${eventId}`);
    });

    // Leave event room
    socket.on('leave-event', (eventId: string) => {
      socket.leave(`event-${eventId}`);
      console.log(`👋 User ${socket.userId} left event ${eventId}`);
    });

    // Send message
    socket.on('send-message', async (data: { eventId: string; text: string }) => {
      try {
        const { eventId, text } = data;
        
        if (!socket.userId) {
          socket.emit('error', { message: 'User not authenticated' });
          return;
        }

        // Create and save message
        const message = new ChatMessage({
          roomId: eventId,
          senderId: socket.userId,
          text: text.trim()
        });

        await message.save();

        // Populate sender info
        await message.populate('senderId', 'name email');

        // Broadcast to event room
        io.to(`event-${eventId}`).emit('new-message', {
          _id: message._id,
          roomId: message.roomId,
          senderId: message.senderId,
          text: message.text,
          createdAt: message.createdAt
        });

        console.log(`💬 Message sent in event ${eventId} by ${socket.userId}`);
      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Typing indicators
    socket.on('typing-start', (eventId: string) => {
      socket.to(`event-${eventId}`).emit('user-typing', {
        userId: socket.userId,
        eventId
      });
    });

    socket.on('typing-stop', (eventId: string) => {
      socket.to(`event-${eventId}`).emit('user-stop-typing', {
        userId: socket.userId,
        eventId
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`🔌 User disconnected: ${socket.userId}`);
    });
  });

  console.log('🔌 Socket.IO server configured');
};
