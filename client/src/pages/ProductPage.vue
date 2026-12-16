<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { api } from '@/api';
import {
  LOW_STOCK_THRESHOLD,
  getCategoryLabel,
  getSizeOptions,
  getUnitPrice,
  getNutrition,
} from '@/data';
import { useAuth, useCart, formatPrice, getStockBadgeClass, formatDate } from '@/store';

const route = useRoute();
const { user, isAuthenticated, isAdmin } = useAuth();
const { addItem, getRemainingStock, openDrawer } = useCart();

const product = ref(null);
const reviews = ref([]);
const loading = ref(true);
const error = ref('');
const quantity = ref(1);
const selectedSize = ref('');

// Review form state
const reviewForm = reactive({ rating: 5, title: '', comment: '' });
const savingReview = ref(false);
const deletingId = ref(null);
const reviewMessage = ref('');
const reviewError = ref('');

const sizes = computed(() => (product.value ? getSizeOptions(product.value) : []));
const unitPrice = computed(() => (product.value ? getUnitPrice(product.value, selectedSize.value) : 0));
const nutrition = computed(() => (product.value ? getNutrition(product.value, selectedSize.value) : null));
const remainingStock = computed(() => (product.value ? getRemainingStock(product.value) : 0));

const myReview = computed(() =>
  user.value ? reviews.value.find((review) => review.userId?.id === user.value.id) : null
);

// Keep the quantity stepper inside remaining available stock
watch(remainingStock, (max) => {
  if (max > 0 && quantity.value > max) quantity.value = max;
  if (max > 0 && quantity.value < 1) quantity.value = 1;
});

function syncReviewForm() {
  const existing = myReview.value;
  reviewForm.rating = existing ? existing.rating : 5;
  reviewForm.title = existing ? existing.title : '';
  reviewForm.comment = existing ? existing.comment : '';
}

async function refreshReviews(data) {
  reviewMessage.value = data.message;
  product.value.averageRating = data.averageRating;
  product.value.reviewCount = data.reviewCount;

  const reviewsData = await api.get(`/reviews/product/${product.value.id}`);
  reviews.value = reviewsData.reviews;
  syncReviewForm();
}

