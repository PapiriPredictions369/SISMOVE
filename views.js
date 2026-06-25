// Vercel Serverless Function — ruta /api/views
// POST -> incrementa el contador (lo llama la página principal, una vez por sesión)
// GET  -> devuelve { total, today } (lo lee el panel /dashboard)
//
// Usa las mismas variables que /api/news: REDIS_URL y REDIS_TOKEN (Upstash REST).
// Cuenta cargas de página por sesión, no visitantes únicos absolutos.

const REDIS_URL = process.env.REDIS_URL;
const REDIS_TOKEN = process.env.REDIS_TOKEN;

// Fecha de Venezuela (UTC-4, sin horario de verano)
function veDate(){
  return new Date(Date.now() - 4*3600*1000).toISOString().slice(0,10);
}
async function cmd(path){
  if(!REDIS_URL || !REDIS_TOKEN) return null;
  const r = await fetch(`${REDIS_URL}/${path}`, { headers:{ Authorization:`Bearer ${REDIS_TOKEN}` }});
  if(!r.ok) return null;
  const j = await r.json();
  return j ? j.result : null;
}

module.exports = async function handler(req, res){
  res.setHeader("cache-control","no-store");
  const today = veDate();

  if(req.method === "POST"){
    // incrementa total y el día de hoy
    const total = await cmd(`incr/views:total`);
    const day   = await cmd(`incr/views:${today}`);
    return res.status(200).json({ total: Number(total)||0, today: Number(day)||0 });
  }

  // GET: solo lectura
  const total = await cmd(`get/views:total`);
  const day   = await cmd(`get/views:${today}`);
  return res.status(200).json({ total: Number(total)||0, today: Number(day)||0 });
};
