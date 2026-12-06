import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as baileysModulo from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RAIZ_PROJETO = path.resolve(__dirname, "..", "..");
const PASTA_SESSAO = path.join(__dirname, ".sessao-baileys-local");

// Carrega .env.local da raiz do projeto sem sobrescrever variáveis já presentes
function carregarEnvLocal() {
  const caminhoEnv = path.join(RAIZ_PROJETO, ".env.local");
  if (!fs.existsSync(caminhoEnv)) return;

  const linhas = fs.readFileSync(caminhoEnv, "utf8").split(/\r?\n/);
  for (const linhaBruta of linhas) {
    const linha = linhaBruta.trim();
    if (!linha || linha.startsWith("#")) continue;
    const indice = linha.indexOf("=");
    if (indice <= 0) continue;
    const chave = linha.slice(0, indice).trim();
    let valor = linha.slice(indice + 1).trim();
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }
    if (!process.env[chave]) {
      process.env[chave] = valor;
    }
  }
}

carregarEnvLocal();

if (
  process.env.VERCEL === "1" ||
  process.env.VERCEL_ENV === "production" ||
  Boolean(process.env.RAILWAY_ENVIRONMENT) ||
  Boolean(process.env.RENDER) ||
  Boolean(process.env.FLY_APP_NAME)
) {
  console.error(
    "[Ponte Baileys Teste] Bloqueado: esta ponte só pode rodar em ambiente local de testes."
  );
  process.exit(1);
}

const URL_PONTE = new URL(
  process.env.BAILEYS_TESTE_URL_PONTE || "http://127.0.0.1:3001"
);
const HOST_LOCAL = "127.0.0.1";
const PORTA_LOCAL = Number(URL_PONTE.port || 3001);
const SEGREDO_LOCAL = process.env.BAILEYS_TESTE_SEGREDO_LOCAL || "";
const URL_WEBHOOK_APP_BRUTA =
  process.env.BAILEYS_TESTE_WEBHOOK_APP_URL ||
  "http://127.0.0.1:3000/api/dev/baileys/webhook";

// Garante que o segredo local nunca seja enviado para fora de loopback
const URL_WEBHOOK_VALIDADA = new URL(URL_WEBHOOK_APP_BRUTA);
if (
  URL_WEBHOOK_VALIDADA.hostname !== "127.0.0.1" &&
  URL_WEBHOOK_VALIDADA.hostname !== "localhost"
) {
  console.error(
    "[Ponte Baileys Teste] Bloqueado: BAILEYS_TESTE_WEBHOOK_APP_URL deve apontar para 127.0.0.1 ou localhost."
  );
  process.exit(1);
}
const URL_WEBHOOK_APP = URL_WEBHOOK_VALIDADA.toString();

if (!SEGREDO_LOCAL || SEGREDO_LOCAL.length < 12) {
  console.error(
    "[Ponte Baileys Teste] Defina BAILEYS_TESTE_SEGREDO_LOCAL (mín. 12 caracteres) no .env.local."
  );
  process.exit(1);
}

const makeWASocket =
  baileysModulo.default?.default ??
  baileysModulo.default ??
  baileysModulo.makeWASocket;
const {
  Browsers,
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
  useMultiFileAuthState,
} = baileysModulo;

const loggerSilencioso = pino({ level: "silent" });

let socketAtual = null;
let timerReconexao = null;
let desconexaoManual = false;
let iniciandoSocket = false;

const estadoPonte = {
  status: "DESCONECTADO", // DESCONECTADO | CONECTANDO | AGUARDANDO_QR | CONECTADO
  numeroConectado: null,
  nomePerfil: null,
  qrDataUrl: null,
  ultimaAtualizacao: new Date().toISOString(),
  ultimoErro: null,
  totalMensagensRecebidas: 0,
  totalMensagensEnviadas: 0,
};

function atualizarEstado(parcial) {
  Object.assign(estadoPonte, parcial, {
    ultimaAtualizacao: new Date().toISOString(),
  });
}