async function loadProduct() {
  loading.value = true;
  error.value = '';
  try {
    const productData = await api.get(`/products/${route.params.id}`);
    const reviewsData = await api.get(`/reviews/product/${route.params.id}`);

    product.value = productData.product;
    reviews.value = reviewsData.reviews;
    selectedSize.value = sizes.value[0]?.label || '';
    document.title = `${product.value.name} — kofi`;
    syncReviewForm();
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

function addToCart() {
  const added = addItem(product.value, quantity.value, selectedSize.value);
  if (added) {
    quantity.value = 1;
    openDrawer();
  }
}

function canDeleteReview(review) {
  if (!user.value) return false;
  return isAdmin.value || review.userId?.id === user.value.id;
}

async function submitReview() {
  reviewError.value = '';
  reviewMessage.value = '';
  savingReview.value = true;
  try {
    const data = await api.post(`/reviews/product/${product.value.id}`, {
      rating: reviewForm.rating,
      title: reviewForm.title,
      comment: reviewForm.comment,
    });
    await refreshReviews(data);
  } catch (err) {
    reviewError.value = err.message;
  } finally {
    savingReview.value = false;
  }
}

async function deleteReview(reviewId) {
  reviewError.value = '';
  reviewMessage.value = '';
  deletingId.value = reviewId;
  try {
    const data = await api.delete(`/reviews/${reviewId}`);
    await refreshReviews(data);
  } catch (err) {
    reviewError.value = err.message;
  } finally {
    deletingId.value = null;
  }
}

onMounted(loadProduct);
</script>

<template>
  <section class="page-section">
    <div class="container">
      <RouterLink to="/order" class="text-link back-link">← Order</RouterLink>

      <p v-if="loading" class="small-text">Loading...</p>
      <div v-else-if="error" class="notice notice-danger" role="alert">{{ error }}</div>

      <template v-else-if="product">
        <div class="detail-split">
          <figure class="detail-media">
            <img :src="product.imageUrl" :alt="product.name" />
          </figure>

          <div class="stack-md">
            <div class="stack-xs">
              <div class="row-gap">
                <span class="badge">{{ getCategoryLabel(product.category) }}</span>
                <span v-if="product.stock <= LOW_STOCK_THRESHOLD" class="badge" :class="getStockBadgeClass(product.stock)">
                  {{ product.stock > 0 ? `${product.stock} left` : 'Sold out' }}
                </span>
              </div>
              <h1 class="page-title">{{ product.name }}</h1>
              <div class="row-gap tabular price-row">
                <strong class="detail-price">{{ formatPrice(unitPrice) }}</strong>
                <span v-if="product.reviewCount > 0" class="small-text">
                  ★ {{ product.averageRating.toFixed(1) }} ({{ product.reviewCount }})
                </span>
              </div>
              <p class="muted detail-description">{{ product.description }}</p>
            </div>

            <div v-if="sizes.length" class="field">
              <span class="field-label">Size</span>
              <div class="option-group" role="group" aria-label="Size">
                <button
                  v-for="size in sizes"
                  :key="size.label"
                  type="button"
                  class="option-btn"
                  :class="{ active: selectedSize === size.label }"
                  :aria-pressed="selectedSize === size.label"
                  @click="selectedSize = size.label"
                >
                  {{ size.label }}{{ size.extra > 0 ? ` (+${formatPrice(size.extra)})` : '' }}
                </button>
              </div>
            </div>

            <div class="buy-row">
              <div class="quantity-stepper">
                <button type="button" class="quantity-btn" aria-label="Decrease quantity" :disabled="quantity <= 1 || remainingStock <= 0" @click="quantity--">−</button>
                <span class="quantity-value tabular">{{ remainingStock > 0 ? quantity : 0 }}</span>
                <button type="button" class="quantity-btn" aria-label="Increase quantity" :disabled="quantity >= remainingStock" @click="quantity++">+</button>
              </div>
              <button type="button" class="btn btn-primary buy-btn" :disabled="remainingStock <= 0" @click="addToCart">
                <template v-if="product.stock <= 0">Sold out</template>
                <template v-else-if="remainingStock <= 0">All available in cart</template>
                <template v-else>Add to cart — {{ formatPrice(unitPrice * quantity) }}</template>
              </button>
            </div>

            <div v-if="nutrition" class="card nutrition-box stack-xs">
              <template v-if="nutrition.serving">
                <div class="row-between">
                  <strong class="card-title">Nutrition Facts</strong>
                  <span class="small-text">Per {{ nutrition.serving }}</span>
                </div>
                <dl class="nutrition-grid tabular">
                  <div class="nutrition-row"><dt>Energy</dt><dd>{{ nutrition.kcal }} kcal</dd></div>
                  <div v-if="nutrition.caffeine !== null" class="nutrition-row"><dt>Caffeine</dt><dd>{{ nutrition.caffeine }} mg</dd></div>
                  <div class="nutrition-row"><dt>Protein</dt><dd>{{ nutrition.protein }} g</dd></div>
                  <div class="nutrition-row"><dt>Carbs</dt><dd>{{ nutrition.carbs }} g</dd></div>
                  <div class="nutrition-row"><dt>Sugar</dt><dd>{{ nutrition.sugar }} g</dd></div>
                  <div class="nutrition-row"><dt>Fat</dt><dd>{{ nutrition.fat }} g</dd></div>
                </dl>
              </template>
              <div class="row-between allergen-row">
                <span class="small-text font-medium">Allergens</span>
                <span class="small-text allergen-value">{{ nutrition.allergens }}</span>
              </div>
              <div v-if="nutrition.dietary" class="row-between allergen-row">
                <span class="small-text font-medium">Dietary</span>
                <span class="small-text allergen-value">{{ nutrition.dietary }}</span>
              </div>
            </div>
          </div>
        </div>

        <section class="reviews-section stack-sm">
          <div>
            <h2 class="section-title">Reviews</h2>
            <p class="small-text subtitle">
              {{ product.reviewCount > 0 ? `${product.averageRating.toFixed(1)} out of 5 (${product.reviewCount})` : 'No reviews yet' }}
            </p>
          </div>

          <div v-if="reviewError" class="notice notice-danger" role="alert">{{ reviewError }}</div>
          <div v-if="reviewMessage" class="notice notice-success" role="status">{{ reviewMessage }}</div>

          <div class="grid-2">
            <div class="card stack-sm">
              <h3 class="card-title">{{ myReview ? 'Update your review' : 'Leave a review' }}</h3>

              <div v-if="!isAuthenticated" class="stack-sm">
                <p class="muted no-margin">Sign in to rate this item and leave a review.</p>
                <RouterLink :to="{ path: '/login', query: { redirect: `/order/${product.id}` } }" class="btn btn-primary btn-sm align-start">
                  Sign in
                </RouterLink>
              </div>

              <form v-else class="stack-sm" @submit.prevent="submitReview">
                <div class="field">
                  <span class="field-label">Rating</span>
                  <div class="option-group rating-row" role="group" aria-label="Rating">
                    <button
                      v-for="star in 5"
                      :key="star"
                      type="button"
                      class="option-btn tabular"
                      :class="{ active: star === reviewForm.rating }"
                      :aria-pressed="star === reviewForm.rating"
                      @click="reviewForm.rating = star"
                    >
                      ★ {{ star }}
                    </button>
                  </div>
                </div>

                <div class="field">
                  <label for="review-title" class="field-label">Title</label>
                  <input id="review-title" v-model="reviewForm.title" type="text" class="input" placeholder="Short summary" required minlength="2" maxlength="100" />
                </div>

                <div class="field">
                  <label for="review-comment" class="field-label">Comment</label>
                  <textarea id="review-comment" v-model="reviewForm.comment" class="textarea" placeholder="Share what you liked..." required minlength="5" maxlength="600"></textarea>
                </div>

                <button type="submit" class="btn btn-primary align-start" :disabled="savingReview">
                  {{ savingReview ? 'Saving...' : myReview ? 'Update review' : 'Post review' }}
                </button>
              </form>
            </div>

            <div class="stack-sm">
              <div v-if="reviews.length === 0" class="card muted">No reviews yet.</div>
              <article v-for="review in reviews" :key="review.id" class="card stack-xs">
                <div class="row-between">
                  <div class="row-gap">
                    <span class="tabular review-stars">
                      {{ '★'.repeat(review.rating) }}<span class="muted">{{ '☆'.repeat(5 - review.rating) }}</span>
                    </span>
                    <span class="review-author">{{ review.userId?.name }}</span>
                  </div>
                  <div class="row-gap">
                    <span class="small-text tabular">{{ formatDate(review.createdAt) }}</span>
                    <button
                      v-if="canDeleteReview(review)"
                      type="button"
                      class="btn btn-danger btn-sm"
                      :disabled="deletingId === review.id"
                      @click="deleteReview(review.id)"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <h4 class="card-title review-heading">{{ review.title }}</h4>
                <p class="muted no-margin review-comment">{{ review.comment }}</p>
              </article>
            </div>
          </div>
        </section>
      </template>
    </div>
  </section>
</template>

<style scoped>
.detail-split {
  display: grid;
  grid-template-columns: 0.85fr 1fr;
  gap: 40px;
  align-items: start;
}

.detail-media {
  margin: 0;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 14px;
  height: 260px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  box-shadow: var(--shadow-xs);
}

.detail-media img {
  height: 100%;
  width: auto;
  max-width: 100%;
  object-fit: contain;
}

.price-row {
  margin-top: 2px;
}

.detail-price {
  font-size: 19px;
  font-weight: 600;
}

.detail-description {
  margin: 6px 0 0;
}

.buy-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.buy-btn {
  flex: 1;
}

.nutrition-box {
  padding: 16px 18px;
  gap: 12px;
}

.nutrition-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 24px;
  margin: 0;
}

.nutrition-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  border-bottom: 1px solid var(--border);
  font-size: 13px;
}

.nutrition-row dt {
  color: var(--text-muted);
}

.nutrition-row dd {
  margin: 0;
  font-weight: 500;
}

.allergen-row {
  padding-top: 2px;
}

.allergen-value {
  color: var(--text);
}

.reviews-section {
  padding-top: 60px;
}

.rating-row {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  align-self: stretch;
}

.rating-row .option-btn {
  padding: 0;
}

.review-stars,
.review-author {
  font-size: 13px;
  font-weight: 500;
}

.review-heading {
  margin-top: 2px;
}

.review-comment {
  font-size: 13.5px;
}

@media (max-width: 768px) {
  .detail-split {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  .detail-media {
    height: 220px;
  }
}

@media (max-width: 560px) {
  .reviews-section {
    padding-top: 44px;
  }
}
</style>
