import mongoose, { Document, Schema } from 'mongoose';

export interface IPricing {
  name: string;
  price: number;
  description?: string;
  availableTickets: number;
  soldTickets: number;
}

export interface IVenue {
  city: string;
  location: string;
  address: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface IEvent extends Document {
  title: string;
  description: string;
  hostId: mongoose.Types.ObjectId;
  venue: IVenue;
  startAt: Date;
  endAt: Date;
  pricing: IPricing[];
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  category: string;
  tags: string[];
  images: string[];
  maxAttendees?: number;
  currentAttendees: number;
  isFeatured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const pricingSchema = new Schema<IPricing>({
  name: {
    type: String,
    required: [true, 'Pricing name is required'],
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  description: {
    type: String,
    trim: true
  },
  availableTickets: {
    type: Number,
    required: [true, 'Available tickets is required'],
    min: [0, 'Available tickets cannot be negative']
  },
  soldTickets: {
    type: Number,
    default: 0,
    min: [0, 'Sold tickets cannot be negative']
  }
});

const venueSchema = new Schema<IVenue>({
  city: {
    type: String,
    required: [true, 'City is required'],
    trim: true
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },
  address: {
    type: String,
    required: [true, 'Address is required'],
    trim: true
  },
  coordinates: {
    latitude: {
      type: Number,
      min: -90,
      max: 90
    },
    longitude: {
      type: Number,
      min: -180,
      max: 180
    }
  }
});

const eventSchema = new Schema<IEvent>({
  title: {
    type: String,
    required: [true, 'Event title is required'],
    trim: true,
    maxlength: [100, 'Title cannot be more than 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Event description is required'],
    trim: true,
    maxlength: [2000, 'Description cannot be more than 2000 characters']
  },
  hostId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Host ID is required']
  },
  venue: {
    type: venueSchema,
    required: [true, 'Venue information is required']
  },
  startAt: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endAt: {
    type: Date,
    required: [true, 'End date is required']
  },
  pricing: {
    type: [pricingSchema],
    required: [true, 'At least one pricing option is required'],
    validate: {
      validator: function(pricing: IPricing[]) {
        return pricing.length > 0;
      },
      message: 'At least one pricing option is required'
    }
  },
  status: {
    type: String,
    enum: ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
    default: 'DRAFT'
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true
  },
  tags: {
    type: [String],
    default: []
  },
  images: {
    type: [String],
    default: []
  },
  maxAttendees: {
    type: Number,
    min: [1, 'Max attendees must be at least 1']
  },
  currentAttendees: {
    type: Number,
    default: 0,
    min: [0, 'Current attendees cannot be negative']
  },
  isFeatured: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes for better query performance
eventSchema.index({ hostId: 1 });
eventSchema.index({ status: 1 });
eventSchema.index({ startAt: 1 });
eventSchema.index({ 'venue.city': 1 });
eventSchema.index({ category: 1 });
eventSchema.index({ isFeatured: 1 });
eventSchema.index({ createdAt: -1 });

// Compound indexes for common queries
eventSchema.index({ status: 1, startAt: 1 });
eventSchema.index({ 'venue.city': 1, status: 1 });
eventSchema.index({ category: 1, status: 1 });

// Virtual for total available tickets
eventSchema.virtual('totalAvailableTickets').get(function() {
  return this.pricing.reduce((total, price) => total + price.availableTickets, 0);
});

// Virtual for total sold tickets
eventSchema.virtual('totalSoldTickets').get(function() {
  return this.pricing.reduce((total, price) => total + price.soldTickets, 0);
});

// Virtual for is sold out
eventSchema.virtual('isSoldOut').get(function() {
  return this.totalSoldTickets >= this.totalAvailableTickets;
});

// Ensure virtuals are included in JSON output
eventSchema.set('toJSON', { virtuals: true });
eventSchema.set('toObject', { virtuals: true });

// Pre-save middleware to validate dates
eventSchema.pre('save', function(next) {
  if (this.startAt >= this.endAt) {
    return next(new Error('End date must be after start date'));
  }
  
  if (this.startAt <= new Date()) {
    return next(new Error('Start date must be in the future'));
  }
  
  next();
});

export const Event = mongoose.model<IEvent>('Event', eventSchema);
