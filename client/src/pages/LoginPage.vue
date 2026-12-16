<script setup>
import { ref, reactive } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { useAuth } from '@/store';
import { getSafeRedirect } from '@/router';

const route = useRoute();
const router = useRouter();
const { login } = useAuth();

const form = reactive({ email: '', password: '' });
const submitting = ref(false);
const error = ref('');

async function submitLogin() {
  error.value = '';
  submitting.value = true;
  try {
    const user = await login({ email: form.email, password: form.password });
    const destination = getSafeRedirect(route.query.redirect, user.role === 'admin' ? '/admin' : '/account');
    await router.push(destination);
  } catch (err) {
    error.value = err.message;
  } finally {
    submitting.value = false;
  }
}

async function signInDemo(role) {
  form.email = role === 'admin' ? 'admin@kofi.de' : 'clara@example.de';
  form.password = role === 'admin' ? 'Admin123!' : 'Coffee123!';
  await submitLogin();
}
</script>

<template>
  <section class="page-section">
    <div class="container auth-box">
      <div class="auth-card stack-md">
        <div>
          <h1 class="page-title">Sign in</h1>
          <p class="muted subtitle">
            {{
              route.query.redirect === '/checkout'
                ? 'Sign in to complete your order. Your cart is saved.'
                : 'View your orders, profile and reviews.'
            }}
          </p>
        </div>

        <div v-if="error" class="notice notice-danger" role="alert">{{ error }}</div>

        <form class="stack-sm" @submit.prevent="submitLogin">
          <div class="field">
            <label for="login-email" class="field-label">Email</label>
            <input id="login-email" v-model="form.email" type="email" class="input" autocomplete="email" required />
          </div>

          <div class="field">
            <label for="login-password" class="field-label">Password</label>
            <input
              id="login-password"
              v-model="form.password"
              type="password"
              class="input"
              autocomplete="current-password"
              required
              maxlength="64"
            />
          </div>

          <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
            {{ submitting ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>

        <div class="demo-row stack-xs">
          <span class="small-text">One-click demo sign in</span>
          <div class="demo-grid">
            <button type="button" class="btn btn-sm" :disabled="submitting" @click="signInDemo('user')">
              Customer (Clara)
            </button>
            <button type="button" class="btn btn-sm" :disabled="submitting" @click="signInDemo('admin')">
              Admin (Elena)
            </button>
          </div>
        </div>

        <p class="small-text no-margin">
          New here?
          <RouterLink :to="{ path: '/register', query: route.query }" class="inline-link">Create an account</RouterLink>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.demo-row {
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

.demo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
</style>
