export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, no-cache, must-revalidate');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method==='OPTIONS') return res.status(204).end();
  if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
  return res.status(503).json({
    live:false,
    provider:'not-configured',
    error:'Cloud market-data provider belum dihubungkan. Tidak ada harga simulasi yang ditampilkan sebagai live.'
  });
}
