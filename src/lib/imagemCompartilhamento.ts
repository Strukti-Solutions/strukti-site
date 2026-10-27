/**
 * A imagem de compartilhamento do site (src/app/opengraph-image.tsx): o
 * endereço, o tamanho e o tipo, num lugar só. O arquivo da imagem lê estes
 * números, e a página que declara o próprio `openGraph` (a do replay, que
 * troca o do layout inteiro) também, para os dois nunca saírem de sincronia.
 *
 * O endereço vai sem o hash de versão que o Next põe sozinho na home
 * (`/opengraph-image?<hash>`): se a imagem mudar, o WhatsApp pode mostrar a
 * prévia antiga do link da /replay até o cache dele vencer. A conferência no
 * build de produção fica para a Tarefa B8.
 */
export const IMAGEM_COMPARTILHAMENTO = {
  url: "/opengraph-image",
  size: { width: 1200, height: 630 },
  contentType: "image/png",
} as const;
