export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, no-cache, must-revalidate');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method==='OPTIONS') return res.status(204).end();
  if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
  const base=process.env.MT5_BRIDGE_URL;
  const token=process.env.MT5_BRIDGE_TOKEN;
  if(!base) return res.status(503).json({live:false,error:'MT5 bridge belum dikonfigurasi. Tambahkan MT5_BRIDGE_URL pada environment variables.'});
  try{
    const u=new URL('/api/market',base);
    u.searchParams.set('symbol',String(req.query.symbol||'XAUUSD'));
    u.searchParams.set('timeframe',String(req.query.timeframe||'1'));
    const upstream=await fetch(u,{headers:token?{Authorization:'Bearer '+token}:{},cache:'no-store',signal:AbortSignal.timeout(5000)});
    const body=await upstream.text();
    res.status(upstream.status).type('application/json').send(body);
  }catch(e){res.status(502).json({live:false,error:'MT5 bridge tidak dapat dijangkau: '+e.message})}
}