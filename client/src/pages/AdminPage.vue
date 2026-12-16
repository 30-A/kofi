<script setup>
import { ref, reactive, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import Chart from 'chart.js/auto';

import { api } from '@/api';
import { CATEGORIES, DEFAULT_IMAGE, getCategoryLabel, getCategoryColor } from '@/data';
import {
  useAuth,
  formatPrice,
  getStockBadgeClass,
  shouldShowPickupTime,
} from '@/store';

const router = useRouter();
const { logout } = useAuth();

const activeTab = ref('analytics');
const loading = ref(true);
const error = ref('');
const message = ref('');

const analytics = ref(null);
const products = ref([]);
const orders = ref([]);
const users = ref([]);
const reviews = ref([]);

// Item form state (used inside the Items tab)
const showForm = ref(false);
const editingId = ref(null);
const savingProduct = ref(false);
const busyId = ref(null);

function defaultProductForm() {
  return {
    name: '',
    category: 'hot-coffee',
    price: 4.2,
    stock: 25,
    description: '',
    imageUrl: DEFAULT_IMAGE,
  };
}

const form = reactive(defaultProductForm());

// Chart.js canvases and instances
const revenueCanvas = ref(null);
const categoryCanvas = ref(null);
let revenueChart = null;
let categoryChart = null;

// Chart.js requires destroying old charts before redrawing on the same canvas
function destroyCharts() {
  revenueChart?.destroy();
  categoryChart?.destroy();
  revenueChart = null;
  categoryChart = null;
}

function renderCharts() {
  if (!analytics.value || !revenueCanvas.value || !categoryCanvas.value) return;
  destroyCharts();

  revenueChart = new Chart(revenueCanvas.value, {
    type: 'bar',
    data: {
      // Dates arrive as YYYY-MM-DD, so slice(5) displays MM-DD
      labels: analytics.value.revenueByDay.map((day) => day.date.slice(5)),
      datasets: [
        {
          label: 'Revenue (€)',
          data: analytics.value.revenueByDay.map((day) => day.revenue),
          backgroundColor: '#191919',
          hoverBackgroundColor: '#313130',
          borderRadius: 6,
          barPercentage: 0.78,
          categoryPercentage: 0.78,
          maxBarThickness: 56,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: 'rgba(55, 53, 47, 0.08)' },
          ticks: { callback: (value) => `€${value}` },
        },
      },
    },
  });

  categoryChart = new Chart(categoryCanvas.value, {
    type: 'doughnut',
    data: {
      labels: analytics.value.categoryRevenue.map(
        (item) => `${getCategoryLabel(item.category)} (${formatPrice(item.revenue)})`
      ),
      datasets: [
        {
          data: analytics.value.categoryRevenue.map((item) => item.revenue),
          backgroundColor: analytics.value.categoryRevenue.map((item) => getCategoryColor(item.category)),
          borderColor: '#f7f7f5',
          borderWidth: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            usePointStyle: true,
            pointStyle: 'circle',
            padding: 12,
            boxWidth: 8,
            color: '#191919',
            font: { size: 12 },
          },
        },
      },
    },
  });
}

async function loadAdminData(successMessage = '') {
  error.value = '';
  message.value = '';
  try {
    const analyticsData = await api.get('/analytics');
    const productsData = await api.get('/products');
    const ordersData = await api.get('/orders');
    const usersData = await api.get('/auth/users');
    const reviewsData = await api.get('/reviews');

    analytics.value = analyticsData;
    products.value = productsData.products;
    orders.value = ordersData.orders;
    users.value = usersData.users;
    reviews.value = reviewsData.reviews;

    if (successMessage) message.value = successMessage;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }

  if (activeTab.value === 'analytics') {
    await nextTick();
    renderCharts();
  }
}

async function selectTab(tab) {
  activeTab.value = tab;
  error.value = '';
  message.value = '';
  if (tab !== 'products') closeForm();
  if (tab !== 'analytics') {
    destroyCharts();
    return;
  }
  await nextTick();
  renderCharts();
}

function openAddForm() {
  editingId.value = null;
  Object.assign(form, defaultProductForm());
  showForm.value = true;
}

function openEditForm(product) {
  editingId.value = product.id;
  Object.assign(form, {
    name: product.name,
    category: product.category,
    price: product.price,
    stock: product.stock,
    description: product.description,
    imageUrl: product.imageUrl || DEFAULT_IMAGE,
  });
  showForm.value = true;
}

