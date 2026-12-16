<script setup>
import { ref, reactive, onMounted } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { api } from '@/api';
import { LOCATIONS, PICKUP_TIMES } from '@/data';
import { useCart, formatPrice } from '@/store';

const route = useRoute();
const { items, subtotal, syncWithProducts } = useCart();

const form = reactive({
  pickupLocation: LOCATIONS[0].name,
  pickupTime: PICKUP_TIMES[0],
  note: '',
});
const submitting = ref(false);
const error = ref('');

async function refreshCartStock() {
  if (items.value.length === 0) return;
  try {
    const data = await api.get('/products');
    syncWithProducts(data.products);
  } catch {
    // Server also checks stock and prices at checkout
  }
}

async function submitCheckout() {
  error.value = '';
  submitting.value = true;
  try {
    const data = await api.post('/orders/checkout', {
      items: items.value.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        size: item.size,
      })),
      pickupLocation: form.pickupLocation,
      pickupTime: form.pickupTime,
      note: form.note.trim(),
    });
    window.location.href = data.checkoutUrl;
  } catch (err) {
    error.value = err.message;
    submitting.value = false;
  }
}

onMounted(refreshCartStock);
</script>

<template>
  <section class="page-section">
    <div class="container stack-md">
      <div>
        <RouterLink to="/order" class="text-link back-link">← Order</RouterLink>
        <h1 class="page-title">Pickup checkout</h1>
        <p class="muted subtitle">Choose your café and pickup time.</p>
      </div>

      <div v-if="route.query.cancelled === 'true'" class="notice">
        Payment was cancelled. Your items are still saved below.
      </div>

      <div v-if="items.length === 0" class="card stack-sm">
        <p class="muted no-margin">Your cart is empty.</p>
        <RouterLink to="/order" class="btn btn-primary btn-sm align-start">Browse items</RouterLink>
      </div>

      <div v-else class="checkout-grid">
        <form class="card stack-md" @submit.prevent="submitCheckout">
          <div v-if="error" class="notice notice-danger" role="alert">{{ error }}</div>

          <div class="field">
            <label for="pickup-location" class="field-label">Café</label>
            <select id="pickup-location" v-model="form.pickupLocation" class="select">
              <option v-for="location in LOCATIONS" :key="location.id" :value="location.name">
                {{ location.name }}
              </option>
            </select>
          </div>

          <div class="field">
            <span class="field-label">Pickup time</span>
            <div class="option-group" role="group" aria-label="Pickup time">
              <button
                v-for="time in PICKUP_TIMES"
                :key="time"
                type="button"
                class="option-btn"
                :class="{ active: form.pickupTime === time }"
                :aria-pressed="form.pickupTime === time"
                @click="form.pickupTime = time"
              >
                {{ time }}
              </button>
            </div>
          </div>

          <div class="field">
            <label for="order-note" class="field-label">Order note (optional)</label>
            <input id="order-note" v-model="form.note" type="text" class="input" placeholder="e.g. Extra hot, no lid" maxlength="200" />
          </div>

          <p class="small-text no-margin">You will be redirected to Stripe to complete payment.</p>

          <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
            {{ submitting ? 'Opening Stripe...' : `Pay ${formatPrice(subtotal)} with Stripe` }}
          </button>
        </form>

        <aside class="card stack-sm summary-card">
          <h2 class="card-title">Order summary</h2>
          <ul class="summary-list">
            <li v-for="item in items" :key="item.key" class="summary-row">
              <div>
                <div class="font-medium">{{ item.name }}</div>
                <span class="small-text">
                  <template v-if="item.size">{{ item.size }}, </template>Qty {{ item.quantity }}
                </span>
              </div>
              <span class="tabular font-medium">{{ formatPrice(item.price * item.quantity) }}</span>
            </li>
          </ul>
          <div class="summary-total row-between tabular">
            <strong>Total</strong>
            <strong>{{ formatPrice(subtotal) }}</strong>
          </div>
        </aside>
      </div>
    </div>
  </section>
</template>

<style scoped>
.checkout-grid {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 22px;
  align-items: start;
}

@media (max-width: 768px) {
  .checkout-grid {
    grid-template-columns: 1fr;
  }
  .summary-card {
    order: -1;
  }
}
</style>
