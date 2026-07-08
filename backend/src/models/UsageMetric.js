import mongoose from 'mongoose';

/**
 * Time-series snapshot of simulated cloud metrics + scaling state at that moment.
 */
const usageMetricSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    /** CPU utilization percentage (0–100) */
    cpuPercent: { type: Number, required: true, min: 0, max: 100 },
    /** Memory utilization percentage (0–100) */
    memoryPercent: { type: Number, required: true, min: 0, max: 100 },
    /** Simulated network traffic in Mbps */
    trafficMbps: { type: Number, required: true, min: 0 },
    /** Active compute instances after auto-scaling rules */
    instanceCount: { type: Number, required: true, min: 1, max: 50 },
    /** Delta from previous CPU (for spike detection) */
    cpuDelta: { type: Number, default: 0 },
  },
  { timestamps: true }
);

usageMetricSchema.index({ userId: 1, createdAt: -1 });

export const UsageMetric = mongoose.model('UsageMetric', usageMetricSchema);
