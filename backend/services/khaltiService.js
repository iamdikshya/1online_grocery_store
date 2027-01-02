const mongoose = require('mongoose');
const Order = require('../models/Order');
const Payment = require('../models/Payment');

const SANDBOX_INITIATE_URL = 'https://dev.khalti.com/api/v2/epayment/initiate/';
const SANDBOX_LOOKUP_URL   = 'https://dev.khalti.com/api/v2/epayment/lookup/';

function getKhaltiConfig() {
  const secretKey = process.env.KHALTI_SECRET_KEY;
  if (!secretKey || secretKey.toLowerCase().includes('replace-with')) {
    const error = new Error('Khalti secret key is not configured');
    error.status = 503;
    throw error;
  }
  return {
    secretKey,
    initiateUrl: process.env.KHALTI_INITIATE_URL || SANDBOX_INITIATE_URL,
    lookupUrl:   process.env.KHALTI_LOOKUP_URL   || SANDBOX_LOOKUP_URL,
  };
}

/**
 * Initiate a Khalti payment and return the payment URL + pidx.
 * pidx is Khalti's unique payment index; we store it as transactionUuid.
 */
async function initiateKhaltiPayment(order, payment) {
  const config = getKhaltiConfig();
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

  const body = {
    return_url: `${clientUrl}/payment/success`,
    website_url: clientUrl,
    amount: Math.round(payment.amount * 100), // Khalti uses paisa (1 NPR = 100 paisa)
    purchase_order_id: order.orderNumber,
    purchase_order_name: `FreshBasket order ${order.orderNumber}`,
    merchant_extra: String(payment._id),      // carry our payment doc id through
  };

  let response;
  try {
    response = await fetch(config.initiateUrl, {
      method: 'POST',
      headers: {
        Authorization: `Key ${config.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    const error = new Error('Could not reach Khalti to initiate the payment');
    error.status = 502;
    throw error;
  }

  let data;
  try { data = await response.json(); } catch {
    const error = new Error('Khalti returned an invalid initiation response');
    error.status = 502;
    throw error;
  }

  if (!response.ok || !data.pidx || !data.payment_url) {
    const error = new Error(data?.detail || data?.message || 'Khalti payment initiation failed');
    error.status = 502;
    throw error;
  }

  // Store pidx as the transactionUuid so we can look it up on callback
  await Payment.findByIdAndUpdate(payment._id, { transactionUuid: data.pidx });

  return { pidx: data.pidx, paymentUrl: data.payment_url };
}

/**
 * Look up a Khalti transaction by pidx and verify it.
 */
async function lookupKhaltiTransaction(pidx) {
  const config = getKhaltiConfig();

  let response;
  try {
    response = await fetch(config.lookupUrl, {
      method: 'POST',
      headers: {
        Authorization: `Key ${config.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ pidx }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    const error = new Error('Could not reach Khalti to verify the payment');
    error.status = 502;
    throw error;
  }

  let data;
  try { data = await response.json(); } catch {
    const error = new Error('Khalti returned an invalid lookup response');
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(data?.detail || data?.message || 'Khalti lookup failed');
    error.status = 502;
    throw error;
  }

  return data;
}

/**
 * Persist a confirmed Khalti payment atomically.
 */
async function persistVerifiedPayment(payment, order, lookupResult) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updatedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: 'Pending' },
        {
          status: 'Paid',
          providerTransactionId: String(lookupResult.transaction_id || lookupResult.pidx || ''),
          verification: {
            status: lookupResult.status,
            pidx: lookupResult.pidx,
            totalAmount: Number(lookupResult.total_amount),
            verifiedAt: new Date(),
          },
        },
        { new: true, session },
      );

      if (!updatedPayment) {
        const current = await Payment.findById(payment._id).session(session);
        if (current?.status !== 'Paid') {
          const error = new Error('Payment state changed during verification');
          error.status = 409;
          throw error;
        }
      }

      const orderUpdate = await Order.updateOne(
        {
          _id: order._id,
          paymentMethod: 'khalti',
          paymentStatus: 'Pending',
          status: 'Pending',
        },
        { $set: { paymentStatus: 'Paid', status: 'Confirmed' } },
        { session },
      );

      if (orderUpdate.matchedCount !== 1) {
        const current = await Order.findById(order._id).session(session);
        if (current?.paymentStatus !== 'Paid') {
          const error = new Error('Order state changed during payment verification');
          error.status = 409;
          throw error;
        }
      }
    });
  } finally {
    await session.endSession();
  }

  const [verifiedPayment, verifiedOrder] = await Promise.all([
    Payment.findById(payment._id),
    Order.findById(order._id),
  ]);
  return { order: verifiedOrder, payment: verifiedPayment };
}

