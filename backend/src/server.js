import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import metricsRoutes from './routes/metrics.js';
import alertsRoutes from './routes/alerts.js';
import predictionRoutes from './routes/prediction.js';
import { recordSimulatedTick } from './services/simulationService.js';
import { User } from './models/User.js';

const app = express();
const PORT = process.env.PORT || 5000;

// --- Middleware
// Allow multiple dev origins (e.g. Vite fallback ports 5174, 5175)
const corsOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: corsOrigins.length ? corsOrigins : true,
    credentials: true,
  })
);
app.use(express.json());

// Health check for orchestrators / hackathon demos
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ai-smart-cloud-optimizer-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api/prediction', predictionRoutes);

/** Background simulation: push new metrics for all users every 15 seconds */
const SIM_INTERVAL_MS = 15_000;
let simTimer = null;

async function runSimulationForAllUsers() {
  try {
    const users = await User.find().select('_id').lean();
    for (const u of users) {
      await recordSimulatedTick(u._id);
    }
  } catch (e) {
    console.error('Simulation tick error:', e.message);
  }
}

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error('FATAL: Set JWT_SECRET in .env');
    process.exit(1);
  }
  await connectDB();

  // Start periodic metric simulation after DB is ready
  simTimer = setInterval(runSimulationForAllUsers, SIM_INTERVAL_MS);

  app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
    console.log(`Simulation interval: ${SIM_INTERVAL_MS / 1000}s per user batch`);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  if (simTimer) clearInterval(simTimer);
  process.exit(0);
});
