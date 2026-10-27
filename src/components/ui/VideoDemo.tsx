"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Project } from "@/content/landing";

const semAssinatura = () => () => {};

/**
 * `false` no servidor e durante a hidratação; `true` depois dela e em toda
 * montagem só no cliente (o painel do catálogo, que só abre com JS).
 */
function useHidratado() {
  return useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
}

interface VideoDemoProps {
  video: Project["video"];
  /** Nome do botão: "Assistir ao vídeo: {nome} ({duração})", já montado. */
  playLabel: string;
  /** `sizes` do pôster (o espaço que o vídeo ocupa na tela). */
  sizes: string;
  className?: string;
}

/**
 * Vídeo de demonstração que só toca no clique (MASTER §8.8; catálogo §3.2 e
 * §9): até lá, o pôster com o botão "Assistir", e nada do vídeo carrega. No
 * clique, o pôster dá lugar ao player tocando, com o foco nele. A regra de
 * um vídeo por vez fica com quem ouve o `play` na página (`umVideoPorVez`:
 * o catálogo na home, `UmVideoPorVez` na página do replay).
 *
 * Sem JavaScript (o HTML do servidor), o pôster é um link comum para o
 * arquivo do vídeo, com o mesmo nome, como a ficha do catálogo (MASTER
 * §8.8): nada de botão que não faz nada, e nenhum `<video>` no HTML. Depois
 * da hidratação, vira o botão. Montado só no cliente (o painel do catálogo),
 * já nasce botão.
 */
export function VideoDemo({ video, playLabel, sizes, className }: VideoDemoProps) {
  const [tocando, setTocando] = useState(false);
  const hidratado = useHidratado();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (tocando) videoRef.current?.focus();
  }, [tocando]);

  const poster = (
    <>
      <Image src={video.poster} alt="" fill sizes={sizes} unoptimized />
      {/* Num canto, fora do texto desenhado no pôster (MASTER §8.8). */}
      <span
        className={
          video.playCorner === "bottom-right" ? "video-demo__icone video-demo__icone--direita" : "video-demo__icone"
        }
        aria-hidden="true"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" focusable="false">
          <path d="M6 3.5v13l10.5-6.5L6 3.5Z" fill="currentColor" />
        </svg>
      </span>
    </>
  );

  return (
    <div className={className ? `video-demo ${className}` : "video-demo"}>
      {tocando ? (
        <video
          ref={videoRef}
          controls
          autoPlay
          preload="metadata"
          poster={video.poster}
          className="video-demo__video catalogo__video"
          aria-label={video.accessibleName}
          // O foco vai para o player ao tocar: o `tabIndex` garante que ele
          // aceita o foco em todo navegador (nem todos tornam o <video
          // controls> focável), sem mudar a ordem de Tab.
          tabIndex={0}
        >
          <source src={video.src} type="video/mp4" />
        </video>
      ) : hidratado ? (
        <button type="button" className="video-demo__play" onClick={() => setTocando(true)} aria-label={playLabel}>
          {poster}
        </button>
      ) : (
        <a href={video.src} className="video-demo__play" aria-label={playLabel}>
          {poster}
        </a>
      )}
    </div>
  );
}
