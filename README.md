# AI Smart Cloud Resource Optimizer

Full-stack demo for a hackathon: simulated cloud telemetry, JWT auth, MongoDB storage, a Python microservice for short-horizon CPU forecasting (linear regression on lagged values), auto-scaling rules, cost estimates, and spike alerts.

## Architecture

| Layer | Stack |
|--------|--------|
| Frontend | React (Vite), Tailwind CSS, Recharts |
| API | Node.js, Express, Mongoose, JWT |
| Database | MongoDB |
| ML | Python FastAPI, scikit-learn |

Data flow: the Express server periodically generates **simulated** CPU, memory, and traffic samples per user, applies **auto-scaling** (CPU &gt; 70% → increase instances; CPU &lt; 30% → decrease), persists metrics to MongoDB, and calls the Python service for **predictions**. The React app **polls** the API every few seconds for near real-time charts.

## Prerequisites

- **Node.js** 18+
- **MongoDB** (local, [Atlas](https://www.mongodb.com/cloud/atlas), or set `USE_MEMORY_DB=true` in `backend/.env` to use an embedded in-memory server — no install required; first run may download a MongoDB binary)
- **Python** 3.10+ (for the ML service; optional — the API falls back if the ML service is off)

## Quick start

### 1. MongoDB

**Option A — Docker**

```bash
docker compose up -d
```

**Option B — Atlas**  
Create a cluster and copy the connection string.

### 2. Backend API

```bash
cd backend
copy .env.example .env
# Edit .env: set MONGODB_URI, JWT_SECRET, ML_SERVICE_URL, FRONTEND_URL
npm install
npm run dev
```

Default API: `http://127.0.0.1:5000` — `GET /health` should return `{ "status": "ok" }`.

### 3. ML service (Python)

```bash
cd ml-service
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Default ML API: `http://127.0.0.1:8000` — `GET /health` and `POST /predict` (see `app.py`).

If the ML service is down, the Node API still responds with a **fallback** stub prediction.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` — register, then use the dashboard.

The Vite dev server **proxies** `/api` to `http://127.0.0.1:5000`.

## Environment variables

| Variable | Where | Purpose |
|----------|--------|---------|
| `MONGODB_URI` | `backend/.env` | Mongo connection string |
| `JWT_SECRET` | `backend/.env` | Secret for signing JWTs |
| `PORT` | `backend/.env` | API port (default 5000) |
| `ML_SERVICE_URL` | `backend/.env` | Base URL of FastAPI (default `http://127.0.0.1:8000`) |
| `FRONTEND_URL` | `backend/.env` | CORS origin (e.g. `http://localhost:5173`) |
| `USE_MEMORY_DB` | `backend/.env` | `true` = embedded MongoDB for dev without Docker/local `mongod` |

## API overview

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | No | Create user, seed demo metrics |
| POST | `/api/auth/login` | No | Login, returns JWT |
| GET | `/api/metrics` | Bearer | Time series + cost + scaling summary |
| GET | `/api/metrics/cost` | Bearer | Hourly + monthly projection |
| GET | `/api/metrics/scaling` | Bearer | Scaling snapshot |
| GET | `/api/prediction` | Bearer | ML CPU forecast (`points`, `horizon` query params) |
| GET | `/api/alerts` | Bearer | Recent alerts |
| PATCH | `/api/alerts/:id/read` | Bearer | Mark alert read |

## Production notes

- Use a strong `JWT_SECRET`, HTTPS, and **httpOnly** cookies or short-lived tokens for auth in real deployments.
- Replace linear regression with an **LSTM** or service-specific model if you need real load forecasting.
- Rate-limit auth routes and add request validation (e.g. Zod/Joi) as needed.

## License

MIT — suitable for portfolio and hackathon demos.
