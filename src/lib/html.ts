// Templates HTML seguros: todo o valor interpolado é escapado, exceto Raw.
export class Raw {
  constructor(public readonly value: string) {}
  toString() { return this.value; }
}
export const raw = (s: string) => new Raw(s);

export function esc(v: unknown): string {
  if (v === null || v === undefined || v === false) return "";
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function render(v: unknown): string {
  if (v instanceof Raw) return v.value;
  if (Array.isArray(v)) return v.map(render).join("");
  return esc(v);
}

export function html(strings: TemplateStringsArray, ...values: unknown[]): Raw {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1];
  return new Raw(out);
}

export const lines = (s: string | null | undefined) =>
  (s || "").split("\n").map((l) => l.trim()).filter(Boolean);

// Markdown mínimo para textos editáveis (títulos ##, listas -, tabelas |, citações >, **negrito**, ligações).
export function md(src: string | null | undefined): Raw {
  const text = (src || "").replace(/\r/g, "");
  const blocks = text.split(/\n{2,}/);
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>');
  const out: string[] = [];
  for (const b of blocks) {
    const t = b.trim();
    if (!t) continue;
    const ls = t.split("\n");
    if (t.startsWith("### ")) out.push(`<h3>${inline(t.slice(4))}</h3>`);
    else if (t.startsWith("## ")) out.push(`<h2>${inline(t.slice(3))}</h2>`);
    else if (ls.every((l) => l.trim().startsWith("- "))) out.push(`<ul>${ls.map((l) => `<li>${inline(l.trim().slice(2))}</li>`).join("")}</ul>`);
    else if (ls.every((l) => /^\d+\.\s/.test(l.trim()))) out.push(`<ol>${ls.map((l) => `<li>${inline(l.trim().replace(/^\d+\.\s/, ""))}</li>`).join("")}</ol>`);
    else if (ls.every((l) => l.trim().startsWith(">"))) out.push(`<blockquote>${inline(ls.map((l) => l.replace(/^\s*>\s?/, "")).join(" "))}</blockquote>`);
    else if (ls.every((l) => l.trim().startsWith("|"))) {
      const rows = ls.filter((l) => !/^\|\s*-/.test(l.trim())).map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      const [head, ...body] = rows;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else out.push(`<p>${ls.map(inline).join("<br>")}</p>`);
  }
  return raw(out.join("\n"));
}
