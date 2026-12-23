// Recebe os pedidos de contacto do FitGroupStudio e envia-os para o email abaixo.
var PARA = "s.sucesslda@gmail.com";

function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  var msg = { to: PARA, name: "FitGroupStudio", subject: String(d.subject).slice(0, 200), body: String(d.body).slice(0, 8000) };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.replyTo || "")) msg.replyTo = d.replyTo;
  MailApp.sendEmail(msg);
  return ContentService.createTextOutput("ok");
}

// Correr uma vez no editor: autoriza o envio e manda um email de teste.
function testar() {
  MailApp.sendEmail({ to: PARA, name: "FitGroupStudio", subject: "Teste: avisos de pedidos ligados", body: "Os pedidos de contacto vão chegar a este email." });
}
