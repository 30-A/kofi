import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import Stripe from 'stripe';

import {
  User,
  Product,
  Order,
  Review,
  NewsletterSubscriber,
  PRODUCT_CATEGORIES,
  PICKUP_STATUSES,
  LOCATIONS,
  PICKUP_TIMES,
  SIZE_EXTRAS,
  getAllowedSizes,
  DEFAULT_IMAGE,
  LOW_STOCK_THRESHOLD,
} from './models.js';
import { sendPickupReceiptEmail } from './email.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(rootDir, '.env') });

const PORT = Number(process.env.PORT) || 3000;
const CLIENT_URL = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
const JWT_SECRET = process.env.JWT_SECRET || 'kofi-dev-secret';
const COOKIE_NAME = 'kofi_token';
const TOKEN_MAX_AGE_DAYS = 7;

const app = express();

// Disable Helmet's default CSP so Vite assets, Google Fonts and map tiles load cleanly
app.use(helmet({ contentSecurityPolicy: false }));
app.use('/api', cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// --- Small helpers ---

// Round to 2 decimal places to avoid floating-point cent drift
function roundPrice(amount) {
  return Math.round(amount * 100) / 100;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 120;
}

function isValidImageUrl(url) {
  return /^\/images\/[\w.-]+$/.test(url) || /^https:\/\/.+/.test(url);
}

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    const err = new Error('Stripe checkout is not configured.');
    err.statusCode = 503;
    throw err;
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

function generateOrderNumber() {
  const year = new Date().getFullYear();
  const number = Math.floor(100000 + Math.random() * 900000);
  return `KOF-${year}-${number}`;
}

// --- Auth cookie and route guards ---

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  };
}

function setAuthCookie(res, user) {
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: `${TOKEN_MAX_AGE_DAYS}d` });
  res.cookie(COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge: TOKEN_MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, getCookieOptions());
}

async function getUserFromCookie(req, res) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId);
    if (!user) clearAuthCookie(res);
    return user;
  } catch {
    clearAuthCookie(res);
    return null;
  }
}

async function requireAuth(req, res, next) {
  try {
    const user = await getUserFromCookie(req, res);
    if (!user) return res.status(401).json({ message: 'Please sign in to continue.' });
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  return next();
}

// --- Health and newsletter ---

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/newsletter', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const existing = await NewsletterSubscriber.findOne({ email });
    if (existing) return res.json({ message: 'You are already subscribed.' });

    await NewsletterSubscriber.create({ email });
    return res.status(201).json({ message: 'Thanks for subscribing.' });
  } catch (err) {
    return next(err);
  }
});

// --- Auth routes ---

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Name must be 2-80 characters.' });
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (password.length < 6 || password.length > 64) return res.status(400).json({ message: 'Password must be 6-64 characters.' });

    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: 'An account with this email already exists.' });

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({ name, email, passwordHash });
    setAuthCookie(res, user);
    return res.status(201).json({ message: 'Account created.', user });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ message: 'Please enter your email and password.' });
    }

    // Ask Mongoose to include passwordHash so we can check the password
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    setAuthCookie(res, user);
    return res.json({ message: 'Signed in.', user });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out.' });
});

app.get('/api/auth/session', async (req, res, next) => {
  try {
    const user = await getUserFromCookie(req, res);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

app.put('/api/auth/profile', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();

    if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Name must be 2-80 characters.' });
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });

    if (email !== req.user.email) {
      const taken = await User.findOne({ email });
      if (taken) return res.status(409).json({ message: 'This email is already in use.' });
      req.user.email = email;
    }

    req.user.name = name;
    await req.user.save();
    return res.json({ message: 'Profile updated.', user: req.user });
  } catch (err) {
    return next(err);
  }
});

app.put('/api/auth/password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');

    if (!currentPassword) return res.status(400).json({ message: 'Current password is required.' });
    if (newPassword.length < 6 || newPassword.length > 64) {
      return res.status(400).json({ message: 'New password must be 6-64 characters.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();
    return res.json({ message: 'Password updated.' });
  } catch (err) {
    return next(err);
  }
});

app.get('/api/auth/users', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// --- Product routes ---

const SORT_OPTIONS = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { averageRating: -1, reviewCount: -1 },
};

