<script setup>
import { ref, onMounted } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { api } from '@/api';
import { useCart, formatPrice } from '@/store';

const route = useRoute();
const { clearCart } = useCart();

const order = ref(null);
const verified = ref(false);
const loading = ref(true);
const error = ref('');

// Confirm Stripe's session_id on the server before trusting payment or clearing the cart
async function verifyOrder() {
  const sessionId = route.query.session_id;
  if (!sessionId) {
    error.value = 'Missing checkout session.';
    loading.value = false;
    return;
  }

  try {
    const data = await api.get(`/orders/verify-session/${encodeURIComponent(sessionId)}`);
    order.value = data.order;
    verified.value = data.verified;
    if (verified.value) clearCart();
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

onMounted(verifyOrder);
</script>

<template>
  <section class="page-section">
    <div class="container receipt-container">
      <p v-if="loading" class="small-text">Confirming payment...</p>
      <div v-else-if="error" class="notice notice-danger" role="alert">{{ error }}</div>

      <div v-else-if="order && !verified" class="card stack-md">
        <span class="badge badge-warning align-start">Payment pending</span>
        <div>
          <h1 class="page-title">Payment not completed</h1>
          <p class="muted subtitle">
            Order <span class="mono">{{ order.orderNumber }}</span> has not been paid yet. Return to checkout to try again.
          </p>
        </div>
        <RouterLink to="/checkout" class="btn btn-primary align-start">Back to checkout</RouterLink>
      </div>

      <div v-else-if="order" class="card stack-md">
        <div class="row-between">
          <span class="badge badge-success">Paid</span>
          <span class="mono muted">{{ order.orderNumber }}</span>
        </div>

        <div>
          <h1 class="page-title">Pickup order confirmed</h1>
          <p class="muted subtitle">
            Ready at <strong>{{ order.pickupLocation }}</strong> ({{ order.pickupTime }}).
          </p>
        </div>

        <p class="small-text no-margin">Saved to your account.</p>

        <div class="receipt-lines">
          <ul class="summary-list">
            <li v-for="(item, index) in order.items" :key="`${item.name}-${index}`" class="summary-row">
              <div>
                <span>{{ item.name }} × {{ item.quantity }}</span>
                <div v-if="item.size" class="small-text">{{ item.size }}</div>
              </div>
              <span class="tabular font-medium">{{ formatPrice(item.price * item.quantity) }}</span>
            </li>
          </ul>
          <p v-if="order.note" class="small-text receipt-note">Note: {{ order.note }}</p>
          <div class="summary-total row-between tabular">
            <strong>Total paid</strong>
            <strong>{{ formatPrice(order.totalAmount) }}</strong>
          </div>
        </div>

        <div class="row-gap">
          <RouterLink to="/account" class="btn btn-primary">View orders</RouterLink>
          <RouterLink to="/order" class="btn">Order more</RouterLink>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.receipt-container {
  max-width: 560px;
}

.receipt-lines {
  border-top: 1px solid var(--border);
  padding-top: 6px;
}

.receipt-note {
  margin: 0 0 10px;
}
</style>
