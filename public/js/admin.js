// Painel FGS — upload de imagens (redimensionadas no navegador), confirmações e formulário de estado.
(function () {
  "use strict";
  var csrf = document.body.getAttribute("data-csrf") || "";

  // Confirmação antes de ações destrutivas
  document.querySelectorAll("form[data-confirm]").forEach(function (f) {
    f.addEventListener("submit", function (e) { if (!confirm(f.getAttribute("data-confirm"))) e.preventDefault(); });
  });

  // Campos condicionais na mudança de estado do lead
  document.querySelectorAll("[data-status-form]").forEach(function (f) {
    function sync() {
      var v = (f.querySelector("input[name=status]:checked") || {}).value;
      f.querySelectorAll(".cond").forEach(function (c) { c.classList.toggle("show", c.getAttribute("data-when") === v); });
    }
    f.addEventListener("change", sync); sync();
  });

  // Redimensionar para no máximo 1600px e comprimir em WebP (ou JPEG) antes de enviar
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight;
        if (w > max || h > max) { var r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        var tryQ = function (q, type) {
          c.toBlob(function (b) {
            if (!b) return reject(new Error("Não foi possível processar a imagem."));
            if (b.size > 1400000 && q > 0.45) return tryQ(q - 0.12, type);
            if (b.type !== type && type === "image/webp") return tryQ(0.82, "image/jpeg");
            resolve({ blob: b, w: w, h: h });
          }, type, q);
        };
        tryQ(0.82, "image/webp");
      };
      img.onerror = function () { reject(new Error("Ficheiro de imagem inválido.")); };
      img.src = url;
    });
  }
  function upload(file) {
    return compress(file).then(function (r) {
      var fd = new FormData();
      fd.append("_csrf", csrf); fd.append("file", r.blob, "imagem"); fd.append("width", r.w); fd.append("height", r.h);
      return fetch("/admin/media", { method: "POST", body: fd, credentials: "same-origin" }).then(function (res) {
        return res.json().then(function (j) { if (!res.ok) throw new Error(j.error || "Erro no envio."); return j.id; });
      });
    });
  }

  document.querySelectorAll("[data-image-field]").forEach(function (box) {
    var input = box.querySelector("input[type=hidden]");
    var prev = box.querySelector(".img-preview");
    box.querySelector("[data-upload]").addEventListener("change", function (e) {
      var file = e.target.files[0]; if (!file) return;
      prev.textContent = "A enviar…";
      upload(file).then(function (id) { input.value = id; prev.innerHTML = '<img src="/media/' + id + '" alt="">'; })
        .catch(function (err) { prev.textContent = err.message; });
    });
    box.querySelector("[data-clear]").addEventListener("click", function () { input.value = ""; prev.innerHTML = "<span>Sem imagem</span>"; });
  });

  document.querySelectorAll("[data-gallery-field]").forEach(function (box) {
    var ta = box.querySelector("textarea");
    var list = box.querySelector(".gallery-list");
    function sync() { ta.value = Array.prototype.map.call(list.querySelectorAll("figure"), function (f) { return f.getAttribute("data-id"); }).join("\n"); }
    list.addEventListener("click", function (e) { if (e.target.hasAttribute("data-remove")) { e.target.closest("figure").remove(); sync(); } });
    box.querySelector("[data-gallery-upload]").addEventListener("change", function (e) {
      Array.prototype.forEach.call(e.target.files, function (file) {
        var fig = document.createElement("figure"); fig.textContent = "A enviar…"; list.appendChild(fig);
        upload(file).then(function (id) {
          fig.setAttribute("data-id", id);
          fig.innerHTML = '<img src="/media/' + id + '" alt=""><button type="button" class="btn btn-small btn-ghost" data-remove>Remover</button>';
          sync();
        }).catch(function (err) { fig.textContent = err.message; });
      });
    });
  });
})();
// Ligações de campanha: acrescentar o endereço do site e copiar ao clicar
document.querySelectorAll("[data-utm]").forEach(function (i) {
  if (i.value.charAt(0) === "/") i.value = location.origin + i.value;
  i.addEventListener("focus", function () { i.select(); try { navigator.clipboard.writeText(i.value); } catch (e) {} });
});
