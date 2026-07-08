import mongoose from 'mongoose';

/**
 * Application user — credentials for JWT-protected dashboard APIs.
 */
const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
