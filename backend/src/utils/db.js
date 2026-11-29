import mongoose from 'mongoose';
import config from '../config/index.js';

export async function connectDB() {
  try {
    await mongoose.connect(config.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
  } catch (error) {
    console.error('MongoDB connection failed. Check the configured database connection.');
    process.exit(1);
  }

  mongoose.connection.on('error', () => {
    console.error('MongoDB runtime error. Connection details omitted.');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
}

export async function disconnectDB() {
  await mongoose.disconnect();
  console.log('MongoDB disconnected gracefully');
}
