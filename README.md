# Live Chart by DaffaFX

Independent chart terminal for XAUUSD. This project is separate from the DaffaFX Fundamental Radar repository.

## Current implementation
- Dark responsive terminal UI and chart workspace.
- KLineCharts open-source chart engine (not a TradingView widget).
- Drawing toolbar entry points and mapping/AI panels.
- Vercel serverless API proxy for market data and Gemini AI.
- Python bridge that reads live ticks and OHLC candles from a running MetaTrader 5 terminal.

## Important: live data requirements
The web app does not manufacture prices. It displays LIVE only when the MT5 bridge returns `live: true`. Otherwise the interface stays in a no-live-feed state.

For XAUUSD, the bridge reads the broker's MT5 feed. Keep the Windows PC, MT5 terminal, internet connection, and bridge process running. The bridge must be exposed to Vercel through a secure HTTPS tunnel or hosted service. A local `127.0.0.1` URL cannot be reached by Vercel.

## Deploy on Vercel
Import this repository into Vercel. Set these Environment Variables:
- `MT5_BRIDGE_URL`: public HTTPS base URL of the MT5 bridge (no trailing path).
- `MT5_BRIDGE_TOKEN`: long random secret; use the same value on the Windows bridge.
- `GEMINI_API_KEY`: Google AI Studio API key for DaffaFx AI.

Redeploy after setting variables.

## Run MT5 bridge on Windows
Use Python installed in the same environment where MetaTrader5 package can connect to your MT5 terminal:

```powershell
cd bridge
Copy-Item mt5_bridge.py.txt mt5_bridge.py
py -m pip install -r requirements.txt
$env:MT5_BRIDGE_TOKEN="replace-with-a-long-random-secret"
$env:MT5_SYMBOL="XAUUSD"
py mt5_bridge.py
```

If your terminal executable is not auto-detected, set `MT5_PATH` to the full path of terminal64.exe. The bridge listens on port 8765 by default.

Expose port 8765 through a private/authenticated HTTPS tunnel. Set that tunnel's HTTPS URL as `MT5_BRIDGE_URL` in Vercel. Never publish the bridge token in frontend code or commit it to Git.

## Endpoints
- `GET /api/market?symbol=XAUUSD&timeframe=1`: server-side proxy to MT5 bridge.
- `POST /api/ai`: Gemini market analysis using recent candle data.
- MT5 bridge: `GET /api/market` and `GET /health`, both token protected.

## Limitations to complete
This first version establishes the independent chart shell and data/AI connection path. Full SMC auto-detection (OB/FVG/liquidity/BOS/CHoCH), persistent drawing storage, multi-symbol feeds, and broker execution are subsequent development tasks. No broker order placement is implemented.
