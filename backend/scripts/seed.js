require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');

const categories = [
  { name: 'Fruits & Vegetables', slug: 'fruits-vegetables', icon: '🥕' },
  { name: 'Dairy Products', slug: 'dairy-products', icon: '🥛' },
  { name: 'Meat & Seafood', slug: 'meat-seafood', icon: '🥩' },
  { name: 'Bakery', slug: 'bakery', icon: '🥖' },
  { name: 'Beverages', slug: 'beverages', icon: '🥤' },
  { name: 'Snacks', slug: 'snacks', icon: '🍿' },
  { name: 'Rice & Grains', slug: 'rice-grains', icon: '🌾' },
  { name: 'Household Essentials', slug: 'household-essentials', icon: '🧴' },
];

const productSeed = [
  ['Fresh Red Apples', 'fresh-red-apples', 'Crisp seasonal apples with a naturally sweet taste.', 'fruits-vegetables', 180, 220, '1 kg', 4.8, 40, '20% OFF', 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&w=600&q=85'],
  ['Farm Fresh Tomatoes', 'farm-fresh-tomatoes', 'Juicy, locally sourced tomatoes for everyday cooking.', 'fruits-vegetables', 95, 120, '1 kg', 4.7, 35, 'Fresh', 'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=600&q=85'],
  ['Organic Bananas', 'organic-bananas', 'Naturally ripened organic bananas.', 'fruits-vegetables', 140, 160, '1 dozen', 4.9, 28, 'Organic', 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=600&q=85'],
  ['Whole Wheat Bread', 'whole-wheat-bread', 'Soft whole-wheat bread baked fresh each morning.', 'bakery', 110, 130, '400 g', 4.6, 20, '15% OFF', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=85'],
  ['Pure Cow Milk', 'pure-cow-milk', 'Fresh pasteurized cow milk.', 'dairy-products', 125, 125, '1 litre', 4.8, 50, 'Daily', 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=85'],
  ['Free Range Eggs', 'free-range-eggs', 'A pack of nutritious free-range eggs.', 'dairy-products', 260, 290, '12 pcs', 4.7, 24, '10% OFF', 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&w=600&q=85'],
  ['Premium Basmati Rice', 'premium-basmati-rice', 'Long-grain aromatic basmati rice.', 'rice-grains', 420, 480, '5 kg', 4.9, 18, 'Best Seller', 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=600&q=85'],
  ['Fresh Atlantic Salmon', 'fresh-atlantic-salmon', 'Fresh premium salmon fillet.', 'meat-seafood', 850, 950, '1 kg', 4.8, 12, 'Fresh', 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=600&q=85'],
];

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  await mongoose.connect(process.env.MONGODB_URI);

  const categoryDocs = await Promise.all(categories.map((category) =>
    Category.findOneAndUpdate(
      { slug: category.slug },
      { $setOnInsert: category },
      { upsert: true, new: true, runValidators: true },
    ),
  ));
  const categoryMap = Object.fromEntries(categoryDocs.map((category) => [category.slug, category._id]));

  const products = productSeed.map(([name, slug, description, categorySlug, price, originalPrice, unit, rating, stock, badge, image]) => ({
    name, slug, description, category: categoryMap[categorySlug], price, originalPrice, unit, rating, stock, badge, image, isAvailable: true,
  }));

  await Promise.all(products.map((product) =>
    Product.findOneAndUpdate(
      { slug: product.slug },
      { $setOnInsert: product },
      { upsert: true, new: true, runValidators: true },
    ),
  ));
  console.log(`Seeded ${categoryDocs.length} categories and ${products.length} products`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  const message = typeof error.message === 'string'
    ? error.message.replace(process.env.MONGODB_URI || '', '[MONGODB_URI]')
    : 'No error details available';
  console.error(`Seed failed (${error.name || 'unknown error'}): ${message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
