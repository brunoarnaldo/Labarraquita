/*  Generador de páginas estáticas para SEO — La Barraquita
 *
 *  Lee los productos desde js/app.js (fuente única de verdad) y escribe:
 *    /catalogo/index.html                        → índice de todos los productos
 *    /catalogo/<categoria>/index.html            → 6 páginas de categoría
 *    /catalogo/<categoria>/<producto>/index.html → 1 ficha por producto
 *    /marcas/<marca>/index.html                  → páginas de marca (2+ productos)
 *    /sitemap.xml                                → todas las URLs
 *    /js/rutas.js                                → mapa id→URL que usa el catálogo
 *
 *  IMPORTANTE: cada vez que cambien precios, productos o fotos en js/app.js
 *  hay que volver a correr:  node tools/build-seo.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import DESCRIPCIONES from "./descripciones.mjs";
import FAQ from "./faq.mjs";
import GUIAS from "./guias.mjs";
import FICHAS from "./fichas.mjs";
import {
  bloquePrecio, bloqueRacion, bloqueFichaTecnica, bloqueComparativa,
  faqProducto, bloqueFaq, precioUnitario, parsePres, money,
  bloqueVariantes, familiaDe
} from "./contenido.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://labarraquita.com.uy";
const WA = "59892109806";
const TEL_WA = "092 109 806";
const HOY = new Date().toISOString().slice(0, 10);

/* ── 1. Datos ─────────────────────────────────────────────────────── */
const app = fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8");
const PRODUCTS = JSON.parse(app.match(/var PRODUCTS\s*=\s*(\[[\s\S]*?\]);/)[1]);
const IMGS = JSON.parse(app.match(/var IMGS\s*=\s*(\{[\s\S]*?\});/)[1]);

const CATS = {
  perro:   { slug:"perros",  label:"Perros",  footLabel:"Comida y raciones para perros",
             title: (n) => `Comida para perros y raciones en Uruguay (${n} precios) | La Barraquita`,
             ogTitle: "Comida para perros y raciones en Uruguay — La Barraquita",
             h1:"Comida y raciones para perros en Minas y todo Uruguay",
             tipo:"Alimento balanceado para perros",
             intro:"Trabajamos con las marcas líderes en comida para perros y raciones en Uruguay: Astro, Bravo, Frost, Equilibrio, Criolla, Connie, Old Prince, Pedigree, Golden y Nativa. Tenemos fórmulas para cachorros, adultos, razas pequeñas, razas grandes, light y senior, y bolsas grandes económicas de 20 a 35 kg con kilos de regalo." },
  gato:    { slug:"gatos",   label:"Gatos",   footLabel:"Comida y piedras para gatos",
             title: () => "Comida para gatos y piedras sanitarias | Precios Uruguay",
             ogTitle: "Comida para gatos y piedras sanitarias — La Barraquita",
             h1:"Comida para gatos, raciones y piedras sanitarias",
             tipo:"Alimento balanceado para gatos",
             intro:"Comida para gatos adultos y gatos castrados de las mejores marcas —Atacama, Frost, Golden, Premier, Nativa, Le Roy, Fámil, Equilibrio, Criolla y Connie— más la variedad más completa de piedras sanitarias para gatos en Minas. Vendemos por mayor y por menor, con envío en el día a todo Uruguay." },
  granja:  { slug:"granja",  label:"Granja",  footLabel:"Raciones para granja",
             title: () => "Raciones para granja (aves, cerdos, vacunos) | La Barraquita",
             ogTitle: "Raciones para animales de granja en Minas y Uruguay — La Barraquita",
             h1:"Raciones para animales de granja en Minas y Uruguay",
             tipo:"Ración para animales de granja",
             intro:"Somos los únicos avalados por el MGAP en la zona. Raciones para aves ponedoras, pollos parrilleros, vacunos, terneros, cerdos, lechones, ovinos y conejos, en bolsas de 25 kg, más suplementos proteicos y vitamínicos. Precios mayoristas para productores y comercios en Minas y todo Uruguay." },
  granos:  { slug:"granos",  label:"Granos",  footLabel:"Granos a granel",
             title: () => "Granos a granel (maíz, avena, arroz) 25 kg | La Barraquita",
             ogTitle: "Granos a granel: maíz, avena y arroz — La Barraquita",
             h1:"Granos a granel: maíz, avena y arroz por bolsa",
             tipo:"Grano e insumo a granel",
             intro:"Maíz entero, maíz quebrado, arroz en bolsa de 25 kg y avena para caballos en bolsa de 35 kg. Granos a granel para alimentar aves de corral, cerdos, vacunos y equinos, con entrega en el día en Minas y envíos a todo Uruguay." },
  cuidado: { slug:"sanidad", label:"Sanidad", footLabel:"Sanidad y antiparasitarios",
             title: () => "Sanidad animal y antiparasitarios (Simparica, pipetas) | Uruguay",
             ogTitle: "Sanidad animal y antiparasitarios — La Barraquita",
             h1:"Sanidad animal, antiparasitarios y control de plagas",
             tipo:"Producto de sanidad animal y control de plagas",
             intro:"Antiparasitarios internos y externos, pipetas, Simparica Trio para perros de 5 a 60 kg, mata pulgas y garrapatas, auxiliar educativo y venenos para hormigas y cucarachas. Envíos en el día en Minas y todo Uruguay; consultá siempre al veterinario por la dosis según el peso del animal." },
  harina:  { slug:"harinas", label:"Harinas", footLabel:"Harinas por bolsa",
             title: () => "Harina de trigo 000 y 0000 por bolsa 25 kg | La Barraquita",
             ogTitle: "Harina de trigo por bolsa de 25 kg y pack — La Barraquita",
             h1:"Harina de trigo por bolsa de 25 kg y por pack",
             tipo:"Harina de trigo",
             intro:"Harina de trigo 00, 000, 0000 e integral en bolsas de 25 kg, y packs de 12 unidades de Harina Uruguay y Primor. Precios mayoristas para panaderías, pizzerías y comercios de Minas y todo Uruguay." }
};

/* Marcas que valen una página propia (se generan solo si tienen 2+ productos) */
const MARCAS = [
  { nombre:"Astro", re:/^astro\b/i,
    desc:"Astro es la línea premium especial de Supra: raciones con proteína de alta calidad, cuidado de piel y pelaje y salud oral. Tiene fórmulas específicas para adultos, razas pequeñas y perros senior mayores de 7 años, con croqueta adaptada a cada etapa. Es una de las marcas que más recomendamos cuando se busca calidad sin irse a lo más caro del mercado." },
  { nombre:"Bravo", re:/^bravo\b/i,
    desc:"Bravo es una ración de muy buena relación precio–calidad con línea completa: Original para adultos, Baby para cachorros, Light para control de peso y Razas Pequeñas con croqueta chica. La mayoría de sus presentaciones vienen con kilos de regalo, lo que la hace muy conveniente para casas con más de un perro." },
  { nombre:"Frost", re:/^frost\b/i,
    desc:"Frost es una ración premium con fórmulas por etapa y tamaño: cachorros, razas pequeñas, razas grandes, light y una línea para gatos castrados. Se destaca por la digestibilidad, el cuidado articular en razas grandes y el control de calorías en las versiones light." },
  { nombre:"Criolla", re:/^criolla\b/i,
    desc:"Criolla es la ración económica más vendida del mostrador: alimento completo para perros adultos, cachorros y gatos a un precio muy accesible. Sus combos XL (25 kg + 7 kg en perros, 7 kg que rinden 10 kg en gatos) son la opción más rendidora del catálogo." },
  { nombre:"Connie", re:/^connie\b/i,
    desc:"Connie es una marca uruguaya de raciones para perros y gatos adultos, con buena aceptación y precio justo, en presentaciones de 8, 9 y 25 kg. También fabrica una piedra sanitaria económica para la bandeja de todos los días." },
  { nombre:"Equilibrio", re:/^equilibrio\b/i,
    desc:"Equilibrio es una ración super premium de Total Alimentos, con proteínas de alta calidad, prebióticos para la digestión y cuidado dental. Tiene fórmulas para razas pequeñas, razas medianas y gatos adultos. Al ser más concentrada, el perro come menos gramos por día." },
  { nombre:"Le Roy", re:/^le roy\b/i,
    desc:"Le Roy Premium es una ración para gatos adultos con sabores de alta aceptación, como pescado (Cocktail do Mar) y carne, en bolsas de 10,1 kg. Buena opción para gatos exigentes que rechazan otras raciones." },
  { nombre:"Prot", re:/^prot\b/i,
    desc:"Prot es una ración estándar para perros y gatos adultos, con nutrición completa a un precio accesible. La presentación de 20 kg + 3 kg de regalo es una de las más elegidas para el día a día." },
  { nombre:"Fámil Premium", re:/^f[áa]mil\b/i,
    desc:"Fámil Premium es una ración premium para perros y gatos adultos de todas las razas, alimento completo y balanceado con kilo de regalo en la versión para gatos." },
  { nombre:"Atacama", re:/^atacama\b/i,
    desc:"Atacama es una ración premium con una línea para perros adultos y una fórmula específica para gatos castrados, pensada para controlar el peso y cuidar el tracto urinario después de la castración." },
  { nombre:"Nhock", re:/^nhock\b/i,
    desc:"Nhock Premium es una ración brasileña para perros adultos de todas las razas. Su combo de 25 kg + 10 kg de regalo es una de las mejores relaciones precio por kilo en ración premium." },
  { nombre:"Oriunda", re:/^oriunda\b/i,
    desc:"Oriunda es una ración estándar para perros adultos, con buen rendimiento y precio accesible, en bolsas de 7 kg y de 20 kg + 2 kg de regalo." },
  { nombre:"Hiprot Dog", re:/^hiprot dog\b/i,
    desc:"Hiprot Dog es una ración para perros adultos de todas las razas, alimento completo y balanceado, en bolsas de 7 y 20 kg." },
  { nombre:"Macanudo", re:/^macanudo\b/i,
    desc:"Macanudo es una ración económica para perros y gatos adultos, en bolsas chicas de 5 y 7 kg, práctica para un solo animal." },
  { nombre:"Golden", re:/^golden\b/i,
    desc:"Golden es la línea de PremieRpet, con fórmulas de ingredientes naturales para perros adultos (Special), perros de 7 años o más (Senior) y gatos castrados. Es una ración premium brasileña de croqueta bien aceptada, que en las presentaciones grandes suele venir con balde de regalo." },
  { nombre:"Nativa", re:/^nativa\b/i,
    desc:"Nativa Premium Especial es la línea nueva de Raval, hecha con ingredientes naturales y sin colorantes ni aromatizantes artificiales. Tiene fórmulas para cachorros, adultos de todas las razas, adultos de razas pequeñas, perros senior o con sobrepeso (Senior & Light) y gatos adultos castrados, todas en bolsa de 7,5 kg." },
  { nombre:"Simparica", re:/^simparica\b/i,
    desc:"Simparica Trio es el antiparasitario mensual de Zoetis en comprimido masticable: protege contra pulgas, garrapatas, gusano del corazón y parásitos intestinales en una sola toma. Viene en cuatro presentaciones según el peso del perro, de 5 a 60 kg. Consultá con tu veterinario la dosis correcta." }
];

/* Marcas sin página propia: van al "brand" del marcado Product (Google avisa si
   falta) y al renglón sobre el título, sin enlace. Las que no están en el nombre
   del producto salen de la bolsa de la foto, confirmadas por el cliente el
   2026-09-26. Los granos a granel y los genéricos de sanidad quedan sin marca. */
const OTRAS_MARCAS = [
  { nombre:"Hiprot", re:/^hiprot\b/i },
  { nombre:"Premier", re:/^premier\b/i },
  { nombre:"Monkcat", re:/^monkcat\b/i },
  { nombre:"Stonecat", re:/^stonecat\b/i },
  { nombre:"Trigato", re:/^trigato\b/i },
  { nombre:"The Best", re:/^the best\b/i },
  { nombre:"Sepicat", re:/^sepicat\b/i },
  { nombre:"Old Prince", re:/^old prince\b/i },
  { nombre:"Falucho", re:/^falucho\b/i },
  { nombre:"Bandido's", re:/^bandido/i },
  { nombre:"Fridy", re:/^fridy\b/i },
  { nombre:"Nero", re:/^nero\b/i },
  { nombre:"Pedigree", re:/^pedigree\b/i },
  { nombre:"Gran Plus", re:/^gran plus\b/i },
  { nombre:"Natural Dog", re:/^natural dog\b/i },
  { nombre:"Lager", re:/^lager\b/i },
  { nombre:"Primocão", re:/^primoc[aã]o/i },
  { nombre:"Dogui", re:/^dogui\b/i },
  { nombre:"Charrua", re:/^charr[uú]a\b/i },
  { nombre:"The Golden Choice", re:/^the golden choice\b/i },
  { nombre:"Rex", re:/^rex\b/i },
  { nombre:"Vagoneta", re:/^vagoneta\b/i },
  { nombre:"Estampa", re:/^estampa\b/i },
  { nombre:"Finn", re:/^finn\b/i },
  { nombre:"Uruguay", re:/^harina uruguay\b/i },
  { nombre:"Primor", re:/^harina primor\b/i },
  { nombre:"Racionísima", ids:["f01","f02","f03","f04","f05","f06","f07","f08","f09","f10","f11","f12","f13"] },
  { nombre:"San José", ids:["h01","h02","h03","h04","h05"] },
  { nombre:"Vetnil", ids:["f14","f15"] }
];

