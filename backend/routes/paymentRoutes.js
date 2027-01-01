const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const { authenticate } = require('../middleware/auth');
const {
  reconcileEsewaPayment,
  verifyEsewaCallback,
} = require('../services/esewaService');

const router = express.Router();

router.post('/esewa/verify', async (req, res, next) => {
  try {
    const result = await verifyEsewaCallback(req.body?.data);
    res.json({
      success: true,
      data: {
        orderId: result.order.id,
        orderNumber: result.order.orderNumber,
        status: result.order.paymentStatus,
      },
    });
  } catch (error) { next(error); }
});

router.post('/esewa/failure', authenticate, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.body?.orderId)) {
      return res.status(400).json({ success: false, message: 'Invalid order identifier' });
    }
    const result = await reconcileEsewaPayment(req.body.orderId, req.user.id);
    res.json({
      success: true,
      data: {
        orderId: result.order.id,
        orderStatus: result.order.status,
        paymentStatus: result.paymentStatus,
        verified: result.verified,
      },
    });
  } catch (error) { next(error); }
});

module.exports = router;