function mascararTelefoneLog(telefone) {
  const digitos = String(telefone || "").replace(/\D/g, "");
  if (digitos.length < 8) return "****";
  return `${digitos.slice(0, 4)}****${digitos.slice(-4)}`;
}

function normalizarTelefoneBrasil(valor) {
  const digitos = String(valor || "").replace(/\D/g, "");
  if (!digitos) return "";
  if (digitos.length === 10 || digitos.length === 11) {
    return `55${digitos}`;
  }
  return digitos;
}

function compararSegredoSeguro(recebido) {
  if (!recebido || typeof recebido !== "string") return false;
  const a = Buffer.from(recebido, "utf8");
  const b = Buffer.from(SEGREDO_LOCAL, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extrairTelefoneDeJid(jid) {
  if (!jid || typeof jid !== "string") return "";
  const antesArroba = jid.split("@")[0] || "";
  const antesDoisPontos = antesArroba.split(":")[0] || "";
  return normalizarTelefoneBrasil(antesDoisPontos);
}

async function encaminharMensagemParaApp(payloadEvento) {
  const controlador = new AbortController();
  const timer = setTimeout(() => controlador.abort(), 10_000);
  try {
    const resposta = await fetch(URL_WEBHOOK_APP, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-baileys-teste-segredo": SEGREDO_LOCAL,
      },
      body: JSON.stringify(payloadEvento),
      signal: controlador.signal,
    });

    if (!resposta.ok) {
      console.warn(
        `[Ponte Baileys Teste] App local retornou HTTP ${resposta.status} ao registrar mensagem.`
      );
    }
  } catch {
    console.warn(
      "[Ponte Baileys Teste] Não foi possível entregar mensagem ao Next.js em 127.0.0.1:3000."
    );
  } finally {
    clearTimeout(timer);
  }
}

