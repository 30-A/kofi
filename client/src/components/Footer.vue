<script setup>
import { ref } from 'vue';

import { api } from '@/api';

const currentYear = new Date().getFullYear();

const email = ref('');
const message = ref('');
const error = ref('');
const submitting = ref(false);

async function submitNewsletter() {
  message.value = '';
  error.value = '';
  submitting.value = true;
  try {
    const data = await api.post('/newsletter', { email: email.value });
    message.value = data.message;
    email.value = '';
  } catch (err) {
    error.value = err.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <footer class="footer">
    <div class="container footer-top">
      <div class="newsletter-block stack-xs">
        <form class="newsletter-form" @submit.prevent="submitNewsletter">
          <label for="newsletter-email" class="newsletter-label">Newsletter</label>
          <input
            id="newsletter-email"
            v-model="email"
            type="email"
            class="newsletter-input"
            placeholder="you@example.de"
            maxlength="120"
            required
          />
          <button type="submit" class="newsletter-submit" :disabled="submitting" aria-label="Subscribe to newsletter">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        </form>
        <p v-if="error" class="small-text newsletter-error no-margin" role="alert">{{ error }}</p>
        <p v-else-if="message" class="small-text newsletter-success no-margin" role="status">{{ message }}</p>
        <p v-else class="small-text no-margin">New beans and café updates.</p>
      </div>
    </div>

    <div class="footer-bar">
      <div class="container row-between footer-bottom">
        <span class="stripe-badge" title="Payments powered by Stripe" aria-label="Payments powered by Stripe">
          <svg class="stripe-svg" viewBox="0 0 60 25" width="48" height="20" fill="currentColor" aria-hidden="true">
            <path fill-rule="evenodd" d="M60 12.8c0-4.3-2.1-7.6-6.1-7.6s-6.4 3.3-6.4 7.6c0 5 2.8 7.5 6.9 7.5 2 0 3.5-.4 4.6-1.1v-3.3c-1.1.6-2.4.9-4 .9-1.6 0-3-.6-3.2-2.5h8.1c0-.2.1-1.1.1-1.5zm-8.2-1.6c.2-1.8 1.3-2.5 2.4-2.5s2.1.7 2.3 2.5h-4.7zM40.9 5.2c-1.6 0-2.7.8-3.3 1.3l-.2-1h-3.6v19.2l4.1-.9v-4.6c.6.4 1.5 1 2.9 1 2.9 0 5.6-2.4 5.6-7.6 0-4.8-2.7-7.4-5.5-7.4zm-1 11.4c-1 0-1.6-.4-2-.8v-6.4c.4-.5 1-.9 2-.9 1.5 0 2.6 1.7 2.6 4 0 2.4-1.1 4.1-2.6 4.1zM28.2 4.3l4.1-.9V0l-4.1.9v3.4zm0 1.2h4.1v14.5h-4.1V5.5zm-4.4 1.3-.3-1.3h-3.5V20h4.1v-9.8c1-1.3 2.6-1 3.1-.8V5.5c-.5-.2-2.4-.5-3.4 1.3zm-8.2-4.9-4 .9v12.8c0 2.4 1.8 4.2 4.2 4.2 1.3 0 2.3-.2 2.9-.5v-3.3c-.5.2-3 .9-3-1.4V8.8h3V5.5h-3V1.9zM4.1 9.6c0-.7.6-1 1.5-1 1.4 0 3.1.4 4.5 1.1V5.9c-1.5-.6-3-.8-4.5-.8C2.1 5.1 0 7 0 9.9c0 4.6 6.4 3.9 6.4 5.9 0 .8-.7 1.1-1.7 1.1-1.5 0-3.4-.6-4.9-1.4v3.9c1.7.7 3.4 1 4.9 1 3.6 0 6-1.8 6-4.8 0-5-6.6-4.1-6.6-6z" />
          </svg>
        </span>

        <div class="social-row">
          <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="Instagram">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
              <circle cx="12" cy="12" r="4.2" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </a>
          <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="TikTok">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M19.3 6.8a4.9 4.9 0 0 1-3.1-4.3h-3.1v12.8a2.7 2.7 0 1 1-1.9-2.6V9.5a5.8 5.8 0 1 0 5 5.8V9.2a7.9 7.9 0 0 0 4.5 1.4V7.5c-.5 0-1-.2-1.4-.7Z" />
            </svg>
          </a>
          <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" class="social-link" aria-label="LinkedIn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M4.98 3.5a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2ZM3.2 9h3.5v11.5H3.2V9Zm6.2 0h3.3v1.6h.1c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.3 2.4 4.3 5.5v6.3H17v-5.6c0-1.3 0-3-1.9-3s-2.2 1.4-2.2 2.9v5.7H9.4V9Z" />
            </svg>
          </a>
          <span class="small-text copyright">© {{ currentYear }} kofi</span>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  border-top: 1px solid var(--border);
  background: var(--bg);
}

.footer-top {
  padding-top: 32px;
  padding-bottom: 28px;
}

.newsletter-block {
  max-width: 440px;
}

.newsletter-form {
  display: flex;
  align-items: stretch;
  height: 40px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--bg);
  box-shadow: var(--shadow-xs);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.newsletter-form:focus-within {
  border-color: rgba(55, 53, 47, 0.42);
  box-shadow: 0 0 0 3px var(--focus-ring);
}

.newsletter-label {
  display: inline-flex;
  align-items: center;
  padding: 0 14px;
  background: var(--bg-subtle);
  border-right: 1px solid var(--border);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text);
  white-space: nowrap;
}

.newsletter-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 0 12px;
  font-size: 13.5px;
  outline: none;
}

.newsletter-input::placeholder {
  color: var(--text-light);
}

.newsletter-submit {
  width: 38px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 140ms ease, color 140ms ease;
}

.newsletter-submit:hover:not(:disabled) {
  background: var(--bg-muted);
  color: var(--text);
}

.newsletter-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.newsletter-success {
  color: var(--success-text);
}

.newsletter-error {
  color: var(--danger-text);
}

.footer-bar {
  border-top: 1px solid var(--border);
  padding: 18px 0 26px;
}

.stripe-badge {
  display: inline-flex;
  align-items: center;
  color: var(--text-muted);
  transition: color 140ms ease;
}

.stripe-badge:hover {
  color: #635bff;
}

.stripe-svg {
  display: block;
}

.social-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.social-link {
  width: 30px;
  height: 30px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  transition: background-color 140ms ease, color 140ms ease;
}

.social-link:hover {
  background: var(--bg-muted);
  color: var(--text);
}

.copyright {
  margin-left: 8px;
}

@media (max-width: 560px) {
  .footer-bottom {
    flex-direction: column;
    align-items: flex-start;
  }
  .copyright {
    margin-left: 4px;
  }
}
</style>
