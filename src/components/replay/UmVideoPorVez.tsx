"use client";

import { useEffect } from "react";
import { umVideoPorVez } from "@/lib/videoCoordination";

/**
 * Liga, na página do replay, a regra do site de um vídeo por vez (MASTER
 * §8.8): o vídeo do topo e o loop do botão de "Um dia na arena". Na home quem
 * liga é o catálogo. Não desenha nada.
 */
export function UmVideoPorVez() {
  useEffect(() => umVideoPorVez(), []);
  return null;
}
