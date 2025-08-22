# Events Marketplace

A comprehensive event booking and management platform built with Node.js, React Native, and MongoDB.

## 🚀 Features

### Core Features
- **User Authentication**: JWT-based authentication with role-based access (USER, HOST, ADMIN)
- **Event Management**: Create, edit, publish, and manage events with approval workflow
- **Booking System**: Ticket booking with QR code generation and verification
- **Real-time Chat**: Socket.io powered chat between users and hosts
- **File Uploads**: AWS S3 integration with local development fallback
- **Push Notifications**: Firebase Cloud Messaging integration
- **Admin Dashboard**: Comprehensive admin panel for event approval and user management

### User Features
- Browse and search events
- Book tickets with multiple pricing options
- View booking history and QR tickets
- Chat with event hosts
- Receive push notifications

### Host Features
- Create and manage events
- View attendee lists and booking details
- Chat with attendees
- Upload event images
- Track event performance

### Admin Features
- Approve/reject events
- Manage users and roles
- View system statistics
- Monitor bookings and revenue

## 🛠 Tech Stack

### Backend
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT with bcrypt
- **Real-time**: Socket.io
- **File Upload**: Multer + AWS S3
- **Validation**: Express-validator
- **Documentation**: JSDoc

### Mobile Apps
- **Framework**: React Native with Expo
- **Navigation**: React Navigation
- **State Management**: Redux Toolkit
- **Styling**: NativeWind (Tailwind CSS for RN)
- **Maps**: Google Maps API
- **Push Notifications**: Firebase Cloud Messaging

### Infrastructure
- **Containerization**: Docker
- **Database**: MongoDB (containerized)
- **Cache**: Redis (containerized)
- **Environment**: Local development setup

## 📋 Prerequisites

- Node.js 18+ 
- Docker and Docker Compose
- Expo CLI (`npm install -g @expo/cli`)
- Git

## 🚀 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd events-marketplace
```

### 2. Environment Setup
```bash
# Copy environment template
cp backend/env.example backend/.env

# Edit the environment file with your configuration
# For local development, you can use the default values
```

### 3. Start Infrastructure
```bash
# Start MongoDB and Redis containers
npm run docker:up
```

### 4. Install Dependencies
```bash
# Install all dependencies (root, backend, and mobile apps)
npm run install:all
```

### 5. Start Development Servers
```bash
# Start all services (backend + mobile apps)
npm run dev

# Or start individually:
npm run dev:backend    # Backend API (port 5000)
npm run dev:user-app   # User mobile app
npm run dev:host-app   # Host mobile app
```

## 📱 Mobile Apps Setup

### User App
```bash
cd mobile/user-app
npm start
# Scan QR code with Expo Go app
```

### Host App
```bash
cd mobile/host-app
npm start
# Scan QR code with Expo Go app
```

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the `backend` directory:

```env
# Server Configuration
NODE_ENV=development
PORT=5000
API_URL=http://localhost:5000

# Database
MONGODB_URI=mongodb://admin:password123@localhost:27017/events_marketplace?authSource=admin
REDIS_URL=redis://localhost:6379

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# AWS S3 Configuration (optional for local development)
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=events-marketplace-uploads

# Google Maps API (optional for local development)
GOOGLE_MAPS_API_KEY=your-google-maps-api-key

# Firebase Configuration (optional for local development)
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_PRIVATE_KEY=your-firebase-private-key
FIREBASE_CLIENT_EMAIL=your-firebase-client-email
```

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh token
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `POST /api/auth/logout` - Logout

### Events
- `GET /api/events` - Get all events (with filtering)
- `GET /api/events/:id` - Get event by ID
- `POST /api/events` - Create new event (HOST/ADMIN)
- `PUT /api/events/:id` - Update event
- `DELETE /api/events/:id` - Delete event
- `GET /api/events/my-events` - Get user's events

### Bookings
- `POST /api/bookings` - Create booking
- `GET /api/bookings` - Get user's bookings
- `GET /api/bookings/:id` - Get booking by ID
- `PUT /api/bookings/:id/cancel` - Cancel booking
- `GET /api/bookings/event/:eventId` - Get event bookings (HOST)
- `POST /api/bookings/:id/verify` - Verify booking QR (HOST)

### Uploads
- `POST /api/uploads/signed-url` - Get S3 signed URL
- `POST /api/uploads/upload` - Upload file to server
- `POST /api/uploads/multiple` - Upload multiple files
- `DELETE /api/uploads/:fileName` - Delete file
- `GET /api/uploads/:fileName` - Serve file

### Admin
- `GET /api/admin/dashboard` - Admin dashboard stats
- `GET /api/admin/events` - Get all events for review
- `PUT /api/admin/events/:id/approve` - Approve event
- `PUT /api/admin/events/:id/reject` - Reject event
- `PUT /api/admin/events/:id/feature` - Toggle featured status
- `GET /api/admin/users` - Get all users
- `PUT /api/admin/users/:id/role` - Update user role
- `PUT /api/admin/users/:id/status` - Toggle user status
- `GET /api/admin/bookings` - Get all bookings

## 🔐 Default Credentials

### Admin User
- **Email**: admin@eventsmarketplace.com
- **Password**: admin123

## 📱 Mobile App Features

### User App
- Event browsing and search
- Ticket booking with QR codes
- Booking history
- Chat with hosts
- Push notifications
- Profile management

### Host App
- Event creation and management
- Attendee list and booking details
- Chat with attendees
- Image uploads
- Event analytics

## 🧪 Testing

```bash
# Run backend tests
cd backend
npm test

# Run mobile app tests
cd mobile/user-app
npm test
```

## 🚀 Deployment

### Backend Deployment
```bash
cd backend
npm run build
npm start
```

### Mobile App Deployment
```bash
# Build for production
cd mobile/user-app
expo build:android
expo build:ios

# Or use EAS Build
eas build --platform all
```

## 📁 Project Structure

```
events-marketplace/
├── backend/                 # Node.js API server
│   ├── src/
│   │   ├── config/         # Database, Socket.io config
│   │   ├── controllers/    # Route controllers
│   │   ├── middleware/     # Auth, validation middleware
│   │   ├── models/         # Mongoose models
│   │   ├── routes/         # API routes
│   │   ├── utils/          # Utility functions
│   │   └── index.ts        # Server entry point
│   ├── scripts/            # Database initialization
│   └── package.json
├── mobile/
│   ├── user-app/           # User mobile app
│   └── host-app/           # Host mobile app
├── shared/                 # Shared utilities
├── docker-compose.yml      # Infrastructure setup
└── package.json           # Root package.json
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support, email support@eventsmarketplace.com or create an issue in the repository.

## 🔄 Roadmap

- [ ] Payment integration (Razorpay)
- [ ] Advanced analytics dashboard
- [ ] Email notifications
- [ ] Event recommendations
- [ ] Social media integration
- [ ] Multi-language support
- [ ] Offline mode for mobile apps
- [ ] Advanced search filters
- [ ] Event templates
- [ ] Bulk operations for admins
