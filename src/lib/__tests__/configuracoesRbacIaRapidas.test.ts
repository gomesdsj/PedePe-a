import { describe, expect, it } from "vitest";
import { resolverPermissoesUsuario } from "@/lib/usuarios/permissoes";
import {
  aplicarVariaveisMensagemRapida,
  esquemaSalvarMensagemRapida,
  normalizarAtalhoMensagemRapida,
} from "@/lib/atendimento/mensagensRapidas";
import {
  deveTransferirParaHumano,
  esquemaConfiguracaoChatbotIa,
  estaDentroHorarioComercial,
} from "@/lib/ia/motorChatbotIa";

describe("Permissões RBAC, Mensagens Rápidas e Chatbot IA", () => {
  describe("RBAC — resolverPermissoesUsuario", () => {
    it("garante que SUPER_ADMIN sempre mantém acesso total mesmo com overrides", () => {
      const perms = resolverPermissoesUsuario({
        perfil: "SUPER_ADMIN",
        permissoesPerfilBanco: { gerenciar_usuarios_permissoes: false },
        permissoesIndividuais: { configurar_api_whatsapp: false },
      });

      expect(perms.gerenciar_usuarios_permissoes).toBe(true);
      expect(perms.configurar_api_whatsapp).toBe(true);
      expect(perms.configurar_chatbot_ia).toBe(true);
    });

    it("aplica permissões do perfil ATENDENTE e respeita override do banco e individual", () => {
      const perms = resolverPermissoesUsuario({
        perfil: "ATENDENTE",
        permissoesPerfilBanco: { editar_fluxo_bot: true },
        permissoesIndividuais: { gerenciar_mensagens_rapidas: false },
      });

      expect(perms.atender_whatsapp).toBe(true);
      expect(perms.editar_fluxo_bot).toBe(true);
      expect(perms.gerenciar_mensagens_rapidas).toBe(false);
      expect(perms.gerenciar_usuarios_permissoes).toBe(false);
      expect(perms.configurar_api_whatsapp).toBe(false);
    });
  });

  describe("Mensagens Rápidas — atalhos e variáveis", () => {
    it("normaliza atalho removendo barra, acentos e espaços", () => {
      expect(normalizarAtalhoMensagemRapida("/Cobrança Pix!")).toBe(
        "cobrancapix"
      );
      expect(normalizarAtalhoMensagemRapida("boas_vindas-1")).toBe(
        "boas_vindas-1"
      );
    });

    it("valida schema e substitui variáveis {nome} e {peca}", () => {
      const res = esquemaSalvarMensagemRapida.safeParse({
        atalho: "/pix",
        titulo: "Confirmar Pix",
        categoria: "COBRANCA_PIX",
        corpo: "Olá {nome}, confirmamos seu Pix da peça {peca}!",
        ativa: true,
      });
      expect(res.success).toBe(true);

      const expandido = aplicarVariaveisMensagemRapida(
        "Olá {nome}, confirmamos seu Pix da peça {peca}!",
        { nomeContato: "Carlos Silva", pecaAtual: "Farol Onix 2021" }
      );
      expect(expandido).toBe(
        "Olá Carlos, confirmamos seu Pix da peça Farol Onix 2021!"
      );
    });
  });

  describe("Chatbot com IA — validações, anti-SSRF, transbordo e horário", () => {
    it("aceita configuração válida do Google Gemini", () => {
      const res = esquemaConfiguracaoChatbotIa.safeParse({
        habilitado: true,
        modoOperacao: "FALLBACK_FORA_FLUXO",
        provedor: "GEMINI",
        modelo: "gemini-2.5-flash",
        promptSistema:
          "Você é o assistente técnico automotivo do PedePeça para oficinas.",
        temperatura: 0.3,
        maxTokens: 320,
        mensagemFallback:
          "Um atendente humano vai continuar seu atendimento agora.",
        somenteHorarioComercial: true,
        horarioInicio: "08:00",
        horarioFim: "18:00",
        usarContextoCatalogo: true,
      });
      expect(res.success).toBe(true);
    });

    it("bloqueia URL interna (anti-SSRF) quando provedor é OPENAI_COMPATIVEL", () => {
      const res = esquemaConfiguracaoChatbotIa.safeParse({
        habilitado: true,
        modoOperacao: "APENAS_SUGESTAO",
        provedor: "OPENAI_COMPATIVEL",
        modelo: "llama-3.3-70b",
        urlBase: "http://127.0.0.1:8080/v1",
        promptSistema:
          "Você é o assistente técnico automotivo do PedePeça para oficinas.",
        temperatura: 0.3,
        maxTokens: 320,
        mensagemFallback:
          "Um atendente humano vai continuar seu atendimento agora.",
      });
      expect(res.success).toBe(false);
    });

    it("detecta gatilho de transferência humana ignorando acentos e maiúsculas", () => {
      expect(
        deveTransferirParaHumano("Quero fazer uma RECLAMAÇÃO agora", [
          "atendente",
          "reclamacao",
        ])
      ).toBe(true);
      expect(
        deveTransferirParaHumano("Tem amortecedor dianteiro Gol G7?", [
          "atendente",
          "humano",
        ])
      ).toBe(false);
    });

    it("avalia corretamente a janela de horário comercial", () => {
      expect(estaDentroHorarioComercial("09:30", "08:00", "18:00")).toBe(true);
      expect(estaDentroHorarioComercial("21:15", "08:00", "18:00")).toBe(false);
    });
  });
});
