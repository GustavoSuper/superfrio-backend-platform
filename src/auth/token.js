const crypto = require("crypto");
const jwt = require("jsonwebtoken");

// Tokens (JWT) da API do Superfrio.
// - Token de acesso: emitido no login do app e do painel, validade de 30 dias.
// - Token de redefinição de senha: vai no link do e-mail, vale 1 hora e só funciona uma vez
//   (ele carrega uma marca da senha atual; depois que a senha muda, o link deixa de valer).
const ALGORITMO = "HS256";
const EMISSOR = "superfrio-api";
const VALIDADE = "30d";
const VALIDADE_REDEFINICAO = "1h";

function segredo() {
  const s = process.env.JWT_SECRET;
  // Segredo curto demais é tratado como ausente: melhor sem token do que com token fraco.
  return typeof s === "string" && s.length >= 32 ? s : null;
}

// Devolve o token, ou null quando o JWT_SECRET não está configurado (o login continua funcionando).
function emitirToken(usuario) {
  const chave = segredo();
  if (!chave) {
    console.log("JWT_SECRET ausente ou curto: login sem token");
    return null;
  }
  return jwt.sign(
    {
      admin: !!usuario.admin,
      access_web: !!usuario.access_web,
      access_app: !!usuario.access_app,
    },
    chave,
    { algorithm: ALGORITMO, issuer: EMISSOR, subject: String(usuario._id), expiresIn: VALIDADE }
  );
}

// Lê "Authorization: Bearer <token>".
// Devolve { dados } quando o token é válido, ou { motivo } explicando por que não é:
// ausente, invalido, vencido, sem_segredo (servidor sem JWT_SECRET).
function analisarToken(req) {
  const cab = req.headers && req.headers.authorization;
  if (typeof cab !== "string" || !cab.trim()) return { motivo: "ausente" };
  const chave = segredo();
  if (!chave) return { motivo: "sem_segredo" };
  const [tipo, token] = cab.trim().split(/\s+/);
  if (tipo !== "Bearer" || !token) return { motivo: "invalido" };
  try {
    const dados = jwt.verify(token, chave, { algorithms: [ALGORITMO], issuer: EMISSOR });
    // Token de redefinição de senha não serve como token de acesso.
    if (dados.finalidade) return { motivo: "invalido" };
    return { dados };
  } catch (err) {
    return { motivo: err && err.name === "TokenExpiredError" ? "vencido" : "invalido" };
  }
}

// Compatibilidade: devolve os dados do token ou null.
function lerToken(req) {
  return analisarToken(req).dados || null;
}

// Resposta de login: os dados do usuário (sem senha) mais o token, quando houver.
function respostaDeLogin(usuario) {
  const dados = usuario.toObject ? usuario.toObject() : { ...usuario };
  delete dados.pwd;
  const token = emitirToken(usuario);
  return token ? { ...dados, token } : dados;
}

// Marca da senha atual (não revela a senha): muda quando a senha muda.
function marcaDaSenha(pwd, chave) {
  return crypto.createHmac("sha256", chave).update(String(pwd || "")).digest("base64url").slice(0, 16);
}

// Token do link "esqueci minha senha". Precisa do usuário com o campo pwd carregado.
function emitirTokenRedefinicao(usuario) {
  const chave = segredo();
  if (!chave) return null;
  return jwt.sign(
    { finalidade: "redefinir_senha", ms: marcaDaSenha(usuario.pwd, chave) },
    chave,
    { algorithm: ALGORITMO, issuer: EMISSOR, subject: String(usuario._id), expiresIn: VALIDADE_REDEFINICAO }
  );
}

// Confere o token do link. Devolve o id do usuário, ou null.
// Recebe uma função que busca a senha atual do usuário (para garantir uso único).
async function conferirTokenRedefinicao(token, buscarSenhaAtual) {
  const chave = segredo();
  if (!chave || typeof token !== "string" || !token) return null;
  let dados;
  try {
    dados = jwt.verify(token, chave, { algorithms: [ALGORITMO], issuer: EMISSOR });
  } catch (err) {
    return null;
  }
  if (dados.finalidade !== "redefinir_senha" || !dados.sub || !dados.ms) return null;
  const senhaAtual = await buscarSenhaAtual(dados.sub);
  if (senhaAtual === null || senhaAtual === undefined) return null;
  const esperado = Buffer.from(marcaDaSenha(senhaAtual, chave));
  const recebido = Buffer.from(String(dados.ms));
  if (esperado.length !== recebido.length || !crypto.timingSafeEqual(esperado, recebido)) return null;
  return dados.sub;
}

module.exports = {
  emitirToken,
  analisarToken,
  lerToken,
  respostaDeLogin,
  emitirTokenRedefinicao,
  conferirTokenRedefinicao,
};
