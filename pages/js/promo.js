// Landing page da campanha de janeiro. A página funciona sem JavaScript; isto só a melhora.
(function () {
  "use strict";
  var doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  doc.documentElement.classList.add("js");

  // 1. Medição própria: contagens anónimas, sem cookies
  function beacon(url, data) {
    try {
      var b = JSON.stringify(data);
      if (!(navigator.sendBeacon && navigator.sendBeacon(url, new Blob([b], { type: "application/json" })))) fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: b, keepalive: true });
    } catch (e) { /* a medição nunca interfere */ }
  }
  function count(e) { beacon("/api/ev", { e: e, p: location.pathname }); }

  // 2. Origem da visita (UTM, clique de anúncio Google, referência)
  var q = new URLSearchParams(location.search), ref = "";
  try { ref = doc.referrer ? new URL(doc.referrer).hostname : ""; } catch (e) { ref = ""; }
  var external = ref && ref !== location.hostname;
  var form = $("[data-lead]");
  function put(n, v) { var i = form && form.elements[n]; if (i && !i.value && v) i.value = String(v).slice(0, 120); }
  if (external) put("o", ref);
  if (!q.get("utm_source") && (q.get("gclid") || q.get("gbraid") || q.get("wbraid"))) { put("utm_source", "google"); put("utm_medium", "cpc"); }
  if (external || q.get("utm_source") || q.get("gclid")) put("lp", location.pathname);
  if (!doc.referrer || external) { beacon("/api/hit", { r: doc.referrer || "", u: q.get("utm_source") || (q.get("gclid") ? "google" : "") }); count("promo_view"); }

  // De onde veio quem clica para a inscrição (contagem anónima, sem cookies)
  function origin() {
    var src = (q.get("utm_source") || "").toLowerCase(), med = (q.get("utm_medium") || "").toLowerCase(), r = external ? ref : "", all = src + " " + r;
    var paid = /paid|cpc|ads|anunc/.test(med) || !!q.get("gclid"), ig = /instagram|^ig\b/.test(all.trim()), fb = /facebook|^fb\b|^meta\b/.test(all.trim());
    if (ig) return paid ? "ig_ads" : "social";
    if (fb) return paid ? "fb_ads" : "social";
    if (/whatsapp|wa\.me/.test(all)) return "whatsapp";
    if (/google/.test(all) || q.get("gclid")) return "google";
    return src || r ? "outro" : "direto";
  }

  // 3. Meta Pixel e GA4: só com IDs configurados e depois de aceitar
  var pixel = doc.body.getAttribute("data-pixel"), ga = doc.body.getAttribute("data-ga"), on = false, box = $("[data-consent]");
  function script(src) { var s = doc.createElement("script"); s.async = true; s.src = src; doc.head.appendChild(s); }
  function start() {
    if (on) return; on = true;
    if (pixel) {
      var n = window.fbq = function () { if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments); };
      window._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
      script("https://connect.facebook.net/pt_PT/fbevents.js");
      window.fbq("init", pixel); window.fbq("track", "PageView");
      window.fbq("track", "ViewContent", { content_name: "Promoção de janeiro 2027" });
    }
    if (ga) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date()); window.gtag("config", ga);
      script("https://www.googletagmanager.com/gtag/js?id=" + ga);
    }
  }
  function track(meta, gaName, params, id) {
    if (!on) return;
    if (pixel && meta) window.fbq("track", meta, params || {}, id ? { eventID: id } : undefined);
    if (ga && gaName) window.gtag("event", gaName, params || {});
  }
  if (box) {
    var saved = null; try { saved = localStorage.getItem("fgs_consent"); } catch (e) { saved = null; }
    if (saved === "1") start(); else if (saved !== "0") box.hidden = false;
    $$("[data-consent-set]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-consent-set");
        try { localStorage.setItem("fgs_consent", v); } catch (e) { /* fica só nesta visita */ }
        box.hidden = true;
        if (v === "1") start(); else if (on) location.reload();
      });
    });
    var reopen = $("[data-consent-open]"); if (reopen) reopen.addEventListener("click", function () { box.hidden = false; });
  }

  // 4. Cliques: CTA, WhatsApp e telefone
  var menu = $(".p-menu"), wide = window.matchMedia("(min-width: 1000px)");
  function syncMenu() { if (menu) menu.open = wide.matches; }
  syncMenu(); if (wide.addEventListener) wide.addEventListener("change", syncMenu);
  doc.addEventListener("click", function (ev) {
    var t = ev.target;
    if (menu && menu.open && !wide.matches && (!menu.contains(t) || t.closest(".p-menu a"))) menu.open = false;
    var a = t.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href");
    if (/wa\.me\//.test(h)) {
      var qk = a.getAttribute("data-wa") || "";
      count("click_whatsapp"); if (qk) count("promo_wa_" + qk);
      track("Contact", qk && qk !== "campanha" && qk !== "direto" ? "click_whatsapp_faq" : "click_whatsapp", { method: "WhatsApp", pergunta: qk || "geral" });
      return;
    }
    if (a.hasAttribute("data-join")) { count("promo_regybox"); count("promo_rb_" + origin()); track("InitiateCheckout", "click_regybox", { content_name: "Inscrição na Regybox" }); return; }
    if (/^tel:/.test(h)) { count("click_phone"); track("Contact", "click_phone"); return; }
  });

  // 5. Vídeo do topo: carrega depois da página, respeita "reduzir movimento" e poupança de dados
  var hv = $("[data-hero]"), ht = $("[data-hero-toggle]"), conn = navigator.connection || {};
  if (hv && !still && !conn.saveData && !/2g/.test(conn.effectiveType || "")) {
    var paused = false, seen = true;
    var play = function () { if (paused || !seen) { hv.pause(); return; } var p = hv.play(); if (p && p.catch) p.catch(function () {}); };
    var load = function () {
      hv.src = hv.getAttribute(window.innerWidth < 1000 ? "data-src-m" : "data-src");
      hv.addEventListener("playing", function () { hv.classList.add("is-on"); ht.hidden = false; }, { once: true });
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; play(); }).observe(hv);
      play();
    };
    if (doc.readyState === "complete") setTimeout(load, 200); else window.addEventListener("load", function () { setTimeout(load, 200); });
    ht.addEventListener("click", function () { paused = !paused; ht.classList.toggle("is-paused", paused); ht.setAttribute("aria-label", paused ? "Reproduzir vídeo" : "Pausar vídeo"); play(); });
  }

  // 6. Contadores reais (instante do fim definido pelo servidor, hora de Lisboa)
  var boxes = $$("[data-countdown]");
  if (boxes.length) {
    var end = Date.parse(boxes[0].getAttribute("data-countdown")), two = function (n) { return n < 10 ? "0" + n : String(n); }, timer = 0;
    var tick = function () {
      var left = end - Date.now();
      if (left <= 0) { clearInterval(timer); location.replace(location.pathname + "?fim=" + Date.now()); return; }
      var s = Math.floor(left / 1000), v = { d: String(Math.floor(s / 86400)), h: two(Math.floor(s / 3600) % 24), m: two(Math.floor(s / 60) % 60), s: two(s % 60) };
      boxes.forEach(function (box) { $$("[data-cd]", box).forEach(function (b) { var x = v[b.getAttribute("data-cd")]; if (b.textContent !== x) b.textContent = x; }); });
    };
    // Um relógio de telemóvel adiantado não pode criar recarregamentos em ciclo
    if (end - Date.now() > 0) { timer = setInterval(tick, 1000); tick(); }
  }

  // 7. Entradas suaves
  if ("IntersectionObserver" in window && !still) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -10% 0px" });
    $$(".p-bento > *, .p-flow li, .p-pics figure").forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) { el.classList.add("rv"); io.observe(el); }
    });
  }

  // Secções vistas (uma vez por visita)
  if ("IntersectionObserver" in window) {
    var seenIo = new IntersectionObserver(function (es) { es.forEach(function (x) { if (!x.isIntersecting) return; seenIo.unobserve(x.target); var n = x.target.getAttribute("data-seen"); count(n); track("", n === "promo_offer_view" ? "view_promotion" : "view_nutrition"); }); }, { threshold: .25 });
    $$("[data-seen]").forEach(function (x) { seenIo.observe(x); });
  }

  // 8. Barra inferior no telemóvel: aparece quando os botões do topo saem do ecrã e sai da frente enquanto se escreve no formulário
  var bar = $("[data-bar]"), top = $(".p-hero .p-ctas");
  if (bar && top && "IntersectionObserver" in window) {
    var vis = { t: true, f: false }, paint = function () { doc.body.classList.toggle("has-bar", !vis.t && !vis.f); };
    new IntersectionObserver(function (es) { vis.t = es[0].isIntersecting; paint(); }).observe(top);
    if (form) new IntersectionObserver(function (es) { vis.f = es[0].isIntersecting; paint(); }, { rootMargin: "-20% 0px -20% 0px" }).observe(form);
  }

  // 9. Vídeos das modalidades e mapa: só quando pedidos
  var dlg = $("#video-dlg");
  if (dlg && dlg.showModal) {
    var dv = $("video", dlg);
    doc.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-video]");
      if (b) {
        $("#video-dlg-t").textContent = b.getAttribute("data-title"); dv.poster = b.getAttribute("data-poster"); dv.src = b.getAttribute("data-video"); dv.muted = true;
        dlg.showModal(); var p = dv.play(); if (p && p.catch) p.catch(function () {}); count("play_video");
      } else if (ev.target === dlg || ev.target.closest("[data-close]")) dlg.close();
    });
    dlg.addEventListener("close", function () { dv.pause(); dv.removeAttribute("src"); dv.load(); });
  }
  var sd = $("[data-sched]");
  function openSched() { if (sd) sd.open = true; }
  $$("[data-open-sched]").forEach(function (a) { a.addEventListener("click", openSched); });
  if (sd) {
    sd.addEventListener("toggle", function () { if (sd.open) { count("click_schedule"); track("", "view_schedule"); } }, { once: true });
    if (/^#horario/.test(location.hash)) sd.open = true;
  }
  // Setas do carrossel das modalidades
  var mods = $("[data-mods]"), arrows = $("[data-arrows]");
  if (mods && arrows) {
    arrows.hidden = false;
    arrows.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-dir]"); if (!b) return;
      mods.scrollBy({ left: Number(b.getAttribute("data-dir")) * Math.max(220, mods.clientWidth * .7), behavior: still ? "auto" : "smooth" });
    });
  }
  // Horário: abre em tamanho real, para se conseguir ler no telemóvel
  var zoom = $("#zoom"), za = $("[data-zoom]");
  if (zoom && zoom.showModal && za) {
    za.addEventListener("click", function (ev) {
      ev.preventDefault();
      var holder = $("div", zoom);
      if (!holder.firstChild) { var im = doc.createElement("img"); im.src = $("img", za).currentSrc || za.href; im.alt = $("img", za).alt; im.width = 1254; im.height = 1060; holder.appendChild(im); }
      zoom.showModal();
    });
    zoom.addEventListener("click", function (ev) { if (ev.target === zoom || ev.target.closest("[data-zoom-close]")) zoom.close(); });
  }
  var mb = $("[data-map-load]");
  if (mb) mb.addEventListener("click", function () {
    var m = mb.closest("[data-map]"), f = doc.createElement("iframe");
    f.src = m.getAttribute("data-map"); f.title = "Mapa com a localização do FitGroupStudio"; f.referrerPolicy = "no-referrer-when-downgrade";
    m.innerHTML = ""; m.appendChild(f);
  });

  // 10. Formulário: envia sem recarregar; o sucesso só aparece depois de o servidor confirmar que guardou
  if (form && window.fetch && window.FormData) {
    var btn = $("button[type=submit]", form), label = btn.textContent, alertBox = $("[data-alert]", form), busy = false;
    form.addEventListener("focusin", function () { count("form_start"); track("", "form_start"); }, { once: true });
    var show = function (errs) {
      $$(".p-err, .field-error", form).forEach(function (p) { p.textContent = ""; });
      $$("[aria-invalid]", form).forEach(function (i) { i.removeAttribute("aria-invalid"); });
      var firstBad = null;
      Object.keys(errs).forEach(function (k) {
        if (k === "_form") return;
        var i = form.elements[k], p = doc.getElementById("e-" + k);
        if (!p && i) { p = doc.createElement("p"); p.className = "field-error"; p.id = "e-" + k; i.closest("label").insertAdjacentElement("afterend", p); i.setAttribute("aria-describedby", p.id); }
        if (p) p.textContent = errs[k];
        if (i) { i.setAttribute("aria-invalid", "true"); firstBad = firstBad || i; }
      });
      alertBox.textContent = errs._form || "Falta corrigir os campos assinalados."; alertBox.hidden = false;
      if (firstBad) firstBad.focus(); else alertBox.scrollIntoView({ block: "center" });
    };
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) return; busy = true;
      btn.disabled = true; btn.textContent = "A enviar…"; alertBox.hidden = true;
      var reset = function () { busy = false; btn.disabled = false; btn.textContent = label; if (window.turnstile) { try { window.turnstile.reset(); } catch (e) { /* sem widget */ } } };
      fetch(location.pathname + (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.search : ""), { method: "POST", body: new FormData(form), headers: { "X-Requested-With": "fetch" } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) { reset(); show(d.errors || {}); return; }
          if (d.created) {
            var id = "fgs-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
            track("Lead", "lead_submit", { content_name: "Promoção de janeiro 2027" }, id);
            if (d.trial) track("CompleteRegistration", "click_trial_request", { content_name: "Aula experimental" }, id + "-t");
          }
          var card = $("[data-form-in]"); card.innerHTML = $("[data-ok-tpl]").innerHTML;
          var ok = $("[data-ok]", card); ok.focus({ preventScroll: true }); ok.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
        })
        .catch(function () { reset(); show({ _form: "Não foi possível enviar. Verifica a ligação à internet e tenta outra vez, ou fala connosco pelo WhatsApp." }); });
    });
  }
})();
