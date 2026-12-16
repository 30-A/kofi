import { ref, computed } from 'vue';

import { api } from './api';
import { MAX_ITEM_QUANTITY, LOW_STOCK_THRESHOLD, getSizeOptions, getUnitPrice } from './data';

// --- Auth state ---

const user = ref(null);
let authLoaded = false;

const isAuthenticated = computed(() => user.value !== null);
const isAdmin = computed(() => user.value?.role === 'admin');

// Check the login cookie once on page load so refreshes stay signed in
async function initAuth() {
  if (authLoaded) return;
  try {
    const data = await api.get('/auth/session');
    user.value = data.user;
    authLoaded = true;
  } catch {
    user.value = null;
  }
}

async function login(data) {
  const res = await api.post('/auth/login', data);
  user.value = res.user;
  authLoaded = true;
  return res.user;
}

async function register(data) {
  const res = await api.post('/auth/register', data);
  user.value = res.user;
  authLoaded = true;
  return res.user;
}

async function logout() {
  try {
    await api.post('/auth/logout');
  } catch {
    // Clear local state even if the network call fails
  }
  user.value = null;
}

async function updateProfile(data) {
  const res = await api.put('/auth/profile', data);
  user.value = res.user;
  return res.user;
}

function changePassword(data) {
  return api.put('/auth/password', data);
}

export function useAuth() {
  return { user, isAuthenticated, isAdmin, initAuth, login, register, logout, updateProfile, changePassword };
}

// --- Cart state ---

const STORAGE_KEY = 'kofi_cart';

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const items = ref(loadCart());
const drawerOpen = ref(false);

const itemCount = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0));

const subtotal = computed(() => {
  const total = items.value.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return Math.round(total * 100) / 100;
});

function saveCart() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value));
  } catch {
    // Ignore storage quota errors
  }
}

// Regular and Large sizes of the same drink share one daily stock count
function getMaxQuantity(productId, stock, excludeKey) {
  const otherSizesQty = items.value
    .filter((item) => item.productId === productId && item.key !== excludeKey)
    .reduce((sum, item) => sum + item.quantity, 0);
  return Math.max(0, Math.min(MAX_ITEM_QUANTITY, stock - otherSizesQty));
}

function getRemainingStock(product) {
  const inCart = items.value
    .filter((item) => item.productId === product.id)
    .reduce((sum, item) => sum + item.quantity, 0);
  return Math.max(0, Math.min(MAX_ITEM_QUANTITY, product.stock) - inCart);
}

function canAddMore(item) {
  return item.quantity < getMaxQuantity(item.productId, item.stock, item.key);
}

function addItem(product, quantity = 1, size = '') {
  if (product.stock <= 0) return false;

  const key = `${product.id}|${size}`;
  const maxQuantity = getMaxQuantity(product.id, product.stock, key);
  const existing = items.value.find((item) => item.key === key);

  if (maxQuantity <= 0 || (existing && existing.quantity >= maxQuantity)) {
    return false;
  }

  for (const item of items.value) {
    if (item.productId === product.id) item.stock = product.stock;
  }

  const price = getUnitPrice(product, size);
  if (existing) {
    existing.quantity = Math.min(maxQuantity, existing.quantity + quantity);
    existing.price = price;
  } else {
    items.value.push({
      key,
      productId: product.id,
      name: product.name,
      size,
      price,
      imageUrl: product.imageUrl,
      stock: product.stock,
      quantity: Math.min(maxQuantity, quantity),
    });
  }

  saveCart();
  return true;
}

function updateQuantity(key, quantity) {
  const item = items.value.find((entry) => entry.key === key);
  if (!item) return;

  const maxQuantity = getMaxQuantity(item.productId, item.stock, key);
  if (quantity <= 0 || maxQuantity <= 0) {
    removeItem(key);
    return;
  }

  item.quantity = Math.min(maxQuantity, quantity);
  saveCart();
}

// Refresh saved cart items against current database prices and stock before checkout
function syncWithProducts(products) {
  const usedByProduct = {};
  const syncedItems = [];

  for (const item of items.value) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || product.stock <= 0) continue;

    const sizeOptions = getSizeOptions(product);
    const validSize = sizeOptions.length ? sizeOptions.some((option) => option.label === item.size) : item.size === '';
    if (!validSize) continue;

    const used = usedByProduct[product.id] || 0;
    const available = Math.min(MAX_ITEM_QUANTITY, product.stock - used);
    if (available <= 0) continue;

    const quantity = Math.min(item.quantity, available);
    usedByProduct[product.id] = used + quantity;
    syncedItems.push({
      ...item,
      name: product.name,
      imageUrl: product.imageUrl,
      stock: product.stock,
      price: getUnitPrice(product, item.size),
      quantity,
    });
  }

  items.value = syncedItems;
  saveCart();
}

function removeItem(key) {
  items.value = items.value.filter((item) => item.key !== key);
  saveCart();
}

function clearCart() {
  items.value = [];
  saveCart();
}

function openDrawer() {
  drawerOpen.value = true;
}

function closeDrawer() {
  drawerOpen.value = false;
}

export function useCart() {
  return {
    items,
    drawerOpen,
    itemCount,
    subtotal,
    getRemainingStock,
    canAddMore,
    addItem,
    updateQuantity,
    syncWithProducts,
    removeItem,
    clearCart,
    openDrawer,
    closeDrawer,
  };
}

// --- Format helpers ---

const STATUS_LABELS = {
  received: 'Received',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  'picked-up': 'Picked up',
  cancelled: 'Cancelled',
};

export function formatPrice(amount) {
  return `€${Number(amount).toFixed(2)}`;
}

export function formatItemCount(count) {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

export function formatStatus(status) {
  return STATUS_LABELS[status] || status;
}

export function getStatusBadgeClass(status) {
  if (['ready', 'picked-up'].includes(status)) return 'badge-success';
  if (['received', 'preparing'].includes(status)) return 'badge-warning';
  return 'badge-danger';
}

export function getStockBadgeClass(stock) {
  if (stock > LOW_STOCK_THRESHOLD) return 'badge-success';
  if (stock > 0) return 'badge-warning';
  return 'badge-danger';
}

// Show the pickup time only while a paid order is still waiting to be collected
export function shouldShowPickupTime(order) {
  return order.paymentStatus === 'paid' && ['received', 'preparing', 'ready'].includes(order.pickupStatus);
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB');
}
