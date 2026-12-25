// O driver antigo do MongoDB (via mongoose 5) gera o aviso DEP0170 com a URI
// completa do banco, incluindo usuário e senha, e isso vai para os logs.
// Desliga os avisos de depreciação até o mongoose ser atualizado.
process.noDeprecation = true;

const express = require('express');
const mongoose = require('mongoose');
const routes = require('./routes');
const { controleDeAcesso } = require('./auth/middleware');
const cors = require('cors');
const http = require('http');
// const cron = require('node-cron');
// const fetch = require('node-fetch');
//const { setupWebsocket } = require('./websocket');
require('dotenv').config();

const app = express();
const server = http.Server(app);

mongoose.connect(process.env.DATABASE_URI, {
    useNewUrlParser:true,
    useUnifiedTopology: true,
    useFindAndModify:false
});

//setupWebsocket(server);

app.use(cors());
app.use(express.json());
// Identifica quem chama pelo token e aplica AUTH_MODO (registrar ou exigir). Ver src/auth/middleware.js.
app.use(controleDeAcesso);
app.use(routes);

const porta = process.env.PORT || 8080;

// cron.schedule('* * * * *', function() {
//    fetch('https://backendsuperfrio.herokuapp.com/alive');
//    console.log("executou cronjob")
// });

server.listen(porta);

//s
app.post('/grupos', async (req, res) => {
  const { nome } = req.body;
  const grupo = new Grupo({ nome });
  await grupo.save();
  res.status(201).send(grupo);
});



