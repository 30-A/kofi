<script setup>
import { ref, reactive, onMounted } from 'vue';
import { RouterLink, useRouter } from 'vue-router';

import { api } from '@/api';
import {
  useAuth,
  formatPrice,
  formatStatus,
  getStatusBadgeClass,
  shouldShowPickupTime,
  formatDate,
} from '@/store';

const router = useRouter();
const { user, updateProfile, changePassword, logout } = useAuth();

const activeTab = ref('orders');
const orders = ref([]);
const reviews = ref([]);
const loading = ref(true);
const error = ref('');
const deletingId = ref(null);

const profileForm = reactive({
  name: user.value?.name || '',
  email: user.value?.email || '',
});
const profileMessage = ref('');
const profileError = ref('');
const savingProfile = ref(false);

const passwordForm = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' });
const passwordMessage = ref('');
const passwordError = ref('');
const savingPassword = ref(false);

async function loadAccount() {
  loading.value = true;
  error.value = '';
  try {
    const ordersData = await api.get('/orders/mine');
    const reviewsData = await api.get('/reviews/mine');
    orders.value = ordersData.orders;
    reviews.value = reviewsData.reviews;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function saveProfile() {
  profileMessage.value = '';
  profileError.value = '';
  savingProfile.value = true;
  try {
    await updateProfile({ name: profileForm.name, email: profileForm.email });
    profileMessage.value = 'Profile updated.';
  } catch (err) {
    profileError.value = err.message;
  } finally {
    savingProfile.value = false;
  }
}

async function savePassword() {
  passwordMessage.value = '';
  passwordError.value = '';
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = 'New passwords do not match.';
    return;
  }
  savingPassword.value = true;
  try {
    await changePassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    });
    passwordMessage.value = 'Password updated.';
    passwordForm.currentPassword = '';
    passwordForm.newPassword = '';
    passwordForm.confirmPassword = '';
  } catch (err) {
    passwordError.value = err.message;
  } finally {
    savingPassword.value = false;
  }
}

async function deleteReview(reviewId) {
  error.value = '';
  deletingId.value = reviewId;
  try {
    await api.delete(`/reviews/${reviewId}`);
    reviews.value = reviews.value.filter((review) => review.id !== reviewId);
  } catch (err) {
    error.value = err.message;
  } finally {
    deletingId.value = null;
  }
}

async function signOut() {
  await logout();
  router.push('/');
}

onMounted(loadAccount);
</script>

