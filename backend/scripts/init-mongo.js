// MongoDB initialization script
// This script runs when the MongoDB container starts for the first time

db = db.getSiblingDB('events_marketplace');

// Create collections if they don't exist
db.createCollection('users');
db.createCollection('events');
db.createCollection('bookings');
db.createCollection('chatmessages');

// Create indexes for better performance
db.users.createIndex({ "email": 1 }, { unique: true });
db.users.createIndex({ "role": 1 });
db.users.createIndex({ "isActive": 1 });

db.events.createIndex({ "hostId": 1 });
db.events.createIndex({ "status": 1 });
db.events.createIndex({ "startAt": 1 });
db.events.createIndex({ "venue.city": 1 });
db.events.createIndex({ "category": 1 });
db.events.createIndex({ "isFeatured": 1 });
db.events.createIndex({ "createdAt": -1 });

// Compound indexes
db.events.createIndex({ "status": 1, "startAt": 1 });
db.events.createIndex({ "venue.city": 1, "status": 1 });
db.events.createIndex({ "category": 1, "status": 1 });

db.bookings.createIndex({ "userId": 1 });
db.bookings.createIndex({ "eventId": 1 });
db.bookings.createIndex({ "paymentStatus": 1 });
db.bookings.createIndex({ "status": 1 });
db.bookings.createIndex({ "bookingCode": 1 }, { unique: true });
db.bookings.createIndex({ "createdAt": -1 });

// Compound indexes
db.bookings.createIndex({ "userId": 1, "status": 1 });
db.bookings.createIndex({ "eventId": 1, "status": 1 });
db.bookings.createIndex({ "paymentStatus": 1, "status": 1 });

db.chatmessages.createIndex({ "roomId": 1, "createdAt": -1 });
db.chatmessages.createIndex({ "senderId": 1 });
db.chatmessages.createIndex({ "isDeleted": 1 });

// Compound indexes
db.chatmessages.createIndex({ "roomId": 1, "isDeleted": 1 });
db.chatmessages.createIndex({ "roomId": 1, "createdAt": 1 });

// Create default admin user
// Password: admin123 (hashed with bcrypt)
const adminUser = {
  name: "Admin User",
  email: "admin@eventsmarketplace.com",
  password: "$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK2O", // admin123
  role: "ADMIN",
  isVerified: true,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date()
};

// Check if admin user already exists
const existingAdmin = db.users.findOne({ email: adminUser.email });
if (!existingAdmin) {
  db.users.insertOne(adminUser);
  print("✅ Default admin user created");
  print("📧 Email: admin@eventsmarketplace.com");
  print("🔑 Password: admin123");
} else {
  print("ℹ️ Admin user already exists");
}

print("✅ Database initialization completed");
print("📊 Collections created: users, events, bookings, chatmessages");
print("🔍 Indexes created for optimal performance");
