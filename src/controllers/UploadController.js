const AWS = require("aws-sdk");

// Gera um link assinado (válido por poucos minutos) para o app enviar a foto
// direto ao S3. Assim a chave da AWS fica só no servidor, nunca no navegador.
const BUCKET = process.env.S3_UPLOAD_BUCKET || "superfrio";
const REGION = process.env.S3_UPLOAD_REGION || "us-east-2";
const PREFIXO = "superfrio/";
const TIPOS = ["image/jpeg", "image/png", "image/webp", "image/heic"];
const NOME_VALIDO = /^[A-Za-z0-9_-]{1,120}$/;

module.exports = {
  async assinar(req, res) {
    const { fileName, contentType = "image/jpeg" } = req.body || {};

    if (typeof fileName !== "string" || !NOME_VALIDO.test(fileName)) {
      return res.status(400).json({ error: "Nome de arquivo inválido" });
    }
    if (!TIPOS.includes(contentType)) {
      return res.status(400).json({ error: "Tipo de arquivo não permitido" });
    }

    try {
      const s3 = new AWS.S3({
        region: REGION,
        signatureVersion: "v4",
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      });
      const key = PREFIXO + fileName;
      const uploadUrl = await s3.getSignedUrlPromise("putObject", {
        Bucket: BUCKET,
        Key: key,
        ContentType: contentType,
        ACL: "public-read",
        Expires: 300,
      });
      return res.json({
        uploadUrl,
        url: `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`,
        headers: { "Content-Type": contentType, "x-amz-acl": "public-read" },
      });
    } catch (err) {
      console.log("Erro ao assinar upload:", err && err.code);
      return res.status(500).json({ error: "Não foi possível preparar o envio da imagem" });
    }
  },
};