async function iniciarSocketBaileys() {
  if (iniciandoSocket) return;
  if (timerReconexao) {
    clearTimeout(timerReconexao);
    timerReconexao = null;
  }

  if (socketAtual && estadoPonte.status === "CONECTADO") {
    return;
  }

  iniciandoSocket = true;
  try {
    if (socketAtual) {
      try {
        socketAtual.ev.removeAllListeners();
        socketAtual.end(undefined);
      } catch {
        // ignora erro de encerramento anterior
      }
      socketAtual = null;
    }

    desconexaoManual = false;
    atualizarEstado({
      status: "CONECTANDO",
      ultimoErro: null,
    });

    fs.mkdirSync(PASTA_SESSAO, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(PASTA_SESSAO);

    let versaoWa;
    try {
      if (typeof fetchLatestWaWebVersion === "function") {
        const infoLive = await fetchLatestWaWebVersion({});
        if (infoLive?.version) versaoWa = infoLive.version;
      }
      if (!versaoWa) {
        const infoVersao = await fetchLatestBaileysVersion();
        versaoWa = infoVersao.version;
      }
    } catch {
      try {
        const infoVersao = await fetchLatestBaileysVersion();
        versaoWa = infoVersao.version;
      } catch {
        versaoWa = undefined;
      }
    }

    const socket = makeWASocket({
      auth: state,
      ...(versaoWa ? { version: versaoWa } : {}),
      logger: loggerSilencioso,
      browser: Browsers.ubuntu("PedePeca-Teste-Local"),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });

    socketAtual = socket;
    iniciandoSocket = false;

    socket.ev.on("creds.update", saveCreds);

  socket.ev.on("connection.update", async (atualizacao) => {
    const { connection, lastDisconnect, qr } = atualizacao;

    if (qr) {
      try {
        const qrDataUrl = await QRCode.toDataURL(qr, {
          width: 320,
          margin: 2,
          color: {
            dark: "#0f294a",
            light: "#ffffff",
          },
        });
        atualizarEstado({
          status: "AGUARDANDO_QR",
          qrDataUrl,
          ultimoErro: null,
        });
      } catch {
        atualizarEstado({
          ultimoErro: "Falha ao renderizar imagem do QR Code.",
        });
      }
    }

    if (connection === "open") {
      const numero = extrairTelefoneDeJid(socket.user?.id || "");
      atualizarEstado({
        status: "CONECTADO",
        numeroConectado: numero || null,
        nomePerfil: socket.user?.name || "WhatsApp de Teste",
        qrDataUrl: null,
        ultimoErro: null,
      });
      console.log(
        `[Ponte Baileys Teste] Conectado com sucesso (${mascararTelefoneLog(numero)}).`
      );
    }

    if (connection === "close") {
      const codigoStatus =
        lastDisconnect?.error?.output?.statusCode ??
        lastDisconnect?.error?.statusCode;
      const foiLogout = codigoStatus === DisconnectReason.loggedOut;

      if (desconexaoManual || foiLogout) {
        socketAtual = null;
        if (foiLogout && fs.existsSync(PASTA_SESSAO)) {
          fs.rmSync(PASTA_SESSAO, { recursive: true, force: true });
        }
        atualizarEstado({
          status: "DESCONECTADO",
          numeroConectado: null,
          nomePerfil: null,
          qrDataUrl: null,
          ultimoErro: foiLogout
            ? "Sessão desconectada no celular. Gere um novo QR Code para reconectar."
            : null,
        });
        return;
      }

      atualizarEstado({
        status: "CONECTANDO",
        ultimoErro: `Conexão oscilou (código ${codigoStatus ?? "rede"}). Reconectando automaticamente...`,
      });
      timerReconexao = setTimeout(() => {
        iniciarSocketBaileys().catch(() => {});
      }, 2500);
    }
  });

  socket.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;

    for (const msg of messages) {
      if (!msg.message || msg.key?.fromMe) continue;
      const remoteJid = msg.key?.remoteJid || "";
      if (
        !remoteJid ||
        remoteJid.endsWith("@g.us") ||
        remoteJid === "status@broadcast" ||
        remoteJid.endsWith("@newsletter")
      ) {
        continue;
      }

      // Ignora LIDs sem número alternativo (evita gravar LID como telefone inválido)
      const jidTelefone = remoteJid.endsWith("@lid")
        ? msg.key?.remoteJidAlt || ""
        : remoteJid;
      if (!jidTelefone.endsWith("@s.whatsapp.net")) continue;
      const telefoneRemetente = extrairTelefoneDeJid(jidTelefone);
      if (!/^[0-9]{10,15}$/.test(telefoneRemetente)) continue;

      const conteudo =
        msg.message.ephemeralMessage?.message ??
        msg.message.viewOnceMessage?.message ??
        msg.message;

      const wamid = `baileys_${msg.key?.id || crypto.randomUUID()}`;
      const nomePerfil = msg.pushName?.trim() || "Contato Teste WhatsApp";

      let tipoMidia = "TEXTO";
      let texto = "";
      let mimeTypeMidia = null;
      let midiaBase64 = null;
      let duracaoSegundos = null;

      if (conteudo.conversation) {
        texto = conteudo.conversation.trim();
      } else if (conteudo.extendedTextMessage?.text) {
        texto = conteudo.extendedTextMessage.text.trim();
      } else if (conteudo.buttonsResponseMessage?.selectedDisplayText) {
        texto = conteudo.buttonsResponseMessage.selectedDisplayText.trim();
      } else if (conteudo.listResponseMessage?.title) {
        texto = conteudo.listResponseMessage.title.trim();
      } else if (conteudo.imageMessage) {
        tipoMidia = "IMAGEM";
        texto =
          conteudo.imageMessage.caption?.trim() ||
          "📷 Foto recebida (Baileys Teste)";
        mimeTypeMidia = conteudo.imageMessage.mimetype || "image/jpeg";
        try {
          const buffer = await downloadMediaMessage(
            msg,
            "buffer",
            {},
            {
              logger: loggerSilencioso,
              reuploadRequest: socket.updateMediaMessage,
            }
          );
          if (Buffer.isBuffer(buffer) && buffer.length <= 8 * 1024 * 1024) {
            midiaBase64 = buffer.toString("base64");
          }
        } catch {
          // segue registrando mesmo sem binário
        }
      } else if (conteudo.audioMessage) {
        tipoMidia = "AUDIO";
        texto = "🎤 Áudio recebido (Baileys Teste)";
        mimeTypeMidia = (
          conteudo.audioMessage.mimetype || "audio/ogg"
        ).split(";")[0];
        duracaoSegundos =
          typeof conteudo.audioMessage.seconds === "number"
            ? Math.round(conteudo.audioMessage.seconds)
            : null;
        try {
          const buffer = await downloadMediaMessage(
            msg,
            "buffer",
            {},
            {
              logger: loggerSilencioso,
              reuploadRequest: socket.updateMediaMessage,
            }
          );
          if (Buffer.isBuffer(buffer) && buffer.length <= 10 * 1024 * 1024) {
            midiaBase64 = buffer.toString("base64");
          }
        } catch {
          // segue registrando mesmo sem binário
        }
      }

      if (!texto && tipoMidia === "TEXTO") continue;

      estadoPonte.totalMensagensRecebidas += 1;
      atualizarEstado({});

      await encaminharMensagemParaApp({
        wamid,
        telefoneRemetente,
        nomePerfil,
        tipoMidia,
        texto,
        mimeTypeMidia,
        midiaBase64,
        duracaoSegundos,
      });
    }
  });
  } catch (erro) {
    iniciandoSocket = false;
    throw erro;
  }
}