<template>
  <section v-if="user" class="page-section">
    <div class="container stack-md">
      <div class="page-head">
        <div>
          <h1 class="page-title">{{ user.name }}</h1>
          <p class="small-text subtitle">{{ user.email }}</p>
        </div>
        <button type="button" class="btn btn-sm" @click="signOut">Sign out</button>
      </div>

      <div v-if="error" class="notice notice-danger" role="alert">{{ error }}</div>

      <div class="tab-bar">
        <div class="tabs" role="tablist" aria-label="Account sections">
          <button type="button" role="tab" :aria-selected="activeTab === 'orders'" class="tab" :class="{ active: activeTab === 'orders' }" @click="activeTab = 'orders'">
            Orders ({{ orders.length }})
          </button>
          <button type="button" role="tab" :aria-selected="activeTab === 'profile'" class="tab" :class="{ active: activeTab === 'profile' }" @click="activeTab = 'profile'">
            Profile &amp; password
          </button>
          <button type="button" role="tab" :aria-selected="activeTab === 'reviews'" class="tab" :class="{ active: activeTab === 'reviews' }" @click="activeTab = 'reviews'">
            Reviews ({{ reviews.length }})
          </button>
        </div>
      </div>

      <div v-if="activeTab === 'orders'" class="stack-sm">
        <p v-if="loading" class="small-text">Loading orders...</p>
        <div v-else-if="orders.length === 0" class="card stack-sm">
          <p class="muted no-margin">No pickup orders yet.</p>
          <RouterLink to="/order" class="btn btn-primary btn-sm align-start">Order coffee</RouterLink>
        </div>

        <article v-for="order in orders" :key="order.id" class="card stack-sm">
          <div class="row-between">
            <div class="row-gap">
              <strong class="card-title mono">{{ order.orderNumber }}</strong>
              <span class="small-text tabular">{{ formatDate(order.createdAt) }}</span>
            </div>
            <span class="badge" :class="getStatusBadgeClass(order.pickupStatus)">{{ formatStatus(order.pickupStatus) }}</span>
          </div>

          <div class="order-lines">
            <div v-for="(item, index) in order.items" :key="`${item.name}-${index}`" class="row-between order-line">
              <span>
                {{ item.name }}
                <span v-if="item.size" class="small-text">({{ item.size }})</span>
                × {{ item.quantity }}
              </span>
              <span class="tabular font-medium">{{ formatPrice(item.price * item.quantity) }}</span>
            </div>
            <p v-if="order.note" class="small-text order-note">Note: {{ order.note }}</p>
          </div>

          <div class="row-between">
            <span class="small-text">
              {{ order.pickupLocation }}<template v-if="shouldShowPickupTime(order)"> ({{ order.pickupTime }})</template>
            </span>
            <strong class="tabular">{{ formatPrice(order.totalAmount) }}</strong>
          </div>
        </article>
      </div>

      <div v-else-if="activeTab === 'profile'" class="grid-2">
        <form class="card stack-sm" @submit.prevent="saveProfile">
          <h2 class="card-title">Profile details</h2>
          <div v-if="profileMessage" class="notice notice-success" role="status">{{ profileMessage }}</div>
          <div v-if="profileError" class="notice notice-danger" role="alert">{{ profileError }}</div>

          <div class="field">
            <label for="profile-name" class="field-label">Full name</label>
            <input id="profile-name" v-model="profileForm.name" type="text" class="input" required minlength="2" maxlength="80" />
          </div>
          <div class="field">
            <label for="profile-email" class="field-label">Email</label>
            <input id="profile-email" v-model="profileForm.email" type="email" class="input" required />
          </div>

          <button type="submit" class="btn btn-primary align-start" :disabled="savingProfile">
            {{ savingProfile ? 'Saving...' : 'Save changes' }}
          </button>
        </form>

        <form class="card stack-sm" @submit.prevent="savePassword">
          <h2 class="card-title">Change password</h2>
          <div v-if="passwordMessage" class="notice notice-success" role="status">{{ passwordMessage }}</div>
          <div v-if="passwordError" class="notice notice-danger" role="alert">{{ passwordError }}</div>

          <div class="field">
            <label for="current-password" class="field-label">Current password</label>
            <input id="current-password" v-model="passwordForm.currentPassword" type="password" class="input" autocomplete="current-password" required />
          </div>
          <div class="field">
            <label for="new-password" class="field-label">New password</label>
            <input id="new-password" v-model="passwordForm.newPassword" type="password" class="input" autocomplete="new-password" required minlength="6" maxlength="64" />
          </div>
          <div class="field">
            <label for="confirm-password" class="field-label">Confirm new password</label>
            <input id="confirm-password" v-model="passwordForm.confirmPassword" type="password" class="input" autocomplete="new-password" required minlength="6" maxlength="64" />
          </div>

          <button type="submit" class="btn btn-primary align-start" :disabled="savingPassword">
            {{ savingPassword ? 'Updating...' : 'Update password' }}
          </button>
        </form>
      </div>

      <div v-else class="stack-sm">
        <p v-if="loading" class="small-text">Loading reviews...</p>
        <div v-else-if="reviews.length === 0" class="card muted">No reviews yet.</div>
        <article v-for="review in reviews" :key="review.id" class="card stack-xs">
          <div class="row-between">
            <div class="row-gap">
              <RouterLink v-if="review.productId" :to="`/order/${review.productId.id}`" class="card-title inline-link">
                {{ review.productId.name }}
              </RouterLink>
              <span class="tabular">★ {{ review.rating }}</span>
            </div>
            <button
              type="button"
              class="btn btn-danger btn-sm"
              :disabled="deletingId === review.id"
              @click="deleteReview(review.id)"
            >
              Delete
            </button>
          </div>
          <strong class="font-medium review-title">{{ review.title }}</strong>
          <p class="muted no-margin">{{ review.comment }}</p>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.order-lines {
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  padding: 12px 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.order-line,
.review-title {
  font-size: 13.5px;
}

.order-note {
  margin: 4px 0 0;
}
</style>
