const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Payment = require('../models/Payment');

const SANDBOX_FORM_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
const SANDBOX_VERIFY_URL = 'https://rc.esewa.com.np/api/epay/transaction/status/';

function getEsewaSandboxConfig() {
  if (process.env.ESEWA_ENVIRONMENT !== 'sandbox' ||
    process.env.ESEWA_API_URL !== SANDBOX_FORM_URL ||
    process.env.ESEWA_VERIFY_URL !== SANDBOX_VERIFY_URL ||
    !process.env.ESEWA_SECRET_KEY ||
    !process.env.ESEWA_PRODUCT_CODE) {
    const error = new Error('eSewa sandbox configuration is incomplete or does not point to the sandbox');
    error.status = 503;
    throw error;
  }

  return {
    secretKey: process.env.ESEWA_SECRET_KEY,
    productCode: process.env.ESEWA_PRODUCT_CODE,
    formUrl: process.env.ESEWA_API_URL,
    verifyUrl: process.env.ESEWA_VERIFY_URL,
  };
}

function createEsewaForm(order, payment) {
  const config = getEsewaSandboxConfig();
  const productCode = config.productCode;
  const amount = payment.amount.toFixed(2);
  const transactionUuid = payment.transactionUuid;
  const signedFieldNames = 'total_amount,transaction_uuid,product_code';
  const signatureBase = `total_amount=${amount},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  const signature = crypto
    .createHmac('sha256', config.secretKey)
    .update(signatureBase)
    .digest('base64');
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

  return {
    action: config.formUrl,
    fields: {
      amount,
      tax_amount: '0',
      total_amount: amount,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: `${clientUrl}/payment/success`,
      failure_url: `${clientUrl}/payment/failure?order=${encodeURIComponent(order.id)}`,
      signed_field_names: signedFieldNames,
      signature,
    },
  };
}

function decodeEsewaCallback(encodedData) {
  if (typeof encodedData !== 'string' || encodedData.length > 8192) {
    const error = new Error('Invalid eSewa callback data');
    error.status = 400;
    throw error;
  }
  try {
    const decoded = Buffer.from(encodedData, 'base64').toString('utf8');
    const payload = JSON.parse(decoded);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid payload');
    return payload;
  } catch {
    const error = new Error('Invalid eSewa callback data');
    error.status = 400;
    throw error;
  }
}

async function fetchEsewaTransactionStatus(payment, config) {
  const verificationUrl = new URL(config.verifyUrl);
  verificationUrl.searchParams.set('product_code', config.productCode);
  verificationUrl.searchParams.set('total_amount', payment.amount.toFixed(2));
  verificationUrl.searchParams.set('transaction_uuid', payment.transactionUuid);

  let response;
  try {
    response = await fetch(verificationUrl, { signal: AbortSignal.timeout(10000) });
  } catch {
    const error = new Error('Could not reach eSewa to verify the transaction');
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error('Could not verify transaction with eSewa');
    error.status = 502;
    throw error;
  }

  try {
    return await response.json();
  } catch {
    const error = new Error('eSewa returned an invalid transaction status response');
    error.status = 502;
    throw error;
  }
}

function isVerifiedCompleteTransaction(result, payment, config) {
  const amount = Number(result?.total_amount);
  return result?.status === 'COMPLETE' &&
    result.transaction_uuid === payment.transactionUuid &&
    result.product_code === config.productCode &&
    Number.isFinite(amount) &&
    Math.abs(amount - payment.amount) <= 0.01;
}

async function persistVerifiedPayment(payment, order, providerResult) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updatedPayment = await Payment.findOneAndUpdate(
        { _id: payment._id, status: 'Pending' },
        {
          status: 'Paid',
          providerTransactionId: String(providerResult.ref_id || ''),
          verification: {
            status: providerResult.status,
            transactionUuid: payment.transactionUuid,
            totalAmount: Number(providerResult.total_amount),
            verifiedAt: new Date(),
          },
        },
        { new: true, session },
      );

      if (!updatedPayment) {
        const currentPayment = await Payment.findById(payment._id).session(session);
        if (currentPayment?.status !== 'Paid') {
          const error = new Error('Payment state changed during verification');
          error.status = 409;
          throw error;
        }
      }

      const orderUpdate = await Order.updateOne(
        {
          _id: order._id,
          paymentMethod: 'esewa',
          paymentStatus: 'Pending',
          status: 'Pending',
        },
        { $set: { paymentStatus: 'Paid', status: 'Confirmed' } },
        { session },
      );

      if (orderUpdate.matchedCount !== 1) {
        const currentOrder = await Order.findById(order._id).session(session);
        if (currentOrder?.paymentStatus !== 'Paid') {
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

async function reconcileEsewaPayment(orderId, userId, dependencies = {}) {
  const config = getEsewaSandboxConfig();
  const findOrder = dependencies.findOrder || ((id, ownerId) => {
    const query = { _id: id, paymentMethod: 'esewa' };
    if (ownerId) query.user = ownerId;
    return Order.findOne(query);
  });
  const findPayment = dependencies.findPayment ||
    ((id) => Payment.findOne({ order: id, provider: 'esewa' }));
  const getStatus = dependencies.getStatus || fetchEsewaTransactionStatus;
  const persistPayment = dependencies.persistPayment || persistVerifiedPayment;

  const order = await findOrder(orderId, userId);
  if (!order) {
    const error = new Error('eSewa order not found');
    error.status = 404;
    throw error;
  }

  const payment = await findPayment(order._id);
  if (!payment) {
    const error = new Error('eSewa payment not found');
    error.status = 404;
    throw error;
  }

  if (payment.status === 'Paid' || order.paymentStatus === 'Paid') {
    return { order, payment, paymentStatus: 'Paid', verified: true };
  }

  if (payment.status !== 'Pending' || order.status !== 'Pending') {
    return { order, payment, paymentStatus: payment.status, verified: false };
  }

  const providerResult = await getStatus(payment, config);
  if (!isVerifiedCompleteTransaction(providerResult, payment, config)) {
    return { order, payment, paymentStatus: 'Pending', verified: false };
  }

  const settled = await persistPayment(payment, order, providerResult);
  return {
    ...settled,
    paymentStatus: settled.payment?.status || 'Paid',
    verified: true,
  };
}

async function verifyEsewaCallback(encodedData, dependencies = {}) {
  const config = getEsewaSandboxConfig();
  const callback = decodeEsewaCallback(encodedData);
  const transactionUuid = callback.transaction_uuid;
  if (typeof transactionUuid !== 'string' || !transactionUuid || callback.status !== 'COMPLETE') {
    const error = new Error('eSewa did not report a completed transaction');
    error.status = 400;
    throw error;
  }

  const findPayment = dependencies.findPayment ||
    ((uuid) => Payment.findOne({ transactionUuid: uuid, provider: 'esewa' }).populate('order'));
  const payment = await findPayment(transactionUuid);
  if (!payment?.order) {
    const error = new Error('Payment transaction was not found');
    error.status = 404;
    throw error;
  }
  const order = payment.order;
  const callbackAmount = Number(callback.total_amount);
  if (callback.product_code !== config.productCode ||
    !Number.isFinite(callbackAmount) || Math.abs(callbackAmount - payment.amount) > 0.01) {
    const error = new Error('eSewa callback does not match the expected order');
    error.status = 400;
    throw error;
  }

  if (payment.status === 'Paid') return { order, payment, alreadyVerified: true };

  const getStatus = dependencies.getStatus || fetchEsewaTransactionStatus;
  const persistPayment = dependencies.persistPayment || persistVerifiedPayment;
  const providerResult = await getStatus(payment, config);
  if (!isVerifiedCompleteTransaction(providerResult, payment, config)) {
    const error = new Error('eSewa could not confirm this transaction');
    error.status = 400;
    throw error;
  }

  return {
    ...(await persistPayment(payment, order, providerResult)),
    alreadyVerified: false,
  };
}

module.exports = {
  createEsewaForm,
  decodeEsewaCallback,
  fetchEsewaTransactionStatus,
  getEsewaSandboxConfig,
  isVerifiedCompleteTransaction,
  persistVerifiedPayment,
  reconcileEsewaPayment,
  verifyEsewaCallback,
};
