// FitGroupStudio — melhorias progressivas. O site funciona sem JavaScript.
(function () {
  "use strict";
  var doc = document;

  // 1. Menu: aberto em ecrãs largos, recolhível em telemóvel
  var nav = doc.querySelector(".nav-toggle");
  var mq = window.matchMedia("(min-width: 1080px)");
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

  // 4. Filtros de modalidades sem recarregar a página
  var filter = doc.querySelector("[data-filter]");
  if (filter) {
    var grid = doc.querySelector("[data-grid]");
    var count = doc.querySelector("[data-count]");
    filter.addEventListener("change", function () {
      var g = (filter.querySelector("input:checked") || {}).value || "";
      var n = 0;
      grid.querySelectorAll("[data-wrap]").forEach(function (w) {
        var goals = (w.querySelector("[data-goals]").getAttribute("data-goals") || "").split(" ");
        var show = !g || goals.indexOf(g) >= 0;
        w.hidden = !show;
        if (show) n++;
      });
      if (count) count.textContent = n;
      var u = new URL(location.href);
      if (g) u.searchParams.set("objetivo", g); else u.searchParams.delete("objetivo");
      history.replaceState(null, "", u.pathname + u.search);
    });
  }

  // 5. Mapa da Google só depois de clicar (privacidade)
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

  // 6. Horários: destacar o dia de hoje
  var week = doc.querySelector(".week");
  if (week) {
    var d = new Date().getDay(); d = d === 0 ? 7 : d;
    var today = doc.getElementById("dia-" + d);
    if (today) today.classList.add("is-today");
    var tab = doc.querySelector('.day-tabs [data-day="' + d + '"]');
    if (tab) tab.classList.add("is-today");
  }

  // 7. Evitar submissões duplicadas
  doc.querySelectorAll("form[method=post]").forEach(function (f) {
    f.addEventListener("submit", function () {
      var b = f.querySelector("button[type=submit]");
      if (b) { setTimeout(function () { b.disabled = true; b.textContent = "A enviar…"; }, 0); }
    });
  });
})();
