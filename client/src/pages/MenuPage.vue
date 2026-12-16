<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { api } from '@/api';
import { CATEGORIES, getSizeOptions, getUnitPrice } from '@/data';
import { useCart, formatPrice, formatItemCount } from '@/store';

const route = useRoute();
const { addItem, getRemainingStock } = useCart();

const categoryTabs = [{ slug: 'all', label: 'All' }, ...CATEGORIES];

const products = ref([]);
const loading = ref(true);
const error = ref('');

const search = ref('');
const category = ref('all');
const sort = ref('default');

// Track chosen size and temporary green "Added" state for each item by its ID
const selectedSizes = reactive({});
const addedIds = reactive({});

let requestId = 0;
let searchTimer = null;

async function loadProducts() {
  const currentId = ++requestId;
  // Only show the loading message on the first load so typing does not flash the grid
  if (products.value.length === 0) loading.value = true;
  error.value = '';

  try {
    const params = {};
    if (search.value.trim()) params.q = search.value.trim();
    if (category.value !== 'all') params.category = category.value;
    if (sort.value !== 'default') params.sort = sort.value;

    const data = await api.get('/products', params);
    // Ignore older responses if the user already typed or switched tabs
    if (currentId !== requestId) return;

    products.value = data.products;
    for (const product of data.products) {
      if (!selectedSizes[product.id]) {
        selectedSizes[product.id] = getSizeOptions(product)[0]?.label || '';
      }
    }
  } catch (err) {
    if (currentId === requestId) error.value = err.message;
  } finally {
    if (currentId === requestId) loading.value = false;
  }
}

function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadProducts, 200);
}

function selectCategory(slug) {
  category.value = slug;
  loadProducts();
}

function resetFilters() {
  clearTimeout(searchTimer);
  search.value = '';
  category.value = 'all';
  sort.value = 'default';
  loadProducts();
}

function addToCart(product) {
  const size = selectedSizes[product.id] || '';
  const added = addItem(product, 1, size);
  if (!added) return;

  addedIds[product.id] = true;
  setTimeout(() => {
    addedIds[product.id] = false;
  }, 900);
}

function syncCategoryFromRoute(queryCategory) {
  const next = categoryTabs.some((tab) => tab.slug === queryCategory) ? queryCategory : 'all';
  category.value = next;
  loadProducts();
}

// Keep the active tab in sync when clicking "Order" in the navbar or using back/forward
watch(() => route.query.category, syncCategoryFromRoute);
onMounted(() => syncCategoryFromRoute(route.query.category));
onBeforeUnmount(() => clearTimeout(searchTimer));
</script>

