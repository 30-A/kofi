import { createRouter, createWebHistory } from 'vue-router';

import { useAuth } from './store';
import HomePage from './pages/HomePage.vue';
import MenuPage from './pages/MenuPage.vue';
import ProductPage from './pages/ProductPage.vue';
import LocationsPage from './pages/LocationsPage.vue';
import CheckoutPage from './pages/CheckoutPage.vue';
import CheckoutSuccessPage from './pages/CheckoutSuccessPage.vue';
import LoginPage from './pages/LoginPage.vue';
import RegisterPage from './pages/RegisterPage.vue';
import AccountPage from './pages/AccountPage.vue';
import AdminPage from './pages/AdminPage.vue';

const routes = [
  { path: '/', name: 'home', component: HomePage, meta: { title: 'kofi' } },
  { path: '/order', name: 'order', component: MenuPage, meta: { title: 'Order — kofi' } },
  { path: '/order/:id', name: 'product', component: ProductPage, meta: { title: 'Item — kofi' } },
  { path: '/locations', name: 'locations', component: LocationsPage, meta: { title: 'Locations — kofi' } },
  { path: '/checkout', name: 'checkout', component: CheckoutPage, meta: { title: 'Checkout — kofi', requiresAuth: true } },
  { path: '/checkout/success', name: 'checkout-success', component: CheckoutSuccessPage, meta: { title: 'Order Confirmed — kofi', requiresAuth: true } },
  { path: '/login', name: 'login', component: LoginPage, meta: { title: 'Sign In — kofi', guestOnly: true } },
  { path: '/register', name: 'register', component: RegisterPage, meta: { title: 'Create Account — kofi', guestOnly: true } },
  { path: '/account', name: 'account', component: AccountPage, meta: { title: 'Account — kofi', requiresAuth: true } },
  { path: '/admin', name: 'admin', component: AdminPage, meta: { title: 'Admin — kofi', requiresAuth: true, requiresAdmin: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (_to, _from, saved) => saved || { top: 0 },
});

// Only allow internal paths starting with / (blocks external redirects like //example.com)
export function getSafeRedirect(target, fallback = '/account') {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : fallback;
}

const auth = useAuth();

router.beforeEach(async (to) => {
  await auth.initAuth();

  if (to.meta.requiresAuth && !auth.isAuthenticated.value) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }
  if (to.meta.requiresAdmin && !auth.isAdmin.value) {
    return '/account';
  }
  if (to.meta.guestOnly && auth.isAuthenticated.value) {
    return getSafeRedirect(to.query.redirect, auth.isAdmin.value ? '/admin' : '/account');
  }

  if (to.meta.title) document.title = to.meta.title;
});

export default router;
