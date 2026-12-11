// Honest status endpoint for the COMEX liquidity dashboard.
// Do not return synthetic/example depth. Connect a licensed CME feed server-side
// before setting connected=true and populating depth.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json({
    connected: false,
    source: 'CME Group — belum dikonfigurasi',
    marketTimestamp: null,
    receivedAt: null,
    bestBid: null,
    bestAsk: null,
    spread: null,
    depth: [],
    message: 'Feed CME belum terhubung. Diperlukan akun, entitlement/lisensi data, dan kredensial API resmi. Tidak ada angka order book simulasi.'
  });
};