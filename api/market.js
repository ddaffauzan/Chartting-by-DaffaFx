export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store, no-cache, must-revalidate');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method==='OPTIONS') return res.status(204).end();
  if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
  const base=(process.env.EXNESS_FEED_URL||'').replace(/\/$/,'');
  if(!base) return res.status(503).json({live:false,provider:'Exness',error:'EXNESS_FEED_URL belum dipasang di Vercel.'});
  const map={'1':'M1','3':'M3','5':'M5','10':'M10','15':'M15','30':'M30','60':'H1','120':'H2','240':'H4','1D':'D1'};
  const timeframe=map[String(req.query?.timeframe||'1')]||'M1';
  try{
    const response=await fetch(base+'/market?timeframe='+encodeURIComponent(timeframe),{cache:'no-store',signal:AbortSignal.timeout(15000)});
    const data=await response.json();
    return res.status(response.status).json(data);
  }catch(e){
    return res.status(502).json({live:false,provider:'Exness',error:'Cloud feed tidak dapat dijangkau: '+e.message});
  }
}
