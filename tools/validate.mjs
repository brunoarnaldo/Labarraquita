/*  Validador automático del sitio estático — La Barraquita
 *  Ejecutar:  npm run check   (o  node tools/validate.mjs)
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://labarraquita.com.uy";

const errors = [];
function fail(msg){ errors.push(msg); }

function decodeEntities(s){
  return String(s)
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'");
}

function collectHtml(relDirs){
  const files = [];
  for(const top of ["index.html", "404.html"]){
    const p = path.join(ROOT, top);
    if(fs.existsSync(p)) files.push(top);
    else fail(`Falta archivo obligatorio: ${top}`);
  }
  function walk(dir){
    if(!fs.existsSync(dir)) return;
    for(const ent of fs.readdirSync(dir, { withFileTypes: true })){
      const full = path.join(dir, ent.name);
      if(ent.isDirectory()) walk(full);
      else if(ent.isFile() && ent.name.endsWith(".html")){
        files.push(path.relative(ROOT, full).replace(/\\/g, "/"));
      }
    }
  }
  for(const d of relDirs) walk(path.join(ROOT, d));
  return files.sort();
}

function fileToUrl(rel){
  if(rel === "index.html") return "/";
  if(rel === "404.html") return "/404.html";
  if(rel.endsWith("/index.html")) return "/" + rel.slice(0, -"index.html".length);
  return "/" + rel;
}

function urlExists(rawHref, pageRel){
  const clean = rawHref.split("#")[0].split("?")[0];
  if(!clean) return true;
  let targetRel;
  if(clean.startsWith("/")){
    targetRel = clean.slice(1);
  } else {
    const baseDir = path.posix.dirname(pageRel);
    targetRel = path.posix.normalize(baseDir === "." ? clean : path.posix.join(baseDir, clean));
  }
  if(!targetRel) return fs.existsSync(path.join(ROOT, "index.html"));
  const direct = path.join(ROOT, targetRel);
  if(fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  const asIndex = path.join(ROOT, targetRel, "index.html");
  if(fs.existsSync(asIndex) && fs.statSync(asIndex).isFile()) return true;
  return false;
}

function checkOffers(node, pageRel){
  if(!node || typeof node !== "object") return;
  if(Array.isArray(node)){
    for(const item of node) checkOffers(item, pageRel);
    return;
  }
  const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
  if(types.includes("Offer")){
    if(node.price === undefined || node.price === null || node.price === ""){
      fail(`${pageRel}: JSON-LD Offer sin campo price válido`);
    }
    if(!node.priceCurrency){
      fail(`${pageRel}: JSON-LD Offer sin priceCurrency`);
    }
  }
  for(const v of Object.values(node)) checkOffers(v, pageRel);
}

/* ── 1. Validar sintaxis JS ───────────────────────────────────────── */
for(const jsFile of ["js/app.js", "js/cart.js", "js/analytics.js", "js/rutas.js"]){
  const full = path.join(ROOT, jsFile);
  if(!fs.existsSync(full)){
    fail(`Falta archivo JS: ${jsFile}`);
    continue;
  }
  try{
    new vm.Script(fs.readFileSync(full, "utf8"), { filename: jsFile });
  }catch(err){
    fail(`Error de sintaxis en ${jsFile}: ${err.message}`);
  }
}

/* ── 2. Validar todas las páginas HTML ────────────────────────────── */
const htmlFiles = collectHtml(["catalogo", "marcas", "guias", "preguntas-frecuentes", "politica-de-devoluciones"]);
let jsonLdCount = 0;
let linkCount = 0;
let imgCount = 0;
let maxMetaLen = 0;

