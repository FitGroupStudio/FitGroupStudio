// FitGroupStudio — melhorias progressivas. O site funciona sem JavaScript.
(function () {
  "use strict";
  var doc = document;
  doc.documentElement.classList.add("js");

  // 1. Menu: aberto em ecrãs largos, recolhível em telemóvel
  var nav = doc.querySelector(".nav-toggle");
  var mq = window.matchMedia("(min-width: 1240px)");
  function syncNav() { if (nav) nav.open = mq.matches; }
  syncNav();
  if (mq.addEventListener) mq.addEventListener("change", syncNav);
  doc.addEventListener("click", function (e) {
    if (nav && nav.open && !mq.matches && !nav.contains(e.target)) nav.open = false;
  });

  // 2. Atribuição sem cookies: propaga UTM e origem pelas ligações internas desta visita
  var params = new URLSearchParams(location.search);
  var keep = {};
  ["utm_source", "utm_medium", "utm_campaign", "o", "lp"].forEach(function (k) { if (params.get(k)) keep[k] = params.get(k); });
  var ref = "";
  try { ref = doc.referrer ? new URL(doc.referrer).hostname : ""; } catch (e) { ref = ""; }
  var external = ref && ref !== location.hostname;
  if (external && !keep.o) keep.o = ref;
  if ((external || keep.utm_source) && !keep.lp) keep.lp = location.pathname;
  if (Object.keys(keep).length) {
    doc.querySelectorAll('a[href^="/"]').forEach(function (a) {
      var href = a.getAttribute("href");
      if (/^\/(admin|media|css|js|fonts)/.test(href) || href.indexOf("#") === 1) return;
      var u = new URL(href, location.origin);
      Object.keys(keep).forEach(function (k) { if (!u.searchParams.has(k)) u.searchParams.set(k, keep[k]); });
      a.setAttribute("href", u.pathname + u.search + u.hash);
    });
    doc.querySelectorAll("form input[type=hidden]").forEach(function (i) { if (keep[i.name] && !i.value) i.value = keep[i.name]; });
  }

  // 3. Contagem de visitas (uma por entrada vinda de fora; sem cookies nem identificadores)
  if ((!doc.referrer || external) && navigator.sendBeacon && !/^\/(obrigado)/.test(location.pathname)) {
    try { navigator.sendBeacon("/api/hit", new Blob([JSON.stringify({ r: doc.referrer || "", u: params.get("utm_source") || "" })], { type: "application/json" })); } catch (e) {}
  }

  // 4. Catálogo de modalidades: filtros por objetivo, categoria e intensidade (sem recarregar)
  var filter = doc.querySelector("[data-filter]");
  if (filter) {
    var grid = doc.querySelector("[data-grid]");
    var count = doc.querySelector("[data-count]");
    var empty = doc.querySelector("[data-empty]");
    var val = function (n) { var i = filter.querySelector('input[name="' + n + '"]:checked'); return i ? i.value : ""; };
    var band = { baixa: [1, 2], media: [3], alta: [4, 5] };
    var apply = function () {
      var g = val("objetivo"), c = val("categoria"), it = val("intensidade"), n = 0;
      grid.querySelectorAll("[data-wrap]").forEach(function (w) {
        var card = w.querySelector(".class-card");
        var goals = (card.getAttribute("data-goals") || "").split(" ");
        var lvl = Number(card.getAttribute("data-int") || 0);
        var show = (!g || goals.indexOf(g) >= 0) && (!c || card.getAttribute("data-cat") === c) && (!it || (band[it] || []).indexOf(lvl) >= 0);
        w.hidden = !show;
        if (show) n++;
      });
      if (count) count.textContent = n;
      if (empty) empty.hidden = n > 0;
      var u = new URL(location.href);
      [["objetivo", g], ["categoria", c], ["intensidade", it]].forEach(function (p) { if (p[1]) u.searchParams.set(p[0], p[1]); else u.searchParams.delete(p[0]); });
      history.replaceState(null, "", u.pathname + u.search);
    };
    filter.addEventListener("change", apply);
    var reset = doc.querySelector("[data-reset]");
    if (reset) reset.addEventListener("click", function () { filter.querySelectorAll('input[value=""]').forEach(function (i) { i.checked = true; }); apply(); });
    var iq = new URLSearchParams(location.search).get("intensidade");
    if (iq) { var r = filter.querySelector('input[name="intensidade"][value="' + iq + '"]'); if (r) { r.checked = true; apply(); } }
  }

  // 5. Página inicial: escolher o objetivo mostra até 8 modalidades correspondentes
  var hf = doc.querySelector("[data-home-filter]");
  var hg = doc.querySelector("[data-home-grid]");
  if (hf && hg) {
    hf.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cat-filter]");
      if (!b) return;
      hf.querySelectorAll(".chip-btn").forEach(function (x) { x.classList.toggle("is-on", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      var c = b.getAttribute("data-cat-filter"), n = 0;
      hg.querySelectorAll(".cell").forEach(function (cell) {
        var ok = !c || cell.querySelector(".class-card").getAttribute("data-cat") === c;
        var show = ok && n < 8;
        if (show) n++;
        cell.classList.toggle("is-extra", !show);
      });
    });
  }

  // 6. Mapa da Google só depois de clicar (privacidade)
  doc.querySelectorAll("[data-map-load]").forEach(function (b) {
    b.addEventListener("click", function () {
      var box = b.closest("[data-map]");
      var f = doc.createElement("iframe");
      f.src = box.getAttribute("data-map");
      f.title = "Mapa com a localização do FitGroupStudio";
      f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade";
      box.innerHTML = "";
      box.appendChild(f);
    });
  });

  // 7. Horários: separadores por dia (começa no dia de hoje, hora de Lisboa vinda do servidor)
  doc.querySelectorAll("[data-tabs]").forEach(function (t) {
    var holder = t.closest("[data-today]");
    var today = holder ? holder.getAttribute("data-today") : "1";
    var tabs = t.querySelectorAll("[role=tab]");
    var select = function (d, focus) {
      tabs.forEach(function (b) { var on = b.getAttribute("data-day") === d; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
      t.querySelectorAll("[data-panel]").forEach(function (p) { p.classList.toggle("is-on", p.getAttribute("data-panel") === d); });
    };
    tabs.forEach(function (b, i) {
      if (b.getAttribute("data-day") === today) b.classList.add("is-today");
      b.addEventListener("click", function () { select(b.getAttribute("data-day")); });
      b.addEventListener("keydown", function (e) {
        var k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!k) return;
        e.preventDefault();
        select(tabs[(i + k + tabs.length) % tabs.length].getAttribute("data-day"), true);
      });
    });
    select(today);
  });
  var sched = doc.querySelector("[data-schedule]");
  if (sched) {
    var td = sched.getAttribute("data-today");
    var th = sched.querySelector('[data-day-col="' + td + '"]');
    if (th) {
      th.classList.add("is-today");
      var col = Array.prototype.indexOf.call(th.parentNode.children, th);
      sched.querySelectorAll(".sched-grid tbody tr:not(.period)").forEach(function (tr) { var c = tr.children[col]; if (c) c.classList.add("is-today"); });
    }
    // Filtros do horário: destacam as aulas escolhidas sem esconder o resto
    var catSel = "", slugSel = "";
    var paint = function () {
      sched.querySelectorAll(".cls").forEach(function (a) {
        var ok = (!catSel || a.getAttribute("data-cat") === catSel) && (!slugSel || a.getAttribute("data-slug") === slugSel);
        var host = a.closest("li") || a;
        host.classList.toggle("is-dim", !ok);
      });
    };
    sched.querySelectorAll("[data-cat-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        catSel = b.getAttribute("data-cat-filter");
        sched.querySelectorAll("[data-cat-filter]").forEach(function (x) { x.classList.toggle("is-on", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        paint();
      });
    });
    var ss = sched.querySelector("[data-slug-filter]");
    if (ss) ss.addEventListener("change", function () { slugSel = ss.value; paint(); });
  }

  // 8. Contagem decrescente real até ao fim dos preços atuais (data definida pelo servidor)
  doc.querySelectorAll("[data-countdown]").forEach(function (box) {
    var end = Date.parse(box.getAttribute("data-countdown"));
    if (!end) return;
    var parts = {}; box.querySelectorAll("[data-cd]").forEach(function (b) { parts[b.getAttribute("data-cd")] = b; });
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    var tick = function () {
      var left = Math.max(0, end - Date.now());
      if (!left) { var sec = box.closest("section"); if (sec && sec.classList.contains("campaign")) sec.hidden = true; else box.hidden = true; clearInterval(timer); return; }
      var s = Math.floor(left / 1000);
      parts.d.textContent = Math.floor(s / 86400);
      parts.h.textContent = pad(Math.floor(s / 3600) % 24);
      parts.m.textContent = pad(Math.floor(s / 60) % 60);
      parts.s.textContent = pad(s % 60);
      box.classList.add("is-ready");
    };
    var timer = setInterval(tick, 1000);
    tick();
  });

  // 9. Animações subtis à entrada das secções
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    doc.querySelectorAll(".section-head, .why-list li, .class-card, .plan-card, .pt-item, .mosaic figure, .compare, .service").forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) { el.classList.add("reveal"); io.observe(el); }
    });
  }

  // 10. Medição de conversões: só o tipo de interação e a página (sem cookies nem dados pessoais)
  var send = function (e) {
    try {
      var body = JSON.stringify({ e: e, p: location.pathname });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/ev", new Blob([body], { type: "application/json" }));
      else fetch("/api/ev", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
    } catch (x) { /* nunca interferir */ }
  };
  doc.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    var e = /wa\.me\//.test(h) ? "click_whatsapp" : /^tel:/.test(h) ? "click_phone" : /^mailto:/.test(h) ? "click_email"
      : /^\/aula-experimental/.test(h) ? "click_experimental_class" : /^\/(planos|aderir)|regyfit\.com/.test(h) ? "click_membership"
      : /^\/treino-personalizado|^\/interesse\?servico=(pt|small)/.test(h) ? "click_personal_training"
      : /^\/nutricao|nutri-socios/.test(h) ? "click_nutrition" : /^\/horarios/.test(h) ? "click_schedule" : "";
    if (e) send(e);
  });
  var trial = doc.querySelector('form[action="/aula-experimental"]');
  if (trial) trial.addEventListener("focusin", function once() { send("form_start"); trial.removeEventListener("focusin", once); });

  // 12. Vídeos das aulas: abrem numa janela, só quando se pede (sem som, com controlos)
  var dlg = doc.getElementById("video-dlg");
  if (dlg && typeof dlg.showModal === "function") {
    var dv = dlg.querySelector("video"), dt = dlg.querySelector(".video-dlg-title"), opener = null;
    doc.addEventListener("click", function (ev) {
      var b = ev.target.closest && ev.target.closest("[data-video]");
      if (!b) return;
      ev.preventDefault(); opener = b;
      dt.textContent = b.getAttribute("data-title") || "Vídeo";
      dv.poster = b.getAttribute("data-poster") || "";
      dv.src = b.getAttribute("data-video");
      dv.muted = true;
      dlg.showModal();
      var p = dv.play(); if (p && p.catch) p.catch(function () {});
      send && send("play_video");
    });
    dlg.addEventListener("click", function (ev) { if (ev.target === dlg || (ev.target.closest && ev.target.closest("[data-close]"))) dlg.close(); });
    dlg.addEventListener("close", function () { dv.pause(); dv.removeAttribute("src"); dv.load(); if (opener) opener.focus(); });
  }

  // 13. Página inicial: montagem vertical (só ecrãs largos, respeita "reduzir movimento", pausa fora do ecrã)
  var reel = doc.querySelector(".reel-video");
  if (reel) {
    var tgl = doc.querySelector(".reel-toggle"), wide = window.matchMedia("(min-width: 1024px)"), still = window.matchMedia("(prefers-reduced-motion: reduce)");
    var userPaused = still.matches, visible = false;
    var setBtn = function () { if (!tgl) return; var on = !reel.paused; tgl.setAttribute("aria-pressed", on ? "false" : "true"); tgl.setAttribute("aria-label", on ? "Pausar vídeo" : "Reproduzir vídeo"); tgl.querySelector("span").textContent = on ? "Pausar" : "Reproduzir"; };
    var load = function () { if (!reel.src && wide.matches) { reel.src = reel.getAttribute("data-src"); } };
    var sync = function () { if (!wide.matches) { reel.pause(); return; } load(); if (visible && !userPaused) { var p = reel.play(); if (p && p.catch) p.catch(function () {}); } else reel.pause(); };
    reel.addEventListener("play", setBtn); reel.addEventListener("pause", setBtn);
    if (tgl) tgl.addEventListener("click", function () { userPaused = !reel.paused ? true : false; if (!userPaused) { load(); reel.play(); } else reel.pause(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { threshold: 0.2 }).observe(reel);
    else { visible = true; sync(); }
    if (wide.addEventListener) wide.addEventListener("change", sync);
    setBtn();
  }

  // 11. Evitar submissões duplicadas
  doc.querySelectorAll("form[method=post]").forEach(function (f) {
    f.addEventListener("submit", function () {
      var b = f.querySelector("button[type=submit]");
      if (b) { setTimeout(function () { b.disabled = true; b.textContent = "A enviar…"; }, 0); }
    });
  });
})();
