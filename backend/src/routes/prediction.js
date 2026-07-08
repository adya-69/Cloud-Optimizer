import { Router } from 'express';
import axios from 'axios';
import { UsageMetric } from '../models/UsageMetric.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

/**
 * GET /api/prediction — fetches history, calls Python ML service for load forecast.
 * Falls back to a simple client-side message if ML service is down.
 */
router.get('/', async (req, res) => {
  try {
    const points = parseInt(req.query.points, 10) || 60;
    const horizon = parseInt(req.query.horizon, 10) || 12;

    const rows = await UsageMetric.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(Math.min(500, points))
      .lean();

    const cpuSeries = rows.map((r) => r.cpuPercent).reverse();
    const memSeries = rows.map((r) => r.memoryPercent).reverse();
    const trafficSeries = rows.map((r) => r.trafficMbps).reverse();

    const mlUrl = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
    try {
      const { data } = await axios.post(
        `${mlUrl}/predict`,
        {
          cpu: cpuSeries,
          memory: memSeries,
          traffic: trafficSeries,
          horizon,
        },
        { timeout: 15000 }
      );
      return res.json({
        source: 'ml-service',
        model: data.model || 'linear_regression',
        predictions: data.predictions,
        horizon: data.horizon,
        note: data.note,
      });
    } catch (mlErr) {
      console.warn('ML service unavailable, returning stub:', mlErr.message);
      const lastCpu = cpuSeries[cpuSeries.length - 1] ?? 50;
      const stub = Array.from({ length: horizon }, (_, i) =>
        Math.round((lastCpu + (i % 3) * 2) * 10) / 10
      );
      return res.json({
        source: 'fallback',
        model: 'stub',
        predictions: { cpu: stub },
        horizon,
        note: 'ML service unreachable — showing approximate continuation. Start the Python API.',
      });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Prediction failed' });
  }
});

export default router;
