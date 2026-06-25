# Sismos Venezuela — Monitor en vivo

App web (PWA, funciona sin conexión) con datos sísmicos oficiales del USGS para Venezuela.
**Informa, no predice.** No publica cifras sin fuente.

## Archivos
- `index.html` — página pública
- `dashboard.html` — panel del editor (ruta `/dashboard`)
- `functions/api/news.js` — backend (Cloudflare Pages Function) para las declaraciones verificadas
- `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png` — PWA / offline

---

## Opción A — Solo la parte pública (sin panel), lista en 2 minutos
La página funciona sola: sismos en vivo, mapa, réplicas, emergencias y guías. La sección de noticias del editor queda oculta hasta que actives el backend (Opción B).

```powershell
npm i -g wrangler
cd C:\ruta\del\proyecto
wrangler pages deploy . --project-name sismos-venezuela
```
Te da una URL `https://...pages.dev`. Eso es todo para la parte pública.

---

## Opción B — Activar el panel `/dashboard` con contraseña (gratis, ~5 min)
Necesario solo si quieres publicar declaraciones verificadas en vivo sin redeploy.

1. **Crea el almacén KV** (una vez):
   ```powershell
   wrangler kv namespace create NEWS
   ```
   Copia el `id` que imprime.

2. **Enlaza el KV al proyecto Pages**:
   En el panel de Cloudflare → Workers & Pages → tu proyecto `sismos-venezuela` → Settings → **Functions → KV namespace bindings** → Add:
   - Variable name (binding): `NEWS`
   - KV namespace: el que creaste

3. **Pon la contraseña como secreto del servidor**:
   Mismo proyecto → Settings → **Environment variables** → Add (Production):
   - Name: `EDITOR_PASSWORD`
   - Value: *(tu contraseña, larga y única)*
   - Márcala como **Encrypt** (secreto).

4. **Redeploy** para que tome el binding y el secreto:
   ```powershell
   wrangler pages deploy . --project-name sismos-venezuela
   ```

5. Entra a `https://tu-sitio.pages.dev/dashboard`, escribe la contraseña y publica.
   Cada publicación necesita un **titular + enlace de fuente**. Aparece al instante en la página pública (la propagación global del KV puede tardar unos segundos).

### Seguridad — lo que es y lo que no es
- La contraseña vive **solo en el servidor** (variable de entorno), no en el código que descarga el navegador. Eso sí es real.
- Las **lecturas** (`GET /api/news`) son públicas a propósito: es la noticia ya publicada.
- Las **escrituras** (publicar/eliminar) exigen la contraseña. Si no configuraste `EDITOR_PASSWORD`, el servidor rechaza toda escritura (fail-closed).
- No metas nada secreto en las noticias. Todo lo publicado es público.

---

## Notas
- Los números de emergencia **nacionales** (171 / 911 / 0800-PCIVIL1) son los seguros. Los **regionales** provienen de listas comunitarias: verifica los críticos (Yaracuy/Falcón) con Protección Civil antes de difundir masivamente.
- Regla editorial: cifras de víctimas solo con conteo oficial. El "100.000" que circula es una **estimación del modelo PAGER del USGS**, no un conteo real.
- Datos sísmicos: USGS FDSN, en vivo, con CORS. Horas en VET (UTC−4).

> No es una fuente oficial del Estado. Verifica toda información con las autoridades.
