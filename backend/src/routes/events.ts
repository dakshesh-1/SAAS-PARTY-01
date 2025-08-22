import express from 'express';
import { body, query, validationResult } from 'express-validator';
import { Event } from '../models/Event';
import { authenticate, authorizeHost, authorize } from '../middleware/auth';

const router = express.Router();

// @route   GET /api/events
// @desc    Get all events with filtering and pagination
// @access  Public
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('search').optional().trim(),
  query('category').optional().trim(),
  query('city').optional().trim(),
  query('status').optional().isIn(['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']),
  query('featured').optional().isBoolean().withMessage('Featured must be a boolean'),
  query('startDate').optional().isISO8601().withMessage('Start date must be a valid date'),
  query('endDate').optional().isISO8601().withMessage('End date must be a valid date')
], async (req, res) => {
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

    const {
      page = 1,
      limit = 10,
      search,
      category,
      city,
      status = 'APPROVED',
      featured,
      startDate,
      endDate
    } = req.query;

    // Build filter object
    const filter: any = {};

    // Only show approved events to public users
    if (!req.headers.authorization) {
      filter.status = 'APPROVED';
    } else {
      if (status) filter.status = status;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    if (category) filter.category = category;
    if (city) filter['venue.city'] = { $regex: city, $options: 'i' };
    if (featured !== undefined) filter.isFeatured = featured;

    // Date filtering
    if (startDate || endDate) {
      filter.startAt = {};
      if (startDate) filter.startAt.$gte = new Date(startDate as string);
      if (endDate) filter.startAt.$lte = new Date(endDate as string);
    }

    // Calculate pagination
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    // Execute query
    const events = await Event.find(filter)
      .populate('hostId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit as string))
      .lean();

    // Get total count
    const total = await Event.countDocuments(filter);

    res.json({
      success: true,
      data: {
        events,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total,
          pages: Math.ceil(total / parseInt(limit as string))
        }
      }
    });
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/events/:id
// @desc    Get event by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('hostId', 'name email phone');

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Only show approved events to public users
    if (!req.headers.authorization && event.status !== 'APPROVED') {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    res.json({
      success: true,
      data: { event }
    });
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   POST /api/events
// @desc    Create a new event
// @access  Private (Host/Admin only)
router.post('/', authenticate, authorizeHost, [
  body('title')
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Title must be between 3 and 100 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('venue.city').trim().notEmpty().withMessage('City is required'),
  body('venue.location').trim().notEmpty().withMessage('Location is required'),
  body('venue.address').trim().notEmpty().withMessage('Address is required'),
  body('startAt').isISO8601().withMessage('Start date must be a valid date'),
  body('endAt').isISO8601().withMessage('End date must be a valid date'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('pricing').isArray({ min: 1 }).withMessage('At least one pricing option is required'),
  body('pricing.*.name').trim().notEmpty().withMessage('Pricing name is required'),
  body('pricing.*.price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('pricing.*.availableTickets').isInt({ min: 1 }).withMessage('Available tickets must be at least 1'),
  body('tags').optional().isArray(),
  body('maxAttendees').optional().isInt({ min: 1 })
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

    const {
      title,
      description,
      venue,
      startAt,
      endAt,
      category,
      pricing,
      tags = [],
      maxAttendees,
      images = []
    } = req.body;

    // Validate dates
    if (new Date(startAt) <= new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Start date must be in the future'
      });
    }

    if (new Date(startAt) >= new Date(endAt)) {
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date'
      });
    }

    // Create event
    const event = new Event({
      title,
      description,
      hostId: req.user._id,
      venue,
      startAt,
      endAt,
      category,
      pricing,
      tags,
      maxAttendees,
      images,
      status: req.user.role === 'ADMIN' ? 'APPROVED' : 'PENDING'
    });

    await event.save();

    // Populate host info
    await event.populate('hostId', 'name email');

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: { event }
    });
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   PUT /api/events/:id
// @desc    Update an event
// @access  Private (Event host or Admin only)
router.put('/:id', authenticate, [
  body('title').optional().trim().isLength({ min: 3, max: 100 }),
  body('description').optional().trim().isLength({ min: 10, max: 2000 }),
  body('venue.city').optional().trim().notEmpty(),
  body('venue.location').optional().trim().notEmpty(),
  body('venue.address').optional().trim().notEmpty(),
  body('startAt').optional().isISO8601(),
  body('endAt').optional().isISO8601(),
  body('category').optional().trim().notEmpty(),
  body('pricing').optional().isArray({ min: 1 }),
  body('tags').optional().isArray(),
  body('maxAttendees').optional().isInt({ min: 1 })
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

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if user can update this event
    if (event.hostId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this event'
      });
    }

    // Update event
    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('hostId', 'name email');

    res.json({
      success: true,
      message: 'Event updated successfully',
      data: { event: updatedEvent }
    });
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   DELETE /api/events/:id
// @desc    Delete an event
// @access  Private (Event host or Admin only)
router.delete('/:id', authenticate, async (req: any, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found'
      });
    }

    // Check if user can delete this event
    if (event.hostId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this event'
      });
    }

    await Event.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Event deleted successfully'
    });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// @route   GET /api/events/my-events
// @desc    Get events created by the authenticated user
// @access  Private
router.get('/my-events', authenticate, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('status').optional().isIn(['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'])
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

    const { page = 1, limit = 10, status } = req.query;

    // Build filter
    const filter: any = { hostId: req.user._id };
    if (status) filter.status = status;

    // Calculate pagination
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    // Execute query
    const events = await Event.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit as string))
      .lean();

    // Get total count
    const total = await Event.countDocuments(filter);

    res.json({
      success: true,
      data: {
        events,
        pagination: {
          page: parseInt(page as string),
          limit: parseInt(limit as string),
          total,
          pages: Math.ceil(total / parseInt(limit as string))
        }
      }
    });
  } catch (error) {
    console.error('Get my events error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