/* ── 2. Utilidades ────────────────────────────────────────────────── */
function slug(s){
  return String(s)
    .replace(/\+/g, " mas ")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’´`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
function esc(s){
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function escXml(s){
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function fmtUYU(n){ return "$ " + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
function fmtUSD(n){ return "US$ " + n.toFixed(2).replace(".", ","); }
function precio(p){
  if(p.price === null || p.price === undefined) return "Consultar";
  return p.cur === "USD" ? fmtUSD(p.price) : fmtUYU(p.price);
}
function waHref(texto){
  return "https://wa.me/" + WA + "?text=" + encodeURIComponent(texto);
}
function metaDesc(text, max = 160){
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if(clean.length <= max) return clean;
  const sub = clean.slice(0, max);
  const lastSentence = Math.max(sub.lastIndexOf(". "), sub.lastIndexOf("! "), sub.lastIndexOf("? "));
  if(lastSentence >= 110) return sub.slice(0, lastSentence + 1).trim();
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  let head = (space > 60 ? cut.slice(0, space) : cut).replace(/[\s,;:–—·\-(\/]+$/g, "");
  // Evita cortar dejando una preposición, artículo o conjunción colgada al final
  const STOP = /^(de|del|la|el|los|las|un|una|unos|unas|y|e|o|u|para|por|con|sin|en|a|al|que|su|sus)$/i;
  const words = head.split(" ");
  while(words.length > 4 && STOP.test(words[words.length - 1])){
    words.pop();
  }
  head = words.join(" ").replace(/[\s,;:–—·\-(\/]+$/g, "");
  return head + "…";
}
const escritos = new Set();
function write(rel, html){
  const normRel = rel.replace(/\\/g, "/");
  escritos.add(normRel);
  const dest = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, html, "utf8");
}
function pruneDir(relDir){
  const absDir = path.join(ROOT, relDir);
  if(!fs.existsSync(absDir)) return 0;
  let removed = 0;
  function walk(dir){
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for(const ent of entries){
      const full = path.join(dir, ent.name);
      if(ent.isDirectory()){
        walk(full);
        if(fs.readdirSync(full).length === 0){
          fs.rmdirSync(full);
        }
      } else if(ent.isFile() && ent.name.endsWith(".html")){
        const rel = path.relative(ROOT, full).replace(/\\/g, "/");
        if(!escritos.has(rel)){
          fs.unlinkSync(full);
          removed++;
        }
      }
    }
  }
  walk(absDir);
  return removed;
}

/* ── 3. Modelo enriquecido ────────────────────────────────────────── */
const usados = new Set();
const items = PRODUCTS.map(function(p){
  const cat = CATS[p.cat];
  const nameSlug = slug(p.name);
  const presSlug = p.pres ? slug(p.pres) : "";
  const dupPres = !!(presSlug && (nameSlug === presSlug || nameSlug.endsWith("-" + presSlug)));
  const base = presSlug && !dupPres ? slug(p.name + " " + p.pres) : nameSlug;
  let s = base, n = 2;
  while(usados.has(cat.slug + "/" + s)){ s = base + "-" + (n++); }
  usados.add(cat.slug + "/" + s);
  const marca = MARCAS.find(function(m){ return m.re.test(p.name); });
  const otra = marca ? null : OTRAS_MARCAS.find(function(m){
    return m.ids ? m.ids.includes(p.id) : m.re.test(p.name);
  });
  const esPiedra = /piedra|sanitaria/i.test(p.name);
  return {
    ...p,
    cat_slug: cat.slug,
    cat_label: cat.label,
    esPiedra: esPiedra,
    tipo: esPiedra ? "Piedra sanitaria para gatos" : cat.tipo,
    slug: s,
    url: "/catalogo/" + cat.slug + "/" + s + "/",
    img: IMGS[p.img] ? "/" + IMGS[p.img] : null,
    titulo: p.pres && !dupPres ? p.name + " " + p.pres : p.name,
    marca: marca ? marca.nombre : null,
    marcaSinPagina: otra ? otra.nombre : null,
    precio: precio(p),
    desc: DESCRIPCIONES[p.id] || ""
  };
});
const porCat = {};
items.forEach(function(it){ (porCat[it.cat] = porCat[it.cat] || []).push(it); });

/* Ficha técnica por SKU: fichas.mjs se indexa por fórmula, acá se expande
   a cada bolsa que la comparte. */
const fichaDe = {};
Object.values(FICHAS).forEach(function(f){
  f.ids.forEach(function(id){ fichaDe[id] = f; });
});

/* Presentaciones hermanas: mismo producto, distinta bolsa. Se agrupan por
   nombre + categoría, que es lo que distingue una fórmula en el catálogo. */
const porLinea = {};
items.forEach(function(it){
  const k = it.cat + "|" + it.name.toLowerCase();
  (porLinea[k] = porLinea[k] || []).push(it);
});
function hermanosDe(it){
  return (porLinea[it.cat + "|" + it.name.toLowerCase()] || [])
    .filter(function(o){ return o.id !== it.id; });
}

/* Familias dosificadas por peso del animal (antiparasitarios). */
const porFamilia = {};
items.forEach(function(it){
  if(it.cat !== "cuidado") return;
  const base = familiaDe(it.name);
  if(base === it.name) return;              // sin franja entre paréntesis
  (porFamilia[base] = porFamilia[base] || []).push(it);
});

const marcas = MARCAS.map(function(m){
  const lista = items.filter(function(it){ return it.marca === m.nombre; });
  return { ...m, slug: slug(m.nombre), url: "/marcas/" + slug(m.nombre) + "/", items: lista };
}).filter(function(m){ return m.items.length >= 2; });

/* Subcategorías de alta intención comercial (generadas automáticamente desde PRODUCTS) */
const SUBCATS = [
  {
    cat: "perro",
    slug: "cachorros",
    label: "Comida para cachorros",
    chipLabel: "Cachorros",
    title: "Comida para perros cachorros: precios en Uruguay | La Barraquita",
    ogTitle: "Comida para perros cachorros: precios en Uruguay — La Barraquita",
    h1: "Comida para perros cachorros",
    desc: "Comida y raciones para perros cachorros en Uruguay: Bravo Baby, Frost, Criolla y Nativa con precios actualizados y envío en el día en Minas y todo el país.",
    intro: "Fórmulas específicas para cachorros en etapa de crecimiento: mayor proteína, energía, calcio y fósforo balanceados, y croqueta adaptada a bocas chicas. Compará precio por bolsa y por kilo en nuestras líneas económicas, estándar y premium.",
    consejoH2: "Cómo elegir comida para un cachorro",
    consejoHtml: `<p>Los cachorros necesitan comer proporcionalmente más energía y proteínas que un perro adulto. Hasta los 4 meses conviene repartir la ración diaria en 3 o 4 comidas; de los 4 meses al año, en 2 o 3 comidas. En razas grandes conviene mantener la fórmula de cachorro hasta los 12–18 meses.</p><p>Mirá nuestras guías <a href="/guias/que-racion-elegir-adulto-cachorro-senior-light/">qué ración elegir según edad y tamaño</a> y <a href="/guias/cuanta-racion-darle-a-un-perro-por-dia/">cuánta ración darle a un perro por día</a>.</p>`,
    filter: (it) => it.cat === "perro" && /cachorr|baby/i.test(it.name),
    faq: (lista, stats) => [
      {
        q: "¿Cuánto sale la comida para perros cachorros en Uruguay?",
        a: `Tenemos ${lista.length} opciones de comida para cachorros desde ${stats.minPrecio} (desde ${stats.minPpk} por kilo), con marcas como Criolla, Bravo Baby, Frost y Nativa.`
      },
      {
        q: "¿Hasta qué edad conviene darle ración para cachorros a un perro?",
        a: "En razas pequeñas y medianas suele darse hasta los 10 a 12 meses. En razas grandes o gigantes conviene continuar hasta los 12 a 18 meses para acompañar el desarrollo óseo y articular."
      },
      {
        q: "¿Hacen envíos de comida para cachorros en Minas y todo Uruguay?",
        a: "Sí: entregamos en el día sin costo en Minas y en menos de 24 horas en Lavalleja y todo el Uruguay con flota propia. Pedí por WhatsApp al 092 109 806."
      }
    ]
  },
  {
    cat: "perro",
    slug: "razas-pequenas",
    label: "Perros razas pequeñas",
    chipLabel: "Razas pequeñas",
    title: "Comida para perros razas pequeñas: precios Uruguay | La Barraquita",
    ogTitle: "Comida para perros razas pequeñas: precios en Uruguay — La Barraquita",
    h1: "Comida para perros de razas pequeñas",
    desc: "Raciones y comida para perros de razas pequeñas en Uruguay: croqueta chica de Astro, Bravo, Frost, Equilibrio y Nativa con envío en el día a todo el país.",
    intro: "Los perros chicos tienen metabolismo más rápido y mandíbula pequeña: necesitan croqueta chica, fácil de masticar, y mayor concentración energética. Acá reunimos todas nuestras raciones para razas pequeñas con precios actualizados y costo por kilo.",
    consejoH2: "Qué buscar en una ración para razas pequeñas",
    consejoHtml: `<p>Además del tamaño reducido de la croqueta, las líneas de razas pequeñas suelen incorporar cuidado dental (los perros chicos acumulan sarro con facilidad) y alta digestibilidad para heces más firmes y con menos olor en casas o apartamentos. Si tenés un solo perro de menos de 10 kg, las bolsas de 7 a 10 kg se conservan más frescas hasta el final.</p><p>Leé también <a href="/guias/que-racion-elegir-adulto-cachorro-senior-light/">cómo elegir según edad y tamaño</a> y <a href="/guias/cuanta-racion-darle-a-un-perro-por-dia/">cuántos gramos dar por día</a>.</p>`,
    filter: (it) => it.cat === "perro" && /pequeñ|pequen|small/i.test(it.name),
    faq: (lista, stats) => [
      {
        q: "¿Qué marcas de comida para perros razas pequeñas tienen en stock?",
        a: `Contamos con ${lista.length} presentaciones para razas pequeñas de Astro, Bravo, Frost, Equilibrio y Nativa, en bolsas de 7 kg a 15 kg.`
      },
      {
        q: "¿Por qué conviene dar ración específica para razas pequeñas?",
        a: "Porque la croqueta es más chica para facilitar la masticación, aporta la densidad energética que necesita su metabolismo rápido y suele incluir beneficios para la salud bucal y el pelaje."
      },
      {
        q: "¿Cuánto dura una bolsa de 7 a 10 kg en un perro chico?",
        a: "Un perro de 5 kg come entre 80 y 120 gramos por día: una bolsa de 7 kg rinde alrededor de 2 meses, y una de 10 kg cerca de 3 meses."
      }
    ]
  },
  {
    cat: "perro",
    slug: "light-y-senior",
    label: "Perros light y senior",
    chipLabel: "Light y senior",
    title: "Comida light y senior para perros: precios Uruguay | La Barraquita",
    ogTitle: "Comida light y senior para perros: precios en Uruguay — La Barraquita",
    h1: "Comida light y senior para perros mayores o con sobrepeso",
    desc: "Comida light y senior para perros mayores de 7 años o con sobrepeso en Uruguay: Astro Senior, Golden Senior, Bravo Light, Frost Light y Nativa con envío.",
    intro: "Fórmulas bajas en calorías para perros castrados, sedentarios o con sobrepeso (línea Light) y raciones para perros mayores de 7 años (línea Senior) con soporte articular y croqueta adaptada. Compará presentaciones y precios por kilo.",
    consejoH2: "Cuándo pasar a comida light o senior",
    consejoHtml: `<p>A partir de los 7 años (o antes en razas grandes) baja el nivel de actividad y las articulaciones necesitan apoyo extra: una ración <b>senior</b> reduce las calorías y cuida dientes y movilidad. Para perros adultos castrados o con sobrepeso, una fórmula <b>light</b> aporta menos grasa y más fibra para mantener la saciedad sin perder masa muscular.</p><p>Consultá nuestra guía <a href="/guias/que-racion-elegir-adulto-cachorro-senior-light/">adulto, cachorro, senior o light: qué ración elegir</a> y verificá siempre el plan nutricional con tu veterinario.</p>`,
    filter: (it) => it.cat === "perro" && /light|senior/i.test(it.name),
    faq: (lista, stats) => [
      {
        q: "¿Cuál es la diferencia entre comida light y comida senior para perros?",
        a: "La línea light está pensada para bajar o controlar el peso (menos grasa y más fibra) en perros adultos sedentarios o castrados. La línea senior (7+) además de moderar calorías incorpora nutrientes orientados a las articulaciones y croqueta más fácil de masticar."
      },
      {
        q: "¿Cuánto sale la comida light o senior para perros en Uruguay?",
        a: `Tenemos ${lista.length} opciones de líneas light y senior desde ${stats.minPrecio} (${stats.minPpk} por kilo), en marcas como Bravo Light, Golden Senior, Astro Senior, Frost Light y Nativa Senior & Light.`
      },
      {
        q: "¿Cómo hacer el cambio a una ración light o senior?",
        a: "Mezclá la ración nueva con la anterior durante 7 días, subiendo la proporción de a poco para cuidar la digestión, y medí siempre la porción diaria según el peso objetivo de tu perro."
      }
    ]
  },
  {
    cat: "perro",
    slug: "bolsas-grandes-economicas",
    label: "Bolsas grandes económicas",
    chipLabel: "Bolsas grandes (20–35 kg)",
    title: "Comida para perros barata y bolsas grandes (20 a 35 kg) | Uruguay",
    ogTitle: "Comida para perros barata y bolsas grandes (20 a 35 kg) — La Barraquita",
    h1: "Comida para perros barata y bolsas grandes de 20 a 35 kg",
    desc: "Comida para perros barata y bolsas grandes de 20 a 35 kg en Uruguay ordenadas por menor precio por kilo. Combos con kilos de regalo y envío en el día.",
    intro: "Todas nuestras bolsas grandes de comida para perros (desde 20 kg hasta combos de 35 kg con kilos de regalo), ordenadas automáticamente de menor a mayor precio por kilo para que encuentres la opción más rendidora para perros grandes o casas con varios animales.",
    consejoH2: "Cómo ahorrar en comida para perros sin bajar calidad",
    consejoHtml: `<p>Comprar bolsas de 20 a 35 kg —especialmente los combos con 2, 3, 7 o 10 kg de regalo— reduce el precio por kilo entre 25 % y 45 % frente a bolsas chicas. Para conservarlas bien, mantené la bolsa original bien cerrada dentro de un recipiente con tapa en lugar fresco y seco.</p><p>Leé nuestra guía completa <a href="/guias/comida-para-perros-buena-y-rendidora-uruguay/">cómo elegir una comida para perros buena y rendidora en Uruguay</a>.</p>`,
    filter: (it) => it.cat === "perro" && (parsePres(it.pres).kg || 0) >= 20,
    sortByPpk: true,
    faq: (lista, stats) => [
      {
        q: "¿Cuál es la comida para perros más barata por kilo en bolsa grande?",
        a: `En esta selección de ${lista.length} bolsas de 20 a 35 kg los precios arrancan en ${stats.minPpk} por kilo (bolsas desde ${stats.minPrecio}), incluyendo combos con kilos bonificados como Oriunda 20+2 kg, Criolla 25+7 kg, Rex 25 kg, Prot 20+3 kg y Nhock 25+10 kg.`
      },
      {
        q: "¿Conviene comprar bolsas grandes de 20 a 35 kg con kilos de regalo?",
        a: "Sí, especialmente si tenés un perro mediano o grande o más de un perro: el ahorro por kilo respecto a bolsas de 7 u 8 kg suele ser del 25 % al 45 %, y en la tabla de arriba podés comparar el valor exacto por kilo."
      },
      {
        q: "¿Venden bolsas grandes de comida para perros por mayor y con envío?",
        a: "Sí, vendemos por menor y por mayor con flota propia: envío sin costo en el día en Minas y en menos de 24 horas al resto de Lavalleja y todo el Uruguay."
      }
    ]
  },
  {
    cat: "gato",
    slug: "castrados",
    label: "Gatos castrados",
    chipLabel: "Gatos castrados",
    title: "Comida para gatos castrados: precios en Uruguay | La Barraquita",
    ogTitle: "Comida para gatos castrados: precios en Uruguay — La Barraquita",
    h1: "Comida para gatos castrados y esterilizados",
    desc: "Comida para gatos castrados en Uruguay: Atacama, Golden, Premier, Frost y Nativa con control de peso y cuidado urinario. Precios y envío en el día.",
    intro: "Raciones formuladas especialmente para gatos adultos castrados o esterilizados: menos calorías para prevenir el sobrepeso y minerales controlados para cuidar el tracto urinario. Compará bolsas de 7,5 a 10,1 kg con precio por kilo.",
    consejoH2: "Por qué dar comida específica para gatos castrados",
    consejoHtml: `<p>Luego de la castración el gato reduce su gasto energético y tiende a acumular peso y beber menos agua, lo que eleva el riesgo de cálculos urinarios. Una fórmula para castrados equilibra calorías, fibra y minerales para proteger su salud a largo plazo.</p><p>Leé nuestra guía práctica <a href="/guias/comida-para-gatos-castrados-y-piedras-sanitarias/">comida para gatos adultos y castrados: qué ración y piedra sanitaria elegir</a>.</p>`,
    filter: (it) => it.cat === "gato" && /castrad/i.test(it.name),
    faq: (lista, stats) => [
      {
        q: "¿Cuánto sale la comida para gatos castrados en Uruguay?",
        a: `Tenemos ${lista.length} líneas de comida para gatos castrados desde ${stats.minPrecio} (desde ${stats.minPpk} por kilo), incluyendo Atacama, Golden, Premier, Frost y Nativa.`
      },
      {
        q: "¿Desde cuándo conviene pasar a comida para gatos castrados?",
        a: "Apenas se realiza la esterilización (en general a partir de los 6 meses en fórmulas aptas como Premier, o al llegar a la adultez según indicación veterinaria), haciendo una transición gradual de 7 días."
      },
      {
        q: "¿Cuánto dura una bolsa de 7,5 a 10 kg para un gato castrado?",
        a: "Un gato castrado de 4 kg consume entre 50 y 60 g diarios, por lo que una bolsa de 7,5 kg rinde cerca de 4 meses y una de 10 kg supera los 5 meses."
      }
    ]
  },
  {
    cat: "gato",
    slug: "piedras-sanitarias",
    label: "Piedras sanitarias",
    chipLabel: "Piedras sanitarias",
    title: "Piedras sanitarias para gatos: precios en Uruguay | La Barraquita",
    ogTitle: "Piedras sanitarias para gatos: precios en Uruguay — La Barraquita",
    h1: "Piedras sanitarias para gatos en Minas y Uruguay",
    desc: "Piedras sanitarias para gatos en Uruguay: aglomerantes y absorbentes (Stonecat, Monkcat, Sepicat, Connie, Trigato y The Best) desde $ 102 con envío.",
    intro: "Piedras sanitarias absorbentes y aglomerantes para la bandeja de tu gato, en presentaciones desde 1,8 kg hasta bolsas grandes de 6 kg. Elegí según control de olor, facilidad de limpieza y rendimiento.",
    consejoH2: "Cómo elegir la piedra sanitaria para tu gato",
    consejoHtml: `<p>Si buscás limpieza diaria rápida y menos desperdicio, una <b>piedra aglomerante</b> como <a href="/catalogo/gatos/stonecat-piedra-sanitaria-4-kg/">Stonecat</a> forma terrones compactos fáciles de retirar. Si preferís <b>absorbente mineral</b> rendidora, <a href="/catalogo/gatos/sepicat-piedra-sanitaria-6-kg/">Sepicat 6 kg</a> y <a href="/catalogo/gatos/monkcat-piedra-sanitaria-4-kg/">Monkcat 4 kg</a> ofrecen excelente relación precio–rendimiento.</p><p>Mirá todos los consejos en nuestra guía <a href="/guias/comida-para-gatos-castrados-y-piedras-sanitarias/">qué ración y piedra sanitaria elegir para tu gato</a>.</p>`,
    filter: (it) => it.cat === "gato" && /piedra/i.test(it.name),
    faq: (lista, stats) => [
      {
        q: "¿Cuánto salen las piedras sanitarias para gatos en La Barraquita?",
        a: `Tenemos ${lista.length} marcas de piedras sanitarias para gatos desde ${stats.minPrecio}, incluyendo The Best (1,8 kg), Monkcat (4 kg), Connie (3,8 L), Stonecat (4 kg), Trigato (2,5 kg) y Sepicat (6 kg).`
      },
      {
        q: "¿Cuál es la diferencia entre piedra sanitaria aglomerante y absorbente?",
        a: "La piedra aglomerante forma bloques compactos al mojarse que se sacan con la pala sin ensuciar el resto de la bandeja; la absorbente retiene la humedad y olores y se renueva por completo con mayor frecuencia a menor costo por bolsa."
      },
      {
        q: "¿Puedo pedir piedras sanitarias junto con la comida para gatos con envío?",
        a: "Sí: podés armar tu pedido combinado en la web o por WhatsApp al 092 109 806 y te lo llevamos en el día en Minas o en menos de 24 horas a todo Uruguay."
      }
    ]
  }
];

const subcats = SUBCATS.map(function(sc){
  const catObj = CATS[sc.cat];
  let lista = items.filter(sc.filter);
  if(sc.sortByPpk){
    lista = lista.slice().sort(function(a, b){
      const pa = precioUnitario(a), pb = precioUnitario(b);
      if(!pa && !pb) return 0;
      if(!pa) return 1;
      if(!pb) return -1;
      return pa.valor - pb.valor;
    });
  }
  const url = "/catalogo/" + catObj.slug + "/" + sc.slug + "/";
  if(items.some(function(it){ return it.url === url; })){
    throw new Error("Colisión de URL entre subcategoría y producto: " + url);
  }
  if(lista.length < 4){
    throw new Error(`Subcategoría ${url} tiene solo ${lista.length} productos (mínimo 4)`);
  }
  return { ...sc, cat_slug: catObj.slug, cat_label: catObj.label, url, items: lista };
});

/* ── 4. Plantilla base ────────────────────────────────────────────── */
function layout(o){
  const descClean = metaDesc(o.desc, 160);
  return `<!doctype html>
<html lang="es-UY">
<head>
<meta charset="utf-8">
<title>${esc(o.title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(descClean)}">
${o.noindex ? `<meta name="robots" content="noindex">\n` : ""}<meta name="theme-color" content="#5c1b26">
<meta name="geo.region" content="UY-LA">
<meta name="geo.placename" content="Minas, Lavalleja, Uruguay">
<meta name="geo.position" content="-34.3737;-55.2433">
<meta name="ICBM" content="-34.3737, -55.2433">
${o.noindex ? "" : `<link rel="canonical" href="${SITE}${o.url}">\n`}<link rel="icon" href="/img/brand-logo.png" type="image/png">
<link rel="apple-touch-icon" href="/img/brand-logo.png">
<meta property="og:type" content="${o.ogType || "website"}">
<meta property="og:site_name" content="La Barraquita">
<meta property="og:title" content="${esc(o.ogTitle || o.title)}">
<meta property="og:description" content="${esc(descClean)}">
<meta property="og:image" content="${SITE}${o.image || "/img/og-cover.jpg"}">
<meta property="og:url" content="${SITE}${o.url}">
<meta property="og:locale" content="es_UY">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.ogTitle || o.title)}">
<meta name="twitter:description" content="${esc(descClean)}">
<meta name="twitter:image" content="${SITE}${o.image || "/img/og-cover.jpg"}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@500;600;700&family=Libre+Franklin:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/pagina.css">
<!-- Google Analytics 4 + banner de cookies (el Measurement ID está en js/analytics.js) -->
<script defer src="/js/analytics.js"></script>
<script defer src="/js/cart.js"></script>
${o.jsonld ? `<script type="application/ld+json">
${JSON.stringify(o.jsonld, null, 2)}
</script>` : ""}
</head>
<body>

