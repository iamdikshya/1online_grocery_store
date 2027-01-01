const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const {
  persistVerifiedPayment,
  reconcileEsewaPayment,
  verifyEsewaCallback,
} = require('../services/esewaService');

const SANDBOX_SETTINGS = {
  ESEWA_ENVIRONMENT: 'sandbox',
  ESEWA_SECRET_KEY: 'unit-test-only-secret',
  ESEWA_PRODUCT_CODE: 'EPAYTEST',
  ESEWA_API_URL: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
  ESEWA_VERIFY_URL: 'https://rc.esewa.com.np/api/epay/transaction/status/',
};

async function withSandboxSettings(callback) {
  const previous = Object.fromEntries(
    Object.keys(SANDBOX_SETTINGS).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, SANDBOX_SETTINGS);
  try {
    return await callback();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function makeRecords() {
  const order = {
    _id: 'order-1',
    id: 'order-1',
    paymentMethod: 'esewa',
    status: 'Pending',
    paymentStatus: 'Pending',
  };
  const payment = {
    _id: 'payment-1',
    transactionUuid: 'tx-1',
    amount: 125,
    status: 'Pending',
  };
  return { order, payment };
}

function providerResult(status) {
  return {
    status,
    transaction_uuid: 'tx-1',
    product_code: 'EPAYTEST',
    total_amount: '125.00',
    ref_id: 'provider-ref-1',
  };
}

function encodeCallback(status = 'COMPLETE') {
  return Buffer.from(JSON.stringify({
    status,
    transaction_uuid: 'tx-1',
    product_code: 'EPAYTEST',
    total_amount: '125.00',
  })).toString('base64');
}

function reconciliationDependencies(order, payment, status) {
  let settleCalls = 0;
  return {
    dependencies: {
      findOrder: async () => order,
      findPayment: async () => payment,
      getStatus: async () => providerResult(status),
      persistPayment: async () => {
        settleCalls += 1;
        payment.status = 'Paid';
        order.paymentStatus = 'Paid';
        order.status = 'Confirmed';
        return { order, payment };
      },
    },
    get settleCalls() { return settleCalls; },
  };
}

test('success return is marked paid only after matching server verification', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    let settleCalls = 0;
    const result = await verifyEsewaCallback(encodeCallback(), {
      findPayment: async () => ({ ...payment, order }),
      getStatus: async () => providerResult('COMPLETE'),
      persistPayment: async () => {
        settleCalls += 1;
        payment.status = 'Paid';
        order.paymentStatus = 'Paid';
        order.status = 'Confirmed';
        return { order, payment };
      },
    });

    assert.equal(result.payment.status, 'Paid');
    assert.equal(result.order.paymentStatus, 'Paid');
    assert.equal(result.order.status, 'Confirmed');
    assert.equal(settleCalls, 1);
  });
});

test('failed or not-found status from a failure redirect leaves payment pending', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    const fake = reconciliationDependencies(order, payment, 'NOT_FOUND');
    const result = await reconcileEsewaPayment(order.id, 'customer-1', fake.dependencies);

    assert.equal(result.paymentStatus, 'Pending');
    assert.equal(payment.status, 'Pending');
    assert.equal(order.paymentStatus, 'Pending');
    assert.equal(order.status, 'Pending');
    assert.equal(fake.settleCalls, 0);
  });
});

test('cancelled callback does not fail the order or release its reserved stock', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    const fake = reconciliationDependencies(order, payment, 'CANCELLED');
    const result = await reconcileEsewaPayment(order.id, 'customer-1', fake.dependencies);

    assert.equal(result.paymentStatus, 'Pending');
    assert.equal(payment.status, 'Pending');
    assert.equal(order.paymentStatus, 'Pending');
    assert.equal(order.status, 'Pending');
    assert.equal(fake.settleCalls, 0);
  });
});

test('misleading COMPLETE status with a mismatched amount cannot settle an order', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    const fake = reconciliationDependencies(order, payment, 'COMPLETE');
    fake.dependencies.getStatus = async () => ({
      ...providerResult('COMPLETE'),
      total_amount: '999.00',
    });
    const result = await reconcileEsewaPayment(order.id, 'customer-1', fake.dependencies);

    assert.equal(result.paymentStatus, 'Pending');
    assert.equal(payment.status, 'Pending');
    assert.equal(order.paymentStatus, 'Pending');
    assert.equal(fake.settleCalls, 0);
  });
});

test('delayed completion can settle after an earlier inconclusive return', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    const responses = [providerResult('PENDING'), providerResult('COMPLETE')];
    let settleCalls = 0;
    const dependencies = {
      findOrder: async () => order,
      findPayment: async () => payment,
      getStatus: async () => responses.shift(),
      persistPayment: async () => {
        settleCalls += 1;
        payment.status = 'Paid';
        order.paymentStatus = 'Paid';
        order.status = 'Confirmed';
        return { order, payment };
      },
    };

    const first = await reconcileEsewaPayment(order.id, 'customer-1', dependencies);
    assert.equal(first.paymentStatus, 'Pending');
    assert.equal(settleCalls, 0);

    const second = await reconcileEsewaPayment(order.id, 'customer-1', dependencies);
    assert.equal(second.paymentStatus, 'Paid');
    assert.equal(settleCalls, 1);
  });
});

