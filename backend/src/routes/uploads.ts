import express from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import AWS from 'aws-sdk';
import { authenticate } from '../middleware/auth';

const router = express.Router();

// Configure multer for local file storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = process.env.UPLOAD_PATH || './uploads';
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req: any, file: any, cb: any) => {
  // Allow images and common document types
  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images and documents are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880') // 5MB default
  }
});

// Configure AWS S3
const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION
});

// @route   POST /api/uploads/signed-url
// @desc    Get signed URL for direct S3 upload
// @access  Private
router.post('/signed-url', authenticate, [
  body('fileName').notEmpty().withMessage('File name is required'),
  body('fileType').notEmpty().withMessage('File type is required'),
  body('fileSize').isInt({ min: 1 }).withMessage('File size must be a positive number')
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

    const { fileName, fileType, fileSize } = req.body;

    // Validate file type
    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    if (!allowedTypes.includes(fileType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file type'
      });
    }

    // Validate file size
    const maxSize = parseInt(process.env.MAX_FILE_SIZE || '5242880');
    if (fileSize > maxSize) {
      return res.status(400).json({
        success: false,
        message: 'File size exceeds limit'
      });
    }

    // Generate unique file name
    const fileExtension = path.extname(fileName);
    const uniqueFileName = `uploads/${Date.now()}-${Math.random().toString(36).substring(2)}${fileExtension}`;

    // Create signed URL for S3 upload
    const params = {
      Bucket: process.env.AWS_S3_BUCKET!,
      Key: uniqueFileName,
      ContentType: fileType,
      Expires: 300 // 5 minutes
    };

    const signedUrl = await s3.getSignedUrlPromise('putObject', params);

    res.json({
      success: true,
      data: {
        signedUrl,
        fileUrl: `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${uniqueFileName}`,
        fileName: uniqueFileName
      }
    });
  } catch (error) {
    console.error('Generate signed URL error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate signed URL'
    });
  }
});

// @route   POST /api/uploads/upload
// @desc    Upload file to server (for local development)
// @access  Private
router.post('/upload', authenticate, upload.single('file'), async (req: any, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    // Generate file URL
    const fileUrl = `${process.env.API_URL || 'http://localhost:5000'}/uploads/${req.file.filename}`;

    res.json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        fileName: req.file.filename,
        originalName: req.file.originalname,
        fileUrl,
        fileSize: req.file.size,
        mimeType: req.file.mimetype
      }
    });
  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({
      success: false,
      message: 'File upload failed'
    });
  }
});

// @route   POST /api/uploads/multiple
// @desc    Upload multiple files
// @access  Private
router.post('/multiple', authenticate, upload.array('files', 10), async (req: any, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    const uploadedFiles = req.files.map((file: any) => ({
      fileName: file.filename,
      originalName: file.originalname,
      fileUrl: `${process.env.API_URL || 'http://localhost:5000'}/uploads/${file.filename}`,
      fileSize: file.size,
      mimeType: file.mimetype
    }));

    res.json({
      success: true,
      message: 'Files uploaded successfully',
      data: { files: uploadedFiles }
    });
  } catch (error) {
    console.error('Multiple file upload error:', error);
    res.status(500).json({
      success: false,
      message: 'File upload failed'
    });
  }
});

// @route   DELETE /api/uploads/:fileName
// @desc    Delete uploaded file
// @access  Private
router.delete('/:fileName', authenticate, async (req: any, res) => {
  try {
    const { fileName } = req.params;

    // For local development, delete from file system
    const filePath = path.join(process.env.UPLOAD_PATH || './uploads', fileName);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // For S3, you would delete from S3 here
    // if (process.env.NODE_ENV === 'production') {
    //   await s3.deleteObject({
    //     Bucket: process.env.AWS_S3_BUCKET!,
    //     Key: fileName
    //   }).promise();
    // }

    res.json({
      success: true,
      message: 'File deleted successfully'
    });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete file'
    });
  }
});

// @route   GET /api/uploads/:fileName
// @desc    Serve uploaded files (for local development)
// @access  Public
router.get('/:fileName', (req, res) => {
  try {
    const { fileName } = req.params;
    const filePath = path.join(process.env.UPLOAD_PATH || './uploads', fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    res.sendFile(filePath);
  } catch (error) {
    console.error('Serve file error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to serve file'
    });
  }
});

export default router;