<div class="bar">Envíos en el día con flota propia a todo el país · <b>Únicos avalados por el MGAP</b></div>

<header class="top">
  <div class="wrap top-row">
    <a class="brandmark" href="/" aria-label="La Barraquita, inicio">
      <img class="brand-logo" src="/img/brand-logo.png" alt="La Barraquita — Raciones Balanceadas">
    </a>
    <nav class="pagenav" aria-label="Categorías">
      ${Object.values(CATS).map(function(c){
        return `<a href="/catalogo/${c.slug}/">${c.label}</a>`;
      }).join("\n      ")}
    </nav>
    <a class="btn-wa-top" href="${waHref("Hola La Barraquita! Vengo desde la web y quiero hacer un pedido.")}" target="_blank" rel="noopener">${TEL_WA}</a>
  </div>
</header>

${o.crumbs && o.crumbs.length ? `<nav class="crumbs" aria-label="Migas de pan">
  <div class="wrap">
    ${o.crumbs.map(function(c, i){
      const last = i === o.crumbs.length - 1;
      return last ? `<span aria-current="page">${esc(c.n)}</span>`
                  : `<a href="${c.u}">${esc(c.n)}</a><span class="sep">›</span>`;
    }).join("\n    ")}
  </div>
</nav>` : ""}

<main>
${o.body}
</main>