async function desconectarELimparSessao() {
  desconexaoManual = true;
  if (timerReconexao) {
    clearTimeout(timerReconexao);
    timerReconexao = null;
  }

  if (socketAtual) {
    try {
      await socketAtual.logout();
    } catch {
      try {
        socketAtual.end(undefined);
      } catch {
        // ignora
      }
    }
    socketAtual = null;
  }

  if (fs.existsSync(PASTA_SESSAO)) {
    fs.rmSync(PASTA_SESSAO, { recursive: true, force: true });
  }

  atualizarEstado({
    status: "DESCONECTADO",
    numeroConectado: null,
    nomePerfil: null,
    qrDataUrl: null,
    ultimoErro: null,
  });
}

async function enviarMensagemBaileys(corpo) {
  if (!socketAtual || estadoPonte.status !== "CONECTADO") {
    return {
      sucesso: false,
      mensagem: "Baileys de teste não está conectado. Escaneie o QR Code primeiro.",
    };
  }

  const telefone = normalizarTelefoneBrasil(corpo.telefone);
  if (!/^[0-9]{10,15}$/.test(telefone)) {
    return { sucesso: false, mensagem: "Telefone de destino inválido." };
  }

  let jidDestino = `${telefone}@s.whatsapp.net`;
  try {
    const resultadoLookup = await socketAtual.onWhatsApp(jidDestino);
    const encontrado = Array.isArray(resultadoLookup)
      ? resultadoLookup[0]
      : null;
    if (encontrado?.exists && encontrado.jid) {
      jidDestino = encontrado.jid;
    }
  } catch {
    // usa jid padrão
  }

  try {
    let respostaEnvio;
    if ((corpo.tipo === "IMAGEM" || corpo.tipo === "AUDIO") && corpo.urlMidia) {
      // Proteção contra leitura de arquivo local no disco via Baileys: somente HTTPS permitido
      let urlMidiaValidada;
      try {
        urlMidiaValidada = new URL(String(corpo.urlMidia));
      } catch {
        return { sucesso: false, mensagem: "URL de mídia inválida." };
      }
      if (urlMidiaValidada.protocol !== "https:") {
        return {
          sucesso: false,
          mensagem: "Somente URLs HTTPS são permitidas para envio de mídia.",
        };
      }

      if (corpo.tipo === "IMAGEM") {
        respostaEnvio = await socketAtual.sendMessage(jidDestino, {
          image: { url: urlMidiaValidada.toString() },
          caption: corpo.texto || undefined,
        });
      } else {
        const mimeAudio = corpo.mimeType || "audio/ogg; codecs=opus";
        respostaEnvio = await socketAtual.sendMessage(jidDestino, {
          audio: { url: urlMidiaValidada.toString() },
          mimetype: mimeAudio,
          ptt: !mimeAudio.includes("webm"),
        });
      }
    } else {
      const texto = String(corpo.texto || "").trim();
      if (!texto) {
        return { sucesso: false, mensagem: "Texto da mensagem vazio." };
      }
      respostaEnvio = await socketAtual.sendMessage(jidDestino, { text: texto });
    }

    estadoPonte.totalMensagensEnviadas += 1;
    atualizarEstado({});

    return {
      sucesso: true,
      wamid: respostaEnvio?.key?.id
        ? `baileys_${respostaEnvio.key.id}`
        : undefined,
      mensagem: "Mensagem enviada pelo WhatsApp de teste (Baileys local)!",
    };
  } catch (erro) {
    return {
      sucesso: false,
      mensagem:
        erro instanceof Error
          ? `Falha ao enviar pelo Baileys: ${erro.message}`
          : "Falha ao enviar mensagem pelo Baileys.",
    };
  }
}

