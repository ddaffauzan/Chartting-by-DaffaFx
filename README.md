# Live Chart by DaffaFX

Independent XAUUSD chart terminal. Frontend is hosted on Vercel; Exness market data is delivered by a separate persistent cloud feed service.

## Architecture

- `index.html`: KLineCharts-based chart UI.
- `api/market.js`: Vercel proxy for historical candles.
- `api/feed-config.js`: returns the public feed service URL (never credentials).
- `cloud-feed/`: Node.js service that signs Exness Trader API requests, resolves the account Access Point, loads historical candles, and relays live ticks over WebSocket.

## Deploy the Exness cloud feed

Deploy the `cloud-feed` directory as a long-running service on Railway (Root Directory: `cloud-feed`). Add these service Variables:

- `EXN_API_KEY`: API key identifier from Exness Key Management.
- `EXN_PRIVATE_KEY`: private Ed25519 signing key supplied by Exness (128-character hex) or your PKCS#8 PEM.
- `EXN_ACCOUNT_ID`: trading account ID enabled for this API key.
- `EXN_DISCOVERY_BASE_URL`: exact Trader API Gateway host shown in the Exness Key Management DNS widget.
- `EXN_INSTRUMENT`: optional; defaults to `XAUUSD`. Must match the instrument name available to the selected account.
- `ALLOWED_ORIGIN`: optional; set to the exact Vercel website origin after the service is deployed.

Use a read-only Trading scope for chart-only access. Do not enable order placement permissions.

After deployment, generate a public HTTPS domain and verify `https://YOUR-FEED-DOMAIN/health`. The health response should eventually show `status: connected`.

## Configure Vercel

In the Vercel project, add:

- `EXNESS_FEED_URL`: the public HTTPS base URL of the Railway feed service, without a trailing slash.
- `GEMINI_API_KEY`: optional, for the AI analyst.

Redeploy Vercel after adding the variable. The frontend obtains the public feed URL from `/api/feed-config` and connects to the feed's `/ws` WebSocket endpoint. No Exness credential is sent to the browser.

## Security

Never commit, screenshot, or paste API credentials into chat. Keep them only in Railway Variables. If a private key is exposed, revoke the API key and create a replacement.

## Verification

1. Feed service `/health` returns `ok: true` and `status: connected`.
2. Feed service `/market?timeframe=M1` returns historical candles.
3. Browser Network panel shows a WebSocket connection to `/ws`.
4. The chart changes only after genuine Exness tick messages arrive. Historical candles alone must not be labelled as a live stream.

## Notes

Exness requires signed Ed25519 requests and account Access Point discovery. The API can reject requests if the account, instrument, API key scope, source IP, or trading permissions are not eligible. This project does not place trades.