function validateProductInput(body) {
  const name = String(body.name || '').trim();
  const category = String(body.category || '');
  const description = String(body.description || '').trim();
  const price = body.price === '' || body.price === null ? NaN : Number(body.price);
  const stock = body.stock === '' || body.stock === null ? NaN : Number(body.stock);
  const imageUrl = String(body.imageUrl || '').trim();

  if (name.length < 2 || name.length > 100) return { error: 'Name must be 2-100 characters.' };
  if (!PRODUCT_CATEGORIES.includes(category)) return { error: 'Choose a valid category.' };
  if (description.length < 5 || description.length > 600) return { error: 'Description must be 5-600 characters.' };
  if (!Number.isFinite(price) || price < 0.5 || price > 500) return { error: 'Price must be between €0.50 and €500.' };
  if (!Number.isInteger(stock) || stock < 0 || stock > 10000) return { error: 'Stock must be between 0 and 10,000.' };
  if (imageUrl && !isValidImageUrl(imageUrl)) return { error: 'Image must be an https:// URL or /images/ file path.' };

  return {
    fields: {
      name,
      category,
      description,
      price: roundPrice(price),
      stock,
      imageUrl: imageUrl || DEFAULT_IMAGE,
    },
  };
}

app.get('/api/products', async (req, res, next) => {
  try {
    const { q, category, sort } = req.query;
    const filter = {};

    if (PRODUCT_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (typeof q === 'string' && q.trim()) {
      // Escape special regex characters so user search text is matched literally
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    // Default to _id order so items stay in the seeded menu order
    const sortOrder = Object.hasOwn(SORT_OPTIONS, sort) ? SORT_OPTIONS[sort] : { _id: 1 };
    const products = await Product.find(filter).sort(sortOrder);
    res.json({ products });
  } catch (err) {
    next(err);
  }
});

app.get('/api/products/:id', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Item not found.' });
    return res.json({ product });
  } catch (err) {
    return next(err);
  }
});

app.post('/api/products', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { fields, error } = validateProductInput(req.body);
    if (error) return res.status(400).json({ message: error });

    const product = await Product.create(fields);
    return res.status(201).json({ message: 'Item created.', product });
  } catch (err) {
    return next(err);
  }
});

app.put('/api/products/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { fields, error } = validateProductInput(req.body);
    if (error) return res.status(400).json({ message: error });

    const product = await Product.findByIdAndUpdate(req.params.id, fields, { new: true });
    if (!product) return res.status(404).json({ message: 'Item not found.' });
    return res.json({ message: 'Item updated.', product });
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/products/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Item not found.' });
    await Review.deleteMany({ productId: product._id });
    return res.json({ message: 'Item deleted.' });
  } catch (err) {
    return next(err);
  }
});

// --- Order and Stripe routes ---

app.post('/api/orders/checkout', requireAuth, async (req, res, next) => {
  try {
    const items = req.body.items;
    const pickupLocation = req.body.pickupLocation;
    const pickupTime = req.body.pickupTime || PICKUP_TIMES[0];
    const note = String(req.body.note || '').trim();

    if (!Array.isArray(items) || items.length === 0 || !items.every((item) => item && typeof item === 'object')) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    if (!LOCATIONS.includes(pickupLocation)) return res.status(400).json({ message: 'Please select a café.' });
    if (!PICKUP_TIMES.includes(pickupTime)) return res.status(400).json({ message: 'Invalid pickup time.' });
    if (note.length > 200) return res.status(400).json({ message: 'Note must be at most 200 characters.' });

    const productIds = items.map((item) => item.productId);
    const products = await Product.find({ _id: { $in: productIds } });

    // Track combined quantity per product across sizes so customers cannot oversell stock
    const requestedQty = {};
    const orderItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return res.status(404).json({ message: 'One of your cart items is no longer available.' });

      const quantity = Number(item.quantity);
      const size = String(item.size || '');
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 30) {
        return res.status(400).json({ message: 'Quantity must be 1-30.' });
      }
      if (!getAllowedSizes(product).includes(size)) {
        return res.status(400).json({ message: `Invalid size for ${product.name}.` });
      }

      const newQty = (requestedQty[product.id] || 0) + quantity;
      if (product.stock < newQty) {
        return res.status(400).json({ message: `Only ${product.stock} left for ${product.name}.` });
      }
      requestedQty[product.id] = newQty;

      // Always calculate prices on the server instead of trusting browser totals
      const unitPrice = roundPrice(product.price + (SIZE_EXTRAS[size] || 0));
      totalAmount += unitPrice * quantity;
      orderItems.push({
        productId: product._id,
        name: product.name,
        category: product.category,
        size,
        price: unitPrice,
        quantity,
      });
    }

    const order = new Order({
      orderNumber: generateOrderNumber(),
      userId: req.user._id,
      items: orderItems,
      totalAmount: roundPrice(totalAmount),
      pickupLocation,
      pickupTime,
      note,
    });

    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: req.user.email,
      line_items: order.items.map((item) => ({
        price_data: {
          currency: 'eur',
          product_data: { name: item.size ? `${item.name} (${item.size})` : item.name },
          // Stripe expects prices in cents
          unit_amount: Math.round(item.price * 100),
        },
        quantity: item.quantity,
      })),
      success_url: `${CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${CLIENT_URL}/checkout?cancelled=true`,
    });

    order.stripeSessionId = session.id;
    await order.save();

    return res.status(201).json({ checkoutUrl: session.url, order });
  } catch (err) {
    return next(err);
  }
});

