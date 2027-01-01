const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { createOrderFromCart } = require('../services/orderService');
const {
  createEsewaForm,
  reconcileEsewaPayment,
} = require('../services/esewaService');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const query = req.user.role === 'admin' && req.query.all === 'true' ? {} : { user: req.user.id };
    const orders = await Order.find(query).populate('items.product', 'name image slug').sort({ createdAt: -1 });
    res.json({ success: true, count: orders.length, data: orders });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order identifier' });
    }
    const query = { _id: req.params.id };
    if (req.user.role !== 'admin') query.user = req.user.id;
    const order = await Order.findOne(query).populate('items.product', 'name image slug');
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    res.json({ success: true, data: order });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const { order, payment } = await createOrderFromCart(req.user, req.body);
    const response = { success: true, data: { order } };
    if (payment.provider === 'esewa') {
      response.data.payment = createEsewaForm(order, payment);
    }
    res.status(201).json(response);
  } catch (error) { next(error); }
});

router.patch('/:id/cancel', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid order identifier' });
    }
    const ownerFilter = req.user.role === 'admin' ? {} : { user: req.user.id };
    const requestedOrder = await Order.findOne({ _id: req.params.id, ...ownerFilter });
    if (!requestedOrder) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (requestedOrder.paymentMethod === 'esewa') {
      const reconciliation = await reconcileEsewaPayment(
        requestedOrder.id,
        req.user.role === 'admin' ? null : req.user.id,
      );
      if (reconciliation.paymentStatus === 'Paid') {
        return res.status(409).json({
          success: false,
          message: 'eSewa confirmed this payment. The paid order cannot be cancelled here.',
        });
      }
      return res.status(409).json({
        success: false,
        message: 'eSewa has not confirmed a completed or terminally failed transaction. The order remains pending and its reserved stock was not released.',
      });
    }

    const session = await mongoose.startSession();
    let order;
    try {
      await session.withTransaction(async () => {
        const query = {
          _id: req.params.id,
          status: { $in: ['Pending', 'Confirmed'] },
          paymentStatus: { $ne: 'Paid' },
          ...ownerFilter,
        };
        order = await Order.findOne(query).session(session);
        if (!order) {
          const error = new Error('Order cannot be cancelled or was not found');
          error.status = 409;
          throw error;
        }
        await Promise.all(order.items.map(({ product, quantity }) =>
          require('../models/Product').updateOne({ _id: product }, { $inc: { stock: quantity } }, { session }),
        ));
        order.status = 'Cancelled';
        await order.save({ session });
        if (order.paymentMethod === 'esewa') {
          order.paymentStatus = 'Failed';
          await order.save({ session });
          await Payment.updateMany({ order: order._id, status: 'Pending' }, { status: 'Failed' }, { session });
        }
      });
    } finally {
      await session.endSession();
    }
    res.json({ success: true, data: order });
  } catch (error) { next(error); }
});

router.patch('/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const allowedTransitions = {
      Pending: ['Confirmed'],
      Confirmed: ['Processing'],
      Processing: ['Shipped'],
      Shipped: ['Delivered'],
      Delivered: [],
      Cancelled: [],
    };
    if (!mongoose.isValidObjectId(req.params.id) || !Object.hasOwn(allowedTransitions, req.body?.status)) {
      return res.status(400).json({ success: false, message: 'Provide a valid order and status' });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (!allowedTransitions[order.status].includes(req.body.status)) {
      return res.status(409).json({ success: false, message: 'That order status transition is not allowed' });
    }
    order.status = req.body.status;
    await order.save();
    res.json({ success: true, data: order });
  } catch (error) { next(error); }
});

module.exports = router;
