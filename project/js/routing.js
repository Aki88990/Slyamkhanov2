const ROUTE_SPEEDS = { foot: 5, bike: 15, car: 30 };
const OSRM_PROFILES = {
  foot: ['https://routing.openstreetmap.de/routed-foot/route/v1',
         'https://router.project-osrm.org/route/v1/foot'],
  bike: ['https://routing.openstreetmap.de/routed-bike/route/v1',
         'https://router.project-osrm.org/route/v1/bike'],
  car:  ['https://routing.openstreetmap.de/routed-car/route/v1',
         'https://router.project-osrm.org/route/v1/driving']
};

let routeFrom = null;
let routeTo   = null;
let routePolylines = [];
let fromMarker = null;
let pickingFromMap = false;

function openRoutePanel()  { document.getElementById('route-panel').classList.add('open'); }
function closeRoutePanel() {
  document.getElementById('route-panel').classList.remove('open');
  cancelPickFromMap();
  clearRouteLines();
}

function fetchWithTimeout(url, ms) {
  return new Promise((resolve, reject) => {
    const ctrl  = new AbortController();
    const timer = setTimeout(() => { ctrl.abort(); reject(new Error('timeout')); }, ms);
    fetch(url, { signal: ctrl.signal })
      .then(r => { clearTimeout(timer); resolve(r); })
      .catch(e => { clearTimeout(timer); reject(e); });
  });
}

async function fetchOSRMRoute(fromLat, fromLng, toLat, toLng, mode) {
  const servers = OSRM_PROFILES[mode] || OSRM_PROFILES.foot;
  const coords  = `${fromLng},${fromLat};${toLng},${toLat}`;
  for (const base of servers) {
    try {
      const url = `${base}/${coords}?overview=full&geometries=geojson&steps=false`;
      const res = await fetchWithTimeout(url, 8000);
      if (!res.ok) continue;
      const data = await res.json();
      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        return data.routes[0];
      }
    } catch(e) { continue; }
  }
  return null;
}

function clearRouteLines() {
  routePolylines.forEach(l => { try { map.removeLayer(l); } catch(e){} });
  routePolylines = [];
  if (routingControl) {
    try {
      if (map.hasLayer(routingControl)) map.removeLayer(routingControl);
    } catch(e) {}
    routingControl = null;
  }
}
function drawRoute(geojsonCoords, color) {
  clearRouteLines();
  const latlngs = geojsonCoords.map(c => [c[1], c[0]]);
  const out = L.polyline(latlngs, { color: '#fff', weight: 10, opacity: 0.5 }).addTo(map);
  const ln  = L.polyline(latlngs, { color, weight: 5, opacity: 1 }).addTo(map);
  routePolylines = [out, ln];
  map.fitBounds(L.latLngBounds(latlngs), { padding: [60, 60], animate: true });
}
function drawStraightLine(from, to, color) {
  clearRouteLines();
  const pts = [[from.lat, from.lng],[to.lat, to.lng]];
  const ln = L.polyline(pts, { color, weight: 4, opacity: 0.8, dashArray: '10,7' }).addTo(map);
  routePolylines = [ln];
  map.fitBounds(L.latLngBounds(pts), { padding: [80,80] });
}

function formatTime(seconds) {
  const m = Math.round(seconds / 60);
  if (m < 60) return m + ' мин';
  const h = Math.floor(m / 60), rem = m % 60;
  return h + ' сағ' + (rem > 0 ? ' ' + rem + ' мин' : '');
}
function estimateTime(distKm, mode) {
  return formatTime(distKm / ROUTE_SPEEDS[mode] * 3600);
}

function useMyLocation() {
  const hint = document.getElementById('pick-map-hint');
  if (hint) hint.style.display = 'none';
  pickingFromMap = false;
  map.off('click', onMapPickClick);
  document.getElementById('route-from-label').textContent = '📡 Анықталуда...';
  if (!navigator.geolocation) {
    setFromPoint(43.2389, 76.8897, 'Алматы орталығы');
    return;
  }
  let done = false;
  const timer = setTimeout(() => {
    if (!done) { done = true; setFromPoint(43.2389, 76.8897, 'Алматы орталығы (үнсіз)'); }
  }, 5000);
  navigator.geolocation.getCurrentPosition(
    pos => {
      if (done) return; done = true; clearTimeout(timer);
      setFromPoint(pos.coords.latitude, pos.coords.longitude, 'Менің орным');
    },
    () => {
      if (done) return; done = true; clearTimeout(timer);
      setFromPoint(43.2389, 76.8897, 'Алматы орталығы');
      toast('📍 Геолокация рұқсат берілмеді — Алматы орталығы қолданылды');
    },
    { enableHighAccuracy: true, timeout: 4500, maximumAge: 60000 }
  );
}

