<script setup>
import { ref, computed, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';

import { useAuth, useCart, formatItemCount } from '@/store';

const route = useRoute();
const { user, isAuthenticated, isAdmin } = useAuth();
const { itemCount, openDrawer } = useCart();

const mobileMenuOpen = ref(false);
const firstName = computed(() => user.value?.name?.split(' ')[0] || '');
const cartLabel = computed(() => (itemCount.value > 0 ? `Open cart (${formatItemCount(itemCount.value)})` : 'Open cart'));

function closeMenu() {
  mobileMenuOpen.value = false;
}

watch(() => route.fullPath, closeMenu);
</script>

<template>
  <header class="site-header">
    <div class="container header-inner">
      <RouterLink to="/" class="logo">kofi</RouterLink>

      <nav class="desktop-nav" aria-label="Primary">
        <RouterLink to="/order" class="nav-link">Order</RouterLink>
        <RouterLink to="/locations" class="nav-link">Locations</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin" class="nav-link">Admin</RouterLink>
      </nav>

      <div class="header-actions">
        <RouterLink v-if="isAuthenticated" to="/account" class="nav-link desktop-only">
          {{ firstName }}
        </RouterLink>
        <RouterLink v-else to="/login" class="nav-link desktop-only">Sign in</RouterLink>

        <button type="button" class="icon-btn" :aria-label="cartLabel" @click="openDrawer">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 8h12l-1 12H7L6 8Z" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
          <span v-if="itemCount > 0" class="cart-badge tabular">{{ itemCount }}</span>
        </button>

        <button
          type="button"
          class="icon-btn mobile-only"
          :aria-expanded="mobileMenuOpen"
          aria-label="Toggle navigation"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <svg v-if="!mobileMenuOpen" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          <svg v-else width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6l-12 12" />
          </svg>
        </button>
      </div>
    </div>

    <nav v-if="mobileMenuOpen" class="mobile-nav mobile-only" aria-label="Mobile">
      <div class="container mobile-nav-inner">
        <RouterLink to="/order" class="mobile-link" @click="closeMenu">Order</RouterLink>
        <RouterLink to="/locations" class="mobile-link" @click="closeMenu">Locations</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin" class="mobile-link" @click="closeMenu">Admin</RouterLink>
        <RouterLink v-if="isAuthenticated" to="/account" class="mobile-link" @click="closeMenu">{{ firstName }}</RouterLink>
        <RouterLink v-else to="/login" class="mobile-link" @click="closeMenu">Sign in</RouterLink>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: saturate(180%) blur(12px);
  border-bottom: 1px solid var(--border);
}

.header-inner {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  height: 58px;
  gap: 16px;
}

.logo {
  justify-self: start;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.055em;
  line-height: 1;
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-link,
.mobile-link {
  border-radius: 7px;
  font-weight: 500;
  color: var(--text-muted);
  transition: background-color 140ms ease, color 140ms ease;
}

.nav-link {
  padding: 5px 10px;
  font-size: 13.5px;
}

.nav-link:hover,
.nav-link.router-link-active,
.mobile-link:hover,
.mobile-link.router-link-active {
  background: var(--bg-muted);
  color: var(--text);
}

.header-actions {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 6px;
}

.icon-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text);
  transition: background-color 140ms ease;
}

.icon-btn:hover {
  background: var(--bg-muted);
}

.cart-badge {
  position: absolute;
  top: 2px;
  right: 1px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: var(--radius-full);
  background: var(--text);
  color: var(--bg);
  font-size: 10px;
  font-weight: 600;
  line-height: 15px;
  text-align: center;
}

.mobile-only {
  display: none;
}

.mobile-nav {
  border-top: 1px solid var(--border);
  background: var(--bg);
}

.mobile-nav-inner {
  display: flex;
  flex-direction: column;
  padding-block: 10px 14px;
  gap: 2px;
}

.mobile-link {
  padding: 9px 10px;
  font-size: 14px;
}

@media (max-width: 768px) {
  .header-inner {
    grid-template-columns: 1fr auto;
  }
  .desktop-nav,
  .desktop-only {
    display: none;
  }
  .icon-btn.mobile-only {
    display: inline-flex;
  }
  .mobile-nav.mobile-only {
    display: block;
  }
}
</style>
