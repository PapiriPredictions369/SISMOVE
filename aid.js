// Vercel Serverless Function — ruta /api/aid
// GET    -> lista pública de puntos de acopio / ayuda verificada
// POST   -> agrega un punto; requiere x-editor-pass == process.env.EDITOR_PASSWORD
// DELETE -> elimina por id
// Almacén: Upstash (REDIS_URL / REDIS_TOKEN), clave "aid:items".

const KEY = "aid:items";
const REDIS_URL = process.env.REDIS_URL;
const REDIS_TOKEN = process.env.REDIS_TOKEN;

function validUrl(u){ if(!u) return true; try{ const x=new URL(u); return x.protocol==="http:"||x.protocol==="https:"; }catch{ return false; } }
async function kvGet(){
  if(!REDIS_URL||!REDIS_TOKEN) return [];
  const r = await fetch(`${REDIS_URL}/get/${KEY}`, { headers:{ Authorization:`Bearer ${REDIS_TOKEN}` }});
  if(!r.ok) return [];
  const j = await r.json();
  if(!j || !j.result) return [];
  try { return JSON.parse(j.result); } catch { return []; }
}
async function kvSet(items){
  await fetch(`${REDIS_URL}/set/${KEY}`, { method:"POST", headers:{ Authorization:`Bearer ${REDIS_TOKEN}` }, body: JSON.stringify(items) });
}
function num(v){ const n=parseFloat(v); return isFinite(n)?n:undefined; }

module.exports = async function handler(req, res){
  res.setHeader("cache-control","no-store");

  if(req.method === "GET"){
    try { return res.status(200).json({ items: await kvGet() }); }
    catch(e){ return res.status(200).json({ items: [], error:String(e) }); }
  }

  const pass = req.headers["x-editor-pass"] || "";
  if(!process.env.EDITOR_PASSWORD || pass !== process.env.EDITOR_PASSWORD){
    return res.status(401).json({ error:"Contraseña incorrecta o no configurada en el servidor." });
  }
  let body = req.body;
  if(typeof body === "string"){ try{ body = JSON.parse(body); }catch{ body = {}; } }
  body = body || {};
  if(body.__check) return res.status(400).json({ error:"Falta el nombre." });
  if(!REDIS_URL || !REDIS_TOKEN) return res.status(500).json({ error:"Falta el almacén (REDIS_URL / REDIS_TOKEN)." });

  if(req.method === "POST"){
    const name=(body.name||"").toString().trim().slice(0,120);
    const kind=(body.kind||"").toString().trim().slice(0,40);
    const address=(body.address||"").toString().trim().slice(0,180);
    const note=(body.note||"").toString().trim().slice(0,240);
    const url=(body.url||"").toString().trim();
    const lat=num(body.lat), lng=num(body.lng);
    if(!name) return res.status(400).json({ error:"Falta el nombre." });
    if(!validUrl(url)) return res.status(400).json({ error:"La fuente debe ser http(s) o quedar vacía." });
    const items = await kvGet();
    const it = { id: Date.now().toString(36)+Math.random().toString(36).slice(2,6), name, kind, address, note, url, createdAt: Date.now() };
    if(lat!==undefined && lng!==undefined){ it.lat=lat; it.lng=lng; }
    items.unshift(it);
    await kvSet(items.slice(0,200));
    return res.status(200).json({ items: await kvGet() });
  }
  if(req.method === "DELETE"){
    const items = (await kvGet()).filter(it => it.id !== body.id);
    await kvSet(items);
    return res.status(200).json({ items });
  }
  return res.status(405).json({ error:"Método no permitido." });
};
