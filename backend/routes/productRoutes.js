const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req, res, next) => {
  try {
    const { category, search, sort = 'featured', availability } = req.query;
    const filter = { isAvailable: true };

    if (availability === 'out') filter.stock = 0;
    if (availability === 'in') filter.stock = { $gt: 0 };
    if (category) {
      const categoryFilter = mongoose.isValidObjectId(category)
        ? { _id: category }
        : { slug: category };
      const categoryDoc = await Category.findOne(categoryFilter).select('_id');
      if (!categoryDoc) return res.json({ success: true, count: 0, data: [] });
      filter.category = categoryDoc._id;
    }
    if (search) {
      if (typeof search !== 'string' || search.length > 100) {
        return res.status(400).json({ success: false, message: 'Search must be 100 characters or fewer' });
      }
      const expression = new RegExp(escapeRegex(search.trim()), 'i');
      const matchingCategories = await Category.find({ name: expression }).select('_id');
      filter.$or = [
        { name: expression },
        { description: expression },
        ...(matchingCategories.length ? [{ category: { $in: matchingCategories.map(({ _id }) => _id) } }] : []),
      ];
    }
    if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
      const min = req.query.minPrice === undefined ? 0 : Number(req.query.minPrice);
      const max = req.query.maxPrice === undefined ? Number.MAX_SAFE_INTEGER : Number(req.query.maxPrice);
      if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) {
        return res.status(400).json({ success: false, message: 'Provide a valid price range' });
      }
      filter.price = { $gte: min, $lte: max };
    }

    const sortOptions = sort === 'price-asc' || sort === 'low' ? { price: 1 }
      : sort === 'price-desc' ? { price: -1 }
      : sort === 'high' ? { price: -1 }
      : sort === 'popularity' || sort === 'rating' ? { rating: -1 }
      : { createdAt: -1 };

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const [products, total] = await Promise.all([
      Product.find(filter).populate('category', 'name slug').sort(sortOptions).skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ success: true, count: total, page, pages: Math.ceil(total / limit), data: products });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const query = mongoose.isValidObjectId(req.params.id)
      ? { _id: req.params.id }
      : { slug: req.params.id };
    const product = await Product.findOne(query).populate('category', 'name slug');
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, data: product });
  } catch (error) { next(error); }
});

router.post('/', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json({ success: true, data: product });
  } catch (error) { next(error); }
});

router.patch('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, data: product });
  } catch (error) { next(error); }
});

router.delete('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, message: 'Product deleted' });
  } catch (error) { next(error); }
});

module.exports = router;
