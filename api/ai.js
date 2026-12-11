export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  const key=process.env.GEMINI_API_KEY;
  if(!key) return res.status(503).json({error:'GEMINI_API_KEY belum dipasang di Vercel.'});
  try{
    const {question,symbol='XAUUSD',timeframe='1',candles=[]}=req.body||{};
    const safeCandles=Array.isArray(candles)?candles.slice(-150):[];
    const prompt='Anda adalah DaffaFx AI, asisten analisis pasar yang objektif. Analisis hanya data yang diberikan. Jangan mengarang harga, berita, indikator, atau level. Jika data kurang, katakan. Bukan nasihat keuangan. Instrumen: '+symbol+'. Timeframe: '+timeframe+'. Pertanyaan: '+String(question||'Analisis market').slice(0,1200)+'. Data candle OHLCV terbaru (format JSON): '+JSON.stringify(safeCandles)+'. Berikan: ringkasan trend, struktur market, momentum yang dapat disimpulkan dari candle, level support/resistance hanya jika terlihat dari data, skenario bullish/bearish, invalidasi, dan risiko. Sebutkan keterbatasan data.';
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.25,maxOutputTokens:1000}}),signal:AbortSignal.timeout(20000)});
    const data=await response.json();
    if(!response.ok) return res.status(response.status).json({error:data.error?.message||'AI provider error'});
    const reply=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('\n')||'AI tidak mengembalikan jawaban.';
    res.status(200).json({reply,model:'gemini-2.5-flash'});
  }catch(e){res.status(502).json({error:'AI request gagal: '+e.message})}
}