function lerJsonCorpo(requisicao) {
  return new Promise((resolve, reject) => {
    let dados = "";
    let rejeitado = false;
    requisicao.on("data", (pedaco) => {
      if (rejeitado) return;
      dados += pedaco;
      if (dados.length > 2 * 1024 * 1024) {
        rejeitado = true;
        requisicao.destroy();
        reject(new Error("Corpo excede limite."));
      }
    });
    requisicao.on("end", () => {
      if (!dados.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(dados));
      } catch {
        reject(new Error("JSON inválido."));
      }
    });
    requisicao.on("error", reject);
  });
}

function responderJson(resposta, statusHttp, payload) {
  resposta.writeHead(statusHttp, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  resposta.end(JSON.stringify(payload));
}

const servidor = http.createServer(async (requisicao, resposta) => {
  const segredoHeader = requisicao.headers["x-baileys-teste-segredo"];
  if (!compararSegredoSeguro(segredoHeader)) {
    responderJson(resposta, 401, { erro: "Segredo local inválido." });
    return;
  }

  const caminho = (requisicao.url || "/").split("?")[0];

  if (requisicao.method === "GET" && caminho === "/status") {
    responderJson(resposta, 200, {
      ponteOnline: true,
      ...estadoPonte,
    });
    return;
  }

  if (requisicao.method === "POST" && caminho === "/conectar") {
    iniciarSocketBaileys().catch((erro) => {
      atualizarEstado({
        status: "DESCONECTADO",
        ultimoErro:
          erro instanceof Error
            ? erro.message
            : "Erro ao iniciar conexão Baileys.",
      });
    });
    responderJson(resposta, 200, {
      sucesso: true,
      mensagem: "Inicializando sessão de teste. Aguarde o QR Code...",
      ...estadoPonte,
    });
    return;
  }

  if (requisicao.method === "POST" && caminho === "/desconectar") {
    await desconectarELimparSessao();
    responderJson(resposta, 200, {
      sucesso: true,
      mensagem: "Sessão Baileys desconectada e limpa.",
      ...estadoPonte,
    });
    return;
  }

  if (requisicao.method === "POST" && caminho === "/enviar") {
    try {
      const corpo = await lerJsonCorpo(requisicao);
      const resultado = await enviarMensagemBaileys(corpo);
      responderJson(resposta, resultado.sucesso ? 200 : 400, resultado);
    } catch (erro) {
      responderJson(resposta, 400, {
        sucesso: false,
        mensagem: erro instanceof Error ? erro.message : "Requisição inválida.",
      });
    }
    return;
  }

  responderJson(resposta, 404, { erro: "Rota não encontrada." });
});

servidor.listen(PORTA_LOCAL, HOST_LOCAL, () => {
  console.log(
    `[Ponte Baileys Teste Local] Ativa somente em http://${HOST_LOCAL}:${PORTA_LOCAL} (uso exclusivo de testes locais).`
  );

  // Se já existir sessão salva anteriormente na máquina, reconecta automaticamente
  if (fs.existsSync(path.join(PASTA_SESSAO, "creds.json"))) {
    iniciarSocketBaileys().catch(() => {});
  }
});
