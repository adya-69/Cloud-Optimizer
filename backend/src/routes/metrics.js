import { Router } from 'express';
import { UsageMetric } from '../models/UsageMetric.js';
import { requireAuth } from '../middleware/auth.js';
import { estimateCostUsd, projectMonthlyCostUsd } from '../services/costService.js';
import { applyAutoScale } from '../services/simulationService.js';

const router = Router();
router.use(requireAuth);

/** GET /api/metrics — recent time series for charts */
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(500, parseInt(req.query.limit, 10) || 120);
    const rows = await UsageMetric.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const chronological = rows.reverse().map((r) => ({
      id: r._id,
      time: r.createdAt,
      cpu: r.cpuPercent,
      memory: r.memoryPercent,
      traffic: r.trafficMbps,
      instances: r.instanceCount,
    }));

    const latest = chronological[chronological.length - 1];
    let cost = null;
    let scaling = null;
    let monthlyProjection = null;
    if (latest) {
      cost = estimateCostUsd(latest.instances, latest.traffic, 1);
      const avgCpu =
        chronological.reduce((s, x) => s + x.cpu, 0) / chronological.length;
      const avgInstances =
        chronological.reduce((s, x) => s + x.instances, 0) / chronological.length;
      const avgTraffic =
        chronological.reduce((s, x) => s + x.traffic, 0) / chronological.length;
      monthlyProjection = projectMonthlyCostUsd(avgInstances, avgTraffic);
      scaling = {
        cpuPercent: latest.cpu,
        instanceCount: latest.instances,
        scaleUpThreshold: 70,
        scaleDownThreshold: 30,
        lastAction:
          avgCpu > 70 ? 'scale_up_candidate' : avgCpu < 30 ? 'scale_down_candidate' : 'steady',
      };
    }

    res.json({ series: chronological, latest, cost, scaling, monthlyProjection });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load metrics' });
  }
});

/** GET /api/metrics/cost — aggregated cost projection */
router.get('/cost', async (req, res) => {
  try {
    const rows = await UsageMetric.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();
    if (!rows.length) {
      return res.json({ hourly: null, monthlyProjection: null });
    }
    const avgInstances = rows.reduce((s, r) => s + r.instanceCount, 0) / rows.length;
    const avgTraffic = rows.reduce((s, r) => s + r.trafficMbps, 0) / rows.length;
    const hourly = estimateCostUsd(avgInstances, avgTraffic, 1);
    const monthlyProjection = projectMonthlyCostUsd(avgInstances, avgTraffic);
    res.json({ hourly, monthlyProjection });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to compute cost' });
  }
});

/** GET /api/metrics/scaling — current auto-scaling snapshot */
router.get('/scaling', async (req, res) => {
  try {
    const last = await UsageMetric.findOne({ userId: req.userId })
      .sort({ createdAt: -1 })
      .lean();
    if (!last) {
      return res.json({ cpuPercent: 0, instanceCount: 1, rules: { up: 70, down: 30 } });
    }
    const simulated = applyAutoScale(last.instanceCount, last.cpuPercent);
    res.json({
      cpuPercent: last.cpuPercent,
      instanceCount: last.instanceCount,
      wouldScaleTo: simulated,
      rules: { scaleUpPercent: 70, scaleDownPercent: 30, minInstances: 1, maxInstances: 20 },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load scaling state' });
  }
});

export default router;
