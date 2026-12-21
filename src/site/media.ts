import { html } from "../lib/html";
import { icon } from "./layout";

// Vídeos das aulas (ficheiros em /public/video). Configuração única: os componentes leem daqui.
// Clips de 6 s, sem som, corrigidos (luz, cor, ruído) a partir dos vídeos originais do estúdio.
export const CLASS_VIDEOS: Record<string, { label: string }> = {
  bike: { label: "Bike" },
  "treino-funcional": { label: "Treino Funcional" },
  hibrido: { label: "Híbrido" },
  step: { label: "Step" },
  zumba: { label: "Zumba" },
  trx: { label: "TRX" },
  hiit: { label: "HIIT" },
  gap: { label: "GAP" },
  burn: { label: "Burn" },
  "gluteo-abs": { label: "Glúteo & ABS" },
  "abs-bracos": { label: "ABS & Braços" },
};
export const VIDEO_V = "2";
export const videoSrc = (slug: string) => `/video/${slug}.mp4?v=${VIDEO_V}`;
export const posterSrc = (slug: string) => `/video/${slug}-poster.webp?v=${VIDEO_V}`;
// Montagem de 16 s (8 modalidades, 4:5) para a página inicial e "Sobre nós"
export const MONTAGE = { src: `/video/montagem.mp4?v=${VIDEO_V}`, poster: `/video/montagem-poster.webp?v=${VIDEO_V}` };

/** Botão discreto que abre o vídeo da modalidade numa janela (sem reprodução automática). */
export function playButton(slug: string, cls = "play-btn") {
  const v = CLASS_VIDEOS[slug];
  if (!v) return "";
  return html`<button type="button" class="${cls}" data-video="${videoSrc(slug)}" data-poster="${posterSrc(slug)}" data-title="Aula de ${v.label}" aria-label="Ver vídeo da aula de ${v.label}">${icon("play")}<span>Ver vídeo</span></button>`;
}

/** Faixa de vídeos curtos (posters leves; o vídeo só é carregado quando se carrega no botão). */
export function videoStrip(slugs: string[]) {
  return html`<ul class="video-strip" aria-label="Vídeos das aulas">${slugs.filter((s) => CLASS_VIDEOS[s]).map((s) => html`<li>
    <button type="button" class="video-tile" data-video="${videoSrc(s)}" data-poster="${posterSrc(s)}" data-title="Aula de ${CLASS_VIDEOS[s].label}" aria-label="Ver vídeo da aula de ${CLASS_VIDEOS[s].label}">
      <img src="${posterSrc(s)}" alt="" width="480" height="853" loading="lazy" decoding="async"><span class="vt-play">${icon("play")}</span><span class="vt-label">${CLASS_VIDEOS[s].label}</span>
    </button></li>`)}</ul>`;
}

/** Janela única para os vídeos (dialog nativo: Esc fecha, foco devolvido). */
export const videoDialog = () => html`<dialog class="video-dlg" id="video-dlg" aria-labelledby="video-dlg-t">
  <div class="video-dlg-box"><div class="video-dlg-head"><h2 id="video-dlg-t" class="video-dlg-title">Vídeo</h2>
  <button type="button" class="video-dlg-close" data-close aria-label="Fechar vídeo">${icon("x")}</button></div>
  <video controls playsinline preload="none" width="720" height="1280"></video>
  <p class="video-dlg-note">Excerto real de uma aula no estúdio. Sem som.</p></div>
</dialog>`;