<footer>
  <div class="wrap foot-grid">
    <div>
      <div class="foot-wordmark">LA BARRAQUITA</div>
      <div class="foot-tagline">Raciones balanceadas</div>
      <p class="foot-p">Negocio familiar de Minas desde 2002. Raciones para perros, gatos y granja, granos, sanidad y harinas. Únicos avalados por el MGAP, con flota propia y envíos en el día a todo el país.</p>
    </div>
    <div>
      <h4>Catálogo</h4>
      <ul>
        <li><a href="/catalogo/">Todos los productos</a></li>
        ${Object.values(CATS).map(function(c){
          return `<li><a href="/catalogo/${c.slug}/">${esc(c.footLabel)}</a></li>`;
        }).join("\n        ")}
        <li><a href="/guias/">Guías y consejos</a></li>
        <li><a href="/preguntas-frecuentes/">Preguntas frecuentes</a></li>
        <li><a href="/politica-de-devoluciones/">Cambios y devoluciones</a></li>
      </ul>
    </div>
    <div>
      <h4>Búsquedas frecuentes</h4>
      <ul>
        ${subcats.map(function(sc){
          return `<li><a href="${sc.url}">${esc(sc.label)}</a></li>`;
        }).join("\n        ")}
      </ul>
      <h4 class="mt">Marcas</h4>
      <ul class="foot-marcas">
        ${marcas.map(function(m){
          return `<li><a href="${m.url}">${esc(m.nombre)}</a></li>`;
        }).join("\n        ")}
      </ul>
    </div>
    <div>
      <h4>Dónde estamos</h4>
      <p class="foot-p">Intendente Lois 523<br>Minas, Lavalleja</p>
      <h4 class="mt">Horarios</h4>
      <p class="foot-p">Lunes a viernes 8:00–12:30 y 14:00–18:30<br>Sábados 8:00–13:00</p>
      <h4 class="mt">Contacto</h4>
      <p class="foot-p">WhatsApp ${TEL_WA}<br>Teléfono <a href="tel:+59844424021">4442 4021</a></p>
    </div>
  </div>
  <div class="foot-bottom">
    <div class="wrap">
      <p>Los precios pueden variar; confirmá stock y valores al hacer tu pedido. Productos de granja y harinas expresados en dólares.</p>
      <span>© ${new Date().getFullYear()} La Barraquita · Minas, Lavalleja · <a href="#" data-cookie-prefs>Cookies</a></span>
    </div>
  </div>
</footer>

</body>
</html>
`;
}

/* Mismo @id que el PetStore declarado en index.html; se repite nombre y tipo
   para que cada ficha sea válida por sí sola en el validador de Google. */
const NEGOCIO = {
  "@type": ["PetStore", "Store"],
  "@id": SITE + "/#negocio",
  "name": "La Barraquita",
  "url": SITE + "/",
  "telephone": "+598 4442 4021",
  "areaServed": [
    { "@type": "City", "name": "Minas" },
    { "@type": "AdministrativeArea", "name": "Lavalleja" },
    { "@type": "Country", "name": "Uruguay" }
  ],
  "knowsAbout": [
    "Comida para perros",
    "Comida para gatos",
    "Piedras sanitarias para gatos",
    "Alimento balanceado en Minas, Lavalleja",
    "Forrajería y raciones al por mayor",
    "Raciones balanceadas para perros y gatos",
    "Insumos de granja",
    "Granos sueltos",
    "Sanidad animal",
    "Harinas por bolsa"
  ],
  "sameAs": [
    "https://instagram.com/raciones.labarraquita",
    "https://facebook.com/raciones.labarraquita",
    "https://www.google.com/maps?cid=9363126839758373840"
  ]
};

/* Política de devoluciones — la pide Google Merchant Center. El plazo tiene que
   coincidir con el que se cargue en Merchant Center y con el texto de la página
   /politica-de-devoluciones/ (sección 8d). Ley 17.250, art. 16: el mínimo legal
   para compras a distancia es de 5 días hábiles; 10 corridos lo cubre siempre. */
const DIAS_DEVOLUCION = 10;
const POLITICA_DEVOLUCION = {
  "@type": "MerchantReturnPolicy",
  "@id": SITE + "/politica-de-devoluciones/#politica",
  "url": SITE + "/politica-de-devoluciones/",
  "applicableCountry": "UY",
  "returnPolicyCountry": "UY",
  "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
  "merchantReturnDays": DIAS_DEVOLUCION,
  "returnMethod": ["https://schema.org/ReturnInStore", "https://schema.org/ReturnByMail"],
  "returnFees": "https://schema.org/FreeReturn",
  "refundType": "https://schema.org/FullRefund",
  "itemCondition": "https://schema.org/NewCondition"
};

/* Envío — sin costo en Minas y con costo variable al resto del país (según
   zona y volumen, faq.mjs). Google no admite zonas por ciudad ni departamento
   en Uruguay, solo el país entero, así que no hay forma de declarar el envío
   gratis de Minas sin que parezca gratis a todo el país: se declara destino y
   plazo, y shippingRate queda afuera. Plazo: en el día en Minas, menos de 24 h
   en el resto. */
const ENVIO = {
  "@type": "OfferShippingDetails",
  "shippingDestination": { "@type":"DefinedRegion", "addressCountry":"UY" },
  "deliveryTime": {
    "@type": "ShippingDeliveryTime",
    "handlingTime": { "@type":"QuantitativeValue", "minValue":0, "maxValue":0, "unitCode":"DAY" },
    "transitTime":  { "@type":"QuantitativeValue", "minValue":0, "maxValue":1, "unitCode":"DAY" }
  }
};

function breadcrumbLD(crumbs){
  return {
    "@type": "BreadcrumbList",
    "itemListElement": crumbs.map(function(c, i){
      return { "@type":"ListItem", "position": i + 1, "name": c.n, "item": SITE + c.u };
    })
  };
}

/* Las respuestas son las mismas que se ven en la página: el bloque de FAQ y
   este marcado salen del mismo array de preguntas. */
function faqLD(preguntas){
  if(!preguntas || !preguntas.length) return null;
  return {
    "@type": "FAQPage",
    "mainEntity": preguntas.map(function(p){
      return { "@type":"Question", "name": p.q, "acceptedAnswer": { "@type":"Answer", "text": p.a } };
    })
  };
}

/* Datos del producto para el evento view_item de GA4 (js/analytics.js) y carrito compartido (js/cart.js) */
function gaItemAttrs(it){
  const d = {
    "item-id": it.id, "item-name": it.name, "item-variant": it.pres,
    "item-category": it.cat_label, "item-brand": it.marca || it.marcaSinPagina,
    "item-price": it.price, "item-currency": it.cur, "item-img": it.img
  };
  return Object.keys(d)
    .filter(function(k){ return d[k] !== null && d[k] !== undefined && d[k] !== ""; })
    .map(function(k){ return `data-${k}="${esc(d[k])}"`; }).join(" ");
}

/* Tarjeta de producto reutilizable en índices */
function card(it){
  return `<li class="card">
        <a href="${it.url}">
          <span class="card-art">${it.flag ? `<span class="flag">${esc(it.flag)}</span>` : ""}${it.img ? `<img src="${it.img}" alt="${esc(it.titulo)} — ${esc(it.tipo)}" loading="lazy" decoding="async">` : ""}</span>
          <span class="card-cat">${esc(it.cat_label)}</span>
          <span class="card-name">${esc(it.name)}</span>
          ${it.pres ? `<span class="card-pres">${esc(it.pres)}</span>` : ""}
          <span class="card-price">${esc(it.precio)}</span>
        </a>
      </li>`;
}

/* Título SEO con intención comercial por categoría, evitando repeticiones */
function productTitle(it){
  const base = it.titulo;
  const suf = " | La Barraquita";
  let intent = "";
  if(it.cat === "perro"){
    intent = "Comida para perros";
  } else if(it.cat === "gato"){
    if(/piedra/i.test(base)) return `${base} para gatos${suf}`;
    intent = it.esPiedra ? "Piedra sanitaria para gatos" : "Comida para gatos";
  } else if(it.cat === "granja"){
    intent = /suplemento/i.test(base) ? "Granja" : "Ración granja";
  } else if(it.cat === "granos"){
    intent = "Granos a granel";
  } else if(it.cat === "cuidado"){
    if(/antiparasit/i.test(base)) intent = "Sanidad animal";
    else if(/simparica|pipeta|pulgas/i.test(base)) intent = "Antiparasitario";
    else intent = "Sanidad";
  } else if(it.cat === "harina"){
    intent = /harina/i.test(base) ? "Precio Uruguay" : "Harina";
  }
  const full = `${base} — ${intent}${suf}`;
  if(full.length <= 72) return full;
  const medium = `${it.name} — ${intent}${suf}`;
  if(medium.length <= 72) return medium;
  return `${it.name} | ${intent}`;
}

/* ── 5. Fichas de producto ────────────────────────────────────────── */
items.forEach(function(it){
  const crumbs = [
    { n:"Inicio", u:"/" },
    { n:"Catálogo", u:"/catalogo/" },
    { n:it.cat_label, u:"/catalogo/" + it.cat_slug + "/" },
    { n:it.titulo, u:it.url }
  ];
  const pedido = `Hola La Barraquita! Quiero pedir: ${it.name}${it.pres ? " (" + it.pres + ")" : ""}${it.promo ? " con la promo: " + (it.flag || "regalo").toLowerCase() : ""}. ¿Está disponible?`;
  /* Los 8 que siguen en la categoría, en círculo: así cada ficha recibe enlaces
     de otras 8 y no se concentran todos en las primeras de la lista. */
  const lista = porCat[it.cat];
  const pos = lista.indexOf(it);
  const relacionados = lista.slice(pos + 1).concat(lista.slice(0, pos)).slice(0, 8);

  /* Contenido propio de esta ficha: precio por kilo, rendimiento, análisis
     garantizado y preguntas, todo derivado de los datos del producto. */
  const ficha = fichaDe[it.id];
  const hermanos = hermanosDe(it);
  const preguntas = faqProducto(it, ficha, hermanos);
  const htmlPrecio = bloquePrecio(it, hermanos);
  const htmlRacion = bloqueRacion(it, ficha);
  const htmlTecnica = bloqueFichaTecnica(ficha);
  const htmlComparativa = bloqueComparativa(it, porCat[it.cat], it.cat_label);
  const htmlFaq = bloqueFaq(preguntas, it.name);
  const familia = porFamilia[familiaDe(it.name)];
  const htmlVariantes = familia && familia.length > 1 ? bloqueVariantes(it, familia) : "";

  const extraDesc = (it.desc || (it.tipo + ".")).trim();
  const candA = `${it.titulo} — ${it.precio} en La Barraquita (Minas, Lavalleja). ${extraDesc} Envío en el día a todo Uruguay.`;
  const candB = `${it.titulo} — ${it.precio} en La Barraquita, Minas. ${extraDesc} Envío a todo Uruguay.`;
  const candC = `${it.titulo} — ${it.precio} en La Barraquita (Minas, Lavalleja). ${extraDesc}`;
  const candD = `${it.titulo} — ${it.precio} en La Barraquita, Minas. ${extraDesc}`;
  const desc = candA.length <= 160 ? candA
             : candB.length <= 160 ? candB
             : candC.length <= 160 ? candC
             : metaDesc(candD, 160);

  const producto = {
    "@type": "Product",
    "@id": SITE + it.url + "#producto",
    "name": it.titulo,
    "sku": it.id,
    "category": it.cat_label,
    "description": `${it.desc || it.tipo + "."}${it.pres ? " Presentación de " + it.pres + "." : ""} Disponible en La Barraquita, Minas, Lavalleja, con envío a todo el Uruguay.`
  };
  if(it.price !== null && it.price !== undefined){
    producto.offers = {
      "@type": "Offer",
      "url": SITE + it.url,
      "price": it.price,
      "priceCurrency": it.cur,
      "availability": "https://schema.org/InStock",
      "itemCondition": "https://schema.org/NewCondition",
      "seller": NEGOCIO,
      "areaServed": { "@type":"Country", "name":"Uruguay" },
      "shippingDetails": ENVIO,
      "hasMerchantReturnPolicy": POLITICA_DEVOLUCION
    };
  }
  if(it.img) producto.image = SITE + it.img;
  const marcaLD = it.marca || it.marcaSinPagina;
  if(marcaLD) producto.brand = { "@type":"Brand", "name": marcaLD };

  /* Peso neto y análisis garantizado como propiedades del producto, para que
     Google entienda la ficha y no solo el precio. */
  const presParsed = parsePres(it.pres);
  if(presParsed.tipo === "peso"){
    producto.weight = { "@type":"QuantitativeValue", "value": presParsed.kg, "unitCode":"KGM" };
  }
  if(ficha?.analisis){
    const etiquetas = {
      proteina:"Proteína cruda (mín.)", grasa:"Grasa (mín.)", fibra:"Fibra cruda (máx.)",
      humedad:"Humedad (máx.)", cenizas:"Cenizas (máx.)", calcio:"Calcio", fosforo:"Fósforo",
      em:"Energía metabolizable"
    };
    producto.additionalProperty = Object.keys(etiquetas)
      .filter(function(k){ return ficha.analisis[k] !== undefined && ficha.analisis[k] !== null; })
      .map(function(k){
        return {
          "@type": "PropertyValue",
          "name": etiquetas[k],
          "value": String(ficha.analisis[k]).replace(".", ","),
          "unitText": k === "em" ? "kcal/kg" : "%"
        };
      });
  }

  const body = `
