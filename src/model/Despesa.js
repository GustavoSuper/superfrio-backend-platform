const { Schema, model} = require('mongoose');

const DespesaSchema = new Schema({
    dataentrada: {
        type: Date,
        required: true
    },
    numero: {
        type: String,
        required: true
    },
    // DRAFT, PENDING, APPROVED, REJECTED
    status: {
        type: String,
        required: true
    },
    pdflink: {
        type: String
    },
    idrequester: {
        type: String,
        required: false
    },
    nomerequester: {
        type: String,
        required: false
    },
    idaprovador: {
        type: String,
        required: false
    },
    nomeaprovador: {
        type: String,
        required: false
    },
    commaprovador: {
        type: String,
        required: false
    },
    obsgeral: {
        type: String,
        required: false
    },
    approvedAt: {
        type: Date,
        required: false
    },
    // Data em que o gestor recusou o relatório (status 3)
    rejectedAt: {
        type: Date,
        required: false
    },
    paid: {
        type: Boolean,
        required: false,
        default: false
    },
    paidAt: {
        type: Date,
        required: false
    }
}, {
    timestamps: true
});

module.exports = model('Despesa', DespesaSchema);