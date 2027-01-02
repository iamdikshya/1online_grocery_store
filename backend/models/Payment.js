const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  provider: { type: String, enum: ['khalti', 'cod'], required: true },
  transactionUuid: { type: String, unique: true, sparse: true }, // Khalti pidx
  providerTransactionId: { type: String, default: '' },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Pending' },
  verification: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });

module.exports = mongoose.model('Payment', paymentSchema);
