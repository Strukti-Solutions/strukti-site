/**
 * Só um vídeo toca por vez na página (MASTER §8.8): Rota de Vendas, Fleet
 * Analytics BI e o vídeo de fundo do hero dividem a mesma regra, mas quem
 * decide é a pessoa. Um vídeo com `controls` só toca porque ela pediu; o
 * hero toca sozinho (scroll, aba visível). Por isso as duas pontas:
 * pausar os outros quando um toca, e o hero nunca tocar sozinho por cima de
 * um vídeo que a pessoa está ouvindo.
 */

/** Pausa todo `<video>` da página, exceto o que acabou de tocar. */
export function pauseOtherVideos(playing: HTMLVideoElement) {
  document.querySelectorAll("video").forEach((video) => {
    if (video !== playing && !video.paused) video.pause();
  });
}

/**
 * Liga a regra na página: quando um `<video>` começa a tocar, os outros
 * pausam. "play" não borbulha: o ouvinte fica na captura do documento. Quem
 * liga é a raiz da página que tem vídeo com `controls` (o catálogo na home, a
 * página do replay); devolve a função que desliga (para o `useEffect`).
 */
export function umVideoPorVez() {
  const onPlay = (event: Event) => {
    if (event.target instanceof HTMLVideoElement) pauseOtherVideos(event.target);
  };
  document.addEventListener("play", onPlay, true);
  return () => document.removeEventListener("play", onPlay, true);
}

/** Há algum vídeo com `controls` (iniciado pela pessoa) tocando agora? */
export function isUserVideoPlaying() {
  return Array.from(document.querySelectorAll<HTMLVideoElement>("video[controls]")).some(
    (video) => !video.paused,
  );
}

/**
 * Há algum outro `<video>` tocando agora, com ou sem `controls` (o do hero
 * inclusive)? Para um vídeo decorativo, como o loop do cartão do catálogo,
 * que não começa por cima de nenhum: tocar pausaria o outro.
 */
export function isAnyOtherVideoPlaying(self: HTMLVideoElement) {
  return Array.from(document.querySelectorAll("video")).some((video) => video !== self && !video.paused);
}

/**
 * Para `useSyncExternalStore`: avisa sempre que algum `<video>` da página
 * começa ou para de tocar, para quem lê `isUserVideoPlaying()` reavaliar
 * (nem "play" nem "pause" borbulham, por isso a captura no documento).
 */
export function subscribeToVideoPlayback(callback: () => void) {
  document.addEventListener("play", callback, true);
  document.addEventListener("pause", callback, true);
  return () => {
    document.removeEventListener("play", callback, true);
    document.removeEventListener("pause", callback, true);
  };
}
