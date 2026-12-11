export default function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
  const base=(process.env.EXNESS_FEED_URL||'').replace(/\/$/,'');
  if(!base) return res.status(503).json({ready:false,error:'EXNESS_FEED_URL belum dipasang di Vercel.'});
  return res.status(200).json({ready:true,base});
}
