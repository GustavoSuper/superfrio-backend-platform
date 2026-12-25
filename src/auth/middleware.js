const mongoose = require("mongoose");
const { analisarToken } = require("./token");

// Controle de acesso da API.
//
// AUTH_MODO (variável de ambiente na Vercel):
//   registrar (padrão): ninguém é bloqueado; chamadas sem token válido e acessos sem
//                       permissão só são CONTADOS na coleção "auditoriatokens" (fase 4).
//   exigir:             chamadas sem token válido recebem 401 e acessos sem permissão
//                       recebem 403 (fase 5). Para voltar atrás: AUTH_MODO=registrar + redeploy.
//
// As rotas abaixo funcionam sem login (negar por padrão: o que não está aqui exige token).
const ROTAS_PUBLICAS = new Set([
  "GET /",
  "GET /alive",
  "POST /authenticate",
  "POST /admauthenticate",
  "POST /forgotpwd",
  "POST /auth/redefinir-senha",
  "GET /auth/verificar",
  "POST /validacadastro",
  "POST /precadastro",
]);

function modo() {
  return process.env.AUTH_MODO === "exigir" ? "exigir" : "registrar";
}

function caminhoLimpo(req) {
  const p = String(req.path || "/").replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

function rotaPublica(req) {
  return ROTAS_PUBLICAS.has(`${req.method} ${caminhoLimpo(req)}`);
}

// Rota sem dados pessoais: ids viram :id e valores livres (e-mail, telefone, busca) viram :valor.
const SEGMENTOS_COM_VALOR = new Set(["email", "telefone", "busca", "nos", "controlid", "limit", "status", "type", "user", "requester"]);
function rotaParaRegistro(req) {
  const partes = caminhoLimpo(req).split("/");
  const saida = partes.map((seg, i) => {
    if (!seg) return seg;
    if (/^[0-9a-fA-F]{24}$/.test(seg)) return ":id";
    if (i > 0 && SEGMENTOS_COM_VALOR.has(partes[i - 1]) && i === partes.length - 1) return ":valor";
    if (/@|\d{5,}/.test(seg) || seg.length > 40) return ":valor";
    return seg;
  });
  return saida.join("/").slice(0, 120) || "/";
}

function tipoDeCliente(req) {
  const ua = String(req.headers["user-agent"] || "");
  if (!ua) return "sem-user-agent";
  if (/okhttp|Expo|CFNetwork|Dalvik|ReactNative/i.test(ua)) return "app-nativo";
  if (/Mozilla\//.test(ua)) return "navegador";
  if (/curl|wget|python|axios|node|Go-http|PostmanRuntime/i.test(ua)) return "script";
  return "outro";
}

function origem(req) {
  const o = req.headers.origin || req.headers.referer || "";
  try {
    return o ? new URL(o).host : "-";
  } catch (e) {
    return "-";
  }
}

// Soma 1 no contador do dia. Nunca derruba a requisição: falhou ou demorou, segue sem registrar.
async function registrar(req, motivo) {
  try {
    if (mongoose.connection.readyState !== 1) return;
    const dia = new Date().toISOString().slice(0, 10);
    const chave = {
      dia,
      metodo: req.method,
      rota: rotaParaRegistro(req),
      motivo,
      origem: origem(req),
      cliente: tipoDeCliente(req),
    };
    const agora = new Date();
    const gravar = mongoose.connection.collection("auditoriatokens").updateOne(
      chave,
      { $inc: { total: 1 }, $set: { ultima: agora, modo: modo() }, $setOnInsert: { primeira: agora } },
      { upsert: true }
    );
    await Promise.race([gravar, new Promise((r) => setTimeout(r, 800))]);
  } catch (e) {
    // contador é só para observação
  }
}

// Middleware principal: identifica o usuário pelo token e aplica o modo.
async function controleDeAcesso(req, res, next) {
  if (req.method === "OPTIONS") return next();
  const { dados, motivo } = analisarToken(req);
  req.usuarioToken = dados || null;
  if (dados || rotaPublica(req)) return next();
  await registrar(req, motivo);
  if (modo() === "exigir") {
    return res.status(401).json({ error: "Sessão expirada ou inválida. Entre novamente.", codigo: "SEM_TOKEN" });
  }
  return next();
}

// Para usar dentro dos controllers quando a regra de permissão não é atendida.
// Devolve true se a resposta já foi enviada (bloqueado). No modo registrar só conta e deixa passar.
async function negarSeExigir(req, res, motivo) {
  await registrar(req, motivo || "sem_permissao");
  if (modo() === "exigir") {
    res.status(403).json({ error: "Você não tem permissão para esta ação.", codigo: "SEM_PERMISSAO" });
    return true;
  }
  return false;
}

module.exports = { controleDeAcesso, negarSeExigir, modo, ROTAS_PUBLICAS, rotaParaRegistro };
