const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
require('dotenv').config({ quiet: true });

const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const {
  createEsewaForm,
  decodeEsewaCallback,
} = require('../services/esewaService');
const { validateDeliveryAddress } = require('../services/orderService');

test('user passwords are excluded from default query results', () => {
  assert.equal(User.schema.path('password').options.select, false);
});

test('product model rejects negative prices and stock', async () => {
  const product = new Product({
    name: 'Invalid product',
    slug: 'invalid-product',
    category: new (require('mongoose').Types.ObjectId)(),
    price: -2,
    stock: -1,
    image: 'https://example.test/product.jpg',
  });
  await assert.rejects(product.validate(), (error) => {
    assert.equal(error.name, 'ValidationError');
    assert.ok(error.errors.price);
    assert.ok(error.errors.stock);
    return true;
  });
});

test('order validation requires server-built totals and a delivery address', async () => {
  const order = new Order({ items: [] });
  await assert.rejects(order.validate(), (error) => {
    assert.equal(error.name, 'ValidationError');
    assert.ok(error.errors.user);
    assert.ok(error.errors.orderNumber);
    assert.ok(error.errors.grandTotal);
    return true;
  });
});

test('delivery address validation normalizes and rejects invalid email', () => {
  const address = validateDeliveryAddress({
    fullName: '  Grocery Customer ',
    phone: ' 9800000000 ',
    email: 'CUSTOMER@example.com ',
    address: '  Main road ',
    city: ' Kathmandu ',
    area: ' Central ',
  });
  assert.equal(address.fullName, 'Grocery Customer');
  assert.equal(address.email, 'customer@example.com');
  assert.equal(address.city, 'Kathmandu');
  assert.throws(() => validateDeliveryAddress({
    fullName: 'Customer', phone: '980', email: 'invalid', address: 'Street', city: 'Kathmandu',
  }), /valid delivery email/);
});

test('eSewa form signs the required ordered fields without exposing its secret', () => {
  const previous = {
    secret: process.env.ESEWA_SECRET_KEY,
    productCode: process.env.ESEWA_PRODUCT_CODE,
    action: process.env.ESEWA_API_URL,
    verifyUrl: process.env.ESEWA_VERIFY_URL,
    environment: process.env.ESEWA_ENVIRONMENT,
    clientUrl: process.env.CLIENT_URL,
  };
  process.env.ESEWA_SECRET_KEY = 'test-only-secret';
  process.env.ESEWA_PRODUCT_CODE = 'EPAYTEST';
  process.env.ESEWA_ENVIRONMENT = 'sandbox';
  process.env.ESEWA_API_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
  process.env.ESEWA_VERIFY_URL = 'https://rc.esewa.com.np/api/epay/transaction/status/';
  process.env.CLIENT_URL = 'http://localhost:5173';

  try {
    const form = createEsewaForm({ id: 'order-id' }, {
      amount: 125,
      transactionUuid: 'order-uuid',
    });
    const signatureBase = 'total_amount=125.00,transaction_uuid=order-uuid,product_code=EPAYTEST';
    const expected = crypto.createHmac('sha256', 'test-only-secret').update(signatureBase).digest('base64');
    assert.equal(form.action, 'https://rc-epay.esewa.com.np/api/epay/main/v2/form');
    assert.equal(form.fields.signature, expected);
    assert.equal(form.fields.signed_field_names, 'total_amount,transaction_uuid,product_code');
    assert.equal(JSON.stringify(form).includes('test-only-secret'), false);
    assert.equal(form.fields.success_url, 'http://localhost:5173/payment/success');
  } finally {
    for (const [key, value] of Object.entries({
      ESEWA_SECRET_KEY: previous.secret,
      ESEWA_PRODUCT_CODE: previous.productCode,
      ESEWA_API_URL: previous.action,
      ESEWA_VERIFY_URL: previous.verifyUrl,
      ESEWA_ENVIRONMENT: previous.environment,
      CLIENT_URL: previous.clientUrl,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('eSewa configuration rejects missing or live-mode settings', () => {
  const { getEsewaSandboxConfig } = require('../services/esewaService');
  const previous = {
    environment: process.env.ESEWA_ENVIRONMENT,
    secret: process.env.ESEWA_SECRET_KEY,
    productCode: process.env.ESEWA_PRODUCT_CODE,
    action: process.env.ESEWA_API_URL,
    verifyUrl: process.env.ESEWA_VERIFY_URL,
  };
  process.env.ESEWA_ENVIRONMENT = 'sandbox';
  process.env.ESEWA_SECRET_KEY = 'test-only-secret';
  process.env.ESEWA_PRODUCT_CODE = 'EPAYTEST';
  process.env.ESEWA_API_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
  process.env.ESEWA_VERIFY_URL = 'https://rc.esewa.com.np/api/epay/transaction/status/';

  try {
    assert.equal(getEsewaSandboxConfig().productCode, 'EPAYTEST');
    process.env.ESEWA_ENVIRONMENT = 'production';
    assert.throws(() => getEsewaSandboxConfig(), /sandbox configuration/);
    process.env.ESEWA_ENVIRONMENT = 'sandbox';
    process.env.ESEWA_API_URL = 'https://epay.esewa.com.np/api/epay/main/v2/form';
    assert.throws(() => getEsewaSandboxConfig(), /sandbox configuration/);
  } finally {
    for (const [key, value] of Object.entries({
      ESEWA_ENVIRONMENT: previous.environment,
      ESEWA_SECRET_KEY: previous.secret,
      ESEWA_PRODUCT_CODE: previous.productCode,
      ESEWA_API_URL: previous.action,
      ESEWA_VERIFY_URL: previous.verifyUrl,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('eSewa callback decoder rejects invalid and non-object payloads', () => {
  const encoded = Buffer.from(JSON.stringify({ status: 'COMPLETE', transaction_uuid: 'tx-1' })).toString('base64');
  assert.equal(decodeEsewaCallback(encoded).transaction_uuid, 'tx-1');
  assert.throws(() => decodeEsewaCallback('not-json'), /Invalid eSewa callback data/);
  assert.throws(() => decodeEsewaCallback(Buffer.from('[]').toString('base64')), /Invalid eSewa callback data/);
});