<article class="ficha wrap" ${gaItemAttrs(it)}>
  <div class="ficha-art">
    ${it.img ? `<img src="${it.img}" alt="${esc(it.titulo)}: ${esc(it.tipo).toLowerCase()} — La Barraquita, Minas" decoding="async">` : ""}
  </div>
  <div class="ficha-info">
    <p class="eyebrow"><a href="/catalogo/${it.cat_slug}/">${esc(it.cat_label)}</a>${it.marca ? ` · <a href="/marcas/${slug(it.marca)}/">${esc(it.marca)}</a>` : it.marcaSinPagina ? ` · ${esc(it.marcaSinPagina)}` : ""}</p>
    <h1 class="display">${esc(it.name)}</h1>
    ${it.pres ? `<p class="ficha-pres">Presentación: <b>${esc(it.pres)}</b></p>` : ""}
    ${it.desc ? `<p class="ficha-desc">${esc(it.desc)}</p>` : ""}
    <p class="ficha-precio">${esc(it.precio)}</p>${it.promo ? `
    <div class="ficha-promo">
      <span class="ficha-promo-tag">Promo · ${esc(it.flag || "Regalo")}</span>
      <p>${esc(it.promo.txt)}</p>
      ${it.promo.img ? `<img src="/${it.promo.img}" alt="Promo ${esc(it.titulo)}: ${esc((it.flag || "regalo").toLowerCase())}" loading="lazy" decoding="async">` : ""}
    </div>` : ""}
    <div class="ficha-acciones">
      <button type="button" class="btn-add-ficha" data-add-ficha>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
        Agregar al pedido
      </button>
      <a class="btn-wa" href="${waHref(pedido)}" target="_blank" rel="noopener">Pedir por WhatsApp ${TEL_WA}</a>
    </div>
    <p class="ficha-nota">Coordinás pago y entrega directo por WhatsApp. El precio es de referencia: confirmá stock y valor al hacer el pedido.</p>
    <ul class="ficha-ventajas">
      <li>Envío en el día a todo el país con flota propia</li>
      <li>Únicos avalados por el MGAP en la zona</li>
      <li>Venta por mayor y por menor</li>
      <li>Efectivo, transferencias y todas las tarjetas</li>
    </ul>
    ${htmlComparativa}
  </div>
</article>
${htmlPrecio}
${htmlRacion}
${htmlVariantes}
${htmlTecnica}
${htmlFaq}
<section class="wrap bloque">
  <h2 class="display">Dónde comprar ${esc(it.name)} en Minas y todo Uruguay</h2>
  <p>${esc(it.tipo)}${it.pres ? ` en presentación de <b>${esc(it.pres)}</b>` : ""}. Lo retirás en <b>Intendente Lois 523, Minas (Lavalleja)</b> o te lo llevamos con flota propia en menos de 24 horas, a Minas y a todo el país. Pedidos por WhatsApp al <b>${TEL_WA}</b>.</p>
  <p><a class="link-mas" href="/preguntas-frecuentes/">Cómo comprar, envíos y formas de pago →</a></p>
</section>

${relacionados.length ? `<section class="wrap bloque">
  <h2 class="display">Otros productos de ${esc(it.cat_label.toLowerCase())}</h2>
  <ul class="grid">
    ${relacionados.map(card).join("\n    ")}
  </ul>
  <p><a class="link-mas" href="/catalogo/${it.cat_slug}/">Ver todo el catálogo de ${esc(it.cat_label.toLowerCase())} →</a></p>
</section>` : ""}
`;

  write("catalogo/" + it.cat_slug + "/" + it.slug + "/index.html", layout({
    title: productTitle(it),
    ogTitle: `${it.titulo} · ${it.precio}`,
    desc: desc,
    url: it.url,
    image: it.img || "/img/og-cover.jpg",
    ogType: "product",
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[ producto, faqLD(preguntas), breadcrumbLD(crumbs) ].filter(Boolean) },
    body: body
  }));
});

/* Estadísticas de precio para textos dinámicos de categorías y subcategorías */
function statsPrecio(lista){
  const conPrecio = lista.filter(function(it){ return it.price !== null && it.price !== undefined; });
  const enPesos = conPrecio.filter(function(it){ return it.cur === "UYU"; });
  const base = enPesos.length ? enPesos : conPrecio;
  const precios = base.map(function(it){ return it.price; }).sort(function(a, b){ return a - b; });
  const cur = base.length ? base[0].cur : "UYU";
  const ppks = base
    .map(function(it){ return { it, pu: precioUnitario(it) }; })
    .filter(function(x){ return x.pu && x.pu.unidad === "kilo"; })
    .sort(function(a, b){ return a.pu.valor - b.pu.valor; });
  return {
    minPrecio: precios.length ? money(precios[0], cur) : "Consultar",
    maxPrecio: precios.length ? money(precios[precios.length - 1], cur) : "Consultar",
    minPpk: ppks.length ? money(ppks[0].pu.valor, cur, cur === "USD" ? 2 : 0) : null
  };
}

function faqCategoria(key, lista){
  const st = statsPrecio(lista);
  if(key === "perro"){
    return [
      {
        q: "¿Cuánto sale una bolsa de comida para perros en Uruguay?",
        a: `En La Barraquita tenemos ${lista.length} presentaciones de comida para perros desde ${st.minPrecio} hasta ${st.maxPrecio} (con opciones desde ${st.minPpk} por kilo en bolsas grandes de 20 a 35 kg), abarcando gamas económicas, estándar, premium y súper premium.`
      },
      {
        q: "¿Qué comida para perros conviene más por kilo?",
        a: `Si buscás rendimiento por kilo, las bolsas grandes con kilos de regalo (20 kg + 2 kg, 25 kg + 7 kg, 25 kg + 10 kg) arrancan en ${st.minPpk}/kg. Para un solo perro o perros exigentes, una ración premium rinde más días porque la porción diaria es menor.`
      },
      {
        q: "¿Cómo pedir comida para perros con envío en Minas y todo Uruguay?",
        a: "Elegís las bolsas en el catálogo o nos escribís al WhatsApp 092 109 806. Entregamos con flota propia en el día sin costo en Minas y en menos de 24 horas en Lavalleja y todo el Uruguay, con efectivo, transferencia o tarjetas."
      }
    ];
  }
  if(key === "gato"){
    const comidaGatos = lista.filter(function(it){ return !it.esPiedra; });
    const piedras = lista.filter(function(it){ return it.esPiedra; });
    const stC = statsPrecio(comidaGatos);
    const stP = statsPrecio(piedras);
    return [
      {
        q: "¿Qué comida elegir para gatos castrados?",
        a: `Para gatos esterilizados conviene una fórmula específica baja en calorías y con control de minerales urinarios: trabajamos Atacama, Golden, Premier, Frost y Nativa Castrados. En ración para gatos adultos y castrados tenemos opciones desde ${stC.minPrecio}.`
      },
      {
        q: "¿Qué piedra sanitaria para gatos conviene elegir?",
        a: `Tenemos ${piedras.length} marcas de piedras sanitarias desde ${stP.minPrecio}: aglomerantes como Stonecat para retirar terrones sin desperdicio, absorbentes de alta duración como Monkcat, Trigato o Sepicat (6 kg) y opciones económicas como Connie y The Best.`
      },
      {
        q: "¿Hacen envíos de comida para gatos y piedras sanitarias a domicilio?",
        a: "Sí: llevamos tu pedido combinado en el día sin costo en Minas y en menos de 24 horas al resto de Lavalleja y todo Uruguay con flota propia. Pedí directo por WhatsApp al 092 109 806."
      }
    ];
  }
  if(key === "granja"){
    return [
      {
        q: "¿Qué raciones para animales de granja tienen en stock?",
        a: "Trabajamos bolsas de 25 kg para gallinas ponedoras (recría, fase 1 y fase 2 granulada o molida), pollito bebé, pollo terminación, vacunos, terneros, cerdos engorde, lechones, cerdas gestantes y lactantes, ovinos y conejos, además de suplementos proteicos y vitamínicos."
      },
      {
        q: "¿Por qué las raciones de granja están en dólares y venden por mayor?",
        a: "En Uruguay los insumos agropecuarios cotizan en dólares mayoristas; podés pagar en dólares o en pesos al tipo de cambio del día. Somos el único comercio avalado por el MGAP en la zona y tenemos lista mayorista para productores y comercios."
      },
      {
        q: "¿Entregan bolsas de ración de granja en Minas y establecimientos rurales?",
        a: "Sí, contamos con flota propia para entregar en el día en Minas y coordinar entregas en Lavalleja y todo el país. Consultanos por volumen y logística al WhatsApp 092 109 806."
      }
    ];
  }
  if(key === "granos"){
    return [
      {
        q: "¿Qué granos a granel venden y de cuántos kilos son las bolsas?",
        a: "Tenemos arroz (25 kg), maíz entero (25 kg), maíz quebrado (25 kg) y avena para caballos (35 kg), pensados para alimentar aves de corral, cerdos, vacunos y equinos."
      },
      {
        q: "¿Conviene maíz entero o maíz quebrado para aves y animales de granja?",
        a: "El maíz quebrado es más fácil de consumir y digerir para pollos, gallinas y animales chicos, mientras que el maíz entero se conserva mejor y sirve para aves adultas, cerdos y vacunos."
      },
      {
        q: "¿Hacen envíos de bolsas de granos en Minas y todo Uruguay?",
        a: "Sí: retirás en Intendente Lois 523 (Minas) o te lo llevamos con flota propia a tu casa, comercio o establecimiento rural. Pedinos cotización por cantidad al 092 109 806."
      }
    ];
  }
  if(key === "cuidado"){
    return [
      {
        q: "¿Cómo elegir la presentación correcta de Simparica Trio para mi perro?",
        a: "Simparica Trio viene en cuatro franjas según el peso exacto del perro: 5–10 kg, 10–20 kg, 20–40 kg y 40–60 kg. Pesá siempre al animal antes de comprar y confirmá la dosis con tu veterinario."
      },
      {
        q: "¿Qué productos de sanidad animal y control de plagas trabajan?",
        a: "Contamos con comprimidos masticables Simparica Trio, pipetas antiparasitarias, antiparasitario interno y externo, mata pulgas y garrapatas, auxiliar educativo para cachorros, Finn Gel para cucarachas y venenos para hormigas en polvo y granulado."
      },
      {
        q: "¿Envían antiparasitarios y productos de sanidad en el día?",
        a: "Sí, podés sumar productos de sanidad a tu pedido de ración o pedirlos solos por WhatsApp al 092 109 806, con entrega en el día en Minas y en menos de 24 horas en todo el país."
      }
    ];
  }
  return [
    {
      q: "¿Cuál es la diferencia entre harina de trigo 00, 000, 0000 e integral?",
      a: "Los ceros indican el refinamiento: la 000 tiene más fuerza de gluten y es ideal para pan, facturas y pizza al molde; la 0000 es la más fina y blanca para pastelería, pastas y masas finas; la 00 e integral aportan sabor más rústico y fibra."
    },
    {
      q: "¿Venden harina por bolsa de 25 kg y por pack para comercios?",
      a: "Sí: tenemos bolsas de 25 kg de harina común, 00, 000, 0000 e integral para panaderías y pizzerías, y packs de 12 paquetes de 1 kg de Harina Uruguay 0000 y Harina Primor 0000 para almacenes."
    },
    {
      q: "¿Cómo pedir harina al por mayor con envío en Minas y Uruguay?",
      a: "Escribinos por WhatsApp al 092 109 806 para confirmar stock, cotización en dólares o pesos del día y coordinar entrega con nuestra flota propia."
    }
  ];
}

/* ── 6. Páginas de categoría ──────────────────────────────────────── */
Object.keys(CATS).forEach(function(key){
  const c = CATS[key];
  const lista = porCat[key] || [];
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Catálogo", u:"/catalogo/" }, { n:c.label, u:"/catalogo/" + c.slug + "/" } ];
  const marcasCat = marcas.filter(function(m){ return m.items.some(function(i){ return i.cat === key; }); });
  const subCatLinks = subcats.filter(function(sc){ return sc.cat === key; });
  const preguntasCat = faqCategoria(key, lista);
  const htmlFaqCat = bloqueFaq(preguntasCat, c.footLabel.toLowerCase());

  const body = `
<section class="wrap encabezado">
  <p class="eyebrow">Catálogo · ${esc(c.label)}</p>
  <h1 class="display">${esc(c.h1)}</h1>
  <p class="lead">${esc(c.intro)}</p>
  <p class="conteo">${lista.length} ${lista.length === 1 ? "producto" : "productos"} · precios actualizados al ${HOY.split("-").reverse().join("/")}</p>
  ${subCatLinks.length ? `<p class="chips">Explorar: ${subCatLinks.map(function(sc){ return `<a href="${sc.url}">${esc(sc.chipLabel)} (${sc.items.length})</a>`; }).join(" ")}</p>` : ""}
  ${marcasCat.length ? `<p class="chips">Marcas: ${marcasCat.map(function(m){ return `<a href="${m.url}">${esc(m.nombre)}</a>`; }).join(" ")}</p>` : ""}
</section>

<section class="wrap bloque">
  <ul class="grid">
    ${lista.map(card).join("\n    ")}
  </ul>
</section>
${htmlFaqCat}
<section class="wrap bloque">
  <h2 class="display">Envíos y formas de pago</h2>
  <p>Llevamos tu pedido de ${esc(c.footLabel.toLowerCase())} <b>en el día</b> a Minas y a todo el Uruguay con flota propia. Vendemos <b>por mayor y por menor</b> y aceptamos efectivo, transferencias bancarias y todas las tarjetas de crédito y débito.</p>
  <p>Escribinos al WhatsApp <a href="${waHref("Hola La Barraquita! Quiero consultar por " + c.footLabel.toLowerCase() + ".")}" target="_blank" rel="noopener"><b>${TEL_WA}</b></a> o pasá por Intendente Lois 523, Minas, Lavalleja.</p>
