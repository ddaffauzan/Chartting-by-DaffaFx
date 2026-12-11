// Free COMEX Gold futures quote proxy.
// GoldPrice.dev documents keyless gold futures access on the free tier with a 15-minute delay.
// This endpoint returns a quote/range only; it is NOT an order book or MBO/MBP feed.
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  try {
    const upstream = await fetch('https://api.goldprice.dev/v1/futures/XAU?exchange=COMEX', {
      headers: { 'Accept': 'application/json' }
    });
    if (!upstream.ok) {
      const body = await upstream.text();
      return res.status(502).json({
        connected: false,
        source: 'GoldPrice.dev — COMEX futures',
        error: 'Provider returned HTTP ' + upstream.status,
        detail: body.slice(0, 240)
      });
    }
    const q = await upstream.json();
    if (q.exchange !== 'COMEX' || !Number.isFinite(Number(q.price))) {
      return res.status(502).json({
        connected: false,
        source: 'GoldPrice.dev — COMEX futures',
        error: 'Response tidak berisi quote COMEX yang valid.'
      });
    }
    return res.status(200).json({
      connected: true,
      source: 'GoldPrice.dev',
      market: 'COMEX Gold Futures',
      symbol: 'GC',
      contractMonth: q.contract_month || null,
      mostTraded: q.most_traded === true,
      price: Number(q.price),
      bid: q.bid == null ? null : Number(q.bid),
      ask: q.ask == null ? null : Number(q.ask),
      dayHigh: q.day_high == null ? null : Number(q.day_high),
      dayLow: q.day_low == null ? null : Number(q.day_low),
      currency: q.currency || 'USD',
      unit: q.unit || 'troy_ounce',
      marketTimestamp: q.timestamp || null,
      delayed: q.delayed !== false,
      delayMinutes: 15,
      marketState: q.state || 'open',
      providerMessage: q.message || null,
      receivedAt: new Date().toISOString(),
      dataType: 'Delayed futures quote; no order-book depth'
    });
  } catch (error) {
    return res.status(502).json({
      connected: false,
      source: 'GoldPrice.dev — COMEX futures',
      error: 'Tidak dapat mengambil data provider.',
      detail: String(error && error.message || error).slice(0, 200)
    });
  }
};
