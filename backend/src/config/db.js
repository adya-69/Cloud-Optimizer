import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

/** In-memory replica for machines without Docker/local mongod (first run may download a binary). */
let memoryServer = null;

/**
 * Connects to MongoDB using MONGODB_URI, or an embedded server when USE_MEMORY_DB=true.
 */
export async function connectDB() {
  let uri = process.env.MONGODB_URI;
  if (process.env.USE_MEMORY_DB === 'true') {
    // First run may download a mongod binary — allow a long startup window on slow networks/Windows
    memoryServer = await MongoMemoryServer.create({
      instance: { launchTimeout: 120_000 },
    });
    uri = memoryServer.getUri();
    console.log('USE_MEMORY_DB: using in-memory MongoDB');
  }
  if (!uri) {
    throw new Error('MONGODB_URI is not set (or enable USE_MEMORY_DB=true)');
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    throw err;
  }
}

export async function stopMemoryDb() {
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
