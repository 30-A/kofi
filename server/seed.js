import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import {
  User,
  Product,
  Order,
  Review,
  NewsletterSubscriber,
  LOCATIONS,
  PICKUP_TIMES,
  SIZE_EXTRAS,
} from './models.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const MENU_ITEMS = [
  { name: 'Espresso', category: 'hot-coffee', description: 'Rich shot of house espresso.', price: 3.2, stock: 40, imageUrl: '/images/espresso.webp' },
  { name: 'Cappuccino', category: 'hot-coffee', description: 'Espresso with steamed milk and foam.', price: 4.2, stock: 40, imageUrl: '/images/cappuccino.webp' },
  { name: 'Oat Cappuccino', category: 'hot-coffee', description: 'Vegan espresso with creamy steamed oat milk and foam.', price: 4.6, stock: 35, imageUrl: '/images/oat-cappuccino.webp' },
  { name: 'Flat White', category: 'hot-coffee', description: 'Double espresso with smooth steamed milk.', price: 4.5, stock: 35, imageUrl: '/images/flat-white.webp' },
  { name: 'Decaf Coffee', category: 'hot-coffee', description: 'Smooth Swiss-water decaf brewed fresh.', price: 3.8, stock: 35, imageUrl: '/images/decaf-coffee.webp' },
  { name: 'Iced Latte', category: 'iced-coffee', description: 'Double espresso over ice with cold milk.', price: 4.8, stock: 30, imageUrl: '/images/iced-latte.webp' },
  { name: 'Iced Oat Latte', category: 'iced-coffee', description: 'Vegan double espresso over ice with cold oat milk.', price: 5.0, stock: 28, imageUrl: '/images/iced-oat-latte.webp' },
  { name: 'Cold Brew', category: 'iced-coffee', description: 'Cold-steeped black coffee served over ice.', price: 4.4, stock: 24, imageUrl: '/images/cold-brew.webp' },
  { name: 'Butter Croissant', category: 'pastries', description: 'Freshly baked butter croissant.', price: 3.6, stock: 18, imageUrl: '/images/croissant.webp' },
  { name: 'Cardamom Bun', category: 'pastries', description: 'Soft spiced bun with ground cardamom.', price: 4.1, stock: 14, imageUrl: '/images/cardamom-bun.webp' },
  { name: 'Banana Bread', category: 'pastries', description: 'Thick slice of homemade banana bread.', price: 3.9, stock: 5, imageUrl: '/images/banana-bread.webp' },
  { name: 'House Espresso Beans', category: 'coffee-beans', description: 'Whole coffee beans roasted for espresso.', price: 14.5, stock: 25, imageUrl: '/images/bag-espresso-blend.webp' },
  { name: 'Ethiopia Filter Beans', category: 'coffee-beans', description: 'Light-roast whole beans for filter coffee.', price: 16.5, stock: 20, imageUrl: '/images/bag-single-origin.webp' },
];

