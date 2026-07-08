import mongoose from 'mongoose';

/**
 * User-facing alert when an unusual metric spike is detected.
 */
const alertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    message: { type: String, required: true },
    severity: {
      type: String,
      enum: ['warning', 'critical'],
      default: 'warning',
    },
    /** Metric context for debugging / UI detail */
    metricType: { type: String, enum: ['cpu', 'memory', 'traffic'], default: 'cpu' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

alertSchema.index({ userId: 1, createdAt: -1 });

export const Alert = mongoose.model('Alert', alertSchema);
