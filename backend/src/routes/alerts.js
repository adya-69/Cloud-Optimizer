import { Router } from 'express';
import { Alert } from '../models/Alert.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

/** GET /api/alerts */
router.get('/', async (req, res) => {
  try {
    const items = await Alert.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({
      alerts: items.map((a) => ({
        id: a._id,
        message: a.message,
        severity: a.severity,
        metricType: a.metricType,
        read: a.read,
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load alerts' });
  }
});

/** PATCH /api/alerts/:id/read */
router.patch('/:id/read', async (req, res) => {
  try {
    const alert = await Alert.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { read: true },
      { new: true }
    );
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update alert' });
  }
});

export default router;