function setFromPoint(lat, lng, label) {
  routeFrom = { lat, lng, label };
  userLatLng = { lat, lng };
  document.getElementById('route-from-label').textContent = label;
  if (fromMarker) try { map.removeLayer(fromMarker); } catch(e){}
  const icon = L.divIcon({
    html: '<div style="width:14px;height:14px;border-radius:50%;background:#2d7cf0;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',
    className: '', iconSize:[14,14], iconAnchor:[7,7]
  });
  fromMarker = L.marker([lat, lng], { icon, zIndexOffset: 900 }).addTo(map);
  const calcBtn = document.getElementById('btn-calc-route');
  if (calcBtn && routeTo) calcBtn.style.display = 'block';
  if (routeTo) recalculateRoute();
}

function startPickFromMap() {
  pickingFromMap = true;
  document.getElementById('pick-map-hint').style.display = 'block';
  map.on('click', onMapPickClick);
  map.getContainer().style.cursor = 'crosshair';
  toast('🖱️ Картаны басып бастапқы нүкте қойыңыз');
}
function cancelPickFromMap() {
  pickingFromMap = false;
  const hint = document.getElementById('pick-map-hint');
  if (hint) hint.style.display = 'none';
  map.off('click', onMapPickClick);
  map.getContainer().style.cursor = '';
}
function onMapPickClick(e) {
  cancelPickFromMap();
  const lat = e.latlng.lat, lng = e.latlng.lng;
  setFromPoint(lat, lng, lat.toFixed(4) + ', ' + lng.toFixed(4));
}

async function buildRouteToPark(parkId, keepPanel) {
  const park = parksData.find(p => p.id === parkId);
  if (!park) return;
  routeTargetId = parkId;
  routeTo = { lat: park.lat, lng: park.lng, label: park.name };

  const mapView = document.getElementById('view-map');
  if (mapView && mapView.style.display === 'none') {
    showView('map');
    await new Promise(r => setTimeout(r, 200));
    map.invalidateSize();
  }
  if (document.body.classList.contains('mode-3d')) toggle3D();

  document.getElementById('route-dest').textContent = park.name;
  openRoutePanel();

  if (!routeFrom) {
    document.getElementById('route-from-label').textContent = '📡 Орын анықталуда...';
    document.getElementById('route-result').innerHTML =
      '<div class="route-loading"><div class="route-spinner"></div>Орын анықталуда...</div>';
    document.getElementById('route-all-modes').style.display = 'none';
    await useMyLocationAsync();
  }

  await recalculateRoute();
}

async function useMyLocationAsync() {
  if (routeFrom) return;
  return new Promise(resolve => {
    if (!navigator.geolocation) {
      setFromPoint(43.2389, 76.8897, 'Алматы орталығы'); resolve(); return;
    }
    let done = false;
    const timer = setTimeout(() => {
      if (!done) { done = true; setFromPoint(43.2389, 76.8897, 'Алматы орталығы'); resolve(); }
    }, 5000);
    navigator.geolocation.getCurrentPosition(
      pos => {
        if (done) return; done = true; clearTimeout(timer);
        setFromPoint(pos.coords.latitude, pos.coords.longitude, 'Менің орным');
        resolve();
      },
      () => {
        if (done) return; done = true; clearTimeout(timer);
        setFromPoint(43.2389, 76.8897, 'Алматы орталығы');
        resolve();
      },
      { enableHighAccuracy: true, timeout: 4500, maximumAge: 60000 }
    );
  });
}

