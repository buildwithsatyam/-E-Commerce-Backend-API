import dns from 'node:dns';
import mongoose from 'mongoose';

/**
 * Connects the application to MongoDB using the MONGO_URI environment variable.
 * Exits the process with failure code 1 if the connection fails.
 */
const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is not defined in environment variables');
    }

    // Use public DNS resolvers for mongodb+srv:// to avoid local ISP/Windows querySrv ECONNREFUSED errors
    if (process.env.MONGO_URI.startsWith('mongodb+srv://')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }

    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Database connection error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
