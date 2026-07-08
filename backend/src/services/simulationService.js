import { UsageMetric } from '../models/UsageMetric.js';
import { Alert } from '../models/Alert.js';

/** Auto-scaling thresholds (percent CPU) */
const SCALE_UP_THRESHOLD = 70;
const SCALE_DOWN_THRESHOLD = 30;
const MIN_INSTANCES = 1;
const MAX_INSTANCES = 20;

/** Spike detection: absolute CPU jump vs previous sample triggers warning */
const CPU_SPIKE_THRESHOLD = 25;

/**
 * Random walk with occasional spikes — produces plausible demo metrics.
 */
function nextMetricValues(prev) {
  const baseCpu = prev?.cpuPercent ?? 45;
  const baseMem = prev?.memoryPercent ?? 55;
  const baseTraffic = prev?.trafficMbps ?? 120;

  // Small random drift
  let cpu = Math.max(5, Math.min(98, baseCpu + (Math.random() - 0.5) * 12));
  let memory = Math.max(10, Math.min(95, baseMem + (Math.random() - 0.5) * 8));
  let traffic = Math.max(10, baseTraffic + (Math.random() - 0.5) * 40);

  // Occasional spike (5% chance) — drives alerts
  if (Math.random() < 0.05) {
    cpu = Math.min(98, cpu + 35 + Math.random() * 15);
    traffic = traffic + 80 + Math.random() * 100;
  }

  return {
    cpuPercent: Math.round(cpu * 10) / 10,
    memoryPercent: Math.round(memory * 10) / 10,
    trafficMbps: Math.round(traffic * 10) / 10,
  };
}

/**
 * Apply auto-scaling rules to instance count based on current CPU.
 */
export function applyAutoScale(currentInstances, cpuPercent) {
  let next = currentInstances;
  if (cpuPercent > SCALE_UP_THRESHOLD && next < MAX_INSTANCES) {
    next = Math.min(MAX_INSTANCES, next + 1);
  } else if (cpuPercent < SCALE_DOWN_THRESHOLD && next > MIN_INSTANCES) {
    next = Math.max(MIN_INSTANCES, next - 1);
  }
  return next;
}

/**
 * Persist one simulated snapshot for a user and create alerts on spikes.
 */
export async function recordSimulatedTick(userId) {
  const last = await UsageMetric.findOne({ userId }).sort({ createdAt: -1 }).lean();

  const { cpuPercent, memoryPercent, trafficMbps } = nextMetricValues(last);
  const prevCpu = last?.cpuPercent ?? cpuPercent;
  const cpuDelta = cpuPercent - prevCpu;

  let instanceCount = last?.instanceCount ?? 2;
  instanceCount = applyAutoScale(instanceCount, cpuPercent);

  await UsageMetric.create({
    userId,
    cpuPercent,
    memoryPercent,
    trafficMbps,
    instanceCount,
    cpuDelta,
  });

  // Unusual spike: large upward jump in CPU
  if (cpuDelta >= CPU_SPIKE_THRESHOLD && cpuPercent > 50) {
    await Alert.create({
      userId,
      message: `Unusual CPU spike detected: +${cpuDelta.toFixed(1)}% (now ${cpuPercent}%). Review scaling and traffic.`,
      severity: cpuDelta >= 40 ? 'critical' : 'warning',
      metricType: 'cpu',
    });
  }

  // Memory pressure warning — throttle so the feed is not flooded every tick
  if (memoryPercent > 88) {
    const recent = await Alert.findOne({
      userId,
      metricType: 'memory',
      createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
    }).lean();
    if (!recent) {
      await Alert.create({
        userId,
        message: `High memory utilization: ${memoryPercent}%. Consider vertical scaling or cache tuning.`,
        severity: 'warning',
        metricType: 'memory',
      });
    }
  }
}

/**
 * Seed initial history so charts and ML have data on first login.
 */
export async function seedInitialMetricsIfEmpty(userId) {
  const count = await UsageMetric.countDocuments({ userId });
  if (count > 0) return;

  let cpu = 40;
  let mem = 50;
  let traffic = 100;
  let instances = 2;
  const batch = [];
  const now = Date.now();

  for (let i = 59; i >= 0; i--) {
    const t = nextMetricValues({ cpuPercent: cpu, memoryPercent: mem, trafficMbps: traffic });
    cpu = t.cpuPercent;
    mem = t.memoryPercent;
    traffic = t.trafficMbps;
    instances = applyAutoScale(instances, cpu);
    const ts = new Date(now - i * 60 * 1000);
    batch.push({
      userId,
      cpuPercent: cpu,
      memoryPercent: mem,
      trafficMbps: traffic,
      instanceCount: instances,
      cpuDelta: 0,
      createdAt: ts,
      updatedAt: ts,
    });
  }
  // insertMany preserves explicit timestamps for seeded history
  await UsageMetric.insertMany(batch);
}