test('a later failure redirect cannot reverse a payment already verified as paid', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    order.paymentStatus = 'Paid';
    order.status = 'Confirmed';
    payment.status = 'Paid';
    let statusChecks = 0;
    const result = await reconcileEsewaPayment(order.id, 'customer-1', {
      findOrder: async () => order,
      findPayment: async () => payment,
      getStatus: async () => { statusChecks += 1; return providerResult('NOT_FOUND'); },
      persistPayment: async () => assert.fail('A paid transaction must not be rewritten'),
    });

    assert.equal(result.paymentStatus, 'Paid');
    assert.equal(order.paymentStatus, 'Paid');
    assert.equal(order.status, 'Confirmed');
    assert.equal(payment.status, 'Paid');
    assert.equal(statusChecks, 0);
  });
});

test('repeated failure redirects and successful callbacks are idempotent', async () => {
  await withSandboxSettings(async () => {
    const { order, payment } = makeRecords();
    const fake = reconciliationDependencies(order, payment, 'COMPLETE');
    const first = await reconcileEsewaPayment(order.id, 'customer-1', fake.dependencies);
    const second = await reconcileEsewaPayment(order.id, 'customer-1', fake.dependencies);

    assert.equal(first.paymentStatus, 'Paid');
    assert.equal(second.paymentStatus, 'Paid');
    assert.equal(fake.settleCalls, 1);

    let callbackSettlementCount = 0;
    const callbackPayment = {
      _id: 'callback-payment-1',
      transactionUuid: 'tx-1',
      amount: 125,
      status: 'Pending',
      order: { ...order, status: 'Pending', paymentStatus: 'Pending' },
    };
    const callbackDependencies = {
      findPayment: async () => callbackPayment,
      getStatus: async () => providerResult('COMPLETE'),
      persistPayment: async () => {
        callbackSettlementCount += 1;
        callbackPayment.status = 'Paid';
        callbackPayment.order.paymentStatus = 'Paid';
        callbackPayment.order.status = 'Confirmed';
        return { order: callbackPayment.order, payment: callbackPayment };
      },
    };
    const firstCallback = await verifyEsewaCallback(encodeCallback(), callbackDependencies);
    const repeatedCallback = await verifyEsewaCallback(encodeCallback(), callbackDependencies);
    assert.equal(firstCallback.alreadyVerified, false);
    assert.equal(repeatedCallback.alreadyVerified, true);
    assert.equal(callbackSettlementCount, 1);
  });
});

test('failed and cancelled browser callback payloads never settle payment state', async () => {
  await withSandboxSettings(async () => {
    for (const status of ['FAILED', 'CANCELLED']) {
      let lookedUp = false;
      await assert.rejects(
        verifyEsewaCallback(encodeCallback(status), {
          findPayment: async () => { lookedUp = true; return null; },
        }),
        /did not report a completed transaction/,
      );
      assert.equal(lookedUp, false);
    }
  });
});

test('verified payment and order writes are atomic and duplicate-safe', async () => {
  const { order, payment } = makeRecords();
  let transactionCount = 0;
  let orderUpdateCount = 0;
  const originalStartSession = mongoose.startSession;
  const originalPaymentFindOneAndUpdate = Payment.findOneAndUpdate;
  const originalPaymentFindById = Payment.findById;
  const originalOrderUpdateOne = Order.updateOne;
  const originalOrderFindById = Order.findById;

  mongoose.startSession = async () => ({
    withTransaction: async (operation) => {
      transactionCount += 1;
      await operation();
    },
    endSession: async () => {},
  });
  Payment.findOneAndUpdate = async (filter, update, options) => {
    assert.equal(filter.status, 'Pending');
    assert.ok(options.session);
    if (payment.status !== 'Pending') return null;
    payment.status = update.status;
    payment.providerTransactionId = update.providerTransactionId;
    payment.verification = update.verification;
    return payment;
  };
  Payment.findById = () => ({ session: async () => payment });
  Order.updateOne = async (filter, update, options) => {
    orderUpdateCount += 1;
    assert.ok(options.session);
    if (order.paymentStatus !== filter.paymentStatus || order.status !== filter.status) {
      return { matchedCount: 0 };
    }
    order.paymentStatus = update.$set.paymentStatus;
    order.status = update.$set.status;
    return { matchedCount: 1 };
  };
  Order.findById = () => ({ session: async () => order });

  try {
    await persistVerifiedPayment(payment, order, providerResult('COMPLETE'));
    await persistVerifiedPayment(payment, order, providerResult('COMPLETE'));
    assert.equal(transactionCount, 2);
    assert.equal(orderUpdateCount, 2);
    assert.equal(payment.status, 'Paid');
    assert.equal(order.paymentStatus, 'Paid');
    assert.equal(order.status, 'Confirmed');
  } finally {
    mongoose.startSession = originalStartSession;
    Payment.findOneAndUpdate = originalPaymentFindOneAndUpdate;
    Payment.findById = originalPaymentFindById;
    Order.updateOne = originalOrderUpdateOne;
    Order.findById = originalOrderFindById;
  }
});