function roundPrice(amount) {
  return Math.round(amount * 100) / 100;
}

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB for seeding...');

  await User.deleteMany({});
  await Product.deleteMany({});
  await Order.deleteMany({});
  await Review.deleteMany({});
  await NewsletterSubscriber.deleteMany({});

  const adminHash = await User.hashPassword('Admin123!');
  const userHash = await User.hashPassword('Coffee123!');

  const users = await User.create([
    { name: 'Elena Richter', email: 'admin@kofi.de', passwordHash: adminHash, role: 'admin' },
    { name: 'Clara Weber', email: 'clara@example.de', passwordHash: userHash, role: 'user' },
    { name: 'Lukas Schneider', email: 'lukas@example.de', passwordHash: userHash, role: 'user' },
    { name: 'Hannah Vogel', email: 'hannah@example.de', passwordHash: userHash, role: 'user' },
  ]);
  const clara = users[1];
  const lukas = users[2];
  const hannah = users[3];

  // insertMany keeps the exact menu order above
  const products = await Product.insertMany(MENU_ITEMS);
  const productsByName = {};
  for (const product of products) {
    productsByName[product.name] = product;
  }

  function makeOrderItem(name, quantity, size = '') {
    const product = productsByName[name];
    return {
      productId: product._id,
      name: product.name,
      category: product.category,
      size,
      price: roundPrice(product.price + (SIZE_EXTRAS[size] || 0)),
      quantity,
    };
  }

  function makeOrder(fields) {
    const total = fields.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return {
      ...fields,
      totalAmount: roundPrice(total),
      paymentStatus: 'paid',
    };
  }

  const year = new Date().getFullYear();

  const orders = await Order.create([
    makeOrder({
      orderNumber: `KOF-${year}-101`,
      userId: clara._id,
      items: [makeOrderItem('Oat Cappuccino', 2, 'Regular'), makeOrderItem('Butter Croissant', 2)],
      pickupLocation: LOCATIONS[0],
      pickupTime: PICKUP_TIMES[0],
      pickupStatus: 'picked-up',
      stripeSessionId: 'cs_test_seed_101',
      createdAt: daysAgo(22),
    }),
    makeOrder({
      orderNumber: `KOF-${year}-102`,
      userId: lukas._id,
      items: [makeOrderItem('House Espresso Beans', 1, '250 g'), makeOrderItem('Flat White', 1, 'Regular')],
      pickupLocation: LOCATIONS[1],
      pickupTime: PICKUP_TIMES[1],
      pickupStatus: 'picked-up',
      stripeSessionId: 'cs_test_seed_102',
      createdAt: daysAgo(17),
    }),
    makeOrder({
      orderNumber: `KOF-${year}-103`,
      userId: hannah._id,
      items: [makeOrderItem('Ethiopia Filter Beans', 2, '250 g'), makeOrderItem('Cardamom Bun', 1)],
      pickupLocation: LOCATIONS[2],
      pickupTime: PICKUP_TIMES[0],
      pickupStatus: 'picked-up',
      stripeSessionId: 'cs_test_seed_103',
      createdAt: daysAgo(12),
    }),
    makeOrder({
      orderNumber: `KOF-${year}-104`,
      userId: clara._id,
      items: [makeOrderItem('Iced Oat Latte', 1, 'Large'), makeOrderItem('Banana Bread', 1)],
      pickupLocation: LOCATIONS[0],
      pickupTime: PICKUP_TIMES[0],
      pickupStatus: 'picked-up',
      stripeSessionId: 'cs_test_seed_104',
      createdAt: daysAgo(7),
    }),
    makeOrder({
      orderNumber: `KOF-${year}-105`,
      userId: lukas._id,
      items: [makeOrderItem('Cold Brew', 2, 'Regular'), makeOrderItem('Butter Croissant', 1)],
      pickupLocation: LOCATIONS[1],
      pickupTime: PICKUP_TIMES[1],
      pickupStatus: 'ready',
      stripeSessionId: 'cs_test_seed_105',
      createdAt: daysAgo(2),
    }),
    makeOrder({
      orderNumber: `KOF-${year}-106`,
      userId: hannah._id,
      items: [
        makeOrderItem('House Espresso Beans', 1, '250 g'),
        makeOrderItem('Cappuccino', 1, 'Regular'),
        makeOrderItem('Cardamom Bun', 2),
      ],
      pickupLocation: LOCATIONS[2],
      pickupTime: PICKUP_TIMES[0],
      pickupStatus: 'preparing',
      stripeSessionId: 'cs_test_seed_106',
      createdAt: daysAgo(1),
    }),
  ]);

  const reviews = await Review.create([
    {
      userId: clara._id,
      productId: productsByName['Cappuccino']._id,
      rating: 5,
      title: 'Ready right on time',
      comment: 'Ordered before walking to Friedrichstraße and my cup was waiting at the counter.',
      createdAt: daysAgo(18),
    },
    {
      userId: lukas._id,
      productId: productsByName['Oat Cappuccino']._id,
      rating: 5,
      title: 'Really good oat foam',
      comment: 'Not too bitter and the oat foam holds up well on the walk back to the office.',
      createdAt: daysAgo(15),
    },
    {
      userId: hannah._id,
      productId: productsByName['Iced Oat Latte']._id,
      rating: 5,
      title: 'Smooth vegan iced coffee',
      comment: 'Great balance between espresso and cold oat milk without tasting watery.',
      createdAt: daysAgo(11),
    },
    {
      userId: clara._id,
      productId: productsByName['Butter Croissant']._id,
      rating: 5,
      title: 'Fresh and flaky',
      comment: 'Still warm when I picked up my morning order. Crisp outside and soft inside.',
      createdAt: daysAgo(8),
    },
    {
      userId: lukas._id,
      productId: productsByName['House Espresso Beans']._id,
      rating: 5,
      title: 'My regular beans at home',
      comment: 'Balanced medium roast that works well for both espresso and moka pot.',
      createdAt: daysAgo(5),
    },
    {
      userId: hannah._id,
      productId: productsByName['Ethiopia Filter Beans']._id,
      rating: 4,
      title: 'Light and fruity pour-over',
      comment: 'Nice clean flavour for drip coffee. Lighter than I usually drink, in a good way.',
      createdAt: daysAgo(3),
    },
  ]);

  for (const product of products) {
    await Review.recalculateProductRating(product._id);
  }

  console.log(`Seed complete: ${users.length} users, ${products.length} menu items, ${orders.length} pickup orders, ${reviews.length} reviews.`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
