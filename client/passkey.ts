// Navegador: criar e usar chaves de acesso no painel FGS.
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";

async function post(url: string, body: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Ocorreu um erro. Tente novamente.");
  return j;
}
function friendly(e: any) {
  const n = e && e.name;
  if (n === "NotAllowedError") return "O pedido foi cancelado ou expirou. Tente novamente.";
  if (n === "InvalidStateError") return "Este dispositivo já tem uma chave de acesso registada para este painel.";
  return (e && e.message) || "Ocorreu um erro. Tente novamente.";
}
function bind(btn: HTMLButtonElement, msg: HTMLElement, run: () => Promise<void>) {
  if (!browserSupportsWebAuthn()) { msg.textContent = "Este navegador não suporta chaves de acesso. Use uma versão recente do Chrome, Safari, Edge ou Firefox."; btn.disabled = true; return; }
  btn.addEventListener("click", async () => {
    btn.disabled = true; msg.textContent = "Siga as instruções do seu dispositivo…"; msg.className = "small";
    try { await run(); } catch (e) { msg.textContent = friendly(e); msg.className = "flash error"; btn.disabled = false; }
  });
}

const login = document.querySelector<HTMLButtonElement>("[data-passkey-login]");
if (login) {
  const msg = document.querySelector<HTMLElement>("[data-passkey-msg]")!;
  bind(login, msg, async () => {
    const { cid, options } = await post("/admin/passkey/login/options", {});
    const response = await startAuthentication({ optionsJSON: options });
    const r = await post("/admin/passkey/login/verify", { cid, response });
    location.href = r.redirect;
  });
}

const reg = document.querySelector<HTMLButtonElement>("[data-passkey-register]");
if (reg) {
  const msg = document.querySelector<HTMLElement>("[data-passkey-msg]")!;
  const token = reg.getAttribute("data-token") || "";
  bind(reg, msg, async () => {
    const { cid, options } = await post("/admin/passkey/register/options", { token });
    const response = await startRegistration({ optionsJSON: options });
    const label = (document.querySelector<HTMLInputElement>("[data-passkey-label]") || { value: "" }).value;
    const r = await post("/admin/passkey/register/verify", { token, cid, response, label });
    location.href = r.redirect;
  });
}
