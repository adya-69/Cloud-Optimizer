"""
AI Smart Cloud Resource Optimizer — ML microservice.

Uses simple linear regression on lagged CPU values to forecast short-horizon load.
Suitable for demos; swap in LSTM (e.g. PyTorch) for heavier workloads.
"""
from __future__ import annotations

import os
from typing import List, Optional

import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.linear_model import LinearRegression

app = FastAPI(title="Cloud Load Predictor", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictRequest(BaseModel):
    """Time series from the Node API — at minimum `cpu` is required."""

    cpu: List[float] = Field(..., description="Historical CPU utilization (0–100)")
    memory: Optional[List[float]] = None
    traffic: Optional[List[float]] = None
    horizon: int = Field(12, ge=1, le=96, description="Steps ahead to predict")


class PredictResponse(BaseModel):
    predictions: dict
    horizon: int
    model: str
    note: Optional[str] = None


def _lags(series: List[float], lag: int = 3) -> tuple[np.ndarray, np.ndarray]:
    """Build supervised dataset: features = [y_{t-1}, ..., y_{t-lag}], target = y_t."""
    if len(series) < lag + 2:
        return np.array([]), np.array([])
    X, y = [], []
    for i in range(lag, len(series)):
        X.append(series[i - lag : i])
        y.append(series[i])
    return np.array(X), np.array(y)


@app.get("/health")
def health():
    return {"status": "ok", "service": "ml-load-predictor"}


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    """
    Train a fresh linear regression on provided CPU history and roll forward `horizon` steps.
    """
    cpu = [float(x) for x in req.cpu]
    horizon = req.horizon
    lag = min(5, max(2, len(cpu) // 10))

    if len(cpu) < lag + 3:
        last = cpu[-1] if cpu else 50.0
        flat = [round(last + (i % 3), 2) for i in range(horizon)]
        return PredictResponse(
            predictions={"cpu": flat},
            horizon=horizon,
            model="linear_regression",
            note="Insufficient history — returning naive continuation.",
        )

    X, y = _lags(cpu, lag)
    if X.size == 0:
        last = cpu[-1]
        flat = [round(last, 2)] * horizon
        return PredictResponse(
            predictions={"cpu": flat},
            horizon=horizon,
            model="linear_regression",
            note="Could not build lag features.",
        )

    model = LinearRegression()
    model.fit(X, y)

    # Recursive multi-step forecast
    window = list(cpu[-lag:])
    preds: List[float] = []
    for _ in range(horizon):
        feat = np.array([window[-lag:]])
        nxt = float(model.predict(feat)[0])
        nxt = max(0.0, min(100.0, nxt))
        preds.append(round(nxt, 2))
        window.append(nxt)
        window = window[-lag:]

    note = os.getenv("ML_NOTE", "Linear regression on lagged CPU; tune lag / model for production.")
    return PredictResponse(
        predictions={"cpu": preds},
        horizon=horizon,
        model="linear_regression",
        note=note,
    )


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app:app", host=host, port=port, reload=True)