async function recalculateRoute() {
  if (!routeFrom || !routeTo) return;
  const allModesDiv = document.getElementById('route-all-modes');
  const resultDiv   = document.getElementById('route-result');
  const calcBtn     = document.getElementById('btn-calc-route');
  if (calcBtn) calcBtn.style.display = 'none';
  if (allModesDiv) allModesDiv.style.display = 'none';
  if (resultDiv) resultDiv.innerHTML =
    '<div class="route-loading"><div class="route-spinner"></div>3 маршрут есептелуде...</div>';

  const dist = haversineKm(routeFrom.lat, routeFrom.lng, routeTo.lat, routeTo.lng);

  const [footRoute, bikeRoute, carRoute] = await Promise.all([
    fetchOSRMRoute(routeFrom.lat, routeFrom.lng, routeTo.lat, routeTo.lng, 'foot'),
    fetchOSRMRoute(routeFrom.lat, routeFrom.lng, routeTo.lat, routeTo.lng, 'bike'),
    fetchOSRMRoute(routeFrom.lat, routeFrom.lng, routeTo.lat, routeTo.lng, 'car')
  ]);

  const modes = [
    { key: 'foot', ico: '🚶', label: 'Жаяу',     color: '#2d8a56', route: footRoute },
    { key: 'bike', ico: '🚲', label: 'Велосипед', color: '#4a90d9', route: bikeRoute },
    { key: 'car',  ico: '🚗', label: 'Көлік',     color: '#e08c3a', route: carRoute  }
  ];

  window._lastRoutes = {};
  modes.forEach(m => { window._lastRoutes[m.key] = m.route; });

  const active = modes.find(m => m.key === routeMode) || modes[0];
  if (active.route) {
    drawRoute(active.route.geometry.coordinates, active.color);
  } else {
    drawStraightLine(routeFrom, routeTo, active.color);
  }

  if (resultDiv) resultDiv.innerHTML = '';
  if (allModesDiv) {
    allModesDiv.style.display = 'flex';
    allModesDiv.innerHTML = modes.map(m => {
      let km, timeStr, isReal;
      if (m.route) {
        km      = (m.route.distance / 1000).toFixed(1);
        timeStr = formatTime(m.route.duration);
        isReal  = true;
      } else {
        km      = dist.toFixed(1);
        timeStr = estimateTime(dist, m.key);
        isReal  = false;
      }
      const isActive = m.key === routeMode;
      return `<div id="mode-card-${m.key}" onclick="selectRouteMode('${m.key}')" style="
          display:flex;align-items:center;gap:10px;padding:10px 12px;
          border-radius:10px;border:2px solid ${isActive ? m.color : 'var(--border)'};
          background:${isActive ? m.color + '12' : 'var(--bg)'};
          cursor:pointer;transition:.2s;">
        <span style="font-size:22px;flex-shrink:0;">${m.ico}</span>
        <div style="flex:1;">
          <div style="font-size:12px;font-weight:600;color:var(--text);">${m.label}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:1px;">${isReal ? '' : '~'}${km} км${!isReal ? ' · болжам' : ''}</div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-family:'Unbounded',sans-serif;font-size:16px;font-weight:700;
               color:${isActive ? m.color : 'var(--text)'};">${timeStr}</div>
          <div style="font-size:9px;color:var(--muted);text-transform:uppercase;letter-spacing:.3px;">уақыт</div>
        </div>
      </div>`;
    }).join('');
  }

  if (calcBtn) {
    calcBtn.style.display = 'block';
    calcBtn.textContent = '🔄 Қайта есептеу';
  }

  const allFailed = modes.every(m => !m.route);
  if (allFailed) {
    toast('⚠️ Маршруттау сервері жауап бермеді — болжамды уақыт көрсетілді', true);
  }
}

function selectRouteMode(mode) {
  routeMode = mode;
  document.querySelectorAll('.route-mode-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.mode === mode));

  const colors = { foot: '#2d8a56', bike: '#4a90d9', car: '#e08c3a' };
  const color  = colors[mode] || '#2d8a56';
  const route  = window._lastRoutes && window._lastRoutes[mode];
  if (route) {
    drawRoute(route.geometry.coordinates, color);
  } else if (routeFrom && routeTo) {
    drawStraightLine(routeFrom, routeTo, color);
  }

  const allColors = { foot: '#2d8a56', bike: '#4a90d9', car: '#e08c3a' };
  ['foot','bike','car'].forEach(k => {
    const card = document.getElementById('mode-card-' + k);
    if (!card) return;
    const isAct = k === mode;
    const c = allColors[k];
    card.style.borderColor = isAct ? c : 'var(--border)';
    card.style.background  = isAct ? c + '12' : 'var(--bg)';
    const timeEl = card.querySelector('[style*="Unbounded"]');
    if (timeEl) timeEl.style.color = isAct ? c : 'var(--text)';
  });
}

function setRouteMode(mode) { selectRouteMode(mode); }

function setRouteFlavor(flavor) {
  routeFlavor = flavor;
  document.querySelectorAll('.route-flavor').forEach(b =>
    b.classList.toggle('active', b.dataset.flavor === flavor));
  if (routeFrom && routeTo) recalculateRoute();
}

function clearRoute() {
  clearRouteLines();
  if (fromMarker) { try { map.removeLayer(fromMarker); } catch(e){} fromMarker = null; }
  routeFrom = null; routeTo = null; routeTargetId = null;
  window._lastRoutes = {};
  const allModesDiv = document.getElementById('route-all-modes');
  const resultDiv   = document.getElementById('route-result');
  const calcBtn     = document.getElementById('btn-calc-route');
  if (allModesDiv) { allModesDiv.style.display = 'none'; allModesDiv.innerHTML = ''; }
  if (resultDiv)   resultDiv.innerHTML = '';
  if (calcBtn)     calcBtn.style.display = 'none';
  document.getElementById('route-from-label').textContent = '—';
  document.getElementById('route-dest').textContent = '—';
  const clrBtn = document.getElementById('btn-clear-route');
  if (clrBtn) clrBtn.style.display = 'none';
  document.getElementById('route-panel').classList.remove('open');
  cancelPickFromMap();
}

function openRoutePanelDirect() {
  showView('map');
  setTimeout(() => {
    openRoutePanel();
    if (!routeFrom) {
      document.getElementById('route-from-label').textContent = 'Картадан таңдаңыз немесе 📍 басыңыз';
    }
  }, 200);
}
