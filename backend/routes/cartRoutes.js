const express = require('express');
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

async function loadCart(userId) {
  return Cart.findOne({ user: userId }).populate('items.product');
}

function sendCart(res, cart) {
  const items = (cart?.items || []).filter((item) => item.product).map((item) => ({
    product: item.product,
    quantity: item.quantity,
    lineTotal: item.product.price * item.quantity,
  }));
  res.json({
    success: true,
    data: {
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
    },
  });
}

router.get('/', async (req, res, next) => {
  try {
    sendCart(res, await loadCart(req.user.id));
  } catch (error) { next(error); }
});

router.post('/merge', async (req, res, next) => {
  let session;
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (!Array.isArray(body.items) || body.items.length > 100) {
      return res.status(400).json({ success: false, message: 'Cart items must be an array of up to 100 entries' });
    }
    const quantities = new Map();
    for (const item of body.items) {
      if (!mongoose.isValidObjectId(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
        return res.status(400).json({ success: false, message: 'Cart contains an invalid product or quantity' });
      }
      const id = item.productId.toString();
      const combined = (quantities.get(id) || 0) + item.quantity;
      if (combined > 100) return res.status(400).json({ success: false, message: 'Cart quantity cannot exceed 100 per product' });
      quantities.set(id, combined);
    }

    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: req.user.id }).session(session) ||
        new Cart({ user: req.user.id, items: [] });
      const merged = new Map(cart.items.map((item) => [item.product.toString(), item.quantity]));
      for (const [id, quantity] of quantities) merged.set(id, (merged.get(id) || 0) + quantity);
      const products = await Product.find({
        _id: { $in: [...merged.keys()] },
        isAvailable: true,
      }).session(session);
      if (products.length !== merged.size) {
        const error = new Error('One or more cart products are unavailable');
        error.status = 409;
        throw error;
      }
      const byId = new Map(products.map((product) => [product.id, product]));
      for (const [id, quantity] of merged) {
        if (quantity > byId.get(id).stock) {
          const error = new Error(`${byId.get(id).name} does not have enough stock`);
          error.status = 409;
          throw error;
        }
      }
      cart.items = [...merged].map(([product, quantity]) => ({ product, quantity }));
      await cart.save({ session });
    });
    sendCart(res, await loadCart(req.user.id));
  } catch (error) { next(error); }
  finally { if (session) await session.endSession(); }
});

router.post('/items', async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { productId } = body;
    const quantity = body.quantity === undefined ? 1 : Number(body.quantity);
    if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      return res.status(400).json({ success: false, message: 'Provide a valid product and quantity (1 to 100)' });
    }

    const product = await Product.findOne({ _id: productId, isAvailable: true });
    if (!product || product.stock < 1) {
      return res.status(409).json({ success: false, message: 'Product is unavailable' });
    }

    const cart = await Cart.findOne({ user: req.user.id }) || new Cart({ user: req.user.id, items: [] });
    const existing = cart.items.find((item) => item.product.toString() === product.id);
    const requestedQuantity = (existing?.quantity || 0) + quantity;
    if (requestedQuantity > product.stock) {
      return res.status(409).json({ success: false, message: `Only ${product.stock} available` });
    }
    if (existing) existing.quantity = requestedQuantity;
    else cart.items.push({ product: product._id, quantity });
    await cart.save();
    sendCart(res, await loadCart(req.user.id));
  } catch (error) { next(error); }
});

router.patch('/items/:productId', async (req, res, next) => {
  try {
    const quantity = Number(req.body?.quantity);
    if (!mongoose.isValidObjectId(req.params.productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      return res.status(400).json({ success: false, message: 'Quantity must be an integer between 1 and 100' });
    }

    const product = await Product.findOne({ _id: req.params.productId, isAvailable: true });
    if (!product || quantity > product.stock) {
      return res.status(409).json({ success: false, message: 'Requested quantity is unavailable' });
    }

    const cart = await Cart.findOne({ user: req.user.id });
    const item = cart?.items.find((entry) => entry.product.toString() === req.params.productId);
    if (!item) return res.status(404).json({ success: false, message: 'Cart item not found' });
    item.quantity = quantity;
    await cart.save();
    sendCart(res, await loadCart(req.user.id));
  } catch (error) { next(error); }
});

router.delete('/items/:productId', async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user.id });
    if (cart) {
      cart.items = cart.items.filter((item) => item.product.toString() !== req.params.productId);
      await cart.save();
    }
    sendCart(res, await loadCart(req.user.id));
  } catch (error) { next(error); }
});

router.delete('/', async (req, res, next) => {
  try {
    await Cart.findOneAndDelete({ user: req.user.id });
    sendCart(res, null);
  } catch (error) { next(error); }
});

module.exports = router;