app.get('/api/orders/verify-session/:sessionId', requireAuth, async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const order = await Order.findOne({ stripeSessionId: sessionId });
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const isOwner = order.userId.toString() === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only view your own orders.' });
    }

    if (order.paymentStatus === 'paid') {
      return res.json({ order, verified: true });
    }

    // Confirm payment with Stripe before deducting stock or sending the receipt email
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== 'paid') {
      return res.json({ order, verified: false });
    }

    // Claim the status flip once in MongoDB so two rapid refreshes never deduct stock twice
    const paidOrder = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: 'paid' } },
      { $set: { paymentStatus: 'paid', pickupStatus: 'received' } },
      { new: true }
    );

    if (!paidOrder) {
      const latest = await Order.findById(order._id);
      return res.json({ order: latest, verified: true });
    }

    // Deduct stock atomically so simultaneous payments do not overwrite each other
    for (const item of paidOrder.items) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (!updated) {
        await Product.updateOne({ _id: item.productId }, { $set: { stock: 0 } });
      }
    }

    const user = await User.findById(paidOrder.userId);
    if (user) {
      await sendPickupReceiptEmail(paidOrder, user);
    }

    return res.json({ order: paidOrder, verified: true });
  } catch (err) {
    return next(err);
  }
});

app.get('/api/orders/mine', requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user._id, paymentStatus: 'paid' }).sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

app.get('/api/orders', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const orders = await Order.find({ paymentStatus: 'paid' })
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/orders/:id/status', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nextStatus = req.body.pickupStatus;
    if (!PICKUP_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ message: 'Invalid pickup status.' });
    }

    const order = await Order.findById(req.params.id).populate('userId', 'name email');
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentStatus !== 'paid') {
      return res.status(400).json({ message: 'Only paid orders can be updated.' });
    }
    if (order.pickupStatus === 'cancelled' && nextStatus !== 'cancelled') {
      return res.status(400).json({ message: 'Cancelled orders cannot be reopened.' });
    }

    if (nextStatus === 'cancelled') {
      // Flip to cancelled atomically so two rapid clicks never restock twice
      const cancelledOrder = await Order.findOneAndUpdate(
        { _id: order._id, pickupStatus: { $ne: 'cancelled' } },
        { $set: { pickupStatus: 'cancelled' } },
        { new: true }
      ).populate('userId', 'name email');

      if (cancelledOrder) {
        for (const item of cancelledOrder.items) {
          await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.quantity } });
        }
        return res.json({ message: 'Order cancelled and stock returned.', order: cancelledOrder });
      }
      return res.json({ message: 'Order already cancelled.', order });
    }

    order.pickupStatus = nextStatus;
    await order.save();
    return res.json({ message: 'Status updated.', order });
  } catch (err) {
    return next(err);
  }
});

// --- Review routes ---

