// Gera a cópia de reserva estática das páginas públicas (public/_snap), usada só se a base de dados D1 falhar.
// Uso: node scripts/snapshot.mjs http://127.0.0.1:8788
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
const base = (process.argv[2] || "http://127.0.0.1:8788").replace(/\/$/, "");
const out = new URL("../public/_snap/", import.meta.url).pathname;
const sm = await (await fetch(base + "/sitemap.xml")).text();
const paths = [...new Set([...sm.matchAll(/<loc>https?:\/\/[^/<]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]).concat(["/contactos", "/aula-experimental", "/aderir", "/interesse", "/obrigado", "/promocao-janeiro"]))];
rmSync(out, { recursive: true, force: true });
let n = 0;
for (const p of paths) {
  const r = await fetch(base + p);
  if (r.status !== 200) { console.log("ignorada", p, r.status); continue; }
  const file = out + (p === "/" ? "index.html" : p.slice(1) + ".html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, await r.text()); n++;
}
writeFileSync(out + "sitemap.xml", sm);
console.log(`cópia de reserva: ${n} páginas em public/_snap`);
