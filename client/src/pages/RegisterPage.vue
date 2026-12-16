<script setup>
import { ref, reactive } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';

import { useAuth } from '@/store';
import { getSafeRedirect } from '@/router';

const route = useRoute();
const router = useRouter();
const { register } = useAuth();

const form = reactive({ name: '', email: '', password: '' });
const submitting = ref(false);
const error = ref('');

async function submitRegister() {
  error.value = '';
  submitting.value = true;
  try {
    await register({ name: form.name, email: form.email, password: form.password });
    await router.push(getSafeRedirect(route.query.redirect, '/account'));
  } catch (err) {
    error.value = err.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="page-section">
    <div class="container auth-box">
      <div class="auth-card stack-md">
        <div>
          <h1 class="page-title">Create account</h1>
          <p class="muted subtitle">Order ahead for pickup and leave reviews.</p>
        </div>

        <div v-if="error" class="notice notice-danger" role="alert">{{ error }}</div>

        <form class="stack-sm" @submit.prevent="submitRegister">
          <div class="field">
            <label for="register-name" class="field-label">Full name</label>
            <input id="register-name" v-model="form.name" type="text" class="input" required minlength="2" maxlength="80" />
          </div>

          <div class="field">
            <label for="register-email" class="field-label">Email</label>
            <input id="register-email" v-model="form.email" type="email" class="input" autocomplete="email" required />
          </div>

          <div class="field">
            <label for="register-password" class="field-label">Password (min. 6 characters)</label>
            <input
              id="register-password"
              v-model="form.password"
              type="password"
              class="input"
              autocomplete="new-password"
              required
              minlength="6"
              maxlength="64"
            />
          </div>

          <button type="submit" class="btn btn-primary btn-block" :disabled="submitting">
            {{ submitting ? 'Creating account...' : 'Create account' }}
          </button>
        </form>

        <p class="small-text no-margin">
          Already have an account?
          <RouterLink :to="{ path: '/login', query: route.query }" class="inline-link">Sign in</RouterLink>
        </p>
      </div>
    </div>
  </section>
</template>
