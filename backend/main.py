"""Dated observed market data and explicitly illustrative scenario calculations."""
import json
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


BASE = Path(__file__).resolve().parent
MARKET = json.loads((BASE / "market_snapshot.json").read_text(encoding="utf-8"))
FIELDS = json.loads((BASE / "globe_fields.json").read_text(encoding="utf-8"))

app = FastAPI(title="Oil Market Simulator API", version="2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://oil-simulator-mu.vercel.app", "http://localhost:5173"],
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX"),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class SimulationRequest(BaseModel):
    # Each change is in million barrels per day versus the observed baseline.
    demand_change_mbd: float = Field(default=0, ge=-2, le=2)
    deepwater_supply_change_mbd: float = Field(default=0, ge=0, le=2)
    shipping_loss_mbd: float = Field(default=0, ge=0, le=2)
    price_response_usd_per_barrel_per_mbd: float = Field(default=5, ge=2, le=10)


def scenario_price(wti: float, demand_change: float, supply_change: float,
                   shipping_loss: float = 0, price_response: float = 5) -> float:
    # A transparent teaching assumption, not a fitted elasticity or price forecast.
    return round(max(0, wti + price_response * (demand_change + shipping_loss - supply_change)), 2)


@app.get("/api/health")
def health():
    return {"ok": True, "price_date": MARKET["wti"]["date"]}


@app.get("/api/market")
def market():
    return MARKET


@app.get("/api/fields")
def fields():
    return {"vintage": MARKET["field_vintage"], "unit": "extraction field, not drilling rig", "fields": FIELDS}


@app.get("/api/rigs")
def legacy_rigs():
    return FIELDS


@app.post("/api/simulate")
def simulate(request: SimulationRequest):
    base = MARKET["wti"]["usd_per_barrel"]
    result = scenario_price(base, request.demand_change_mbd, request.deepwater_supply_change_mbd,
                            request.shipping_loss_mbd, request.price_response_usd_per_barrel_per_mbd)
    return {
        "observed_wti": MARKET["wti"],
        "scenario_wti_usd_per_barrel": result,
        "scenario_change_usd_per_barrel": round(result - base, 2),
        "assumption": "Editable illustrative dollars per barrel for each 1 million barrels/day net demand shift. Not a forecast or fitted model.",
        "demand_change_mbd": request.demand_change_mbd,
        "deepwater_supply_change_mbd": request.deepwater_supply_change_mbd,
        "shipping_loss_mbd": request.shipping_loss_mbd,
        "price_response_usd_per_barrel_per_mbd": request.price_response_usd_per_barrel_per_mbd,
    }
