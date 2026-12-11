import os, time
from flask import Flask, jsonify, request
from flask_cors import CORS
import MetaTrader5 as mt5

app = Flask(__name__)
CORS(app)
TOKEN = os.getenv("MT5_BRIDGE_TOKEN", "")
MT5_PATH = os.getenv("MT5_PATH", "")
SYMBOL_PREFIX = os.getenv("MT5_SYMBOL", "XAUUSD")
PORT = int(os.getenv("PORT", "8765"))

TF = {
    "1": mt5.TIMEFRAME_M1, "5": mt5.TIMEFRAME_M5, "15": mt5.TIMEFRAME_M15,
    "30": mt5.TIMEFRAME_M30, "60": mt5.TIMEFRAME_H1, "240": mt5.TIMEFRAME_H4,
    "1D": mt5.TIMEFRAME_D1
}

def authorized():
    if not TOKEN:
        return False
    return request.headers.get("Authorization", "") == "Bearer " + TOKEN

def find_symbol():
    symbols = mt5.symbols_get()
    if not symbols:
        return None
    exact = [s for s in symbols if s.name.upper() == SYMBOL_PREFIX.upper()]
    if exact:
        return exact[0].name
    matches = [s for s in symbols if s.name.upper().startswith(SYMBOL_PREFIX.upper())]
    return matches[0].name if matches else None

@app.get("/health")
def health():
    if not authorized():
        return jsonify(ok=False, error="Unauthorized"), 401
    return jsonify(ok=mt5.terminal_info() is not None, connected=mt5.terminal_info() is not None)

@app.get("/api/market")
def market():
    if not authorized():
        return jsonify(live=False, error="Unauthorized"), 401
    if mt5.terminal_info() is None and not mt5.initialize(path=MT5_PATH or None):
        return jsonify(live=False, error="MT5 initialize failed: " + str(mt5.last_error())), 503
    symbol = find_symbol()
    if not symbol:
        return jsonify(live=False, error="Symbol " + SYMBOL_PREFIX + " not found in MT5 Market Watch"), 404
    mt5.symbol_select(symbol, True)
    timeframe = request.args.get("timeframe", "1")
    tf = TF.get(timeframe, mt5.TIMEFRAME_M1)
    rates = mt5.copy_rates_from_pos(symbol, tf, 0, 500)
    tick = mt5.symbol_info_tick(symbol)
    if rates is None or tick is None:
        return jsonify(live=False, error="No MT5 rates/tick: " + str(mt5.last_error())), 503
    candles = [{
        "timestamp": int(r["time"]) * 1000,
        "open": float(r["open"]), "high": float(r["high"]),
        "low": float(r["low"]), "close": float(r["close"]),
        "volume": float(r["tick_volume"])
    } for r in rates]
    price = float(tick.bid)
    return jsonify(live=True, symbol=symbol, price=price,
        bid=float(tick.bid), ask=float(tick.ask), spread=float(tick.ask-tick.bid),
        server_time=int(tick.time) * 1000, candles=candles,
        ohlc={k: candles[-1][k] for k in ("open","high","low","close")})

if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("Set MT5_BRIDGE_TOKEN before starting the bridge.")
    if not mt5.initialize(path=MT5_PATH or None):
        raise SystemExit("MT5 initialize failed: " + str(mt5.last_error()))
    print("DaffaFX MT5 bridge ready on port", PORT, "| symbol", find_symbol())
    app.run(host="0.0.0.0", port=PORT, threaded=True)
