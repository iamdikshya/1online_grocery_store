const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const { getKhaltiConfig } = require('./khaltiService');

function invalidOrder(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateDeliveryAddress(value) {
  const requiredFields = ['fullName', 'phone', 'email', 'address', 'city'];
  if (!value || typeof value !== 'object' || requiredFields.some((field) =>
    typeof value[field] !== 'string' || !value[field].trim() || value[field].length > 300)) {
    throw invalidOrder('Provide a valid name, phone, email, address, and city');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email.trim())) {
    throw invalidOrder('Provide a valid delivery email');
  }

  return {
    fullName: value.fullName.trim(),
    phone: value.phone.trim(),
    email: value.email.trim().toLowerCase(),
    address: value.address.trim(),
    city: value.city.trim(),
    area: typeof value.area === 'string' ? value.area.trim().slice(0, 100) : '',
    instructions: typeof value.instructions === 'string' ? value.instructions.trim().slice(0, 500) : '',
  };
}

async function createOrderFromCart(user, body) {
  const paymentMethod = body.paymentMethod;
  if (!['khalti', 'cod'].includes(paymentMethod)) {
    throw invalidOrder('Payment method must be Khalti or Cash on Delivery');
  }
  // Validate Khalti is configured before accepting the order
  if (paymentMethod === 'khalti') getKhaltiConfig();

  const deliveryAddress = validateDeliveryAddress(body.deliveryAddress);
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: user.id }).session(session);
      if (!cart?.items.length) throw invalidOrder('Your cart is empty', 400);

      const items = [];
      let subtotal = 0;
      for (const cartItem of cart.items) {
        const product = await Product.findOneAndUpdate(
          { _id: cartItem.product, isAvailable: true, stock: { $gte: cartItem.quantity } },
          { $inc: { stock: -cartItem.quantity } },
          { new: true, session },
        );
        if (!product) {
          throw invalidOrder(
            'A product in your cart is unavailable or has insufficient stock. Review your cart and try again.',
            409,
          );
        }
        items.push({
          product: product._id,
          name: product.name,
          price: product.price,
          quantity: cartItem.quantity,
        });
        subtotal += product.price * cartItem.quantity;
      }

      const deliveryCharge = subtotal >= 1499 ? 0 : 100;
      const grandTotal = subtotal + deliveryCharge;
      const orderNumber = `FB-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const [order] = await Order.create([{
        orderNumber,
        user: user._id,
        items,
        deliveryAddress,
        subtotal,
        deliveryCharge,
        discount: 0,
        grandTotal,
        status: 'Pending',
        paymentStatus: 'Pending',
        paymentMethod,
      }], { session });

      // transactionUuid (pidx) is assigned later by Khalti's initiate response
      const [payment] = await Payment.create([{
        order: order._id,
        provider: paymentMethod,
        amount: grandTotal,
        status: 'Pending',
      }], { session });

      cart.items = [];
      await cart.save({ session });
      result = { order, payment };
    });
  } finally {
    await session.endSession();
  }
  return result;
}

module.exports = { createOrderFromCart, validateDeliveryAddress };
