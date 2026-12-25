const jwt = require("jsonwebtoken");

// Token de acesso (JWT) emitido no login do app e do painel.
// Fase 2: o token é emitido e pode ser conferido, mas nenhuma rota exige ele ainda.
const ALGORITMO = "HS256";
const EMISSOR = "superfrio-api";
const VALIDADE = "30d";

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

// Lê "Authorization: Bearer <token>". Devolve os dados do token ou null (ausente, inválido ou vencido).
function lerToken(req) {
  const chave = segredo();
  const cab = req.headers && req.headers.authorization;
  if (!chave || typeof cab !== "string") return null;
  const [tipo, token] = cab.split(" ");
  if (tipo !== "Bearer" || !token) return null;
  try {
    return jwt.verify(token, chave, { algorithms: [ALGORITMO], issuer: EMISSOR });
  } catch (err) {
    return null;
  }
}

// Resposta de login: os dados do usuário (sem senha) mais o token, quando houver.
function respostaDeLogin(usuario) {
  const dados = usuario.toObject ? usuario.toObject() : { ...usuario };
  delete dados.pwd;
  const token = emitirToken(usuario);
  return token ? { ...dados, token } : dados;
}

module.exports = { emitirToken, lerToken, respostaDeLogin };
