# DaffaFx Exness Cloud Feed

Persistent Node.js WebSocket relay for Exness Trader API. Deploy this folder as a long-running service (Railway is configured via railway.json). Keep all credentials in the hosting provider's Variables/Secrets panel.

## Required environment variables

- `EXN_API_KEY`: API key identifier from Exness Key Management.
- `EXN_PRIVATE_KEY`: Exness-generated 128-character Ed25519 private-key hex, or PKCS#8 PEM if you generated your own key pair.
- `EXN_ACCOUNT_ID`: trading account ID selected for the API key.
- `EXN_DISCOVERY_BASE_URL`: exact Trader API Gateway host shown in the Exness Key Management DNS widget (include https://).
- `EXN_INSTRUMENT`: optional, default `XAUUSD`; use the exact instrument identifier returned for this account.
- `ALLOWED_ORIGIN`: optional website origin, e.g. https://your-vercel-domain.vercel.app. Default * during initial setup.

## Endpoints

- `GET /health`: service health and feed state.
- `GET /market?timeframe=M1`: latest 250 historical bid candles (plus last received tick).
- `WS /ws`: browser tick relay; no Exness credentials are exposed to the browser.

## Security

Never put API credentials in frontend code, GitHub, chat, or screenshots. Prefer an API key with read-only Trading scope and only the required account selected. Do not enable trading permissions for a chart-only feed. If credentials have been exposed, revoke and rotate the key.

## Deployment

Create a Railway service from this GitHub repository and set its Root Directory to `cloud-feed`. Add the variables above, deploy, and generate a public domain. Test `https://YOUR-DOMAIN/health` before connecting the frontend.

The feed service uses Exness API request signing (Ed25519), resolves the account Access Point through the Gateway, requests historical candles, and subscribes to the dedicated ticks WebSocket path.