for(const rel of htmlFiles){
  const html = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const is404 = rel === "404.html";
  const expectedUrl = fileToUrl(rel);

  // Title
  const titleM = html.match(/<title>([^<]+)<\/title>/i);
  if(!titleM || !titleM[1].trim()) fail(`${rel}: falta <title>`);

  // Meta description
  const descM = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  if(!descM || !descM[1].trim()){
    fail(`${rel}: falta meta description`);
  } else {
    const desc = decodeEntities(descM[1].trim());
    if(desc.length > maxMetaLen) maxMetaLen = desc.length;
    if(desc.length > 160){
      fail(`${rel}: meta description demasiado larga (${desc.length} chars > 160)`);
    }
    if(!/[.!?…]$/.test(desc)){
      fail(`${rel}: meta description no termina con cierre limpio: "${desc.slice(-30)}"`);
    }
    if(/WhatsApp\s+092(?:\s+10)?\s*…$/i.test(desc)){
      fail(`${rel}: meta description corta el número de WhatsApp: "${desc.slice(-35)}"`);
    }
  }

  // Geo meta tags
  if(!/<meta\s+name="geo\.region"\s+content="UY-LA"/i.test(html)){
    fail(`${rel}: falta meta geo.region="UY-LA"`);
  }
  if(!/<meta\s+name="geo\.placename"/i.test(html)){
    fail(`${rel}: falta meta geo.placename`);
  }
  if(!/<meta\s+name="geo\.position"/i.test(html)){
    fail(`${rel}: falta meta geo.position`);
  }

  // Canonical (todas excepto 404)
  if(!is404){
    const canonM = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);
    if(!canonM){
      fail(`${rel}: falta link canonical`);
    } else if(canonM[1] !== SITE + expectedUrl){
      fail(`${rel}: canonical incorrecto (${canonM[1]} !== ${SITE + expectedUrl})`);
    }
  } else {
    if(!/<meta\s+name="robots"\s+content="noindex"/i.test(html)){
      fail(`404.html: falta meta robots noindex`);
    }
  }

  // Analytics defer
  if(!/<script\s+defer\s+src="\/js\/analytics\.js"><\/script>/i.test(html)){
    fail(`${rel}: analytics.js debe cargarse con defer`);
  }

  // Broken Google review URL check
  if(html.includes("placeid=&")){
    fail(`${rel}: contiene URL de reseña de Google rota (placeid=&)`);
  }

  // JSON-LD parse & Offer check
  const ldRe = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi;
  let m;
  let pageLd = 0;
  while((m = ldRe.exec(html)) !== null){
    pageLd++;
    jsonLdCount++;
    try{
      const parsed = JSON.parse(m[1]);
      checkOffers(parsed, rel);
    }catch(err){
      fail(`${rel}: JSON-LD inválido: ${err.message}`);
    }
  }
  if(!is404 && pageLd === 0) fail(`${rel}: no tiene bloque JSON-LD`);

  // Internal href check
  const hrefRe = /\bhref="([^"]+)"/gi;
  while((m = hrefRe.exec(html)) !== null){
    const href = m[1];
    if(/^(https?:|mailto:|tel:|#|javascript:)/i.test(href)) continue;
    linkCount++;
    if(!urlExists(href, rel)){
      fail(`${rel}: enlace interno roto -> ${href}`);
    }
  }

  // Local img src check
  const srcRe = /<img\b[^>]*\bsrc="([^"]+)"/gi;
  while((m = srcRe.exec(html)) !== null){
    const src = m[1];
    if(/^(https?:|data:)/i.test(src)) continue;
    imgCount++;
    if(!urlExists(src, rel)){
      fail(`${rel}: imagen rota -> ${src}`);
    }
  }
}

/* ── 3. Paridad de sitemap.xml ────────────────────────────────────── */
const sitemapPath = path.join(ROOT, "sitemap.xml");
let sitemapLocs = [];
if(!fs.existsSync(sitemapPath)){
  fail("Falta sitemap.xml");
} else {
  const xml = fs.readFileSync(sitemapPath, "utf8");
  sitemapLocs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const imgLocs = [...xml.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1]);

  const diskUrls = new Set(htmlFiles.filter((f) => f !== "404.html").map((f) => SITE + fileToUrl(f)));
  const mapUrls = new Set(sitemapLocs);

  if(sitemapLocs.length !== mapUrls.size){
    fail("sitemap.xml contiene URLs duplicadas");
  }
  for(const u of mapUrls){
    if(!diskUrls.has(u)) fail(`sitemap.xml apunta a página inexistente: ${u}`);
  }
  for(const u of diskUrls){
    if(!mapUrls.has(u)) fail(`Página en disco ausente en sitemap.xml: ${u}`);
  }
  for(const iu of imgLocs){
    if(!iu.startsWith(SITE + "/")){
      fail(`sitemap.xml image:loc fuera de dominio: ${iu}`);
    } else {
      const relImg = iu.slice(SITE.length + 1);
      if(!fs.existsSync(path.join(ROOT, relImg))){
        fail(`sitemap.xml image:loc inexistente: ${relImg}`);
      }
    }
  }
}

/* ── 4. Archivos GEO, seguridad y redirecciones ───────────────────── */
const rutasSrc = fs.readFileSync(path.join(ROOT, "js/rutas.js"), "utf8");
const rutasObj = JSON.parse(rutasSrc.match(/window\.LB_RUTAS\s*=\s*(\{[\s\S]*?\});/)[1]);
const productUrls = Object.values(rutasObj);