app.get('/api/reviews/product/:productId', async (req, res, next) => {
  try {
    const reviews = await Review.find({ productId: req.params.productId })
      .populate('userId', 'name')
      .sort({ createdAt: -1 });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

app.get('/api/reviews/mine', requireAuth, async (req, res, next) => {
  try {
    const reviews = await Review.find({ userId: req.user._id })
      .populate('productId', 'name')
      .sort({ createdAt: -1 });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

app.get('/api/reviews', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const reviews = await Review.find()
      .populate('userId', 'name email')
      .populate('productId', 'name')
      .sort({ createdAt: -1 });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

// Creates a new review, or updates the user's existing review for this item
app.post('/api/reviews/product/:productId', requireAuth, async (req, res, next) => {
  try {
    const rating = Number(req.body.rating);
    const title = String(req.body.title || '').trim();
    const comment = String(req.body.comment || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: 'Rating must be 1-5.' });
    if (title.length < 2 || title.length > 100) return res.status(400).json({ message: 'Title must be 2-100 characters.' });
    if (comment.length < 5 || comment.length > 600) return res.status(400).json({ message: 'Comment must be 5-600 characters.' });

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ message: 'Item not found.' });

    let review = await Review.findOne({ userId: req.user._id, productId: product._id });
    const isUpdate = review !== null;

    if (review) {
      review.rating = rating;
      review.title = title;
      review.comment = comment;
      await review.save();
    } else {
      review = await Review.create({
        userId: req.user._id,
        productId: product._id,
        rating,
        title,
        comment,
      });
    }

    await review.populate('userId', 'name');
    const { averageRating, reviewCount } = await Review.recalculateProductRating(product._id);

    return res.status(isUpdate ? 200 : 201).json({
      message: isUpdate ? 'Review updated.' : 'Review posted.',
      review,
      averageRating,
      reviewCount,
    });
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/reviews/:id', requireAuth, async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found.' });

    const isOwner = review.userId.toString() === req.user.id;
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only delete your own reviews.' });
    }

    const { productId } = review;
    await review.deleteOne();
    const { averageRating, reviewCount } = await Review.recalculateProductRating(productId);
    return res.json({ message: 'Review deleted.', averageRating, reviewCount });
  } catch (err) {
    return next(err);
  }
});

// --- Admin analytics ---

app.get('/api/analytics', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const paidOrders = await Order.find({ paymentStatus: 'paid', pickupStatus: { $ne: 'cancelled' } });
    const totalProducts = await Product.countDocuments();
    const lowStockCount = await Product.countDocuments({ stock: { $lte: LOW_STOCK_THRESHOLD } });
    const totalOrders = await Order.countDocuments({ paymentStatus: 'paid' });
    const totalUsers = await User.countDocuments({ role: 'user' });
    const totalReviews = await Review.countDocuments();

    // Start the 30-day revenue chart at UTC midnight 30 days ago
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

    let totalRevenue = 0;
    const dayTotals = {};
    const productStats = {};
    const categoryTotals = {};

    for (const order of paidOrders) {
      totalRevenue += order.totalAmount;

      if (order.createdAt >= thirtyDaysAgo) {
        const dayKey = order.createdAt.toISOString().slice(0, 10);
        dayTotals[dayKey] = (dayTotals[dayKey] || 0) + order.totalAmount;
      }

      for (const item of order.items) {
        const itemRevenue = item.price * item.quantity;
        if (!productStats[item.name]) {
          productStats[item.name] = { name: item.name, unitsSold: 0, revenue: 0 };
        }
        productStats[item.name].unitsSold += item.quantity;
        productStats[item.name].revenue += itemRevenue;

        const category = item.category || 'other';
        categoryTotals[category] = (categoryTotals[category] || 0) + itemRevenue;
      }
    }

    const avgOrderValue = paidOrders.length ? totalRevenue / paidOrders.length : 0;

    const revenueByDay = Object.entries(dayTotals)
      .map(([date, revenue]) => ({ date, revenue: roundPrice(revenue) }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const topProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((item) => ({ ...item, revenue: roundPrice(item.revenue) }));

    const categoryRevenue = Object.entries(categoryTotals)
      .map(([category, revenue]) => ({ category, revenue: roundPrice(revenue) }))
      .sort((a, b) => b.revenue - a.revenue);

    res.json({
      kpis: {
        totalRevenue: roundPrice(totalRevenue),
        avgOrderValue: roundPrice(avgOrderValue),
        paidOrders: paidOrders.length,
        totalOrders,
        totalProducts,
        lowStockCount,
        totalUsers,
        totalReviews,
      },
      revenueByDay,
      topProducts,
      categoryRevenue,
    });
  } catch (err) {
    next(err);
  }
});

// --- Serve built Vue app in production ---

const clientDist = path.join(rootDir, 'client', 'dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({ message: `Not found: ${req.method} ${req.originalUrl}.` });
});

app.use((err, _req, res, _next) => {
  // Invalid MongoDB ObjectId in a URL parameter
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid ID format.' });
  // MongoDB duplicate unique field error (e.g. duplicate email or item name)
  if (err.code === 11000) {
    const message = err.keyPattern?.name ? 'An item with this name already exists.' : 'Record already exists.';
    return res.status(409).json({ message });
  }
  if (err.type?.startsWith('Stripe')) {
    console.error('Stripe error:', err.message);
    return res.status(502).json({ message: 'Payment service is temporarily unavailable.' });
  }
  const status = err.statusCode || 500;
  if (status === 500) console.error(err);
  const message = status === 500 && process.env.NODE_ENV === 'production' ? 'Server error.' : err.message || 'Server error.';
  return res.status(status).json({ message });
});

// --- Start server ---

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('JWT_SECRET must be set in production.');
  process.exit(1);
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, '0.0.0.0', () => console.log(`kofi server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
