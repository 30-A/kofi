<script setup>
import { RouterLink } from 'vue-router';

import { CATEGORIES, LOCATIONS } from '@/data';
</script>

<template>
  <div>
    <section class="hero-band">
      <div class="container hero-inner">
        <div class="hero-copy stack-sm">
          <h1 class="hero-title">Fresh coffee, ready for pickup.</h1>
          <p class="hero-subtitle">Order coffee, pastries and beans online and pick up in Berlin.</p>
          <RouterLink to="/order" class="btn btn-primary">Order now</RouterLink>
        </div>

        <div class="hero-media">
          <img src="/images/hero-cup.webp" alt="Coffee cup on saucer" width="440" height="470" />
        </div>
      </div>
    </section>

    <section class="home-section">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title">Order by category</h2>
          <RouterLink to="/order" class="text-link">All items →</RouterLink>
        </div>

        <div class="category-grid">
          <RouterLink
            v-for="category in CATEGORIES"
            :key="category.slug"
            :to="{ path: '/order', query: { category: category.slug } }"
            class="category-card"
          >
            <div class="category-media">
              <img :src="category.image" :alt="category.label" />
            </div>
            <span class="card-title">{{ category.label }}</span>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="locations-section">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title">Berlin locations</h2>
          <RouterLink to="/locations" class="text-link">Map &amp; hours →</RouterLink>
        </div>

        <div class="locations-grid">
          <RouterLink
            v-for="location in LOCATIONS"
            :key="location.id"
            :to="{ path: '/locations', query: { cafe: location.id } }"
            class="location-card"
          >
            <div class="location-title">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2" />
              </svg>
              <strong class="card-title">{{ location.name }}</strong>
            </div>
            <span class="small-text">{{ location.address }}</span>
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero-band {
  background: #d2e0e0;
  border-bottom: 1px solid rgba(55, 53, 47, 0.06);
}

.hero-inner {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: center;
  gap: 24px;
  min-height: clamp(330px, 42vh, 390px);
  padding-top: 28px;
  padding-bottom: 28px;
}

.hero-copy {
  align-items: flex-start;
  max-width: 420px;
}

.hero-title {
  margin: 0;
  font-size: clamp(30px, 3.8vw, 44px);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.035em;
  color: var(--text);
}

.hero-subtitle {
  margin: 0 0 6px;
  font-size: 15px;
  line-height: 1.5;
  color: #364343;
  max-width: 340px;
}

.hero-media {
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-media img {
  width: 100%;
  max-width: 285px;
  height: auto;
}

.home-section {
  padding: 48px 0;
}

.category-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.category-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  padding: 16px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  transition: background-color 140ms ease, border-color 140ms ease;
}

.category-card:hover {
  background: var(--bg-subtle);
  border-color: var(--border);
}

.category-media {
  height: 108px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.category-media img {
  height: 100%;
  width: auto;
  max-width: 100%;
  object-fit: contain;
  transition: transform 200ms ease;
}

.category-card:hover .category-media img {
  transform: scale(1.04);
}

.locations-section {
  border-top: 1px solid var(--border);
  padding: 44px 0 68px;
}

.locations-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.location-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg);
  box-shadow: var(--shadow-xs);
  transition: background-color 140ms ease, border-color 140ms ease;
}

.location-card:hover {
  background: var(--bg-subtle);
  border-color: var(--border-hover);
}

.location-title {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--text);
}

.location-title svg {
  color: var(--text-muted);
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .hero-inner {
    grid-template-columns: 1fr;
    min-height: 0;
    padding-top: 32px;
    padding-bottom: 24px;
    gap: 12px;
    text-align: center;
  }
  .hero-copy {
    align-items: center;
    margin: 0 auto;
  }
  .hero-media img {
    max-width: 210px;
  }
  .home-section {
    padding: 36px 0;
  }
  .locations-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

@media (max-width: 560px) {
  .category-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .category-media {
    height: 92px;
  }
  .locations-section {
    padding: 36px 0 52px;
  }
}
</style>