for(const reqFile of ["llms.txt", "llms-full.txt", "feed-productos.xml", "robots.txt", "_headers", "_redirects", "404.html", "js/cart.js"]){
  const p = path.join(ROOT, reqFile);
  if(!fs.existsSync(p) || fs.readFileSync(p, "utf8").trim().length === 0){
    fail(`Archivo requerido faltante o vacío: ${reqFile}`);
  }
}

const subcatUrls = [
  "/catalogo/perros/cachorros/",
  "/catalogo/perros/razas-pequenas/",
  "/catalogo/perros/light-y-senior/",
  "/catalogo/perros/bolsas-grandes-economicas/",
  "/catalogo/gatos/castrados/",
  "/catalogo/gatos/piedras-sanitarias/"
];

for(const su of subcatUrls){
  const relFile = su.slice(1) + "index.html";
  const absFile = path.join(ROOT, relFile);
  if(!fs.existsSync(absFile)){
    fail(`Falta página de subcategoría obligatoria: ${relFile}`);
  } else {
    const html = fs.readFileSync(absFile, "utf8");
    const ldM = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if(ldM){
      try{
        const parsed = JSON.parse(ldM[1]);
        const types = new Set((parsed["@graph"] || []).map((n) => n["@type"]));
        for(const reqType of ["CollectionPage", "FAQPage", "BreadcrumbList"]){
          if(!types.has(reqType)) fail(`${relFile}: falta JSON-LD @type=${reqType}`);
        }
      }catch{}
    }
  }
}

if(fs.existsSync(path.join(ROOT, "llms.txt"))){
  const llmsTxt = fs.readFileSync(path.join(ROOT, "llms.txt"), "utf8");
  for(const su of subcatUrls){
    if(!llmsTxt.includes(SITE + su)){
      fail(`llms.txt no incluye la subcategoría: ${SITE + su}`);
    }
  }
}

if(fs.existsSync(path.join(ROOT, "llms-full.txt"))){
  const fullTxt = fs.readFileSync(path.join(ROOT, "llms-full.txt"), "utf8");
  for(const u of productUrls){
    if(!fullTxt.includes(SITE + u)){
      fail(`llms-full.txt no incluye el producto: ${SITE + u}`);
    }
  }
  for(const su of subcatUrls){
    if(!fullTxt.includes(SITE + su)){
      fail(`llms-full.txt no incluye la subcategoría: ${SITE + su}`);
    }
  }
}

