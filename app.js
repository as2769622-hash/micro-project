/**
 * Application Logic for Indore Tourism & Travel Portal
 * Dual Leaflet Maps, Real-time Filters, Route Calculator, Modal Dialogs, Itinerary Drawer
 */

document.addEventListener('DOMContentLoaded', () => {
  // Global State
  const state = {
    places: INDORE_DATA.places || [],
    activeCategory: 'all',
    activeFilters: new Set(),
    searchQuery: '',
    sortBy: 'recommended',
    itinerary: JSON.parse(localStorage.getItem('indore_my_trip') || '[]'),
    theme: localStorage.getItem('indore_theme') || 'light',
    
    // Maps
    cityMap: null,
    cityLayers: {
      transit: null,
      zones: null,
      metro: null
    },
    touristMap: null,
    touristMarkers: {},
    activeRoutePolyline: null
  };

  // DOM Elements
  const dom = {
    placesContainer: document.getElementById('places-container'),
    categoryTabs: document.getElementById('category-tabs'),
    globalSearchInput: document.getElementById('global-search-input'),
    heroSearchBtn: document.getElementById('hero-search-btn'),
    sortSelect: document.getElementById('sort-select'),
    noResultsMsg: document.getElementById('no-results-message'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    
    // Modal
    placeModal: document.getElementById('place-detail-modal'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    modalPlaceImg: document.getElementById('modal-place-img'),
    modalPlaceCategory: document.getElementById('modal-place-category'),
    modalPlaceTitle: document.getElementById('modal-place-title'),
    modalPlaceHindi: document.getElementById('modal-place-hindi'),
    modalStatTimings: document.getElementById('modal-stat-timings'),
    modalStatEntry: document.getElementById('modal-stat-entry'),
    modalStatDuration: document.getElementById('modal-stat-duration'),
    modalStatPhoto: document.getElementById('modal-stat-photo'),
    modalOverviewText: document.getElementById('modal-overview-text'),
    modalHistoryText: document.getElementById('modal-history-text'),
    modalHighlightsList: document.getElementById('modal-highlights-list'),
    modalLoreText: document.getElementById('modal-lore-text'),
    modalReachText: document.getElementById('modal-reach-text'),
    modalFoodText: document.getElementById('modal-food-text'),
    modalDirectionsBtn: document.getElementById('modal-directions-btn'),
    modalViewMapBtn: document.getElementById('modal-view-map-btn'),
    modalAddItineraryBtn: document.getElementById('modal-add-itinerary-btn'),
    
    // Drawer & Itinerary
    itineraryDrawer: document.getElementById('itinerary-drawer'),
    drawerOverlay: document.getElementById('drawer-overlay'),
    openItineraryBtn: document.getElementById('open-itinerary-btn'),
    closeDrawerBtn: document.getElementById('close-drawer-btn'),
    drawerPlacesContainer: document.getElementById('drawer-places-container'),
    drawerEmptyState: document.getElementById('drawer-empty-state'),
    itineraryCounter: document.getElementById('itinerary-counter'),
    printItineraryBtn: document.getElementById('print-itinerary-btn'),
    clearItineraryBtn: document.getElementById('clear-itinerary-btn'),

    // Food & Itineraries
    foodDishesGrid: document.getElementById('food-dishes-grid'),
    itinerariesGrid: document.getElementById('itineraries-grid'),

    // Map 2 Controls
    mapSearchBox: document.getElementById('map-search-box'),
    routeFromSelect: document.getElementById('route-from-select'),
    routeToSelect: document.getElementById('route-to-select'),
    calculateRouteBtn: document.getElementById('calculate-route-btn'),
    routeResultContainer: document.getElementById('route-result-container'),
    routeDistVal: document.getElementById('route-dist-val'),
    routeTimeVal: document.getElementById('route-time-val'),
    routeTipVal: document.getElementById('route-tip-val'),
    sidebarPlacesList: document.getElementById('sidebar-places-list'),
    mapSpotsCount: document.getElementById('map-spots-count'),

    // Theme
    themeToggleBtn: document.getElementById('theme-toggle-btn')
  };

  /* ==========================================================================
     1. Theme Initialization
     ========================================================================== */
  function initTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    updateThemeIcon();

    dom.themeToggleBtn.addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.theme);
      localStorage.setItem('indore_theme', state.theme);
      updateThemeIcon();
      
      // Update tile layers if initialized
      if (state.cityMap) updateMapTiles(state.cityMap);
      if (state.touristMap) updateMapTiles(state.touristMap);
    });
  }

  function updateThemeIcon() {
    const icon = dom.themeToggleBtn.querySelector('i');
    if (state.theme === 'dark') {
      icon.className = 'fa-solid fa-sun';
      dom.themeToggleBtn.title = 'Switch to Light Mode';
    } else {
      icon.className = 'fa-solid fa-moon';
      dom.themeToggleBtn.title = 'Switch to Dark Mode';
    }
  }

  function updateMapTiles(mapInstance) {
    if (!mapInstance) return;
    // Map tile refresh if needed
    mapInstance.invalidateSize();
  }

  /* ==========================================================================
     2. Render Categories & Secondary Filter Chips
     ========================================================================== */
  function renderCategories() {
    dom.categoryTabs.innerHTML = '';
    INDORE_DATA.categories.forEach(cat => {
      const btn = document.createElement('button');
      btn.className = `category-tab-btn ${cat.id === state.activeCategory ? 'active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.dataset.category = cat.id;
      btn.innerHTML = `<i class="fa-solid fa-${cat.icon}"></i> <span>${cat.label}</span>`;

      btn.addEventListener('click', () => {
        document.querySelectorAll('.category-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.activeCategory = cat.id;
        renderPlaces();
      });

      dom.categoryTabs.appendChild(btn);
    });

    // Secondary Filter Chips (Must-Visit, Free Entry, Open Today, Excursion)
    document.querySelectorAll('.filter-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const filterType = chip.dataset.filter;
        if (state.activeFilters.has(filterType)) {
          state.activeFilters.delete(filterType);
          chip.classList.remove('active');
        } else {
          state.activeFilters.add(filterType);
          chip.classList.add('active');
        }
        renderPlaces();
      });
    });

    // Sorting
    dom.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderPlaces();
    });

    // Search Input
    dom.globalSearchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      renderPlaces();
    });

    dom.heroSearchBtn.addEventListener('click', () => {
      document.getElementById('attractions').scrollIntoView({ behavior: 'smooth' });
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      state.activeCategory = 'all';
      state.activeFilters.clear();
      state.searchQuery = '';
      dom.globalSearchInput.value = '';
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      document.querySelectorAll('.category-tab-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.category === 'all');
      });
      renderPlaces();
    });
  }

  /* ==========================================================================
     3. Render Places Cards
     ========================================================================== */
  function getFilteredPlaces() {
    return state.places.filter(place => {
      // Category filter
      if (state.activeCategory !== 'all' && place.category !== state.activeCategory) {
        return false;
      }

      // Search filter
      if (state.searchQuery) {
        const q = state.searchQuery;
        const matchName = place.name.toLowerCase().includes(q) || place.hindiName.includes(q);
        const matchTagline = place.tagline.toLowerCase().includes(q);
        const matchZone = place.zone.toLowerCase().includes(q);
        const matchOverview = place.overview.toLowerCase().includes(q);
        const matchHighlights = place.highlights.some(h => h.toLowerCase().includes(q));
        if (!matchName && !matchTagline && !matchZone && !matchOverview && !matchHighlights) {
          return false;
        }
      }

      // Secondary chips
      if (state.activeFilters.has('must-visit') && !place.isMustVisit) {
        return false;
      }
      if (state.activeFilters.has('free-entry')) {
        const feeStr = JSON.stringify(place.entryFee).toLowerCase();
        if (!feeStr.includes('free') && !feeStr.includes('0')) {
          return false;
        }
      }
      if (state.activeFilters.has('open-now')) {
        const today = new Date().getDay(); // 0 is Sunday, 1 is Monday
        if (today === 1 && place.openingDays.toLowerCase().includes('closed on monday')) {
          return false;
        }
      }
      if (state.activeFilters.has('excursion') && place.category !== 'excursions') {
        return false;
      }

      return true;
    }).sort((a, b) => {
      if (state.sortBy === 'rating') return b.rating - a.rating;
      if (state.sortBy === 'reviews') return b.reviewsCount - a.reviewsCount;
      if (state.sortBy === 'name') return a.name.localeCompare(b.name);
      // Default: Recommended (Must visit first, then rating)
      return (b.isMustVisit ? 1 : 0) - (a.isMustVisit ? 1 : 0) || b.rating - a.rating;
    });
  }

  function renderPlaces() {
    const filtered = getFilteredPlaces();
    dom.placesContainer.innerHTML = '';

    if (filtered.length === 0) {
      dom.noResultsMsg.style.display = 'block';
      dom.placesContainer.style.display = 'none';
      return;
    }

    dom.noResultsMsg.style.display = 'none';
    dom.placesContainer.style.display = 'grid';

    filtered.forEach(place => {
      const isBookmarked = state.itinerary.some(item => item.id === place.id);
      const card = document.createElement('div');
      card.className = 'place-card';
      card.id = `card-${place.id}`;

      // Badge class
      const badgeClass = `badge-${place.category}`;

      card.innerHTML = `
        <div class="place-card-img-wrapper">
          <img src="${place.thumbnail}" alt="${place.name} Indore" loading="lazy">
          <span class="place-category-badge ${badgeClass}">
            <i class="fa-solid fa-${getCategoryIcon(place.category)}"></i> ${place.categoryLabel}
          </span>
          <span class="place-rating-badge">
            <i class="fa-solid fa-star"></i> ${place.rating.toFixed(1)}
          </span>
        </div>

        <div class="place-card-content">
          <div class="place-card-header">
            <h3 class="place-card-title">${place.name}</h3>
            <span class="place-hindi-title">${place.hindiName}</span>
          </div>

          <span class="place-zone-tag">
            <i class="fa-solid fa-location-dot" style="color: var(--color-brand);"></i> ${place.zone}
          </span>

          <p class="place-card-description">${place.tagline}</p>

          <div class="place-card-specs">
            <div class="spec-item">
              <span class="spec-label"><i class="fa-solid fa-clock"></i> Timings</span>
              <span class="spec-val" title="${place.timings}">${place.timings.split('|')[0]}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label"><i class="fa-solid fa-ticket"></i> Entry Fee</span>
              <span class="spec-val">${place.entryFee.indian || 'Free'}</span>
            </div>
          </div>

          <div class="place-card-actions">
            <button class="btn-card-primary" data-action="view-details" data-id="${place.id}">
              <i class="fa-solid fa-circle-info"></i> Full Details
            </button>
            <button class="btn-card-map" data-action="view-map" data-id="${place.id}" title="Show on Interactive Map">
              <i class="fa-solid fa-map-pin"></i> Map
            </button>
            <button class="btn-card-bookmark ${isBookmarked ? 'bookmarked' : ''}" data-action="toggle-itinerary" data-id="${place.id}" title="${isBookmarked ? 'Remove from Trip' : 'Add to My Trip'}">
              <i class="fa-solid fa-bookmark"></i>
            </button>
          </div>
        </div>
      `;

      // Event Listeners on Card
      card.querySelector('[data-action="view-details"]').addEventListener('click', () => openPlaceModal(place));
      card.querySelector('[data-action="view-map"]').addEventListener('click', () => locatePlaceOnMap(place));
      card.querySelector('[data-action="toggle-itinerary"]').addEventListener('click', (e) => {
        toggleItineraryItem(place);
        e.currentTarget.classList.toggle('bookmarked', state.itinerary.some(item => item.id === place.id));
      });

      dom.placesContainer.appendChild(card);
    });
  }

  function getCategoryIcon(catId) {
    const cat = INDORE_DATA.categories.find(c => c.id === catId);
    return cat ? cat.icon : 'map-pin';
  }

  function getCategoryColor(catId) {
    const colors = {
      heritage: '#d97706',
      spiritual: '#ea580c',
      nature: '#059669',
      food: '#e11d48',
      parks: '#0891b2',
      excursions: '#7c3aed'
    };
    return colors[catId] || '#4f46e5';
  }

  /* ==========================================================================
     4. Modal Details Dialog
     ========================================================================== */
  let currentModalPlace = null;

  function openPlaceModal(place) {
    currentModalPlace = place;
    dom.modalPlaceImg.src = place.heroImage;
    dom.modalPlaceImg.alt = place.name;
    dom.modalPlaceTitle.textContent = place.name;
    dom.modalPlaceHindi.textContent = place.hindiName;
    
    dom.modalPlaceCategory.className = `place-category-badge badge-${place.category}`;
    dom.modalPlaceCategory.innerHTML = `<i class="fa-solid fa-${getCategoryIcon(place.category)}"></i> ${place.categoryLabel}`;

    dom.modalStatTimings.textContent = place.timings;
    dom.modalStatEntry.textContent = place.entryFee.indian || 'Free';
    dom.modalStatDuration.textContent = place.idealDuration;
    dom.modalStatPhoto.textContent = place.photography.includes('Allowed') ? 'Allowed' : 'Restricted';

    dom.modalOverviewText.textContent = place.overview;
    dom.modalHistoryText.textContent = place.history || place.overview;

    dom.modalHighlightsList.innerHTML = place.highlights.map(h => `<li>${h}</li>`).join('');
    dom.modalLoreText.textContent = place.audioStory || "A treasured historic sanctuary with deep roots in Holkar history and Malwa heritage.";
    
    dom.modalReachText.textContent = place.howToReach;
    dom.modalFoodText.textContent = place.nearbyFood;

    // Google Directions link
    dom.modalDirectionsBtn.href = `https://www.google.com/maps/dir/?api=1&destination=${place.coords[0]},${place.coords[1]}`;

    // Add to Itinerary Button State
    const isBookmarked = state.itinerary.some(item => item.id === place.id);
    updateModalItineraryBtn(isBookmarked);

    if (typeof dom.placeModal.showModal === 'function') {
      dom.placeModal.showModal();
    } else {
      dom.placeModal.setAttribute('open', '');
    }
  }

  function updateModalItineraryBtn(isBookmarked) {
    if (isBookmarked) {
      dom.modalAddItineraryBtn.innerHTML = '<i class="fa-solid fa-check"></i> Saved in My Trip';
      dom.modalAddItineraryBtn.style.background = 'var(--color-emerald)';
      dom.modalAddItineraryBtn.style.color = '#fff';
    } else {
      dom.modalAddItineraryBtn.innerHTML = '<i class="fa-solid fa-bookmark"></i> Add to My Trip';
      dom.modalAddItineraryBtn.style.background = 'var(--color-brand-light)';
      dom.modalAddItineraryBtn.style.color = 'var(--color-brand)';
    }
  }

  dom.closeModalBtn.addEventListener('click', () => {
    dom.placeModal.close();
  });

  dom.placeModal.addEventListener('click', (e) => {
    if (e.target === dom.placeModal) {
      dom.placeModal.close();
    }
  });

  dom.modalAddItineraryBtn.addEventListener('click', () => {
    if (currentModalPlace) {
      toggleItineraryItem(currentModalPlace);
      const isBookmarked = state.itinerary.some(item => item.id === currentModalPlace.id);
      updateModalItineraryBtn(isBookmarked);
      renderPlaces(); // Refresh card icon
    }
  });

  dom.modalViewMapBtn.addEventListener('click', () => {
    dom.placeModal.close();
    if (currentModalPlace) {
      locatePlaceOnMap(currentModalPlace);
    }
  });

  /* ==========================================================================
     5. MAP 1: Full Indore City & Transit Map
     ========================================================================== */
  function initFullCityMap() {
    const cityMapContainer = document.getElementById('full-city-map');
    if (!cityMapContainer) return;

    // Indore Center
    state.cityMap = L.map('full-city-map', {
      scrollWheelZoom: false,
      zoomControl: true
    }).setView([22.7250, 75.8600], 12);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a>, &copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(state.cityMap);

    // Transit Hub Markers Layer
    const transitMarkersGroup = L.layerGroup();
    INDORE_DATA.transitNodes.forEach(node => {
      const iconHtml = `
        <div style="background: #4f46e5; color: #fff; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid #fff; box-shadow: 0 3px 8px rgba(0,0,0,0.3);">
          <i class="fa-solid fa-${getTransitIcon(node.type)}" style="font-size: 0.85rem;"></i>
        </div>
      `;
      const customIcon = L.divIcon({
        className: 'city-transit-icon',
        html: iconHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const marker = L.marker(node.coords, { icon: customIcon });
      marker.bindPopup(`
        <div style="padding: 10px; font-family: var(--font-sans);">
          <h4 style="font-size: 0.95rem; font-weight: 700; margin-bottom: 4px; color: #0f172a;">${node.name}</h4>
          <p style="font-size: 0.8rem; color: #475569; margin: 0;">${node.desc}</p>
        </div>
      `);
      transitMarkersGroup.addLayer(marker);
    });

    // City Zones Layer
    const cityZonesGroup = L.layerGroup();
    INDORE_DATA.cityZones.forEach(zone => {
      const circle = L.circle(zone.center, {
        color: zone.color,
        fillColor: zone.color,
        fillOpacity: 0.15,
        radius: zone.radius,
        weight: 2
      });

      circle.bindPopup(`
        <div style="padding: 8px; font-family: var(--font-sans);">
          <h4 style="font-size: 0.95rem; font-weight: 800; color: ${zone.color};">${zone.name}</h4>
          <p style="font-size: 0.8rem; color: #475569; margin: 4px 0 0 0;">${zone.desc}</p>
        </div>
      `);
      cityZonesGroup.addLayer(circle);
    });

    // Indore Metro Ring Yellow Line Simulation Path
    const metroPathCoords = [
      [22.7218, 75.8011], // Airport
      [22.7533, 75.8150], // Gandhi Nagar / Super Corridor
      [22.7750, 75.8450], // TCS / Infosys Junction
      [22.7680, 75.8850], // MR 10
      [22.7533, 75.8937], // Vijay Nagar Square
      [22.7420, 75.8900], // Radisson Square / Ring Road
      [22.7240, 75.8870], // Palasia Square
      [22.7177, 75.8682], // Indore Junction Railway
      [22.7196, 75.8577], // Rajwada Old City
      [22.6845, 75.8625], // Bhawarkua / Rajiv Gandhi Circle
      [22.7218, 75.8011]  // Return Ring to Airport
    ];

    const metroPolyline = L.polyline(metroPathCoords, {
      color: '#eab308',
      weight: 5,
      opacity: 0.85,
      dashArray: '8, 8'
    });
    metroPolyline.bindPopup('<strong style="color: #ca8a04;">Indore Metro Yellow Line (Ring Corridor)</strong><br><span style="font-size: 0.78rem;">Connecting Airport, Super Corridor, MR-10, Vijay Nagar, Palasia, Railway Station & Old City.</span>');

    const metroGroup = L.layerGroup([metroPolyline]);

    // Add all to map initially
    transitMarkersGroup.addTo(state.cityMap);
    cityZonesGroup.addTo(state.cityMap);
    metroGroup.addTo(state.cityMap);

    state.cityLayers.transit = transitMarkersGroup;
    state.cityLayers.zones = cityZonesGroup;
    state.cityLayers.metro = metroGroup;

    // Layer Toggle Buttons
    document.querySelectorAll('.layer-btn[data-layer]').forEach(btn => {
      btn.addEventListener('click', () => {
        const layerKey = btn.dataset.layer;
        const isActive = btn.classList.contains('active');

        if (layerKey === 'all-nodes') {
          if (isActive) {
            btn.classList.remove('active');
            if (state.cityLayers.transit) state.cityMap.removeLayer(state.cityLayers.transit);
            if (state.cityLayers.zones) state.cityMap.removeLayer(state.cityLayers.zones);
            if (state.cityLayers.metro) state.cityMap.removeLayer(state.cityLayers.metro);
            document.querySelectorAll('.layer-btn').forEach(b => b.classList.remove('active'));
          } else {
            btn.classList.add('active');
            state.cityLayers.transit.addTo(state.cityMap);
            state.cityLayers.zones.addTo(state.cityMap);
            state.cityLayers.metro.addTo(state.cityMap);
            document.querySelectorAll('.layer-btn').forEach(b => b.classList.add('active'));
          }
          return;
        }

        if (isActive) {
          btn.classList.remove('active');
          if (layerKey === 'transit') state.cityMap.removeLayer(state.cityLayers.transit);
          if (layerKey === 'zones') state.cityMap.removeLayer(state.cityLayers.zones);
          if (layerKey === 'metro') state.cityMap.removeLayer(state.cityLayers.metro);
        } else {
          btn.classList.add('active');
          if (layerKey === 'transit') state.cityLayers.transit.addTo(state.cityMap);
          if (layerKey === 'zones') state.cityLayers.zones.addTo(state.cityMap);
          if (layerKey === 'metro') state.cityLayers.metro.addTo(state.cityMap);
        }
      });
    });

    document.getElementById('reset-city-map-btn').addEventListener('click', () => {
      state.cityMap.setView([22.7250, 75.8600], 12);
    });
  }

  function getTransitIcon(type) {
    const icons = {
      airport: 'plane-departure',
      railway: 'train',
      bus: 'bus',
      metro: 'train-subway',
      transit: 'arrows-split-up-and-left',
      corridor: 'road'
    };
    return icons[type] || 'location-dot';
  }

  /* ==========================================================================
     6. MAP 2: Dedicated Tourist Places Explorer Map & Route Calculator
     ========================================================================== */
  function initTouristPlacesMap() {
    const touristMapContainer = document.getElementById('tourist-places-map');
    if (!touristMapContainer) return;

    state.touristMap = L.map('tourist-places-map', {
      scrollWheelZoom: false,
      zoomControl: true
    }).setView([22.7196, 75.8577], 11);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a>, &copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(state.touristMap);

    // Populate Marker Pins & Sidebar List
    dom.sidebarPlacesList.innerHTML = '';
    dom.mapSpotsCount.textContent = state.places.length;

    // Populate Route dropdowns
    dom.routeFromSelect.innerHTML = '<option value="">-- Choose Starting Point --</option>';
    dom.routeToSelect.innerHTML = '<option value="">-- Choose Destination --</option>';

    state.places.forEach((place, index) => {
      const color = getCategoryColor(place.category);
      const icon = getCategoryIcon(place.category);

      // Custom Marker Pin
      const pinHtml = `
        <div class="custom-map-pin" style="background: ${color};">
          <i class="fa-solid fa-${icon}"></i>
        </div>
      `;

      const customDivIcon = L.divIcon({
        className: 'tourist-marker-icon',
        html: pinHtml,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -18]
      });

      const marker = L.marker(place.coords, { icon: customDivIcon }).addTo(state.touristMap);

      // Popup Content Card
      const popupHtml = `
        <div class="map-popup-card">
          <img src="${place.thumbnail}" class="map-popup-img" alt="${place.name}">
          <div class="map-popup-body">
            <h4 class="map-popup-title">${place.name}</h4>
            <div class="map-popup-meta">
              <span style="color: #eab308;"><i class="fa-solid fa-star"></i> ${place.rating.toFixed(1)}</span>
              <span>•</span>
              <span>${place.entryFee.indian || 'Free'}</span>
            </div>
            <div class="map-popup-actions">
              <button class="btn-popup-view" data-place-id="${place.id}">
                <i class="fa-solid fa-circle-info"></i> View Details
              </button>
              <a href="https://www.google.com/maps/dir/?api=1&destination=${place.coords[0]},${place.coords[1]}" target="_blank" rel="noopener" class="btn-popup-dir">
                <i class="fa-solid fa-diamond-turn-right"></i> Navigate
              </a>
            </div>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);

      marker.on('popupopen', () => {
        const viewBtn = document.querySelector(`.btn-popup-view[data-place-id="${place.id}"]`);
        if (viewBtn) {
          viewBtn.addEventListener('click', () => openPlaceModal(place));
        }
      });

      state.touristMarkers[place.id] = marker;

      // Sidebar item
      const sideItem = document.createElement('div');
      sideItem.className = 'sidebar-place-item';
      sideItem.dataset.id = place.id;
      sideItem.innerHTML = `
        <div class="sidebar-place-info">
          <strong>${place.name}</strong>
          <span><i class="fa-solid fa-tag" style="color: ${color};"></i> ${place.categoryLabel}</span>
        </div>
        <span style="font-size: 0.78rem; font-weight: 700; color: #fbbf24;"><i class="fa-solid fa-star"></i> ${place.rating}</span>
      `;

      sideItem.addEventListener('click', () => {
        document.querySelectorAll('.sidebar-place-item').forEach(i => i.classList.remove('active'));
        sideItem.classList.add('active');
        state.touristMap.setView(place.coords, 14, { animate: true });
        marker.openPopup();
      });

      dom.sidebarPlacesList.appendChild(sideItem);

      // Route dropdown options
      const optFrom = document.createElement('option');
      optFrom.value = place.id;
      optFrom.textContent = `${place.name} (${place.zone})`;
      if (index === 0) optFrom.selected = true; // Default Rajwada
      dom.routeFromSelect.appendChild(optFrom);

      const optTo = document.createElement('option');
      optTo.value = place.id;
      optTo.textContent = `${place.name} (${place.zone})`;
      if (index === 3) optTo.selected = true; // Default Sarafa
      dom.routeToSelect.appendChild(optTo);
    });

    // Map Search Filter
    dom.mapSearchBox.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll('.sidebar-place-item').forEach(item => {
        const placeId = item.dataset.id;
        const place = state.places.find(p => p.id === placeId);
        if (place) {
          const match = place.name.toLowerCase().includes(q) || place.categoryLabel.toLowerCase().includes(q);
          item.style.display = match ? 'flex' : 'none';
        }
      });
    });

    // Route Calculator Listener
    dom.calculateRouteBtn.addEventListener('click', calculateAndDrawRoute);
  }

  function calculateAndDrawRoute() {
    const fromId = dom.routeFromSelect.value;
    const toId = dom.routeToSelect.value;

    if (!fromId || !toId) {
      alert('Please select both a start location and destination.');
      return;
    }

    if (fromId === toId) {
      alert('Start location and destination must be different!');
      return;
    }

    const placeA = state.places.find(p => p.id === fromId);
    const placeB = state.places.find(p => p.id === toId);

    if (!placeA || !placeB) return;

    // Calculate Distance (Haversine + City Road Multiplier ~1.3)
    const straightDistKm = calculateHaversineDistance(placeA.coords[0], placeA.coords[1], placeB.coords[0], placeB.coords[1]);
    const estRoadDistKm = (straightDistKm * 1.32).toFixed(1);
    
    // Average city speed: 25 km/h for city, 50 km/h for highway excursions
    const avgSpeed = (estRoadDistKm > 30) ? 50 : 26;
    const driveMinutes = Math.round((estRoadDistKm / avgSpeed) * 60) + 5;

    // Display Results
    dom.routeDistVal.textContent = `${estRoadDistKm} km`;
    dom.routeTimeVal.textContent = `${driveMinutes} mins`;
    dom.routeTipVal.innerHTML = `
      <strong>From:</strong> ${placeA.name} <br>
      <strong>To:</strong> ${placeB.name} <br>
      <span style="color: var(--color-emerald);"><i class="fa-solid fa-lightbulb"></i> Recommended Route via ${estRoadDistKm > 30 ? 'Expressway / Highway' : 'AB Road / Ring Road Corridor'}</span>
    `;
    dom.routeResultContainer.classList.add('visible');

    // Draw Route Polyline on Tourist Map
    if (state.activeRoutePolyline) {
      state.touristMap.removeLayer(state.activeRoutePolyline);
    }

    // Midpoint curved representation
    const midLat = (placeA.coords[0] + placeB.coords[0]) / 2 + 0.005;
    const midLng = (placeA.coords[1] + placeB.coords[1]) / 2 - 0.005;

    const routePath = [
      placeA.coords,
      [midLat, midLng],
      placeB.coords
    ];

    state.activeRoutePolyline = L.polyline(routePath, {
      color: '#059669',
      weight: 5,
      opacity: 0.9,
      dashArray: '6, 8'
    }).addTo(state.touristMap);

    // Fit bounds to show route
    const bounds = L.latLngBounds([placeA.coords, placeB.coords]);
    state.touristMap.fitBounds(bounds, { padding: [60, 60], animate: true });

    // Open Start Popup
    if (state.touristMarkers[placeA.id]) {
      state.touristMarkers[placeA.id].openPopup();
    }
  }

  function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function locatePlaceOnMap(place) {
    const mapSection = document.getElementById('tourist-map-section');
    mapSection.scrollIntoView({ behavior: 'smooth' });

    setTimeout(() => {
      if (state.touristMap && state.touristMarkers[place.id]) {
        state.touristMap.setView(place.coords, 14, { animate: true });
        state.touristMarkers[place.id].openPopup();

        // Highlight in sidebar list
        document.querySelectorAll('.sidebar-place-item').forEach(i => {
          i.classList.toggle('active', i.dataset.id === place.id);
        });
      }
    }, 600);
  }

  /* ==========================================================================
     7. Render Food Guide Section
     ========================================================================== */
  function renderFoodGuide() {
    dom.foodDishesGrid.innerHTML = '';
    INDORE_DATA.foodGuide.forEach(dish => {
      const card = document.createElement('div');
      card.className = 'food-dish-card';
      card.innerHTML = `
        <div class="dish-header">
          <div>
            <h4 class="dish-title">${dish.name}</h4>
            <span style="font-size: 0.82rem; color: var(--color-brand); font-weight: 600;">${dish.hindi}</span>
          </div>
          <div class="dish-veg-badge" title="${dish.isVeg ? '100% Pure Vegetarian' : 'Non-Vegetarian'}" style="${dish.isVeg ? '' : 'border-color: #e11d48;'}">
            ${dish.isVeg ? '' : '<span style="width: 8px; height: 8px; border-radius: 50%; background: #e11d48; display: block;"></span>'}
          </div>
        </div>

        <p class="dish-desc">${dish.description}</p>

        <div class="dish-meta-info">
          <div style="margin-bottom: 4px;">
            <strong><i class="fa-solid fa-store"></i> Legendary Spots:</strong> ${dish.bestPlaces}
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
            <span><i class="fa-solid fa-clock"></i> ${dish.timings}</span>
            <span style="font-weight: 700; color: var(--color-emerald);">${dish.approxCost}</span>
          </div>
        </div>
      `;
      dom.foodDishesGrid.appendChild(card);
    });
  }

  /* ==========================================================================
     8. Render Itineraries
     ========================================================================== */
  function renderItineraries() {
    dom.itinerariesGrid.innerHTML = '';
    INDORE_DATA.itineraries.forEach(itin => {
      const card = document.createElement('div');
      card.className = 'itinerary-card';

      let timelineHtml = '';
      if (itin.stops) {
        timelineHtml = `
          <ul class="itinerary-timeline">
            ${itin.stops.map(s => `
              <li class="timeline-step">
                <strong>${s.time} — ${s.title}</strong>
                <span>${s.desc}</span>
              </li>
            `).join('')}
          </ul>
        `;
      } else {
        timelineHtml = `
          <div style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px;">
            <p style="margin-bottom: 10px;"><strong>Day 1:</strong> ${itin.day1}</p>
            <p style="margin-bottom: 10px;"><strong>Day 2:</strong> ${itin.day2}</p>
            ${itin.day3 ? `<p><strong>Day 3:</strong> ${itin.day3}</p>` : ''}
          </div>
        `;
      }

      card.innerHTML = `
        <span class="itinerary-badge"><i class="fa-solid fa-clock"></i> ${itin.duration}</span>
        <h3 class="itinerary-title">${itin.title}</h3>
        <p class="itinerary-sub">${itin.subtitle}</p>
        ${timelineHtml}
        <div style="margin-top: auto; font-size: 0.8rem; font-weight: 700; color: var(--color-brand); border-top: 1px dashed var(--border-color); padding-top: 12px;">
          <i class="fa-solid fa-users"></i> Best For: ${itin.bestFor}
        </div>
      `;
      dom.itinerariesGrid.appendChild(card);
    });
  }

  /* ==========================================================================
     9. Custom Itinerary / Trip Planner Drawer
     ========================================================================== */
  function toggleItineraryItem(place) {
    const idx = state.itinerary.findIndex(item => item.id === place.id);
    if (idx >= 0) {
      state.itinerary.splice(idx, 1);
    } else {
      state.itinerary.push({
        id: place.id,
        name: place.name,
        hindi: place.hindiName,
        category: place.categoryLabel,
        timings: place.timings,
        zone: place.zone,
        coords: place.coords
      });
    }

    localStorage.setItem('indore_my_trip', JSON.stringify(state.itinerary));
    updateItineraryDrawer();
  }

  function updateItineraryDrawer() {
    dom.itineraryCounter.textContent = state.itinerary.length;
    dom.drawerPlacesContainer.innerHTML = '';

    if (state.itinerary.length === 0) {
      dom.drawerEmptyState.style.display = 'block';
      dom.drawerPlacesContainer.appendChild(dom.drawerEmptyState);
      return;
    }

    dom.drawerEmptyState.style.display = 'none';

    state.itinerary.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'drawer-item';
      row.innerHTML = `
        <div>
          <span style="font-size: 0.72rem; font-weight: 800; color: var(--color-brand); text-transform: uppercase;">Stop ${idx + 1}</span>
          <h4 style="font-size: 0.92rem; font-weight: 700; color: var(--text-primary); margin: 2px 0;">${item.name}</h4>
          <span style="font-size: 0.75rem; color: var(--text-muted);"><i class="fa-solid fa-location-dot"></i> ${item.zone}</span>
        </div>
        <button class="btn-icon" data-remove-id="${item.id}" title="Remove stop" style="color: var(--color-ruby); width: 32px; height: 32px;">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      `;

      row.querySelector('[data-remove-id]').addEventListener('click', () => {
        const place = state.places.find(p => p.id === item.id);
        if (place) toggleItineraryItem(place);
        renderPlaces();
      });

      dom.drawerPlacesContainer.appendChild(row);
    });
  }

  dom.openItineraryBtn.addEventListener('click', () => {
    dom.itineraryDrawer.classList.add('open');
    dom.drawerOverlay.classList.add('visible');
  });

  dom.closeDrawerBtn.addEventListener('click', () => {
    dom.itineraryDrawer.classList.remove('open');
    dom.drawerOverlay.classList.remove('visible');
  });

  dom.drawerOverlay.addEventListener('click', () => {
    dom.itineraryDrawer.classList.remove('open');
    dom.drawerOverlay.classList.remove('visible');
  });

  dom.clearItineraryBtn.addEventListener('click', () => {
    if (confirm('Clear all saved places in your custom trip?')) {
      state.itinerary = [];
      localStorage.removeItem('indore_my_trip');
      updateItineraryDrawer();
      renderPlaces();
    }
  });

  dom.printItineraryBtn.addEventListener('click', () => {
    if (state.itinerary.length === 0) {
      alert('Please add at least one tourist spot to your trip before printing.');
      return;
    }
    window.print();
  });

  /* ==========================================================================
     10. Mobile Menu Toggle
     ========================================================================== */
  const mobileMenuBtn = document.getElementById('mobile-menu-toggle');
  const navLinks = document.querySelector('.nav-links');

  mobileMenuBtn.addEventListener('click', () => {
    const isVisible = navLinks.style.display === 'flex';
    if (isVisible) {
      navLinks.style.display = '';
    } else {
      navLinks.style.display = 'flex';
      navLinks.style.flexDirection = 'column';
      navLinks.style.position = 'absolute';
      navLinks.style.top = 'var(--header-height)';
      navLinks.style.left = '0';
      navLinks.style.width = '100%';
      navLinks.style.background = 'var(--bg-glass)';
      navLinks.style.backdropFilter = 'blur(16px)';
      navLinks.style.padding = '20px';
      navLinks.style.borderBottom = '1px solid var(--border-color)';
    }
  });

  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 768) {
        navLinks.style.display = '';
      }
    });
  });

  // Footer Links Filter delegation
  document.querySelectorAll('.footer-links a[data-filter]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const filter = link.dataset.filter;
      state.activeCategory = filter;
      document.querySelectorAll('.category-tab-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.category === filter);
      });
      renderPlaces();
      document.getElementById('attractions').scrollIntoView({ behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.footer-links a[data-place]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const placeId = link.dataset.place;
      const place = state.places.find(p => p.id === placeId);
      if (place) {
        openPlaceModal(place);
      }
    });
  });

  /* ==========================================================================
     Initialization Sequence
     ========================================================================== */
  initTheme();
  renderCategories();
  renderPlaces();
  renderFoodGuide();
  renderItineraries();
  updateItineraryDrawer();

  // Initialize Maps with slight delay for layout compute
  setTimeout(() => {
    initFullCityMap();
    initTouristPlacesMap();
  }, 100);
});
