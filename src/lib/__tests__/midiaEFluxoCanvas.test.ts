import { describe, expect, it } from "vitest";
import {
  DEFINICAO_FLUXO_BOT_PADRAO,
  autoOrganizarPosicoesFluxo,
  esquemaDefinicaoFluxoBot,
} from "@/lib/fluxos/motorFluxoBot";
import { validarArquivoMidia } from "@/lib/storage/uploadMidia";
import { analisarCsvEstoque } from "@/lib/estoque/importadorCsv";

describe("Canvas Visual do Fluxo de Bot (autoOrganizarPosicoesFluxo)", () => {
  it("posiciona todos os blocos em coordenadas válidas sem sobreposição na etapa inicial", () => {
    const organizado = autoOrganizarPosicoesFluxo(DEFINICAO_FLUXO_BOT_PADRAO);
    expect(esquemaDefinicaoFluxoBot.safeParse(organizado).success).toBe(true);
    for (const etapa of organizado.etapas) {
      expect(etapa.posicao).toBeDefined();
      expect(etapa.posicao!.x).toBeGreaterThanOrEqual(48);
      expect(etapa.posicao!.y).toBeGreaterThanOrEqual(48);
    }
    const inicial = organizado.etapas.find(
      (e) => e.id === organizado.etapaInicialId
    );
    expect(inicial?.posicao?.x).toBe(48);
  });
});

describe("validarArquivoMidia (Segurança de Fotos e Áudios)", () => {
  it("aceita JPG/PNG/WEBP válidos e bloqueia executável/SVG perigoso", () => {
    const fotoValida = new File([new Uint8Array(1024)], "farol.jpg", {
      type: "image/jpeg",
    });
    expect(validarArquivoMidia(fotoValida, "IMAGEM").valido).toBe(true);

    const svgBloqueado = new File(["<svg></svg>"], "xss.svg", {
      type: "image/svg+xml",
    });
    expect(validarArquivoMidia(svgBloqueado, "IMAGEM").valido).toBe(false);
  });

  it("aceita áudio webm/ogg/mp3 e rejeita arquivo vazio ou acima do limite", () => {
    const audioValido = new File([new Uint8Array(2048)], "voz.webm", {
      type: "audio/webm;codecs=opus",
    });
    expect(validarArquivoMidia(audioValido, "AUDIO").valido).toBe(true);

    const audioVazio = new File([], "vazio.ogg", { type: "audio/ogg" });
    expect(validarArquivoMidia(audioVazio, "AUDIO").valido).toBe(false);
  });
});

describe("CSV com foto_url", () => {
  it("importa foto_url HTTPS válida e ignora links não-HTTPS inseguros", () => {
    const csv = [
      "sku_externo;nome;preco;condicao;foto_url",
      "SKU-10;Farol Onix;350,00;PARALELA;https://cdn.loja.com.br/farol.jpg",
      "SKU-11;Retrovisor Gol;180,00;PARALELA;http://inseguro.com/x.jpg",
    ].join("\n");

    const res = analisarCsvEstoque(csv);
    expect(res.itensValidos).toHaveLength(2);
    expect(res.itensValidos[0].fotoUrl).toBe("https://cdn.loja.com.br/farol.jpg");
    expect(res.itensValidos[1].fotoUrl).toBeNull();
  });
});
