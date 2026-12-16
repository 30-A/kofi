import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Keep shared menu constants in sync with client/src/data.js
export const PRODUCT_CATEGORIES = ['hot-coffee', 'iced-coffee', 'pastries', 'coffee-beans'];
export const PICKUP_STATUSES = ['received', 'preparing', 'ready', 'picked-up', 'cancelled'];
export const LOCATIONS = ['kofi Mitte', 'kofi Prenzlauer Berg', 'kofi Charlottenburg'];
export const PICKUP_TIMES = ['In 15 min', 'In 30 min', 'In 45 min'];
export const SIZE_EXTRAS = { Double: 0.8, Large: 0.8, '500 g': 11 };
export const DEFAULT_IMAGE = '/images/cappuccino.webp';
export const LOW_STOCK_THRESHOLD = 5;

// Return the valid size choices for a menu item ('' means no size option)
export function getAllowedSizes(product) {
  if (product.name === 'Espresso') return ['Single', 'Double'];
  if (product.category === 'hot-coffee' || product.category === 'iced-coffee') return ['Regular', 'Large'];
  if (product.category === 'coffee-beans') return ['250 g', '500 g'];
  return [''];
}

// Replace MongoDB's _id with id and hide __v in JSON responses
function formatJson(_doc, obj) {
  obj.id = obj._id.toString();
  delete obj._id;
  delete obj.__v;
  return obj;
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Hide passwordHash from normal queries so it is never leaked by accident
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, obj) {
        formatJson(_doc, obj);
        delete obj.passwordHash;
        return obj;
      },
    },
  }
);

userSchema.statics.hashPassword = function (plainPassword) {
  return bcrypt.hash(plainPassword, 10);
};

userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, required: true, enum: PRODUCT_CATEGORIES },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0.5 },
    stock: { type: Number, required: true, min: 0, default: 20 },
    imageUrl: { type: String, trim: true, default: DEFAULT_IMAGE },
    averageRating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: { transform: formatJson },
  }
);

// Snapshot item details on the order so past receipts stay accurate if menu items change
const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    category: { type: String, default: '' },
    size: { type: String, default: '' },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    totalAmount: { type: Number, required: true },
    pickupLocation: { type: String, required: true, enum: LOCATIONS },
    pickupTime: { type: String, required: true, enum: PICKUP_TIMES, default: PICKUP_TIMES[0] },
    note: { type: String, trim: true, default: '' },
    paymentStatus: { type: String, enum: ['pending', 'paid'], default: 'pending' },
    pickupStatus: { type: String, enum: PICKUP_STATUSES, default: 'received' },
    stripeSessionId: { type: String, unique: true, sparse: true },
  },
  {
    timestamps: true,
    toJSON: { transform: formatJson },
  }
);

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true, trim: true },
    comment: { type: String, required: true, trim: true },
  },
  {
    timestamps: true,
    toJSON: { transform: formatJson },
  }
);

// Allow at most one review per user per item
reviewSchema.index({ userId: 1, productId: 1 }, { unique: true });

reviewSchema.statics.recalculateProductRating = async function (productId) {
  const reviews = await this.find({ productId }).select('rating');
  const reviewCount = reviews.length;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  const averageRating = reviewCount ? Math.round((total / reviewCount) * 10) / 10 : 0;
  await Product.findByIdAndUpdate(productId, { averageRating, reviewCount });
  return { averageRating, reviewCount };
};

const newsletterSubscriberSchema = new mongoose.Schema(
  { email: { type: String, required: true, unique: true, lowercase: true, trim: true } },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
export const Product = mongoose.model('Product', productSchema);
export const Order = mongoose.model('Order', orderSchema);
export const Review = mongoose.model('Review', reviewSchema);
export const NewsletterSubscriber = mongoose.model('NewsletterSubscriber', newsletterSubscriberSchema);