<template>
  <section class="page-section">
    <div class="container stack-md">
      <div class="page-head">
        <h1 class="page-title">Order</h1>
        <span v-if="!loading" class="small-text tabular">{{ formatItemCount(products.length) }}</span>
      </div>

      <div class="tab-bar order-controls">
        <div class="tabs" role="tablist" aria-label="Categories">
          <button
            v-for="tab in categoryTabs"
            :key="tab.slug"
            type="button"
            role="tab"
            :aria-selected="category === tab.slug"
            class="tab"
            :class="{ active: category === tab.slug }"
            @click="selectCategory(tab.slug)"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="controls-right">
          <div class="search-box">
            <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              v-model="search"
              type="search"
              class="input search-input"
              placeholder="Search"
              aria-label="Search items"
              @input="onSearchInput"
            />
          </div>

          <select v-model="sort" class="select select-sm" aria-label="Sort items" @change="loadProducts">
            <option value="default">Default</option>
            <option value="price_asc">Price: Low to high</option>
            <option value="price_desc">Price: High to low</option>
            <option value="rating">Highest rated</option>
          </select>

          <button
            v-if="search || category !== 'all' || sort !== 'default'"
            type="button"
            class="btn btn-sm"
            @click="resetFilters"
          >
            Reset
          </button>
        </div>
      </div>

      <div v-if="error" class="notice notice-danger" role="alert">{{ error }}</div>
      <p v-else-if="loading" class="small-text">Loading items...</p>
      <div v-else-if="products.length === 0" class="stack-sm">
        <p class="muted no-margin">No items match your search.</p>
        <button type="button" class="btn btn-primary btn-sm align-start" @click="resetFilters">Show all items</button>
      </div>

      <div v-else class="order-grid">
        <article v-for="product in products" :key="product.id" class="product-card">
          <RouterLink :to="`/order/${product.id}`" class="product-image">
            <img :src="product.imageUrl" :alt="product.name" />
            <span v-if="product.stock <= 0" class="badge badge-danger sold-badge">Sold out</span>
          </RouterLink>

          <div class="product-info stack-xs">
            <div class="product-top">
              <RouterLink :to="`/order/${product.id}`" class="card-title name">{{ product.name }}</RouterLink>
              <span class="price tabular">{{ formatPrice(getUnitPrice(product, selectedSizes[product.id])) }}</span>
            </div>

            <div
              v-if="getSizeOptions(product).length"
              class="option-group size-group"
              role="group"
              :aria-label="`${product.name} size`"
            >
              <button
                v-for="size in getSizeOptions(product)"
                :key="size.label"
                type="button"
                class="option-btn size-btn"
                :class="{ active: selectedSizes[product.id] === size.label }"
                :aria-pressed="selectedSizes[product.id] === size.label"
                @click="selectedSizes[product.id] = size.label"
              >
                {{ size.label }}
              </button>
            </div>

            <button
              type="button"
              class="btn btn-sm btn-block add-btn"
              :class="{ added: addedIds[product.id] }"
              :disabled="product.stock <= 0 || (!addedIds[product.id] && getRemainingStock(product) <= 0)"
              @click="addToCart(product)"
            >
              <template v-if="product.stock <= 0">Sold out</template>
              <template v-else-if="addedIds[product.id]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                Added
              </template>
              <template v-else-if="getRemainingStock(product) <= 0">Max in cart</template>
              <template v-else>Add</template>
            </button>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.order-controls {
  align-items: flex-end;
}

.controls-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 8px;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  width: 190px;
}

.search-icon {
  position: absolute;
  left: 10px;
  color: var(--text-light);
  pointer-events: none;
}

.search-input {
  height: 32px;
  padding: 0 10px 0 30px;
  font-size: 12.5px;
}

.order-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px 20px;
}

.product-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.product-image {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg);
  height: 96px;
  padding: 4px;
  overflow: hidden;
}

.product-image img {
  height: 100%;
  width: auto;
  max-width: 100%;
  object-fit: contain;
  transition: transform 200ms ease;
}

.product-card:hover .product-image img {
  transform: scale(1.04);
}

.sold-badge {
  position: absolute;
  top: 2px;
  left: 2px;
}

.product-info {
  flex: 1;
}

.product-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.name:hover {
  opacity: 0.65;
}

.price {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-muted);
  white-space: nowrap;
}

.size-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-self: stretch;
}

.size-btn {
  height: 24px;
  padding: 0 6px;
  font-size: 12px;
}

.add-btn {
  margin-top: auto;
}

.add-btn.added {
  background: var(--success-bg);
  border-color: transparent;
  color: var(--success-text);
  box-shadow: none;
}

@media (max-width: 1024px) {
  .order-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .order-controls {
    align-items: stretch;
    border-bottom: none;
    gap: 12px;
  }
  .order-controls .tabs {
    width: 100%;
    border-bottom: 1px solid var(--border);
  }
  .controls-right {
    width: 100%;
    padding-bottom: 0;
  }
  .search-box {
    flex: 1 1 150px;
    width: auto;
    min-width: 0;
  }
}

@media (max-width: 560px) {
  .order-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px 14px;
  }
}

@media (max-width: 440px) {
  .product-top {
    flex-direction: column;
    gap: 2px;
  }
}
</style>