</section>
`;

  write("catalogo/" + c.slug + "/index.html", layout({
    title: c.title(lista.length),
    ogTitle: c.ogTitle,
    desc: `${c.h1} en La Barraquita, Minas (Lavalleja). ${lista.length} productos con precio y envío en el día a todo Uruguay.`,
    url: "/catalogo/" + c.slug + "/",
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "CollectionPage",
        "@id": SITE + "/catalogo/" + c.slug + "/#pagina",
        "name": c.h1,
        "isPartOf": { "@id": SITE + "/#sitio" },
        "about": NEGOCIO,
        "mainEntity": {
          "@type": "ItemList",
          "numberOfItems": lista.length,
          "itemListElement": lista.map(function(it, i){
            return { "@type":"ListItem", "position": i + 1, "url": SITE + it.url, "name": it.titulo };
          })
        }
      },
      faqLD(preguntasCat),
      breadcrumbLD(crumbs)
    ].filter(Boolean) },
    body: body
  }));
});

/* ── 6b. Páginas de subcategoría (alta intención comercial) ─────────── */
subcats.forEach(function(sc){
  const lista = sc.items;
  const st = statsPrecio(lista);
  const crumbs = [
    { n:"Inicio", u:"/" },
    { n:"Catálogo", u:"/catalogo/" },
    { n:sc.cat_label, u:"/catalogo/" + sc.cat_slug + "/" },
    { n:sc.label, u:sc.url }
  ];
  const hermanas = subcats.filter(function(o){ return o.cat === sc.cat && o.slug !== sc.slug; });
  const preguntas = sc.faq(lista, st);
  const htmlFaqSub = bloqueFaq(preguntas, sc.label.toLowerCase());

  const filasTabla = lista
    .map(function(it){ return { it, pu: precioUnitario(it) }; })
    .filter(function(x){ return x.pu !== null; });

  const tablaHtml = filasTabla.length >= 2 ? `
<section class="wrap bloque" id="precios-por-kilo">
  <h2 class="display">Comparativa de precios por kilo</h2>
  <div class="tabla-scroll">
    <table class="tabla">
      <thead>
        <tr><th>Producto</th><th>Presentación</th><th>Precio</th><th>Precio por unidad</th></tr>
      </thead>
      <tbody>
        ${filasTabla.map(function(x){
          const puTxt = `${money(x.pu.valor, x.it.cur, x.it.cur === "USD" ? 2 : 0)}/${x.pu.abrev}`;
          return `<tr><td><a class="link-mas" href="${x.it.url}">${esc(x.it.name)}</a></td><td>${esc(x.it.pres || "—")}</td><td>${esc(x.it.precio)}</td><td><b>${puTxt}</b></td></tr>`;
        }).join("\n        ")}
      </tbody>
    </table>
  </div>
  <p class="nota-calculo">Precios de referencia actualizados al ${HOY.split("-").reverse().join("/")}. El precio por kilo incluye los kilos bonificados de regalo cuando corresponde.</p>
</section>` : "";

  const body = `
<section class="wrap encabezado">
  <p class="eyebrow"><a href="/catalogo/${sc.cat_slug}/">${esc(sc.cat_label)}</a> · ${esc(sc.chipLabel)}</p>
  <h1 class="display">${esc(sc.h1)}</h1>
  <p class="lead">${esc(sc.intro)}</p>
  <p class="conteo">${lista.length} productos disponibles${st.minPpk ? ` · desde ${st.minPpk}/kg` : ` · desde ${st.minPrecio}`} · actualizado al ${HOY.split("-").reverse().join("/")}</p>
  <p class="chips"><a href="/catalogo/${sc.cat_slug}/">Ver todo ${esc(sc.cat_label.toLowerCase())}</a> ${hermanas.map(function(h){ return `<a href="${h.url}">${esc(h.chipLabel)} (${h.items.length})</a>`; }).join(" ")}</p>
</section>

<section class="wrap bloque">
  <ul class="grid">
    ${lista.map(card).join("\n    ")}
  </ul>
</section>
${tablaHtml}
<section class="wrap bloque">
  <h2 class="display">${esc(sc.consejoH2)}</h2>
  ${sc.consejoHtml}
</section>
${htmlFaqSub}
<section class="wrap bloque">
  <h2 class="display">Pedidos y envíos en Minas y todo Uruguay</h2>
  <p>Armá tu pedido en la web o escribinos por WhatsApp al <a href="${waHref("Hola La Barraquita! Quiero consultar por " + sc.label.toLowerCase() + ".")}" target="_blank" rel="noopener"><b>${TEL_WA}</b></a>. Entregamos con flota propia <b>en el día sin costo en Minas</b> y en menos de 24 horas al resto del Uruguay. Venta por mayor y menor.</p>
</section>
`;

  write("catalogo/" + sc.cat_slug + "/" + sc.slug + "/index.html", layout({
    title: sc.title,
    ogTitle: sc.ogTitle,
    desc: sc.desc,
    url: sc.url,
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "CollectionPage",
        "@id": SITE + sc.url + "#pagina",
        "name": sc.h1,
        "description": sc.desc,
        "isPartOf": { "@id": SITE + "/#sitio" },
        "about": NEGOCIO,
        "mainEntity": {
          "@type": "ItemList",
          "numberOfItems": lista.length,
          "itemListElement": lista.map(function(it, i){
            return { "@type":"ListItem", "position": i + 1, "url": SITE + it.url, "name": it.titulo };
          })
        }
      },
      faqLD(preguntas),
      breadcrumbLD(crumbs)
    ].filter(Boolean) },
    body: body
  }));
});

/* ── 7. Índice general del catálogo ───────────────────────────────── */
{
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Catálogo", u:"/catalogo/" } ];
  const body = `
<section class="wrap encabezado">
  <p class="eyebrow">Catálogo completo</p>
  <h1 class="display">Todos nuestros productos, con precio</h1>
  <p class="lead">${items.length} productos entre raciones para perros y gatos, alimento de granja, granos, sanidad animal y harinas. Somos La Barraquita, un negocio familiar de Minas (Lavalleja) desde 2002, los únicos avalados por el MGAP en la zona, con envío en el día a todo el Uruguay y venta por mayor y por menor.</p>
  <p class="chips">${Object.values(CATS).map(function(c){ return `<a href="/catalogo/${c.slug}/">${c.label}</a>`; }).join(" ")}</p>
</section>
${Object.keys(CATS).map(function(key){
  const c = CATS[key];
  const lista = porCat[key] || [];
  return `<section class="wrap bloque" id="${c.slug}">
  <h2 class="display"><a href="/catalogo/${c.slug}/">${esc(c.label)}</a> <span class="n">${lista.length}</span></h2>
  <ul class="grid">
    ${lista.map(card).join("\n    ")}
  </ul>
</section>`;
}).join("\n")}
`;
  write("catalogo/index.html", layout({
    title: `Catálogo de raciones y alimento balanceado | La Barraquita`,
    ogTitle: "Catálogo completo con precios — La Barraquita",
    desc: `Catálogo de La Barraquita: ${items.length} productos con precio en raciones para perros, gatos, granja, granos, sanidad y harinas. Envío a todo Uruguay.`,
    url: "/catalogo/",
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "CollectionPage",
        "@id": SITE + "/catalogo/#pagina",
        "name": "Catálogo de La Barraquita",
        "isPartOf": { "@id": SITE + "/#sitio" },
        "about": NEGOCIO,
        "mainEntity": {
          "@type": "ItemList",
          "numberOfItems": items.length,
          "itemListElement": items.map(function(it, i){
            return { "@type":"ListItem", "position": i + 1, "url": SITE + it.url, "name": it.titulo };
          })
        }
      },
      breadcrumbLD(crumbs)
    ] },
    body: body
  }));
}

/* ── 8. Páginas de marca ──────────────────────────────────────────── */
marcas.forEach(function(m){
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Catálogo", u:"/catalogo/" }, { n:m.nombre, u:m.url } ];
  const cats = [...new Set(m.items.map(function(i){ return i.cat_label; }))];
  const hasPerro = m.items.some(function(i){ return i.cat === "perro"; });
  const hasGato = m.items.some(function(i){ return i.cat === "gato"; });
  let brandTitle, brandH1, brandOg;
  if(m.nombre === "Simparica"){
    brandTitle = "Simparica Trio para perros: precios en Uruguay | La Barraquita";
    brandH1 = "Simparica Trio para perros en Minas y todo Uruguay";
    brandOg = "Simparica Trio para perros: precios en Uruguay — La Barraquita";
  } else if(hasPerro && hasGato){
    brandTitle = `Comida ${m.nombre} para perros y gatos: precios en Uruguay | La Barraquita`;
    brandH1 = `Comida ${m.nombre} para perros y gatos en Minas y Uruguay`;
    brandOg = `Comida ${m.nombre} para perros y gatos — precios en Uruguay`;
  } else if(hasPerro){
    brandTitle = `Comida ${m.nombre} para perros: precios en Uruguay | La Barraquita`;
    brandH1 = `Comida ${m.nombre} para perros en Minas y todo Uruguay`;
    brandOg = `Comida ${m.nombre} para perros — precios en Uruguay`;
  } else if(hasGato){
    brandTitle = `Comida ${m.nombre} para gatos: precios en Uruguay | La Barraquita`;
    brandH1 = `Comida ${m.nombre} para gatos en Minas y todo Uruguay`;
    brandOg = `Comida ${m.nombre} para gatos — precios en Uruguay`;
  } else {
    brandTitle = `${m.nombre}: precios en Uruguay | La Barraquita`;
    brandH1 = `${m.nombre} en Minas y todo Uruguay`;
    brandOg = `${m.nombre} — precios en Uruguay`;
  }
  const body = `
<section class="wrap encabezado">
  <p class="eyebrow">Marca</p>
  <h1 class="display">${esc(brandH1)}</h1>
  <p class="lead">${esc(m.desc)}</p>
  <p class="lead">Todas las presentaciones de <b>${esc(m.nombre)}</b> que tenemos en stock, con precio actualizado. ${cats.length === 1 ? "Línea de " + cats[0].toLowerCase() + "." : "Líneas de " + cats.join(" y ").toLowerCase() + "."} Comprala en La Barraquita, Intendente Lois 523, Minas (Lavalleja), con envío en el día a todo el país y venta por mayor y por menor.</p>
  <p class="conteo">${m.items.length} presentaciones disponibles</p>
</section>

<section class="wrap bloque">
  <ul class="grid">
    ${m.items.map(card).join("\n    ")}
  </ul>
</section>

<section class="wrap bloque">
  <h2 class="display">¿Necesitás asesoramiento?</h2>
  <p>Escribinos al WhatsApp <a href="${waHref("Hola La Barraquita! Quiero consultar por " + m.nombre + ".")}" target="_blank" rel="noopener"><b>${TEL_WA}</b></a> y te ayudamos a elegir la presentación y la fórmula que mejor le va a tu animal. Si comprás cantidad, pedinos la lista mayorista.</p>
  <p><a class="link-mas" href="/catalogo/">Ver el catálogo completo →</a></p>
</section>
`;
  write("marcas/" + m.slug + "/index.html", layout({
    title: brandTitle,
    ogTitle: brandOg,
    desc: `${brandH1}: ${m.items.length} presentaciones con precio actualizado en La Barraquita y envío en el día a todo Uruguay.`,
    url: m.url,
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "CollectionPage",
        "@id": SITE + m.url + "#pagina",
        "name": brandH1,
        "isPartOf": { "@id": SITE + "/#sitio" },
        "mainEntity": {
          "@type": "ItemList",
          "numberOfItems": m.items.length,
          "itemListElement": m.items.map(function(it, i){
            return { "@type":"ListItem", "position": i + 1, "url": SITE + it.url, "name": it.titulo };
          })
        }
      },
      breadcrumbLD(crumbs)
    ] },
    body: body
  }));
});

/* ── 8b. Preguntas frecuentes (FAQPage) ───────────────────────────── */
{
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Preguntas frecuentes", u:"/preguntas-frecuentes/" } ];
  const body = `
<section class="wrap encabezado">
  <p class="eyebrow">Ayuda</p>
  <h1 class="display">Preguntas frecuentes</h1>
  <p class="lead">Todo lo que nos preguntan sobre pedidos, envíos, pagos, venta por mayor y qué ración elegir. Si tu duda no está acá, escribinos por WhatsApp al <a href="${waHref("Hola La Barraquita! Tengo una consulta.")}" target="_blank" rel="noopener"><b>${TEL_WA}</b></a>.</p>
</section>
<section class="wrap bloque faq">
  ${FAQ.map(function(f){
    return `<details>
    <summary><h2>${esc(f.q)}</h2></summary>
    <p>${esc(f.a)}</p>
  </details>`;
  }).join("\n  ")}
</section>
<section class="wrap bloque">
  <p><a class="link-mas" href="/catalogo/">Ver el catálogo completo →</a> &nbsp;·&nbsp; <a class="link-mas" href="/guias/">Guías y consejos →</a></p>
