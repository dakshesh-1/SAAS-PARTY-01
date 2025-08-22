import mongoose, { Document, Schema } from 'mongoose';

export interface ITicket {
  pricingId: string;
  pricingName: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface IBooking extends Document {
  userId: mongoose.Types.ObjectId;
  eventId: mongoose.Types.ObjectId;
  tickets: ITicket[];
  totalAmount: number;
  paymentStatus: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  qrCodeUrl?: string;
  bookingCode: string;
  status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ticketSchema = new Schema<ITicket>({
  pricingId: {
    type: String,
    required: [true, 'Pricing ID is required']
  },
  pricingName: {
    type: String,
    required: [true, 'Pricing name is required']
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1']
  },
  subtotal: {
    type: Number,
    required: [true, 'Subtotal is required'],
    min: [0, 'Subtotal cannot be negative']
  }
});

const bookingSchema = new Schema<IBooking>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  eventId: {
    type: Schema.Types.ObjectId,
    ref: 'Event',
    required: [true, 'Event ID is required']
  },
  tickets: {
    type: [ticketSchema],
    required: [true, 'Tickets are required'],
    validate: {
      validator: function(tickets: ITicket[]) {
        return tickets.length > 0;
      },
      message: 'At least one ticket is required'
    }
  },
  totalAmount: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: [0, 'Total amount cannot be negative']
  },
  paymentStatus: {
    type: String,
    enum: ['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'],
    default: 'PENDING'
  },
  razorpayOrderId: {
    type: String,
    unique: true,
    sparse: true
  },
  razorpayPaymentId: {
    type: String,
    unique: true,
    sparse: true
  },
  qrCodeUrl: {
    type: String
  },
  bookingCode: {
    type: String,
    required: [true, 'Booking code is required'],
    unique: true,
    uppercase: true
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'CANCELLED', 'EXPIRED'],
    default: 'ACTIVE'
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot be more than 500 characters']
  }
}, {
  timestamps: true
});

// Indexes for better query performance
bookingSchema.index({ userId: 1 });
bookingSchema.index({ eventId: 1 });
bookingSchema.index({ paymentStatus: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ bookingCode: 1 });
bookingSchema.index({ createdAt: -1 });

// Compound indexes for common queries
bookingSchema.index({ userId: 1, status: 1 });
bookingSchema.index({ eventId: 1, status: 1 });
bookingSchema.index({ paymentStatus: 1, status: 1 });

// Virtual for total tickets count
bookingSchema.virtual('totalTickets').get(function() {
  return this.tickets.reduce((total, ticket) => total + ticket.quantity, 0);
});

// Virtual for is paid
bookingSchema.virtual('isPaid').get(function() {
  return this.paymentStatus === 'COMPLETED';
});

// Virtual for is active
bookingSchema.virtual('isActive').get(function() {
  return this.status === 'ACTIVE' && this.paymentStatus === 'COMPLETED';
});

// Ensure virtuals are included in JSON output
bookingSchema.set('toJSON', { virtuals: true });
bookingSchema.set('toObject', { virtuals: true });

// Pre-save middleware to generate booking code
bookingSchema.pre('save', function(next) {
  if (this.isNew && !this.bookingCode) {
    // Generate a unique booking code: BK + timestamp + random string
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    this.bookingCode = `BK${timestamp}${random}`.toUpperCase();
  }
  
  // Calculate total amount if not set
  if (!this.totalAmount && this.tickets.length > 0) {
    this.totalAmount = this.tickets.reduce((total, ticket) => total + ticket.subtotal, 0);
  }
  
  next();
});

// Static method to find active bookings for an event
bookingSchema.statics.findActiveByEvent = function(eventId: string) {
  return this.find({
    eventId,
    status: 'ACTIVE',
    paymentStatus: 'COMPLETED'
  }).populate('userId', 'name email');
};

// Static method to find user's bookings
bookingSchema.statics.findByUser = function(userId: string) {
  return this.find({ userId })
    .populate('eventId', 'title venue startAt images')
    .sort({ createdAt: -1 });
};

export const Booking = mongoose.model<IBooking>('Booking', bookingSchema);