function closeForm() {
  showForm.value = false;
  editingId.value = null;
}

async function saveProduct() {
  error.value = '';
  message.value = '';
  savingProduct.value = true;
  try {
    const productName = form.name;
    if (editingId.value) {
      await api.put(`/products/${editingId.value}`, form);
      closeForm();
      await loadAdminData(`Updated ${productName}.`);
    } else {
      await api.post('/products', form);
      closeForm();
      await loadAdminData(`Added ${productName}.`);
    }
  } catch (err) {
    error.value = err.message;
  } finally {
    savingProduct.value = false;
  }
}

async function deleteProduct(product) {
  if (!window.confirm(`Delete "${product.name}"?`)) return;
  error.value = '';
  busyId.value = product.id;
  try {
    await api.delete(`/products/${product.id}`);
    if (editingId.value === product.id) closeForm();
    await loadAdminData(`Deleted ${product.name}.`);
  } catch (err) {
    error.value = err.message;
  } finally {
    busyId.value = null;
  }
}

function formatOrderItems(items) {
  return items
    .map((item) => `${item.quantity}× ${item.name}${item.size ? ` (${item.size})` : ''}`)
    .join(', ');
}

async function updateOrderStatus(order, event) {
  const nextStatus = event.target.value;
  error.value = '';
  busyId.value = order.id;
  try {
    const data = await api.patch(`/orders/${order.id}/status`, { pickupStatus: nextStatus });
    await loadAdminData(data.message || 'Status updated.');
  } catch (err) {
    // Reset the dropdown back to the saved status if the update fails
    event.target.value = order.pickupStatus;
    error.value = err.message;
  } finally {
    busyId.value = null;
  }
}

async function deleteReview(review) {
  if (!window.confirm(`Delete review "${review.title}"?`)) return;
  error.value = '';
  busyId.value = review.id;
  try {
    await api.delete(`/reviews/${review.id}`);
    await loadAdminData('Review deleted.');
  } catch (err) {
    error.value = err.message;
  } finally {
    busyId.value = null;
  }
}

async function signOut() {
  await logout();
  router.push('/');
}

onMounted(() => loadAdminData());
onBeforeUnmount(destroyCharts);
</script>