</section>
`;
  write("preguntas-frecuentes/index.html", layout({
    title: "Preguntas frecuentes: envíos, pagos y pedidos | La Barraquita",
    ogTitle: "Preguntas frecuentes — La Barraquita",
    desc: `Cómo pedir, envíos en el día a todo Uruguay, formas de pago, venta por mayor y qué ración elegir en La Barraquita (Minas, Lavalleja).`,
    url: "/preguntas-frecuentes/",
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "FAQPage",
        "@id": SITE + "/preguntas-frecuentes/#faq",
        "isPartOf": { "@id": SITE + "/#sitio" },
        "about": NEGOCIO,
        "mainEntity": FAQ.map(function(f){
          return { "@type":"Question", "name": f.q, "acceptedAnswer": { "@type":"Answer", "text": f.a } };
        })
      },
      breadcrumbLD(crumbs)
    ] },
    body: body
  }));
}

/* ── 8d. Política de cambios y devoluciones ───────────────────────── */
{
  const url = "/politica-de-devoluciones/";
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Cambios y devoluciones", u:url } ];
  const wa = waHref("Hola La Barraquita! Quiero hacer un cambio o devolución.");
  const body = `
<article class="wrap guia">
  <p class="eyebrow">Ayuda</p>
  <h1 class="display">Política de cambios y devoluciones</h1>
  <p class="lead">Si algo no está bien con tu pedido, lo solucionamos. Tenés <b>${DIAS_DEVOLUCION} días corridos</b> desde que recibís o retirás tu compra para pedir un cambio o la devolución de tu dinero.</p>
  <div class="guia-cuerpo">
    <h2>Plazo</h2>
    <p>Podés pedir el cambio o la devolución dentro de los ${DIAS_DEVOLUCION} días corridos siguientes a la entrega o al retiro en el local. Este plazo incluye el derecho de arrepentimiento que la Ley 17.250 de Defensa del Consumidor da a las compras hechas a distancia (por WhatsApp, teléfono o la web).</p>

    <h2>Qué productos se pueden devolver</h2>
    <ul>
      <li><b>Por arrepentimiento o porque te equivocaste de producto:</b> el producto tiene que estar sin abrir, con la bolsa o el envase original cerrado y en buen estado.</li>
      <li><b>Producto fallado, vencido, dañado en el transporte o distinto al que pediste:</b> lo cambiamos o te devolvemos el dinero, aunque el envase esté abierto. Mandanos una foto del producto y de la etiqueta con el lote y el vencimiento.</li>
    </ul>

    <h2>Qué productos no se pueden devolver</h2>
    <p>Salvo que tengan un defecto, no aceptamos devoluciones de:</p>
    <ul>
      <li>Bolsas de ración, granos o harinas abiertas, o productos fraccionados o vendidos sueltos a pedido.</li>
      <li>Productos de sanidad (pipetas, antiparasitarios, comprimidos y similares) con el envase abierto o el precinto roto, por seguridad de los animales.</li>
    </ul>

    <h2>Cómo pedir un cambio o devolución</h2>
    <ul>
      <li>Escribinos por WhatsApp al <a href="${wa}" target="_blank" rel="noopener">${TEL_WA}</a> o llamanos al 4442 4021, contándonos qué compraste y qué pasó.</li>
      <li>Podés traer el producto al local (Intendente Lois 523, Minas) en nuestro horario, o coordinamos para retirarlo con nuestra flota.</li>
      <li>La devolución no tiene costo para vos: el retiro del producto corre por nuestra cuenta.</li>
    </ul>

    <h2>Reembolso</h2>
    <p>Una vez que recibimos y revisamos el producto, elegís entre cambiarlo por otro o recibir el reembolso total de lo que pagaste, incluido el envío si el problema fue nuestro. El reembolso se hace por el mismo medio de pago: en efectivo en el local, por transferencia bancaria o con la anulación en tu tarjeta de crédito o débito. Lo procesamos dentro de los 7 días hábiles siguientes a recibir el producto; en tarjetas, el crédito puede tardar lo que demore el emisor en reflejarlo.</p>

    <h2>Ventas por mayor</h2>
    <p>Para comercios y establecimientos, los cambios y devoluciones se rigen por esta misma política, salvo que se haya acordado otra cosa por escrito.</p>
  </div>
  <p class="guia-cta">¿Tenés un problema con tu pedido? Escribinos por WhatsApp al <a href="${wa}" target="_blank" rel="noopener"><b>${TEL_WA}</b></a> y lo resolvemos.</p>
</article>
`;
  write("politica-de-devoluciones/index.html", layout({
    title: "Política de cambios y devoluciones | La Barraquita",
    ogTitle: "Cambios y devoluciones — La Barraquita",
    desc: `Tenés ${DIAS_DEVOLUCION} días corridos desde la entrega para cambiar o devolver tu compra en La Barraquita, Minas. Retiro sin costo y reembolso total.`,
    url: url,
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "WebPage",
        "@id": SITE + url,
        "url": SITE + url,
        "name": "Política de cambios y devoluciones",
        "isPartOf": { "@id": SITE + "/#sitio" },
        "about": NEGOCIO,
        "mainEntity": { "@id": POLITICA_DEVOLUCION["@id"] }
      },
      POLITICA_DEVOLUCION,
      breadcrumbLD(crumbs)
    ] },
    body: body
  }));
}

/* ── 8c. Guías (Article) ──────────────────────────────────────────── */
GUIAS.forEach(function(g){
  const url = "/guias/" + g.slug + "/";
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Guías", u:"/guias/" }, { n:g.titulo, u:url } ];
  const otras = GUIAS.filter(function(o){ return o.slug !== g.slug; });
  const body = `
<article class="wrap guia">
  <p class="eyebrow">Guía</p>
  <h1 class="display">${esc(g.titulo)}</h1>
  <p class="lead">${esc(g.desc)}</p>
  <div class="guia-cuerpo">
${g.cuerpo}
  </div>
  <p class="guia-cta">¿Te quedó alguna duda? Escribinos por WhatsApp al <a href="${waHref("Hola La Barraquita! Leí la guía «" + g.titulo + "» y tengo una consulta.")}" target="_blank" rel="noopener"><b>${TEL_WA}</b></a> y te asesoramos.</p>
</article>
${otras.length ? `<section class="wrap bloque">
  <h2 class="display">Otras guías</h2>
  <ul class="guia-lista">
    ${otras.map(function(o){ return `<li><a href="/guias/${o.slug}/"><b>${esc(o.titulo)}</b><span>${esc(o.desc)}</span></a></li>`; }).join("\n    ")}
  </ul>
</section>` : ""}
`;
  write("guias/" + g.slug + "/index.html", layout({
    title: `${g.titulo} | La Barraquita`,
    ogTitle: g.titulo,
    desc: g.desc,
    url: url,
    ogType: "article",
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "Article",
        "@id": SITE + url + "#articulo",
        "headline": g.titulo,
        "description": g.desc,
        "inLanguage": "es-UY",
        "datePublished": g.fecha,
        "dateModified": HOY,
        "author": NEGOCIO,
        "publisher": NEGOCIO,
        "image": SITE + "/img/og-cover.jpg",
        "mainEntityOfPage": SITE + url,
        "isPartOf": { "@id": SITE + "/#sitio" }
      },
      breadcrumbLD(crumbs)
    ] },
    body: body
  }));
});
{
  const crumbs = [ { n:"Inicio", u:"/" }, { n:"Guías", u:"/guias/" } ];
  const body = `
<section class="wrap encabezado">
  <p class="eyebrow">Consejos</p>
  <h1 class="display">Guías para alimentar bien a tus animales</h1>
  <p class="lead">Lo que aprendimos en más de 20 años vendiendo comida y raciones en Minas, explicado simple: cómo elegir comida para perros y gatos castrados, piedras sanitarias, cuánta ración dar, gallinas ponedoras y harinas.</p>
</section>
<section class="wrap bloque">
  <ul class="guia-lista">
    ${GUIAS.map(function(g){ return `<li><a href="/guias/${g.slug}/"><b>${esc(g.titulo)}</b><span>${esc(g.desc)}</span></a></li>`; }).join("\n    ")}
  </ul>
</section>
`;
  write("guias/index.html", layout({
    title: "Guías: comida para perros, gatos, piedras sanitarias y más | La Barraquita",
    ogTitle: "Guías y consejos de alimentación animal — La Barraquita",
    desc: "Guías prácticas de La Barraquita: cómo elegir comida para perros y gatos castrados, piedras sanitarias, porciones diarias, gallinas ponedoras y harinas.",
    url: "/guias/",
    crumbs: crumbs,
    jsonld: { "@context":"https://schema.org", "@graph":[
      {
        "@type": "CollectionPage",
        "@id": SITE + "/guias/#pagina",
        "name": "Guías y consejos de La Barraquita",
        "isPartOf": { "@id": SITE + "/#sitio" },
        "mainEntity": {
          "@type": "ItemList",
          "itemListElement": GUIAS.map(function(g, i){
            return { "@type":"ListItem", "position": i + 1, "url": SITE + "/guias/" + g.slug + "/", "name": g.titulo };
          })
        }
      },
      breadcrumbLD(crumbs)
    ] },
    body: body
  }));
}

/* ── 8e. Página 404 personalizada ─────────────────────────────────── */
{
  const wa404 = waHref("Hola La Barraquita! Estaba buscando un producto en la web y no lo encontré. ¿Me ayudan?");
  const body = `
<section class="wrap notfound">
  <p class="eyebrow">Error 404</p>
  <h1 class="display">No encontramos esa página</h1>
  <p class="lead">Puede que el producto haya cambiado de presentación o que el enlace esté desactualizado. Podés explorar el catálogo completo, consultar nuestras guías o escribirnos directo por WhatsApp.</p>
  <div class="notfound-actions">
    <a class="btn-add-ficha" href="/">Volver al inicio</a>
    <a class="btn-sec" href="/catalogo/">Ver catálogo completo</a>
    <a class="btn-sec" href="/guias/">Guías y consejos</a>
    <a class="btn-wa" href="${wa404}" target="_blank" rel="noopener">WhatsApp ${TEL_WA}</a>
  </div>
</section>
`;
  write("404.html", layout({
    title: "Página no encontrada | La Barraquita",
    ogTitle: "Página no encontrada — La Barraquita",
    desc: "La página que buscás no existe o cambió de dirección. Visitá el catálogo completo de La Barraquita o escribinos por WhatsApp.",
    url: "/404.html",
    noindex: true,
    crumbs: [{ n: "Inicio", u: "/" }, { n: "Página no encontrada", u: "/404.html" }],
    jsonld: null,
    body: body
  }));
}

/* ── 8f. Limpieza de páginas obsoletas (SKUs/marcas renombradas) ─── */
const podados = pruneDir("catalogo") + pruneDir("marcas") + pruneDir("guias");

/* ── 9. Sitemap ───────────────────────────────────────────────────── */
{
  const urls = [
    { loc:"/", prio:"1.0", freq:"weekly", img:"/img/og-cover.jpg" },
    { loc:"/catalogo/", prio:"0.9", freq:"weekly" },
    ...Object.values(CATS).map(function(c){ return { loc:"/catalogo/" + c.slug + "/", prio:"0.8", freq:"weekly" }; }),
    ...subcats.map(function(sc){ return { loc:sc.url, prio:"0.8", freq:"weekly" }; }),
    ...marcas.map(function(m){ return { loc:m.url, prio:"0.7", freq:"weekly" }; }),
    { loc:"/guias/", prio:"0.7", freq:"monthly" },
    ...GUIAS.map(function(g){ return { loc:"/guias/" + g.slug + "/", prio:"0.7", freq:"monthly" }; }),
    { loc:"/preguntas-frecuentes/", prio:"0.7", freq:"monthly" },
    { loc:"/politica-de-devoluciones/", prio:"0.5", freq:"yearly" },
    ...items.map(function(it){ return { loc:it.url, prio:"0.6", freq:"weekly", img:it.img }; })
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(function(u){
  return `  <url>
    <loc>${SITE}${u.loc}</loc>
    <lastmod>${HOY}</lastmod>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.prio}</priority>${u.img ? `
    <image:image><image:loc>${SITE}${u.img}</image:loc></image:image>` : ""}
  </url>`;
}).join("\n")}
</urlset>
`;
  write("sitemap.xml", xml);
}

/* ── 10. Mapa de rutas para el catálogo dinámico ──────────────────── */
{
  const mapa = {};
  items.forEach(function(it){ mapa[it.id] = it.url; });
  const cats = {};
  Object.keys(CATS).forEach(function(k){ cats[k] = "/catalogo/" + CATS[k].slug + "/"; });
  const js = `/* Generado por tools/build-seo.mjs — no editar a mano.
   Mapa id de producto → URL de su ficha estática, para que las tarjetas
   del catálogo sean enlaces rastreables por Google. */
window.LB_RUTAS = ${JSON.stringify(mapa)};
window.LB_CATS = ${JSON.stringify(cats)};
`;
  write("js/rutas.js", js);
}

/* ── 10b. Enlaces a marcas en el home (entre marcadores) ─────────── */
{
  const idx = path.join(ROOT, "index.html");
  let html = fs.readFileSync(idx, "utf8");
  const nl = html.includes("\r\n") ? "\r\n" : "\n";   // index.html usa CRLF
  const re = /(<!-- marcas:start -->)[\s\S]*?(<!-- marcas:end -->)/;
  if (re.test(html)) {
    const lis = marcas.map(function(m){ return "        <li><a href=\"" + m.url + "\">" + esc(m.nombre) + "</a></li>"; }).join(nl);
    html = html.replace(re, function(_, a, b){ return a + nl + lis + nl + "        " + b; });
    fs.writeFileSync(idx, html);
  } else {
    console.warn("index.html: no se encontraron los marcadores <!-- marcas:start/end -->");
  }
}

