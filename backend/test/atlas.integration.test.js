const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
require('dotenv').config({ quiet: true });

const hasDatabase = Boolean(process.env.MONGODB_URI && process.env.JWT_SECRET);
const { app } = require('../server');

test('Atlas-backed auth, catalog, cart, and COD order workflow', { skip: !hasDatabase && 'Set backend MONGODB_URI and JWT_SECRET to run Atlas integration tests' }, async (t) => {
  const mongoose = require('mongoose');
  const User = require('../models/User');
  const Cart = require('../models/Cart');
  const Order = require('../models/Order');
  const Payment = require('../models/Payment');
  const Product = require('../models/Product');
  await require('../config/database').connectDatabase();

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const email = `integration-${crypto.randomUUID()}@example.test`;
  let userId;
  let otherUserId;

  t.after(async () => {
    try {
      if (userId) {
        const orders = await Order.find({ user: userId }).select('_id items status paymentStatus');
        for (const order of orders) {
          if (order.status !== 'Cancelled' && order.paymentStatus !== 'Paid') {
            await Promise.all(order.items.map(({ product, quantity }) =>
              Product.updateOne({ _id: product }, { $inc: { stock: quantity } }),
            ));
          }
        }
        await Payment.deleteMany({ order: { $in: orders.map((order) => order._id) } });
        await Order.deleteMany({ user: userId });
        await Cart.deleteOne({ user: userId });
        await User.deleteOne({ _id: userId });
      }
      if (otherUserId) {
        await Cart.deleteOne({ user: otherUserId });
        await User.deleteOne({ _id: otherUserId });
      }
    } finally {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      await mongoose.disconnect();
    }
  });

  const request = async (path, options = {}, cookie = '') => {
    const headers = new Headers(options.headers || {});
    if (cookie) headers.set('cookie', cookie);
    if (options.body !== undefined) headers.set('content-type', 'application/json');
    return fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  };

  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: { fullName: 'Integration Customer', email, phone: '9800000000', password: 'TestPassword-932!' },
  });
  assert.equal(registration.status, 201);
  const registered = await registration.json();
  userId = registered.data.user.id;
  assert.equal(Object.hasOwn(registered.data.user, 'password'), false);
  const cookie = registration.headers.getSetCookie()[0].split(';')[0];
  assert.match(registration.headers.getSetCookie()[0], /HttpOnly/i);

  const productsResponse = await request('/api/products?limit=10');
  assert.equal(productsResponse.status, 200);
  const products = (await productsResponse.json()).data;
  assert.ok(products.length > 0, 'seed data must be present; run npm run seed');
  const product = products.find((candidate) => candidate.stock > 0);
  assert.ok(product, 'an in-stock seed product is required');

  const addToCart = await request('/api/cart/items', {
    method: 'POST',
    body: { productId: product._id, quantity: 1 },
  }, cookie);
  assert.equal(addToCart.status, 200);
  assert.equal((await addToCart.json()).data.count, 1);

  const checkout = await request('/api/orders', {
    method: 'POST',
    body: {
      paymentMethod: 'cod',
      deliveryAddress: {
        fullName: 'Integration Customer',
        phone: '9800000000',
        email,
        address: '1 Test Road',
        city: 'Kathmandu',
      },
      subtotal: 1,
      grandTotal: 1,
    },
  }, cookie);
  assert.equal(checkout.status, 201);
  const { order } = (await checkout.json()).data;
  assert.equal(order.grandTotal, product.price + (product.price >= 1499 ? 0 : 100));
  assert.equal(order.items[0].price, product.price);
  assert.equal(order.paymentMethod, 'cod');

  const history = await request('/api/orders', {}, cookie);
  assert.equal((await history.json()).data.some((item) => item._id === order._id), true);

  const otherRegistration = await request('/api/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Another Customer',
      email: `integration-other-${crypto.randomUUID()}@example.test`,
      phone: '9800000001',
      password: 'TestPassword-932!',
    },
  });
  assert.equal(otherRegistration.status, 201);
  const otherUser = (await otherRegistration.json()).data.user;
  otherUserId = otherUser.id;
  const otherCookie = otherRegistration.headers.getSetCookie()[0].split(';')[0];

  const otherHistory = await request('/api/orders', {}, otherCookie);
  assert.equal((await otherHistory.json()).data.some((item) => item._id === order._id), false);
  const privateOrder = await request(`/api/orders/${order._id}`, {}, otherCookie);
  assert.equal(privateOrder.status, 404);

  const cancel = await request(`/api/orders/${order._id}/cancel`, { method: 'PATCH' }, cookie);
  assert.equal(cancel.status, 200);
  assert.equal((await cancel.json()).data.status, 'Cancelled');

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password: 'TestPassword-932!' },
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).data.user.id, userId);
});
