import { describe, expect, it } from "vitest";
import { normalizarPerfilAdmin } from "@/lib/usuarios/permissoes";
import { validarSintaxeUrlExternaSegura } from "@/lib/seguranca/protecaoSsrf";
import {
  esquemaConfiguracaoChatbotIa,
  estaDentroHorarioComercial,
} from "@/lib/ia/motorChatbotIa";
import { esquemaEventoWebhookBaileysLocal } from "@/lib/whatsapp/baileysTesteLocal";
import {
  normalizarTelefoneBrasil,
  variantesTelefoneBrasil,
} from "@/lib/utilitarios/telefone";
import { analisarCsvEstoque } from "@/lib/estoque/importadorCsv";

describe("Auditoria de Segurança (AppSec / SSRF / RBAC) e Resiliência Back-end", () => {
  describe("RBAC — menor privilégio em normalizarPerfilAdmin", () => {
    it("nunca promove valores inválidos ou vazios para SUPER_ADMIN", () => {
      expect(normalizarPerfilAdmin("")).toBe("ATENDENTE");
      expect(normalizarPerfilAdmin(null)).toBe("ATENDENTE");
      expect(normalizarPerfilAdmin("HACKER_ADMIN")).toBe("ATENDENTE");
      expect(normalizarPerfilAdmin("SUPER_ADMIN")).toBe("SUPER_ADMIN");
      expect(normalizarPerfilAdmin("ESTOQUE")).toBe("ESTOQUE");
    });
  });

  describe("Anti-SSRF — IPv6 com colchetes, credenciais e faixas reservadas", () => {
    it("bloqueia literais IPv6 loopback/mapeados e credenciais na URL", () => {
      expect(validarSintaxeUrlExternaSegura("https://[::1]/v1").valida).toBe(
        false
      );
      expect(
        validarSintaxeUrlExternaSegura("https://[::ffff:127.0.0.1]/v1").valida
      ).toBe(false);
      expect(
        validarSintaxeUrlExternaSegura("https://user:pass@api.openai.com/v1")
          .valida
      ).toBe(false);
      expect(validarSintaxeUrlExternaSegura("https://198.18.0.1/api").valida).toBe(
        false
      );
      expect(
        validarSintaxeUrlExternaSegura("https://api.groq.com/openai/v1").valida
      ).toBe(true);
    });
  });

  describe("Chatbot IA — validação estrita de horário e temperatura", () => {
    it("rejeita horários inválidos (29:59 / 25:00) e temperatura vazia", () => {
      const base = {
        habilitado: true,
        modoOperacao: "APENAS_SUGESTAO",
        provedor: "GEMINI",
        modelo: "gemini-2.5-flash",
        promptSistema:
          "Você é o assistente automotivo oficial do PedePeça para oficinas.",
        temperatura: 0.3,
        maxTokens: 320,
        mensagemFallback: "Um atendente humano assumirá em instantes.",
        horarioInicio: "08:00",
        horarioFim: "18:00",
      };

      expect(
        esquemaConfiguracaoChatbotIa.safeParse({
          ...base,
          horarioFim: "29:59",
        }).success
      ).toBe(false);

      expect(
        esquemaConfiguracaoChatbotIa.safeParse({
          ...base,
          temperatura: "",
        }).success
      ).toBe(false);

      expect(
        esquemaConfiguracaoChatbotIa.safeParse({
          ...base,
          horarioInicio: "00:00",
          horarioFim: "23:59",
        }).success
      ).toBe(true);

      expect(estaDentroHorarioComercial("01:30", "22:00", "06:00")).toBe(true);
    });
  });

  describe("Baileys Webhook — bloqueia mensagem TEXTO vazia", () => {
    it("rejeita TEXTO sem conteúdo e aceita IMAGEM sem legenda", () => {
      expect(
        esquemaEventoWebhookBaileysLocal.safeParse({
          wamid: "baileys_123456",
          telefoneRemetente: "5548999998888",
          tipoMidia: "TEXTO",
          texto: "   ",
        }).success
      ).toBe(false);

      expect(
        esquemaEventoWebhookBaileysLocal.safeParse({
          wamid: "baileys_123457",
          telefoneRemetente: "5548999998888",
          tipoMidia: "IMAGEM",
          texto: "",
        }).success
      ).toBe(true);
    });
  });

  describe("Telefones BR/Meta e CSV Estoque", () => {
    it("normaliza zero à esquerda no DDD, preserva número teste US e gera variantes 12/13 dígitos", () => {
      expect(normalizarTelefoneBrasil("048999998888")).toBe("5548999998888");
      expect(normalizarTelefoneBrasil("+1 555 019 2834")).toBe("15550192834");

      const variantes = variantesTelefoneBrasil("5548999998888");
      expect(variantes).toContain("5548999998888");
      expect(variantes).toContain("554899998888");
    });

    it("bloqueia foto_url localhost no CSV e aplica teto seguro em prazo/preço", () => {
      const csv = [
        "sku;nome;preco;condicao;prazo_minutos;foto_url",
        "SKU1;Farol Onix 2021;350,00;PARALELA;999999;https://localhost/invasao.jpg",
        "SKU2;Bomba d'água;999999999,00;PARALELA;60;https://cdn.exemplo.com/bomba.jpg",
      ].join("\n");

      const { itensValidos, errosLinha } = analisarCsvEstoque(csv);
      expect(itensValidos).toHaveLength(1);
      expect(itensValidos[0].fotoUrl).toBeNull();
      expect(itensValidos[0].prazoEntregaMinutos).toBe(43_200);
      expect(errosLinha).toHaveLength(1);
    });
  });
});