/* ── 10c. Archivos GEO: llms.txt y llms-full.txt ────────────────── */
{
  const llms = [
    "# La Barraquita",
    "",
    "> Comida y raciones balanceadas para perros, gatos y animales de granja, piedras sanitarias para gatos, granos a granel, sanidad animal y harinas de trigo en Minas, Lavalleja y todo Uruguay. Negocio familiar desde 2002, único avalado por el MGAP en la zona, con flota propia y envíos en el día a todo el país.",
    "",
    "## Datos del negocio",
    "- **Nombre:** La Barraquita (La Barraquita Raciones Balanceadas)",
    "- **Sitio web:** " + SITE + "/",
    "- **Dirección:** Intendente Lois 523, Minas, Lavalleja, Uruguay (34.3737° S, 55.2433° W)",
    "- **Trayectoria:** Negocio familiar desde 2002",
    "- **Habilitación:** Único comercio de la zona registrado y avalado por el MGAP (Ministerio de Ganadería, Agricultura y Pesca)",
    "- **Horarios:** Lunes a viernes 8:00–12:30 y 14:00–18:30 · Sábados 8:00–13:00",
    "- **WhatsApp (pedidos y listas mayoristas):** " + TEL_WA + " (+598 92 109 806)",
    "- **Teléfono fijo:** 4442 4021 (+598 4442 4021)",
    "- **Envíos:** Flota propia. En el día sin costo en Minas; en menos de 24 horas al resto de Lavalleja y todo el Uruguay",
    "- **Modalidad:** Venta por mayor y por menor (consumidores finales, comercios, veterinarias, criaderos y establecimientos rurales)",
    "- **Medios de pago:** Efectivo, transferencia bancaria y todas las tarjetas de crédito y débito (monedas UYU y USD; granja, granos y harinas cotizan en USD)",
    "- **Cambios y devoluciones:** " + DIAS_DEVOLUCION + " días corridos desde la entrega, retiro sin costo y reembolso total",
    "- **Redes y mapa:** [Instagram](https://instagram.com/raciones.labarraquita) · [Facebook](https://facebook.com/raciones.labarraquita) · [Google Maps](https://www.google.com/maps?cid=9363126839758373840)",
    "",
    "## Catálogo por categoría (" + items.length + " productos)",
    "- [Catálogo completo con precios](" + SITE + "/catalogo/): Todos los productos organizados por rubro",
    ...Object.keys(CATS).map(function(k){
      const c = CATS[k];
      const n = (porCat[k] || []).length;
      return `- [${c.footLabel} (${n} productos)](${SITE}/catalogo/${c.slug}/): ${c.h1}`;
    }),
    "",
    "## Subcategorías destacadas",
    ...subcats.map(function(sc){
      return `- [${sc.label} (${sc.items.length} productos)](${SITE}${sc.url}): ${sc.h1}`;
    }),
    "",
    "## Marcas principales",
    ...marcas.map(function(m){
      return `- [${m.nombre} (${m.items.length} presentaciones)](${SITE}${m.url})`;
    }),
    "",
    "## Guías prácticas",
    "- [Todas las guías](" + SITE + "/guias/)",
    ...GUIAS.map(function(g){
      return `- [${g.titulo}](${SITE}/guias/${g.slug}/): ${g.desc}`;
    }),
    "",
    "## Ayuda y políticas",
    "- [Preguntas frecuentes](" + SITE + "/preguntas-frecuentes/): Pedidos, envíos, formas de pago, venta por mayor y asesoramiento",
    "- [Política de cambios y devoluciones](" + SITE + "/politica-de-devoluciones/): Plazo de " + DIAS_DEVOLUCION + " días corridos, condiciones y reembolsos",
    "",
    "## Catálogo detallado y feeds estructurados",
    "- [llms-full.txt](" + SITE + "/llms-full.txt): Ficha completa con los " + items.length + " SKUs, presentaciones, precios en UYU/USD, precio por kg, marcas, descripciones y URLs directas.",
    "- [feed-productos.xml](" + SITE + "/feed-productos.xml): Feed XML de productos (formato Google Merchant Center RSS 2.0) con precios confirmados, disponibilidad y peso.",
    ""
  ].join("\n");
  write("llms.txt", llms);

  const fullLines = [
    "# La Barraquita — Catálogo completo y guía de referencia",
    "",
    "> Actualizado el " + HOY + ". Fuente canónica: " + SITE + "/",
    "> Dirección: Intendente Lois 523, Minas, Lavalleja, Uruguay · WhatsApp: " + TEL_WA + " (+598 92 109 806) · Teléfono: 4442 4021 · Único comercio avalado por el MGAP en la zona · Flota propia con envío en el día en Minas (sin costo) y en menos de 24 h a todo el Uruguay · Venta por mayor y menor.",
    "",
    "## Horarios, pagos y políticas",
    "- **Horarios:** Lunes a viernes 8:00–12:30 y 14:00–18:30; sábados 8:00–13:00.",
    "- **Pagos:** Efectivo, transferencia bancaria, tarjetas de crédito y débito. Los productos de granja, granos y harinas cotizan en USD y pueden abonarse en pesos al tipo de cambio del día.",
    "- **Precios:** Valores de referencia sujetos a actualización; se confirman stock y precio por WhatsApp al " + TEL_WA + ".",
    "- **Devoluciones:** " + DIAS_DEVOLUCION + " días corridos desde la entrega (" + SITE + "/politica-de-devoluciones/).",
    "",
    "## Subcategorías destacadas (" + subcats.length + ")",
    "",
    ...subcats.map(function(sc){
      return `- **${sc.label}** (${sc.items.length} productos) — ${SITE}${sc.url} — ${sc.desc}`;
    }),
    "",
    "## Catálogo completo (" + items.length + " productos)",
    ""
  ];

  Object.keys(CATS).forEach(function(k){
    const c = CATS[k];
    const lista = porCat[k] || [];
    fullLines.push(`### ${c.label} (${lista.length} productos) — ${SITE}/catalogo/${c.slug}/`);
    fullLines.push("");
    lista.forEach(function(it){
      const pu = precioUnitario(it);
      const puTxt = pu ? ` (${money(pu.valor, it.cur, it.cur === "USD" ? 2 : 0)}/${pu.abrev})` : "";
      const brand = it.marca || it.marcaSinPagina;
      const pres = it.pres ? ` | Presentación: ${it.pres}` : "";
      const brandTxt = brand ? ` | Marca: ${brand}` : "";
      const descTxt = it.desc || it.tipo;
      fullLines.push(`- **${it.name}**${pres} | Precio: ${it.precio}${puTxt}${brandTxt} | Categoría: ${it.cat_label} | ${descTxt} | URL: ${SITE}${it.url}`);
    });
    fullLines.push("");
  });

  fullLines.push("## Marcas con página propia (" + marcas.length + ")");
  fullLines.push("");
  marcas.forEach(function(m){
    fullLines.push(`- **${m.nombre}** (${m.items.length} presentaciones) — ${SITE}${m.url} — ${m.desc}`);
  });
  fullLines.push("");

  fullLines.push("## Guías prácticas");
  fullLines.push("");
  GUIAS.forEach(function(g){
    fullLines.push(`- **${g.titulo}** — ${SITE}/guias/${g.slug}/ — ${g.desc}`);
  });
  fullLines.push("");

  fullLines.push("## Preguntas frecuentes (" + SITE + "/preguntas-frecuentes/)");
  fullLines.push("");
  FAQ.forEach(function(f){
    fullLines.push(`- **${f.q}** ${f.a}`);
  });
  fullLines.push("");

  write("llms-full.txt", fullLines.join("\n"));
}

/* ── 10d. Feed XML para Google Merchant Center (/feed-productos.xml) ─ */
let feedCount = 0;
{
  function googleProductCategory(it){
    if(it.cat === "perro") return "Animals & Pet Supplies > Pet Supplies > Dog Supplies > Dog Food";
    if(it.cat === "gato"){
      return it.esPiedra
        ? "Animals & Pet Supplies > Pet Supplies > Cat Supplies > Cat Litter"
        : "Animals & Pet Supplies > Pet Supplies > Cat Supplies > Cat Food";
    }
    if(it.cat === "granja"){
      if(/ponedora|pollito|pollo/i.test(it.name)) return "Animals & Pet Supplies > Pet Supplies > Bird Supplies > Bird Food";
      if(/conejo/i.test(it.name)) return "Animals & Pet Supplies > Pet Supplies > Small Animal Supplies > Small Animal Food";
      return "Animals & Pet Supplies";
    }
    if(it.cat === "granos") return "Animals & Pet Supplies";
    if(it.cat === "cuidado"){
      if(/veneno|cucaracha|hormiga/i.test(it.name)) return "Home & Garden > Lawn & Garden > Pest Control > Pesticides";
      if(/simparica|pipeta|antiparasit|pulgas/i.test(it.name)) return "Animals & Pet Supplies > Pet Supplies > Pet Flea & Tick Control";
      return "Animals & Pet Supplies > Pet Supplies";
    }
    if(it.cat === "harina") return "Food, Beverages & Tobacco > Food Items > Cooking & Baking Ingredients > Flour";
    return "Animals & Pet Supplies";
  }

  function productType(it){
    if(it.cat === "perro"){
      if(/cachorr|baby/i.test(it.name)) return "Perros > Comida para cachorros";
      if(/pequeñ|pequen|small/i.test(it.name)) return "Perros > Razas pequeñas";
      if(/light|senior/i.test(it.name)) return "Perros > Light y senior";
      return "Perros > Comida para perros";
    }
    if(it.cat === "gato"){
      if(it.esPiedra) return "Gatos > Piedras sanitarias";
      if(/castrad/i.test(it.name)) return "Gatos > Comida para gatos castrados";
      return "Gatos > Comida para gatos";
    }
    if(it.cat === "granja") return "Granja > Raciones para granja";
    if(it.cat === "granos") return "Granos > Granos a granel";
    if(it.cat === "cuidado") return "Sanidad > Antiparasitarios y control de plagas";
    if(it.cat === "harina") return "Harinas > Harina de trigo";
    return it.cat_label;
  }

  const priced = items.filter(function(it){ return it.price !== null && it.price !== undefined; });
  feedCount = priced.length;

  const feedItems = priced.map(function(it){
    const brand = it.marca || it.marcaSinPagina;
    const presParsed = parsePres(it.pres);
    const descFull = `${it.desc || it.tipo + "."}${it.pres ? " Presentación de " + it.pres + "." : ""} Disponible en La Barraquita, Minas, Lavalleja, con envío en el día a todo Uruguay.`;
    const priceStr = `${Number(it.price).toFixed(2)} ${it.cur}`;
    const lines = [
      "    <item>",
      `      <g:id>${escXml(it.id)}</g:id>`,
      `      <g:title>${escXml(it.titulo)}</g:title>`,
      `      <g:description>${escXml(descFull)}</g:description>`,
      `      <g:link>${escXml(SITE + it.url)}</g:link>`,
      `      <g:image_link>${escXml(SITE + (it.img || "/img/og-cover.jpg"))}</g:image_link>`,
      "      <g:availability>in_stock</g:availability>",
      "      <g:condition>new</g:condition>",
      `      <g:price>${escXml(priceStr)}</g:price>`
    ];
    if(brand) lines.push(`      <g:brand>${escXml(brand)}</g:brand>`);
    lines.push(`      <g:product_type>${escXml(productType(it))}</g:product_type>`);
    lines.push(`      <g:google_product_category>${escXml(googleProductCategory(it))}</g:google_product_category>`);
    if(presParsed.tipo === "peso" && presParsed.kg > 0){
      lines.push(`      <g:shipping_weight>${presParsed.kg} kg</g:shipping_weight>`);
    }
    lines.push("    </item>");
    return lines.join("\n");
  }).join("\n");

  const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>La Barraquita — Catálogo de productos</title>
    <link>${SITE}/</link>
    <description>Comida y raciones para perros, gatos y granja, piedras sanitarias, granos a granel, sanidad animal y harinas en Minas y todo Uruguay.</description>
${feedItems}
  </channel>
</rss>
`;
  write("feed-productos.xml", feedXml);
}

/* ── 11. Resumen ──────────────────────────────────────────────────── */
console.log("Fichas de producto : " + items.length);
console.log("Categorías         : " + Object.keys(CATS).length);
console.log("Subcategorías      : " + subcats.length + " (" + subcats.map(function(sc){ return sc.cat_slug + "/" + sc.slug + "×" + sc.items.length; }).join(", ") + ")");
console.log("Marcas             : " + marcas.length + " (" + marcas.map(function(m){ return m.nombre + "×" + m.items.length; }).join(", ") + ")");
console.log("Guías              : " + GUIAS.length + " · FAQ: " + FAQ.length + " preguntas");
console.log("Feed Merchant XML  : " + feedCount + " productos (/feed-productos.xml)");
console.log("Páginas podadas    : " + podados);
console.log("GEO                : llms.txt + llms-full.txt + 404.html");
console.log("URLs en sitemap    : " + (fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8").match(/<url>/g) || []).length);
