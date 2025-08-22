#!/bin/bash

echo "🚀 Setting up Events Marketplace..."
echo "=================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Prerequisites check passed!"

# Create environment file
echo "📝 Creating environment file..."
if [ ! -f "backend/.env" ]; then
    cp backend/env.example backend/.env
    echo "✅ Environment file created at backend/.env"
    echo "⚠️  Please review and update the environment variables if needed"
else
    echo "ℹ️  Environment file already exists"
fi

# Start Docker services
echo "🐳 Starting Docker services..."
docker-compose up -d

# Wait for MongoDB to be ready
echo "⏳ Waiting for MongoDB to be ready..."
sleep 10

# Install dependencies
echo "📦 Installing dependencies..."
npm install

echo "📱 Installing backend dependencies..."
cd backend && npm install && cd ..

echo "📱 Installing user app dependencies..."
cd mobile/user-app && npm install && cd ../..

echo "📱 Installing host app dependencies..."
cd mobile/host-app && npm install && cd ../..

echo ""
echo "🎉 Setup completed successfully!"
echo ""
echo "Next steps:"
echo "1. Review backend/.env and update any necessary configuration"
echo "2. Start the development servers:"
echo "   - Backend: npm run dev:backend"
echo "   - User App: npm run dev:user-app"
echo "   - Host App: npm run dev:host-app"
echo ""
echo "3. Or start all services at once: npm run dev"
echo ""
echo "4. Access the applications:"
echo "   - Backend API: http://localhost:5000"
echo "   - User App: Scan QR code with Expo Go"
echo "   - Host App: Scan QR code with Expo Go"
echo ""
echo "5. Default admin credentials:"
echo "   - Email: admin@eventsmarketplace.com"
echo "   - Password: admin123"
echo ""
echo "Happy coding! 🚀"
