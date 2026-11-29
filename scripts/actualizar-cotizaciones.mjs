// Lee las cotizaciones PIX de ComparaPix y actualiza cotizaciones.json.
// Lo corre GitHub Actions cada 12 horas (.github/workflows/cotizaciones.yml).
import { readFile, writeFile } from "node:fs/promises";

const APPS = [
  ["cocos", "Cocos"],
  ["ripio", "Ripio"],
  ["personal-pay", "Personal Pay"],
  ["belo", "Belo"],
  ["astropay", "AstroPay"],
  ["lemon", "Lemon"],
  ["mercado-pago", "Mercado Pago"],
  ["prex", "Prex"],
];
const FILE = "cotizaciones.json";

// Fecha y hora en Argentina (-03:00), en formato ISO.
const arg = (iso) => {
  const d = new Date(new Date(iso).getTime() - 3 * 3600e3);
  return d.toISOString().slice(0, 19) + "-03:00";
};

const res = await fetch("https://api.comparapix.ar/quotes", {
  headers: { "User-Agent": "buchananes-en-brasil (GitHub Actions)", Accept: "application/json" },
});
if (!res.ok) throw new Error("ComparaPix respondió " + res.status);
const q = await res.json();

let prev = {};
try {
  for (const c of JSON.parse(await readFile(FILE, "utf8")).cotizaciones || []) prev[c.app] = c;
} catch {}

const out = [];
let newest = null;
for (const [id, name] of APPS) {
  const v = q[id];
  const buy = v && Array.isArray(v.quotes) ? (v.quotes.find((x) => x.symbol === "BRLARS") || {}).buy : null;
  if (typeof buy === "number" && buy > 50 && buy < 5000 && v.updatedAt) {
    const when = arg(v.updatedAt);
    if (!newest || when > newest) newest = when;
    out.push({ app: name, ars_por_brl: Math.round(buy * 100) / 100, actualizado: when.slice(0, 10), actualizado_en: when, fuente: "comparapix.ar" });
  } else if (prev[name]) {
    out.push(prev[name]); // si no vino el dato, se deja el anterior
  }
}
out.push({ app: "Ualá", ars_por_brl: null, actualizado: (newest || arg(new Date().toISOString())).slice(0, 10), actualizado_en: newest || arg(new Date().toISOString()), fuente: "", nota: "Sin cotización publicada: mirala en la app" });

if (out.filter((c) => typeof c.ars_por_brl === "number").length < 3) throw new Error("Muy pocas cotizaciones, no se actualiza");
await writeFile(FILE, JSON.stringify({ actualizado_en: newest, fuente: "comparapix.ar", cotizaciones: out }, null, 2) + "\n");
console.log("Actualizado:", out.map((c) => c.app + " " + c.ars_por_brl).join(" · "));