<template>
  <section class="page-section">
    <div class="container stack-md">
      <div class="page-head">
        <div>
          <h1 class="page-title">Admin</h1>
          <p class="muted subtitle">Manage items, pickup orders and store analytics.</p>
        </div>
        <button type="button" class="btn btn-sm" @click="signOut">Sign out</button>
      </div>

      <div v-if="error" class="notice notice-danger" role="alert">{{ error }}</div>
      <div v-if="message" class="notice notice-success" role="status">{{ message }}</div>

      <div class="tab-bar">
        <div class="tabs" role="tablist" aria-label="Admin sections">
          <button type="button" role="tab" :aria-selected="activeTab === 'analytics'" class="tab" :class="{ active: activeTab === 'analytics' }" @click="selectTab('analytics')">
            Analytics
          </button>
          <button type="button" role="tab" :aria-selected="activeTab === 'products'" class="tab" :class="{ active: activeTab === 'products' }" @click="selectTab('products')">
            Items ({{ products.length }})
          </button>
          <button type="button" role="tab" :aria-selected="activeTab === 'orders'" class="tab" :class="{ active: activeTab === 'orders' }" @click="selectTab('orders')">
            Orders ({{ orders.length }})
          </button>
          <button type="button" role="tab" :aria-selected="activeTab === 'users'" class="tab" :class="{ active: activeTab === 'users' }" @click="selectTab('users')">
            Users &amp; reviews
          </button>
        </div>
      </div>

      <p v-if="loading" class="small-text">Loading...</p>

      <!-- Analytics tab -->
      <div v-else-if="activeTab === 'analytics' && analytics" class="stack-md">
        <div class="kpi-grid">
          <div class="card stack-xs">
            <span class="small-text">Paid revenue</span>
            <strong class="kpi-number tabular">{{ formatPrice(analytics.kpis.totalRevenue) }}</strong>
            <span class="small-text tabular">Avg {{ formatPrice(analytics.kpis.avgOrderValue) }}</span>
          </div>
          <div class="card stack-xs">
            <span class="small-text">Pickup orders</span>
            <strong class="kpi-number tabular">{{ analytics.kpis.paidOrders }}</strong>
            <span class="small-text tabular">{{ analytics.kpis.totalOrders }} total</span>
          </div>
          <div class="card stack-xs">
            <span class="small-text">Items</span>
            <strong class="kpi-number tabular">{{ analytics.kpis.totalProducts }}</strong>
            <span class="small-text tabular" :class="{ 'low-stock-note': analytics.kpis.lowStockCount > 0 }">
              {{ analytics.kpis.lowStockCount }} low stock
            </span>
          </div>
          <div class="card stack-xs">
            <span class="small-text">Customers</span>
            <strong class="kpi-number tabular">{{ analytics.kpis.totalUsers }}</strong>
            <span class="small-text tabular">{{ analytics.kpis.totalReviews }} reviews</span>
          </div>
        </div>

        <div class="charts-grid">
          <div class="card">
            <div class="row-between chart-header">
              <h2 class="card-title">Paid revenue (last 30 days)</h2>
              <span class="small-text">EUR</span>
            </div>
            <div class="chart-box"><canvas ref="revenueCanvas"></canvas></div>
          </div>
          <div class="card">
            <div class="row-between chart-header">
              <h2 class="card-title">Revenue by category</h2>
              <span class="small-text">EUR</span>
            </div>
            <div class="chart-box"><canvas ref="categoryCanvas"></canvas></div>
          </div>
        </div>

        <div class="stack-xs">
          <h2 class="card-title">Top items</h2>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th class="align-right">Units sold</th>
                  <th class="align-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="analytics.topProducts.length === 0">
                  <td colspan="3" class="muted">No paid orders yet.</td>
                </tr>
                <tr v-for="item in analytics.topProducts" :key="item.name">
                  <td><strong>{{ item.name }}</strong></td>
                  <td class="align-right tabular">{{ item.unitsSold }}</td>
                  <td class="align-right tabular font-medium">{{ formatPrice(item.revenue) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Items CRUD tab -->
      <div v-else-if="activeTab === 'products'" class="stack-md">
        <div v-if="!showForm" class="row-between">
          <h2 class="card-title">Menu items</h2>
          <button type="button" class="btn btn-primary btn-sm" @click="openAddForm">+ Add item</button>
        </div>

        <form v-if="showForm" class="card stack-md" @submit.prevent="saveProduct">
          <h2 class="card-title">{{ editingId ? 'Edit item' : 'Add item' }}</h2>

          <div class="grid-2">
            <div class="field">
              <label for="product-name" class="field-label">Name</label>
              <input id="product-name" v-model="form.name" type="text" class="input" required minlength="2" maxlength="100" />
            </div>
            <div class="field">
              <label for="product-category" class="field-label">Category</label>
              <select id="product-category" v-model="form.category" class="select">
                <option v-for="category in CATEGORIES" :key="category.slug" :value="category.slug">{{ category.label }}</option>
              </select>
            </div>
            <div class="field">
              <label for="product-price" class="field-label">Price (€)</label>
              <input id="product-price" v-model.number="form.price" type="number" step="0.01" min="0.5" max="500" class="input" required />
            </div>
            <div class="field">
              <label for="product-stock" class="field-label">Daily stock</label>
              <input id="product-stock" v-model.number="form.stock" type="number" min="0" max="10000" class="input" required />
            </div>
          </div>

          <div class="field">
            <label for="product-description" class="field-label">Description</label>
            <textarea id="product-description" v-model="form.description" class="textarea" required minlength="5" maxlength="600"></textarea>
          </div>

          <div class="image-row">
            <div class="field image-field">
              <label for="product-image" class="field-label">Image URL or local path</label>
              <input id="product-image" v-model="form.imageUrl" type="text" class="input" placeholder="/images/cappuccino.webp or https://..." />
            </div>
            <img :src="form.imageUrl || DEFAULT_IMAGE" alt="Preview" class="image-preview" />
          </div>

          <div class="row-gap">
            <button type="submit" class="btn btn-primary" :disabled="savingProduct">
              {{ savingProduct ? 'Saving...' : editingId ? 'Save changes' : 'Add item' }}
            </button>
            <button type="button" class="btn" @click="closeForm">Cancel</button>
          </div>
        </form>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Category</th>
                <th class="align-right">Price</th>
                <th class="align-right">Stock</th>
                <th class="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="products.length === 0">
                <td colspan="5" class="muted">No items yet.</td>
              </tr>
              <tr v-for="product in products" :key="product.id">
                <td class="nowrap"><strong>{{ product.name }}</strong></td>
                <td class="muted nowrap">{{ getCategoryLabel(product.category) }}</td>
                <td class="align-right tabular nowrap">{{ formatPrice(product.price) }}</td>
                <td class="align-right tabular">
                  <span class="badge" :class="getStockBadgeClass(product.stock)">{{ product.stock }}</span>
                </td>
                <td class="align-right">
                  <div class="row-gap action-buttons">
                    <button type="button" class="btn btn-sm" @click="openEditForm(product)">Edit</button>
                    <button
                      type="button"
                      class="btn btn-danger btn-sm"
                      :disabled="busyId === product.id"
                      @click="deleteProduct(product)"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Orders tab -->
      <div v-else-if="activeTab === 'orders'" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Café</th>
              <th class="align-right">Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="orders.length === 0">
              <td colspan="6" class="muted">No orders yet.</td>
            </tr>
            <tr v-for="order in orders" :key="order.id">
              <td class="nowrap">
                <strong class="mono">{{ order.orderNumber }}</strong>
                <div v-if="shouldShowPickupTime(order)" class="small-text">{{ order.pickupTime }}</div>
              </td>
              <td class="nowrap">
                <div>{{ order.userId?.name }}</div>
                <div class="small-text">{{ order.userId?.email }}</div>
              </td>
              <td class="items-cell">
                <div>{{ formatOrderItems(order.items) }}</div>
                <div v-if="order.note" class="small-text">Note: {{ order.note }}</div>
              </td>
              <td class="small-text nowrap">{{ order.pickupLocation }}</td>
              <td class="align-right tabular nowrap font-medium">{{ formatPrice(order.totalAmount) }}</td>
              <td>
                <select
                  class="select select-sm"
                  :value="order.pickupStatus"
                  :disabled="busyId === order.id || order.pickupStatus === 'cancelled'"
                  :aria-label="`Order ${order.orderNumber} status`"
                  @change="updateOrderStatus(order, $event)"
                >
                  <option value="received">Received</option>
                  <option value="preparing">Preparing</option>
                  <option value="ready">Ready for pickup</option>
                  <option value="picked-up">Picked up</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Users and reviews tab -->
      <div v-else class="stack-md">
        <div class="stack-xs">
          <h2 class="card-title">Users ({{ users.length }})</h2>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="user in users" :key="user.id">
                  <td class="nowrap"><strong>{{ user.name }}</strong></td>
                  <td class="muted nowrap">{{ user.email }}</td>
                  <td><span class="badge">{{ user.role }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="stack-xs">
          <h2 class="card-title">Reviews ({{ reviews.length }})</h2>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Author</th>
                  <th class="align-right">Rating</th>
                  <th>Title</th>
                  <th class="align-right">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="reviews.length === 0">
                  <td colspan="5" class="muted">No reviews yet.</td>
                </tr>
                <tr v-for="review in reviews" :key="review.id">
                  <td class="nowrap"><strong>{{ review.productId?.name }}</strong></td>
                  <td class="muted nowrap">{{ review.userId?.name }}</td>
                  <td class="align-right tabular nowrap">★ {{ review.rating }}</td>
                  <td>{{ review.title }}</td>
                  <td class="align-right">
                    <button
                      type="button"
                      class="btn btn-danger btn-sm"
                      :disabled="busyId === review.id"
                      @click="deleteReview(review)"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
}

.kpi-number {
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.025em;
  line-height: 1.15;
}

.low-stock-note {
  color: var(--warning-text);
}

.charts-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 20px;
}

.chart-header {
  margin-bottom: 14px;
}

.chart-box {
  position: relative;
  width: 100%;
  height: 240px;
  overflow: hidden;
}

.image-row {
  display: flex;
  gap: 16px;
  align-items: flex-end;
}

.image-field {
  flex: 1;
}

.image-preview {
  width: 72px;
  height: 72px;
  padding: 6px;
  object-fit: contain;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  flex-shrink: 0;
}

.action-buttons {
  justify-content: flex-end;
  flex-wrap: nowrap;
}

.items-cell {
  min-width: 190px;
  font-size: 12.5px;
}

@media (max-width: 1024px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .charts-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .kpi-grid {
    gap: 12px;
  }
}
</style>