/* ── 4b. Validar feed-productos.xml (Google Merchant Center) ──────── */
let feedItemsCount = 0;
const feedPath = path.join(ROOT, "feed-productos.xml");
if(fs.existsSync(feedPath)){
  const feedXml = fs.readFileSync(feedPath, "utf8");
  if(!feedXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')){
    fail("feed-productos.xml: falta cabecera XML UTF-8");
  }
  if(!feedXml.includes('<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">') || !feedXml.includes("</channel>") || !feedXml.includes("</rss>")){
    fail("feed-productos.xml: estructura RSS 2.0 / xmlns:g inválida");
  }
  if(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(feedXml)){
    fail("feed-productos.xml: contiene ampersand (&) sin escapar");
  }
  if(sitemapLocs.some((u) => u.endsWith("/feed-productos.xml"))){
    fail("sitemap.xml no debe incluir feed-productos.xml");
  }

  const appSrc = fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8");
  const productsArr = JSON.parse(appSrc.match(/var PRODUCTS\s*=\s*(\[[\s\S]*?\]);/)[1]);
  const expectedPriced = productsArr.filter((p) => p.price !== null && p.price !== undefined).length;

  const itemBlocks = [...feedXml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  feedItemsCount = itemBlocks.length;
  if(feedItemsCount !== expectedPriced){
    fail(`feed-productos.xml: cantidad de items (${feedItemsCount}) !== productos con precio (${expectedPriced})`);
  }

  const seenIds = new Set();
  for(const block of itemBlocks){
    const tag = (name) => {
      const m = block.match(new RegExp(`<${name}>([^<]*)</${name}>`));
      return m ? decodeEntities(m[1].trim()) : null;
    };
    const id = tag("g:id");
    const title = tag("g:title");
    const desc = tag("g:description");
    const link = tag("g:link");
    const img = tag("g:image_link");
    const avail = tag("g:availability");
    const cond = tag("g:condition");
    const price = tag("g:price");
    const ptype = tag("g:product_type");
    const gcat = tag("g:google_product_category");
    const weight = tag("g:shipping_weight");

    if(!id) fail("feed-productos.xml: item sin g:id");
    else if(seenIds.has(id)) fail(`feed-productos.xml: g:id duplicado (${id})`);
    else seenIds.add(id);

    if(!title) fail(`feed-productos.xml (${id}): falta g:title`);
    if(!desc) fail(`feed-productos.xml (${id}): falta g:description`);
    if(!link || !link.startsWith(SITE + "/")) fail(`feed-productos.xml (${id}): g:link inválido (${link})`);
    else if(!urlExists(link.slice(SITE.length), "feed-productos.xml")) fail(`feed-productos.xml (${id}): g:link inexistente (${link})`);
    if(!img || !img.startsWith(SITE + "/")) fail(`feed-productos.xml (${id}): g:image_link inválido (${img})`);
    else if(!fs.existsSync(path.join(ROOT, img.slice(SITE.length + 1)))) fail(`feed-productos.xml (${id}): g:image_link no existe en disco (${img})`);
    if(avail !== "in_stock") fail(`feed-productos.xml (${id}): g:availability inválido (${avail})`);
    if(cond !== "new") fail(`feed-productos.xml (${id}): g:condition inválido (${cond})`);
    if(!price || !/^\d+(?:\.\d{2})?\s+(?:UYU|USD)$/.test(price)) fail(`feed-productos.xml (${id}): g:price inválido (${price})`);
    if(!ptype) fail(`feed-productos.xml (${id}): falta g:product_type`);
    if(!gcat) fail(`feed-productos.xml (${id}): falta g:google_product_category`);
    if(weight !== null && !/^\d+(?:\.\d+)?\s+kg$/.test(weight)) fail(`feed-productos.xml (${id}): g:shipping_weight inválido (${weight})`);
  }
}

if(fs.existsSync(path.join(ROOT, "robots.txt"))){
  const robots = fs.readFileSync(path.join(ROOT, "robots.txt"), "utf8");
  for(const token of ["OAI-SearchBot", "PerplexityBot", "Claude-SearchBot", "Sitemap:", "llms.txt"]){
    if(!robots.includes(token)) fail(`robots.txt no incluye "${token}"`);
  }
}

if(fs.existsSync(path.join(ROOT, "_headers"))){
  const headers = fs.readFileSync(path.join(ROOT, "_headers"), "utf8");
  for(const token of ["Content-Security-Policy:", "Strict-Transport-Security:", "X-Content-Type-Options:", "Cache-Control:"]){
    if(!headers.includes(token)) fail(`_headers no incluye "${token}"`);
  }
}

if(fs.existsSync(path.join(ROOT, "_redirects"))){
  const redir = fs.readFileSync(path.join(ROOT, "_redirects"), "utf8");
  for(const token of [
    "/politica-de-devoluciones /politica-de-devoluciones/ 301",
    "/marcas/hiport-dog/ /marcas/hiprot-dog/ 301",
    "/catalogo/sanidad/antiparasitario-pipeta-pipeta/ /catalogo/sanidad/antiparasitario-pipeta/ 301"
  ]){
    if(!redir.includes(token)) fail(`_redirects no incluye "${token}"`);
  }
}

/* ── 5. Verificar que no queden directorios obsoletos ─────────────── */
for(const stale of [
  "marcas/hiport-dog",
  "catalogo/perros/hiport-dog-adultos-7-kg",
  "catalogo/perros/hiport-dog-adultos-20-kg",
  "catalogo/sanidad/antiparasitario-pipeta-pipeta"
]){
  if(fs.existsSync(path.join(ROOT, stale))){
    fail(`Quedó directorio obsoleto sin podar: ${stale}`);
  }
}

/* ── Resultado ────────────────────────────────────────────────────── */
if(errors.length){
  console.error(`VALIDACIÓN FALLIDA (${errors.length} errores):`);
  for(const e of errors) console.error("  - " + e);
  process.exit(1);
}

console.log("Validación OK (0 errores)");
console.log(`  Páginas HTML verificadas : ${htmlFiles.length}`);
console.log(`  Bloques JSON-LD válidos  : ${jsonLdCount}`);
console.log(`  Enlaces internos válidos : ${linkCount}`);
console.log(`  Imágenes locales válidas : ${imgCount}`);
console.log(`  Meta description máx.    : ${maxMetaLen} chars`);
console.log(`  URLs en sitemap.xml      : ${sitemapLocs.length}`);
console.log(`  Productos en llms-full   : ${productUrls.length}`);
console.log(`  Productos en feed XML    : ${feedItemsCount}`);
