import mongoose from 'mongoose';
import {config} from "../config.js";

export const connectMongoDB = async () => {
  try {
    await mongoose.connect(config.mongodbUri);
    console.log('✅ MongoDB connection established successfully');

  } catch (error) {
    console.error('❌ Failed to connect to the MongoDB Database: ', error.message);
    process.exit(1);
  }
};
