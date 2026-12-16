<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import { LOCATIONS, OPENING_HOURS } from '@/data';

const route = useRoute();
const activeId = ref(null);
const mapContainer = ref(null);

let map = null;
const markers = {};

function directionsUrl(location) {
  return `https://www.openstreetmap.org/directions?to=${location.lat},${location.lng}`;
}

function pinIcon(isActive) {
  return L.divIcon({
    className: 'kofi-pin-wrap',
    html: `<div class="kofi-pin ${isActive ? 'active' : ''}"><span></span></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

function focusCafe(location) {
  activeId.value = location.id;
  for (const cafe of LOCATIONS) {
    markers[cafe.id].setIcon(pinIcon(cafe.id === location.id));
  }
  map.setView([location.lat, location.lng], 14);
  markers[location.id].openPopup();
}

function resetView() {
  activeId.value = null;
  for (const cafe of LOCATIONS) {
    markers[cafe.id].setIcon(pinIcon(false));
    markers[cafe.id].closePopup();
  }
  const bounds = L.latLngBounds(LOCATIONS.map((cafe) => [cafe.lat, cafe.lng]));
  map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
}

onMounted(() => {
  map = L.map(mapContainer.value, { scrollWheelZoom: false });

  // Load Esri's free World Light Gray base map and street labels directly
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16,
    attribution: 'Tiles &copy; Esri',
  }).addTo(map);

  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 16,
    pane: 'overlayPane',
  }).addTo(map);

  for (const location of LOCATIONS) {
    const marker = L.marker([location.lat, location.lng], {
      icon: pinIcon(false),
      title: location.name,
      alt: location.name,
    }).addTo(map);

    marker.bindPopup(
      `<div class="map-popup">
        <strong>${location.name}</strong>
        <div>${location.address}</div>
        <div class="map-popup-hours">${OPENING_HOURS[0]}<br/>${OPENING_HOURS[1]}</div>
      </div>`,
      { maxWidth: 230 }
    );

    marker.on('click', () => focusCafe(location));
    markers[location.id] = marker;
  }

  const initialCafe = LOCATIONS.find((cafe) => cafe.id === route.query.cafe);
  if (initialCafe) focusCafe(initialCafe);
  else resetView();
});

onBeforeUnmount(() => {
  map?.remove();
  map = null;
});
</script>

<template>
  <section class="page-section">
    <div class="container stack-md">
      <div class="page-head">
        <div>
          <h1 class="page-title">Locations</h1>
          <p class="muted subtitle">Berlin cafés, opening hours and directions.</p>
        </div>
        <button v-if="activeId" type="button" class="btn btn-sm" @click="resetView">Show all cafés</button>
      </div>

      <div class="locations-layout">
        <div class="location-list">
          <article
            v-for="location in LOCATIONS"
            :key="location.id"
            class="location-row"
            :class="{ active: activeId === location.id }"
            @click="focusCafe(location)"
          >
            <div class="row-between">
              <h2 class="card-title">{{ location.name }}</h2>
              <a :href="directionsUrl(location)" target="_blank" rel="noopener noreferrer" class="text-link" @click.stop>
                Directions ↗
              </a>
            </div>
            <p class="location-meta">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z" />
                <circle cx="12" cy="11" r="2" />
              </svg>
              <span>{{ location.address }}</span>
            </p>
            <div class="location-meta location-hours">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <div class="hours-lines">
                <span v-for="line in OPENING_HOURS" :key="line">{{ line }}</span>
              </div>
            </div>
          </article>
        </div>

        <div class="map-shell">
          <div ref="mapContainer" class="map-canvas" aria-label="Interactive map of kofi locations"></div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.locations-layout {
  display: grid;
  grid-template-columns: 1fr 1.35fr;
  gap: 22px;
  align-items: stretch;
}

.location-list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--bg);
  box-shadow: var(--shadow-xs);
}

.location-row {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 20px 18px 20px 20px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  transition: background-color 140ms ease;
}

.location-row::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 14px;
  bottom: 14px;
  width: 2.5px;
  border-radius: var(--radius-full);
  background: transparent;
  transition: background-color 140ms ease;
}

.location-row:last-child {
  border-bottom: none;
}

.location-row:hover,
.location-row.active {
  background: var(--bg-subtle);
}

.location-row.active::before {
  background: var(--text);
}

.location-meta {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  font-size: 13px;
  color: var(--text-muted);
}

.location-meta svg {
  color: var(--text-light);
  flex-shrink: 0;
  margin-top: 3px;
}

.location-hours {
  font-size: 12.5px;
}

.hours-lines {
  display: flex;
  flex-direction: column;
  line-height: 1.45;
}

.map-shell {
  /* Keep Leaflet's internal z-index panes beneath the sticky navbar and cart drawer */
  isolation: isolate;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  overflow: hidden;
  background: var(--bg-subtle);
  box-shadow: var(--shadow-xs);
  height: 480px;
}

.map-canvas {
  width: 100%;
  height: 100%;
}

.map-canvas :deep(.kofi-pin) {
  width: 22px;
  height: 22px;
  border-radius: var(--radius-full);
  background: var(--text);
  border: 2.5px solid var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(15, 15, 15, 0.22);
  transition: transform 200ms ease;
}

.map-canvas :deep(.kofi-pin span) {
  width: 5px;
  height: 5px;
  border-radius: var(--radius-full);
  background: var(--bg);
}

.map-canvas :deep(.kofi-pin.active) {
  transform: scale(1.25);
}

.map-canvas :deep(.leaflet-popup-content-wrapper) {
  border-radius: 10px;
  border: 1px solid var(--border);
  box-shadow: 0 4px 14px rgba(15, 15, 15, 0.1);
}

.map-canvas :deep(.map-popup) {
  min-width: 170px;
  font-size: 12px;
  color: var(--text-muted);
}

.map-canvas :deep(.map-popup strong) {
  display: block;
  font-size: 13px;
  color: var(--text);
  margin-bottom: 2px;
}

.map-canvas :deep(.map-popup-hours) {
  font-size: 11.5px;
  margin-top: 6px;
  line-height: 1.45;
}

@media (max-width: 768px) {
  .locations-layout {
    grid-template-columns: 1fr;
  }
  .map-shell {
    height: 360px;
  }
}
</style>
