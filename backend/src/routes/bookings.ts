import express from 'express';
import { body, query, validationResult } from 'express-validator';
import { Booking } from '../models/Booking';
import { Event } from '../models/Event';
import { authenticate } from '../middleware/auth';
import QRCode from 'qrcode';

const router = express.Router();

// @route   POST /api/bookings
// @desc    Create a new booking
// @access  Private
router.post('/', authenticate, [
  body('eventId').isMongoId().withMessage('Valid event ID is required'),
  body('tickets').isArray({ min: 1 }).withMessage('At least one ticket is required'),
  body('tickets.*.pricingId').notEmpty().withMessage('Pricing ID is required'),
  body('tickets.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('notes').optional().trim().isLength({ max: 500 })
], async (req: any, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { eventId, tickets, notes } = req.body;

    // Check if event exists and is approved
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (event.status !== 'APPROVED') {
      return res.status(400).json({
        success: false,
        message: 'Event is not available for booking'
      });
    }

    // Validate tickets and calculate total
    let totalAmount = 0;
    const validatedTickets = [];

    for (const ticket of tickets) {
      const pricing = event.pricing.find(p => p._id.toString() === ticket.pricingId);
      
      if (!pricing) {
        return res.status(400).json({
          success: false,
          message: `Invalid pricing option: ${ticket.pricingId}`
        });
      }

      if (pricing.availableTickets < pricing.soldTickets + ticket.quantity) {
        return res.status(400).json({
          success: false,
          message: `Not enough tickets available for ${pricing.name}`
        });
      }

      const subtotal = pricing.price * ticket.quantity;
      totalAmount += subtotal;

      validatedTickets.push({
        pricingId: ticket.pricingId,
        pricingName: pricing.name,
        price: pricing.price,
        quantity: ticket.quantity,
        subtotal
      });
    }

    // Create booking
    const booking = new Booking({
      userId: req.user._id,
      eventId,
      tickets: validatedTickets,
      totalAmount,
      notes
    });

    await booking.save();

    // Update event ticket counts
    for (const ticket of tickets) {
      const pricingIndex = event.pricing.findIndex(p => p._id.toString() === ticket.pricingId);
      if (pricingIndex !== -1) {
        event.pricing[pricingIndex].soldTickets += ticket.quantity;
      }
    }
    event.currentAttendees += tickets.reduce((sum: number, t: any) => sum + t.quantity, 0);
    await event.save();

    // Generate QR code for the booking
    const qrData = JSON.stringify({
      bookingId: booking._id,
      bookingCode: booking.bookingCode,
      eventId: event._id,
      userId: req.user._id
    });

    const qrCodeUrl = await QRCode.toDataURL(qrData);
    booking.qrCodeUrl = qrCodeUrl;
    await booking.save();

    // Populate event details
    await booking.populate('eventId', 'title venue startAt images');

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: { booking }
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/bookings
// @desc    Get user's bookings
// @access  Private
router.get('/', authenticate, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('status').optional().isIn(['ACTIVE', 'CANCELLED', 'EXPIRED']),
  query('paymentStatus').optional().isIn(['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'])
], async (req: any, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { page = 1, limit = 10, status, paymentStatus } = req.query;

    // Build filter
    const filter: any = { userId: req.user._id };
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    // Calculate pagination
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    // Execute query
    const bookings = await Booking.find(filter)
      .populate('eventId', 'title venue startAt images hostId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit as string))
      .lean();

    // Get total count
    const total = await Booking.countDocuments(filter);

    res.json({
      success: true,
      data: {
        bookings,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total,
          pages: Math.ceil(total / parseInt(limit as string))
        }
      }
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/bookings/:id
// @desc    Get booking by ID
// @access  Private
router.get('/:id', authenticate, async (req: any, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('eventId', 'title venue startAt images hostId')
      .populate('userId', 'name email');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Check if user can view this booking
    if (booking.userId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this booking'
      });
    }

    res.json({
      success: true,
      data: { booking }
    });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   PUT /api/bookings/:id/cancel
// @desc    Cancel a booking
// @access  Private
router.put('/:id/cancel', authenticate, async (req: any, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Check if user can cancel this booking
    if (booking.userId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this booking'
      });
    }

    if (booking.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Booking cannot be cancelled'
      });
    }

    // Update booking status
    booking.status = 'CANCELLED';
    await booking.save();

    // Update event ticket counts
    const event = await Event.findById(booking.eventId);
    if (event) {
      for (const ticket of booking.tickets) {
        const pricingIndex = event.pricing.findIndex(p => p._id.toString() === ticket.pricingId);
        if (pricingIndex !== -1) {
          event.pricing[pricingIndex].soldTickets -= ticket.quantity;
        }
      }
      event.currentAttendees -= booking.tickets.reduce((sum, t) => sum + t.quantity, 0);
      await event.save();
    }

    res.json({
      success: true,
      message: 'Booking cancelled successfully',
      data: { booking }
    });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/bookings/event/:eventId
// @desc    Get bookings for an event (host only)
// @access  Private
router.get('/event/:eventId', authenticate, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req: any, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { page = 1, limit = 10 } = req.query;
    const { eventId } = req.params;

    // Check if event exists and user is the host
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    if (event.hostId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view bookings for this event'
      });
    }

    // Calculate pagination
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    // Execute query
    const bookings = await Booking.find({ eventId, status: 'ACTIVE' })
      .populate('userId', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit as string))
      .lean();

    // Get total count
    const total = await Booking.countDocuments({ eventId, status: 'ACTIVE' });

    res.json({
      success: true,
      data: {
        bookings,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total,
          pages: Math.ceil(total / parseInt(limit as string))
        }
      }
    });
  } catch (error) {
    console.error('Get event bookings error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/bookings/:id/verify
// @desc    Verify booking QR code (host only)
// @access  Private
router.post('/:id/verify', authenticate, [
  body('bookingCode').notEmpty().withMessage('Booking code is required')
], async (req: any, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { bookingCode } = req.body;
    const booking = await Booking.findById(req.params.id)
      .populate('eventId', 'title hostId')
      .populate('userId', 'name email');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Check if user is the event host
    if (booking.eventId.hostId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to verify this booking'
      });
    }

    // Verify booking code
    if (booking.bookingCode !== bookingCode) {
      return res.status(400).json({
        success: false,
        message: 'Invalid booking code'
      });
    }

    if (booking.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Booking is not active'
      });
    }

    res.json({
      success: true,
      message: 'Booking verified successfully',
      data: { booking }
    });
  } catch (error) {
    console.error('Verify booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
