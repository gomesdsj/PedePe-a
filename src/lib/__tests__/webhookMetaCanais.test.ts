import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  compararTokenSeguro,
  esquemaSalvarCanalWhatsappMeta,
  extrairEventosMensagemMeta,
  validarAssinaturaWebhookMeta,
} from "@/lib/whatsapp/metaCloudApi";
import {
  baileysTesteLocalPermitido,
  esquemaEventoWebhookBaileysLocal,
} from "@/lib/whatsapp/baileysTesteLocal";

describe("Meta Cloud API Oficial — Segurança HMAC, Webhook e Validação de Canais", () => {
  describe("compararTokenSeguro", () => {
    it("retorna true quando tokens são exatamente iguais", () => {
      expect(
        compararTokenSeguro("pedepeca_wh_abc12345", "pedepeca_wh_abc12345")
      ).toBe(true);
    });

    it("retorna false quando tokens diferem em conteúdo ou tamanho ou estão vazios", () => {
      expect(compararTokenSeguro("pedepeca_wh_abc12345", "pedepeca_wh_abc12346")).toBe(
        false
      );
      expect(compararTokenSeguro("curto", "token_bem_maior")).toBe(false);
      expect(compararTokenSeguro("", "qualquer")).toBe(false);
      expect(compararTokenSeguro("qualquer", "")).toBe(false);
    });
  });

  describe("validarAssinaturaWebhookMeta (X-Hub-Signature-256)", () => {
    const segredo = "segredo_super_confidencial_meta_teste";
    const corpo = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [{ id: "123", changes: [] }],
    });

    const gerarAssinatura = (payload: string, chave: string) =>
      "sha256=" +
      crypto.createHmac("sha256", chave).update(payload, "utf8").digest("hex");

    it("valida assinatura HMAC-SHA256 legítima", () => {
      const assinatura = gerarAssinatura(corpo, segredo);
      expect(validarAssinaturaWebhookMeta(corpo, assinatura, segredo)).toBe(true);
    });

    it("rejeita payload adulterado mesmo por 1 caractere", () => {
      const assinatura = gerarAssinatura(corpo, segredo);
      expect(validarAssinaturaWebhookMeta(`${corpo} `, assinatura, segredo)).toBe(
        false
      );
    });

    it("rejeita segredo incorreto, cabeçalho ausente ou formato inválido", () => {
      const assinatura = gerarAssinatura(corpo, "segredo_errado");
      expect(validarAssinaturaWebhookMeta(corpo, assinatura, segredo)).toBe(false);
      expect(validarAssinaturaWebhookMeta(corpo, null, segredo)).toBe(false);
      expect(validarAssinaturaWebhookMeta(corpo, "md5=1234", segredo)).toBe(false);
      expect(
        validarAssinaturaWebhookMeta(corpo, "sha256=nao_e_hex_valido", segredo)
      ).toBe(false);
      expect(validarAssinaturaWebhookMeta(corpo, assinatura, "")).toBe(false);
    });
  });

  describe("extrairEventosMensagemMeta", () => {
    it("extrai texto, clique em botão interativo, foto com legenda e áudio corretamente", () => {
      const payload = {
        object: "whatsapp_business_account",
        entry: [
          {
            changes: [
              {
                field: "messages",
                value: {
                  metadata: { phone_number_id: "104928374651234" },
                  contacts: [
                    {
                      wa_id: "5548999998888",
                      profile: { name: "Oficina do Zé" },
                    },
                  ],
                  messages: [
                    {
                      id: "wamid.HBgMNTU0ODk5OTk5ODg4OBUCABEYEjE",
                      from: "5548999998888",
                      type: "text",
                      text: { body: "Preciso de farol Onix 2021" },
                    },
                    {
                      id: "wamid.HBgMNTU0ODk5OTk5ODg4OBUCABEYEjI",
                      from: "5548999998888",
                      type: "interactive",
                      interactive: {
                        type: "button_reply",
                        button_reply: {
                          id: "btn_opcao_1",
                          title: "Escolher Opção 1",
                        },
                      },
                    },
                    {
                      id: "wamid.HBgMNTU0ODk5OTk5ODg4OBUCABEYEjM",
                      from: "5548999998888",
                      type: "image",
                      image: {
                        id: "media_img_999",
                        mime_type: "image/jpeg",
                        caption: "Foto da peça quebrada",
                      },
                    },
                    {
                      id: "wamid.HBgMNTU0ODk5OTk5ODg4OBUCABEYEjQ",
                      from: "5548999998888",
                      type: "audio",
                      audio: {
                        id: "media_aud_888",
                        mime_type: "audio/ogg; codecs=opus",
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      const eventos = extrairEventosMensagemMeta(payload);
      expect(eventos).toHaveLength(4);

      expect(eventos[0]).toMatchObject({
        wamid: "wamid.HBgMNTU0ODk5OTk5ODg4OBUCABEYEjE",
        idNumeroTelefoneDestino: "104928374651234",
        telefoneRemetente: "5548999998888",
        nomePerfil: "Oficina do Zé",
        tipoMidia: "TEXTO",
        texto: "Preciso de farol Onix 2021",
      });

      expect(eventos[1]).toMatchObject({
        tipoMidia: "TEXTO",
        texto: "Escolher Opção 1",
        idBotaoInterativo: "btn_opcao_1",
      });

      expect(eventos[2]).toMatchObject({
        tipoMidia: "IMAGEM",
        texto: "Foto da peça quebrada",
        idMidiaMeta: "media_img_999",
        mimeTypeMidia: "image/jpeg",
      });

      expect(eventos[3]).toMatchObject({
        tipoMidia: "AUDIO",
        idMidiaMeta: "media_aud_888",
      });
    });

    it("ignora eventos de status (delivered/read) e payloads fora do padrão Meta", () => {
      const payloadStatus = {
        object: "whatsapp_business_account",
        entry: [
          {
            changes: [
              {
                field: "messages",
                value: {
                  statuses: [{ id: "wamid.123", status: "delivered" }],
                },
              },
            ],
          },
        ],
      };

      expect(extrairEventosMensagemMeta(payloadStatus)).toEqual([]);
      expect(extrairEventosMensagemMeta({ object: "instagram" })).toEqual([]);
      expect(extrairEventosMensagemMeta(null)).toEqual([]);
    });
  });

  describe("esquemaSalvarCanalWhatsappMeta", () => {
    it("aceita configuração válida de Número de Teste Gratuito e Produção", () => {
      const resTeste = esquemaSalvarCanalWhatsappMeta.safeParse({
        ambiente: "TESTE_META",
        nomeExibicao: "Número de Teste Gratuito (Meta)",
        idNumeroTelefone: "104928374651234",
        versaoGraphApi: "v22.0",
        tokenAcesso: "EAA_token_temporario_teste",
        segredoAplicativo: "app_secret_teste",
        tokenVerificacaoWebhook: "pedepeca_wh_12345678",
        telefonesTesteTexto: "48999998888, 51988887777",
        ativarAgora: true,
      });

      expect(resTeste.success).toBe(true);
    });

    it("bloqueia Phone Number ID não numérico e token de verificação curto", () => {
      const resIdInvalido = esquemaSalvarCanalWhatsappMeta.safeParse({
        ambiente: "PRODUCAO",
        nomeExibicao: "Produção",
        idNumeroTelefone: "abc-invalido",
        versaoGraphApi: "v22.0",
        tokenVerificacaoWebhook: "pedepeca_wh_12345678",
        ativarAgora: false,
      });
      expect(resIdInvalido.success).toBe(false);

      const resTokenCurto = esquemaSalvarCanalWhatsappMeta.safeParse({
        ambiente: "TESTE_META",
        nomeExibicao: "Teste",
        idNumeroTelefone: "104928374651234",
        versaoGraphApi: "v22.0",
        tokenVerificacaoWebhook: "123",
        ativarAgora: false,
      });
      expect(resTokenCurto.success).toBe(false);
    });
  });

  describe("Laboratório Local Baileys (travas de produção e schema)", () => {
    it("bloqueia automaticamente quando VERCEL=1 ou flag desativada", () => {
      const vercelOrig = process.env.VERCEL;
      const flagOrig = process.env.BAILEYS_TESTE_LOCAL_ATIVO;

      try {
        process.env.BAILEYS_TESTE_LOCAL_ATIVO = "true";
        process.env.VERCEL = "1";
        expect(baileysTesteLocalPermitido()).toBe(false);

        delete process.env.VERCEL;
        process.env.BAILEYS_TESTE_LOCAL_ATIVO = "false";
        expect(baileysTesteLocalPermitido()).toBe(false);

        process.env.BAILEYS_TESTE_LOCAL_ATIVO = "true";
        expect(baileysTesteLocalPermitido()).toBe(true);
      } finally {
        if (vercelOrig === undefined) delete process.env.VERCEL;
        else process.env.VERCEL = vercelOrig;
        if (flagOrig === undefined) delete process.env.BAILEYS_TESTE_LOCAL_ATIVO;
        else process.env.BAILEYS_TESTE_LOCAL_ATIVO = flagOrig;
      }
    });

    it("valida payload recebido da ponte local Baileys", () => {
      const valido = esquemaEventoWebhookBaileysLocal.safeParse({
        wamid: "baileys_3EB0123456789",
        telefoneRemetente: "5548999998888",
        nomePerfil: "Celular Teste",
        tipoMidia: "TEXTO",
        texto: "Oi, testando o PedePeça!",
      });
      expect(valido.success).toBe(true);

      const invalido = esquemaEventoWebhookBaileysLocal.safeParse({
        wamid: "a",
        telefoneRemetente: "123",
      });
      expect(invalido.success).toBe(false);
    });
  });
});
