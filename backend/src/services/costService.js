/**
 * Rough hourly cost model for demo / hackathon (not tied to a specific cloud vendor).
 * Tweak constants to match your narrative in slides.
 */
const COST_PER_INSTANCE_HOUR = 0.12; // USD
const EGRESS_PER_GB = 0.09; // USD per GB (simplified)
const HOURS_IN_MONTH = 730;

/**
 * trafficMbps average over a period → approximate GB/month for egress line item.
 */
function mbpsToApproxGbMonth(mbps) {
  // Very rough: sustained Mbps * seconds in month / 8 bits → bytes → GB
  const bytesPerMonth = (mbps * 1_000_000 / 8) * (HOURS_IN_MONTH * 3600);
  return bytesPerMonth / (1024 * 1024 * 1024);
}

/**
 * @param {number} instanceCount - current or average instances
 * @param {number} trafficMbps - average traffic for the cost window
 * @param {number} hours - length of window in hours (default 1 for "current hour")
 */
export function estimateCostUsd(instanceCount, trafficMbps, hours = 1) {
  const compute = instanceCount * COST_PER_INSTANCE_HOUR * hours;
  const gbApprox = (mbpsToApproxGbMonth(trafficMbps) / HOURS_IN_MONTH) * hours;
  const egress = gbApprox * EGRESS_PER_GB;
  return {
    total: Math.round((compute + egress) * 10000) / 10000,
    compute: Math.round(compute * 10000) / 10000,
    egress: Math.round(egress * 10000) / 10000,
    currency: 'USD',
    breakdown: {
      ratePerInstanceHour: COST_PER_INSTANCE_HOUR,
      egressPerGb: EGRESS_PER_GB,
    },
  };
}

/**
 * Projected monthly cost if current averages continue.
 */
export function projectMonthlyCostUsd(avgInstances, avgTrafficMbps) {
  const hourly = estimateCostUsd(avgInstances, avgTrafficMbps, 1);
  const monthlyTotal = hourly.total * HOURS_IN_MONTH;
  return {
    estimatedMonthlyUsd: Math.round(monthlyTotal * 100) / 100,
    basedOn: { avgInstances, avgTrafficMbps, hoursPerMonth: HOURS_IN_MONTH },
  };
}
