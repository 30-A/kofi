<script setup>
import { watch, onMounted, onBeforeUnmount } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { useAuth, useCart, formatPrice, formatItemCount } from '@/store';

const route = useRoute();
const router = useRouter();
const { isAuthenticated } = useAuth();
const { items, drawerOpen, subtotal, itemCount, canAddMore, updateQuantity, removeItem, closeDrawer } = useCart();

function goToCheckout() {
  closeDrawer();
  router.push('/checkout');
}

function onKeyDown(event) {
  if (event.key === 'Escape' && drawerOpen.value) closeDrawer();
}

watch(() => route.fullPath, closeDrawer);
onMounted(() => window.addEventListener('keydown', onKeyDown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown));
</script>

<template>
  <Transition name="drawer-fade">
    <div v-if="drawerOpen" class="drawer-backdrop" @click.self="closeDrawer">
      <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="Pickup cart">
        <div class="drawer-head row-between">
          <div>
            <h2 class="card-title">Your pickup order</h2>
            <span class="small-text tabular">{{ formatItemCount(itemCount) }}</span>
          </div>
          <button type="button" class="close-btn" aria-label="Close cart" @click="closeDrawer">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6l-12 12" />
            </svg>
          </button>
        </div>

        <div class="drawer-body">
          <div v-if="items.length === 0" class="empty-state">
            <p class="muted no-margin">Your cart is empty.</p>
            <RouterLink to="/order" class="btn btn-primary btn-sm" @click="closeDrawer">
              Browse items
            </RouterLink>
          </div>

          <ul v-else class="cart-list">
            <li v-for="item in items" :key="item.key" class="cart-item">
              <img :src="item.imageUrl" :alt="item.name" class="cart-thumb" />
              <div class="cart-details">
                <div class="row-between cart-item-top">
                  <strong class="card-title">{{ item.name }}</strong>
                  <span class="tabular font-medium cart-item-price">
                    {{ formatPrice(item.price * item.quantity) }}
                  </span>
                </div>
                <span v-if="item.size || item.quantity > 1" class="small-text">
                  {{ item.size || `${formatPrice(item.price)} each` }}
                </span>

                <div class="row-between cart-actions">
                  <div class="quantity-stepper compact-stepper">
                    <button
                      type="button"
                      class="quantity-btn"
                      aria-label="Decrease quantity"
                      @click="updateQuantity(item.key, item.quantity - 1)"
                    >
                      −
                    </button>
                    <span class="quantity-value tabular">{{ item.quantity }}</span>
                    <button
                      type="button"
                      class="quantity-btn"
                      aria-label="Increase quantity"
                      :disabled="!canAddMore(item)"
                      @click="updateQuantity(item.key, item.quantity + 1)"
                    >
                      +
                    </button>
                  </div>

                  <button type="button" class="remove-btn" @click="removeItem(item.key)">
                    Remove
                  </button>
                </div>
              </div>
            </li>
          </ul>
        </div>

        <div v-if="items.length > 0" class="drawer-foot">
          <div class="row-between">
            <span class="muted">Total</span>
            <strong class="tabular drawer-total">{{ formatPrice(subtotal) }}</strong>
          </div>
          <p class="small-text no-margin">
            {{
              isAuthenticated
                ? 'Choose your Berlin café and pickup time next.'
                : 'Sign in next to choose your café. Your cart stays saved.'
            }}
          </p>
          <button type="button" class="btn btn-primary btn-block" @click="goToCheckout">
            {{ isAuthenticated ? 'Choose pickup time' : 'Sign in to order' }}
          </button>
        </div>
      </aside>
    </div>
  </Transition>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(15, 15, 15, 0.24);
  backdrop-filter: blur(3px);
  display: flex;
  justify-content: flex-end;
}

.drawer-panel {
  width: min(400px, 100%);
  height: 100%;
  background: var(--bg);
  border-left: 1px solid var(--border);
  box-shadow: -8px 0 32px rgba(15, 15, 15, 0.08);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.drawer-head {
  padding: 18px 22px;
  border-bottom: 1px solid var(--border);
}

.close-btn {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 140ms ease, color 140ms ease;
}

.close-btn:hover {
  background: var(--bg-muted);
  color: var(--text);
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 22px;
}

.empty-state {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.cart-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
}

.cart-item {
  display: grid;
  grid-template-columns: 56px 1fr;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid var(--border);
}

.cart-item:last-child {
  border-bottom: none;
}

.cart-item-top {
  align-items: flex-start;
}

.cart-item-price {
  font-size: 13px;
}

.cart-thumb {
  width: 56px;
  height: 56px;
  object-fit: contain;
  background: var(--bg);
}

.cart-details {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.cart-actions {
  margin-top: 8px;
}

.compact-stepper {
  height: 32px;
  padding: 0 2px;
}

.compact-stepper .quantity-btn {
  width: 26px;
  height: 26px;
}

.remove-btn {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 12.5px;
  color: var(--text-muted);
  transition: color 140ms ease;
}

.remove-btn:hover {
  color: var(--danger-text);
}

.drawer-foot {
  padding: 18px 22px;
  border-top: 1px solid var(--border);
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.drawer-total {
  font-size: 16px;
}

.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 140ms ease;
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}
</style>
