// Vercel Serverless Function — ruta /api/news
// GET    -> lista pública de declaraciones verificadas
// POST   -> agrega un ítem; requiere cabecera x-editor-pass == process.env.EDITOR_PASSWORD
// DELETE -> elimina por id; misma autenticación
//
// Variables de entorno en Vercel (Project > Settings > Environment Variables):
//   EDITOR_PASSWORD  -> tu contraseña (secreto)
//   REDIS_URL        -> URL REST de Upstash (https://xxxx.upstash.io)
//   REDIS_TOKEN      -> token REST de Upstash
// Sin EDITOR_PASSWORD, toda escritura se rechaza (fail-closed).

const KEY = "news:items";
const REDIS_URL = process.env.REDIS_URL;
const REDIS_TOKEN = process.env.REDIS_TOKEN;

function validUrl(u){ try{ const x=new URL(u); return x.protocol==="http:"||x.protocol==="https:"; }catch{ return false; } }

async function kvGet(){
  if(!REDIS_URL||!REDIS_TOKEN) return [];
  const r = await fetch(`${REDIS_URL}/get/${KEY}`, { headers:{ Authorization:`Bearer ${REDIS_TOKEN}` }});
  if(!r.ok) return [];
  const j = await r.json();
  if(!j || !j.result) return [];
  try { return JSON.parse(j.result); } catch { return []; }
}
async function kvSet(items){
  const r = await fetch(`${REDIS_URL}/set/${KEY}`, {
    method:"POST",
    headers:{ Authorization:`Bearer ${REDIS_TOKEN}` },
    body: JSON.stringify(items)
  });
  return r.ok;
}

module.exports = async function handler(req, res){
  res.setHeader("cache-control","no-store");

  if(req.method === "GET"){
    try { return res.status(200).json({ items: await kvGet() }); }
    catch(e){ return res.status(200).json({ items: [], error:String(e) }); }
  }

  // --- escrituras: requieren contraseña ---
  const pass = req.headers["x-editor-pass"] || "";
  if(!process.env.EDITOR_PASSWORD || pass !== process.env.EDITOR_PASSWORD){
    return res.status(401).json({ error:"Contraseña incorrecta o no configurada en el servidor." });
  }

  let body = req.body;
  if(typeof body === "string"){ try{ body = JSON.parse(body); }catch{ body = {}; } }
  body = body || {};

  // sonda de login del panel: si la contraseña es válida, devolvemos 400 (la trata como OK)
  if(body.__check) return res.status(400).json({ error:"Falta el titular." });

  if(!REDIS_URL || !REDIS_TOKEN){
    return res.status(500).json({ error:"Falta el almacén (REDIS_URL / REDIS_TOKEN) en Vercel." });
  }

  if(req.method === "POST"){
    const title=(body.title||"").toString().trim().slice(0,240);
    const url  =(body.url  ||"").toString().trim();
    const date =(body.date ||"").toString().trim().slice(0,20);
    const note =(body.note ||"").toString().trim().slice(0,280);
    if(!title) return res.status(400).json({ error:"Falta el titular." });
    if(!validUrl(url)) return res.status(400).json({ error:"La fuente debe ser un enlace http(s) válido." });
    const items = await kvGet();
    items.unshift({ id: Date.now().toString(36)+Math.random().toString(36).slice(2,6), title,url,date,note,createdAt:Date.now() });
    await kvSet(items.slice(0,100));
    return res.status(200).json({ items: await kvGet() });
  }

  if(req.method === "DELETE"){
    const items = (await kvGet()).filter(it => it.id !== body.id);
    await kvSet(items);
    return res.status(200).json({ items });
  }

  return res.status(405).json({ error:"Método no permitido." });
};
