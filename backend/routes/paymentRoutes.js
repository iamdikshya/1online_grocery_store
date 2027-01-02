const express = require('express');
const mongoose = require('mongoose');
const { authenticate } = require('../middleware/auth');
const {
  verifyKhaltiCallback,
  reconcileKhaltiPayment,
} = require('../services/khaltiService');

const router = express.Router();

// Called by the frontend after Khalti redirects back with ?pidx=...
router.post('/khalti/verify', async (req, res, next) => {
  try {
    const pidx = req.body?.pidx;
    const result = await verifyKhaltiCallback(pidx);
    res.json({
      success: true,
      data: {
        orderId: result.order._id,
        orderNumber: result.order.orderNumber,
        status: result.order.paymentStatus,
        alreadyVerified: result.alreadyVerified,
      },
    });
  } catch (error) { next(error); }
});

// Called by the frontend when the user lands on the failure/cancel page
router.post('/khalti/failure', authenticate, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.body?.orderId)) {
      return res.status(400).json({ success: false, message: 'Invalid order identifier' });
    }
    const result = await reconcileKhaltiPayment(req.body.orderId, req.user.id);
    res.json({
      success: true,
      data: {
        orderId: result.order._id,
        orderStatus: result.order.status,
        paymentStatus: result.paymentStatus,
        verified: result.verified,
      },
    });
  } catch (error) { next(error); }
});

module.exports = router;
