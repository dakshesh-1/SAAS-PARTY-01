import mongoose, { Document, Schema } from 'mongoose';

export interface IChatMessage extends Document {
  roomId: string; // Event ID
  senderId: mongoose.Types.ObjectId;
  text: string;
  messageType: 'TEXT' | 'IMAGE' | 'FILE';
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  isEdited: boolean;
  editedAt?: Date;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>({
  roomId: {
    type: String,
    required: [true, 'Room ID is required'],
    index: true
  },
  senderId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender ID is required']
  },
  text: {
    type: String,
    required: [true, 'Message text is required'],
    trim: true,
    maxlength: [1000, 'Message cannot be more than 1000 characters']
  },
  messageType: {
    type: String,
    enum: ['TEXT', 'IMAGE', 'FILE'],
    default: 'TEXT'
  },
  fileUrl: {
    type: String
  },
  fileName: {
    type: String,
    trim: true
  },
  fileSize: {
    type: Number,
    min: [0, 'File size cannot be negative']
  },
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: {
    type: Date
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes for better query performance
chatMessageSchema.index({ roomId: 1, createdAt: -1 });
chatMessageSchema.index({ senderId: 1 });
chatMessageSchema.index({ isDeleted: 1 });

// Compound indexes for common queries
chatMessageSchema.index({ roomId: 1, isDeleted: 1 });
chatMessageSchema.index({ roomId: 1, createdAt: 1 });

// Virtual for formatted text (if deleted, show "Message deleted")
chatMessageSchema.virtual('displayText').get(function() {
  if (this.isDeleted) {
    return 'Message deleted';
  }
  return this.text;
});

// Virtual for is file message
chatMessageSchema.virtual('isFileMessage').get(function() {
  return this.messageType === 'FILE' || this.messageType === 'IMAGE';
});

// Ensure virtuals are included in JSON output
chatMessageSchema.set('toJSON', { virtuals: true });
chatMessageSchema.set('toObject', { virtuals: true });

// Pre-save middleware to handle file messages
chatMessageSchema.pre('save', function(next) {
  if (this.messageType === 'FILE' || this.messageType === 'IMAGE') {
    if (!this.fileUrl || !this.fileName) {
      return next(new Error('File URL and name are required for file messages'));
    }
  }
  
  // Set edited timestamp if message is being edited
  if (this.isModified('text') && !this.isNew) {
    this.isEdited = true;
    this.editedAt = new Date();
  }
  
  next();
});

// Static method to find messages for a room
chatMessageSchema.statics.findByRoom = function(roomId: string, limit = 50, skip = 0) {
  return this.find({
    roomId,
    isDeleted: false
  })
    .populate('senderId', 'name email avatar')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip(skip)
    .lean();
};

// Static method to find recent messages for a room
chatMessageSchema.statics.findRecentByRoom = function(roomId: string, limit = 20) {
  return this.find({
    roomId,
    isDeleted: false
  })
    .populate('senderId', 'name email avatar')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
};

// Static method to mark message as deleted
chatMessageSchema.statics.markAsDeleted = function(messageId: string, userId: string) {
  return this.findOneAndUpdate(
    {
      _id: messageId,
      senderId: userId,
      isDeleted: false
    },
    {
      isDeleted: true,
      deletedAt: new Date(),
      text: 'Message deleted'
    },
    { new: true }
  );
};

export const ChatMessage = mongoose.model<IChatMessage>('ChatMessage', chatMessageSchema);