/**
 * Verify a Khalti callback: pidx comes back in the return_url query string.
 */
async function verifyKhaltiCallback(pidx, dependencies = {}) {
  if (typeof pidx !== 'string' || !pidx.trim()) {
    const error = new Error('Missing Khalti pidx');
    error.status = 400;
    throw error;
  }

  const findPayment = dependencies.findPayment ||
    ((p) => Payment.findOne({ transactionUuid: p, provider: 'khalti' }).populate('order'));
  const doLookup = dependencies.doLookup || lookupKhaltiTransaction;
  const persist   = dependencies.persist   || persistVerifiedPayment;

  const payment = await findPayment(pidx);
  if (!payment?.order) {
    const error = new Error('Khalti payment transaction not found');
    error.status = 404;
    throw error;
  }

  if (payment.status === 'Paid') {
    return { order: payment.order, payment, alreadyVerified: true };
  }

  const lookupResult = await doLookup(pidx);

  // Khalti reports Completed as status "Completed"
  if (lookupResult.status !== 'Completed') {
    const error = new Error(`Khalti transaction is not complete (status: ${lookupResult.status})`);
    error.status = 400;
    throw error;
  }

  const expectedPaisa = Math.round(payment.amount * 100);
  const actualPaisa   = Number(lookupResult.total_amount);
  if (!Number.isFinite(actualPaisa) || Math.abs(actualPaisa - expectedPaisa) > 1) {
    const error = new Error('Khalti transaction amount does not match the order');
    error.status = 400;
    throw error;
  }

  return { ...(await persist(payment, payment.order, lookupResult)), alreadyVerified: false };
}

/**
 * Reconcile a payment that may have been left pending (e.g. user returned via failure page).
 */
async function reconcileKhaltiPayment(orderId, userId, dependencies = {}) {
  const findOrder = dependencies.findOrder || ((id, ownerId) => {
    const query = { _id: id, paymentMethod: 'khalti' };
    if (ownerId) query.user = ownerId;
    return Order.findOne(query);
  });
  const findPayment = dependencies.findPayment ||
    ((id) => Payment.findOne({ order: id, provider: 'khalti' }));
  const doLookup = dependencies.doLookup || lookupKhaltiTransaction;
  const persist   = dependencies.persist   || persistVerifiedPayment;

  const order = await findOrder(orderId, userId);
  if (!order) {
    const error = new Error('Khalti order not found');
    error.status = 404;
    throw error;
  }

  const payment = await findPayment(order._id);
  if (!payment) {
    const error = new Error('Khalti payment record not found');
    error.status = 404;
    throw error;
  }

  if (payment.status === 'Paid' || order.paymentStatus === 'Paid') {
    return { order, payment, paymentStatus: 'Paid', verified: true };
  }

  if (payment.status !== 'Pending' || order.status !== 'Pending') {
    return { order, payment, paymentStatus: payment.status, verified: false };
  }

  // Only attempt lookup if we have a pidx
  if (!payment.transactionUuid) {
    return { order, payment, paymentStatus: 'Pending', verified: false };
  }

  let lookupResult;
  try {
    lookupResult = await doLookup(payment.transactionUuid);
  } catch {
    return { order, payment, paymentStatus: 'Pending', verified: false };
  }

  if (lookupResult.status !== 'Completed') {
    return { order, payment, paymentStatus: 'Pending', verified: false };
  }

  const expectedPaisa = Math.round(payment.amount * 100);
  const actualPaisa   = Number(lookupResult.total_amount);
  if (!Number.isFinite(actualPaisa) || Math.abs(actualPaisa - expectedPaisa) > 1) {
    return { order, payment, paymentStatus: 'Pending', verified: false };
  }

  const settled = await persist(payment, order, lookupResult);
  return { ...settled, paymentStatus: settled.payment?.status || 'Paid', verified: true };
}

module.exports = {
  getKhaltiConfig,
  initiateKhaltiPayment,
  lookupKhaltiTransaction,
  persistVerifiedPayment,
  verifyKhaltiCallback,
  reconcileKhaltiPayment,
};
