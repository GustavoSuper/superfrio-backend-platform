// Endereço do painel web, usado nos links dos e-mails (redefinir senha, checklists).
// O antigo superfrio.netlify.app não existe mais (responde 404). Pode ser trocado por PAINEL_URL na Vercel.
module.exports = String(process.env.PAINEL_URL || "https://appsuperfrio.netlify.app").replace(/\/+$/, "");
