renderUserBadge();
showView('dashboard');
renderDashboardCharts();

document.getElementById('ntab-map').addEventListener('click',()=>{
  setTimeout(()=>{map.invalidateSize();renderMapView();},120);
});
document.getElementById('lnav-map').addEventListener('click',()=>{
  setTimeout(()=>{map.invalidateSize();renderMapView();},120);
});

setTimeout(()=>{
  map.invalidateSize();
  renderMapView();
},500);

let activeFilter = 'all';

function setFilter(type, btn) {
    activeFilter = type;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderParkList();
    renderMapView();
}

function filterParks() {
    const q = (document.getElementById('nav-search-input') || {}).value || '';
    const si = document.getElementById('search-input');
    if (si) si.value = q;
    renderParkList();
    renderMapView();
}

function toggleFavorite(id, e) {
    if (e) e.stopPropagation();
    const park = parksData.find(p => p.id === id);
    if (!park) return;
    if (favorites.has(id)) {
        favorites.delete(id);
        toast('☆ Таңдаулыдан алынды');
    } else {
        favorites.add(id);
        toast('⭐ Таңдаулыға қосылды');
    }
    saveFavorites();
    renderParkList();
    if (currentDetailId === id) renderDetailPanel(id);
}

function flyTo(id) {
    const park = parksData.find(p => p.id === id);
    if (!park) return;
    if (document.body.classList.contains('mode-3d') && map3d) {
        map3d.flyTo({ center: [park.lng, park.lat], zoom: 16.5, pitch: 60, bearing: -20, speed: 1.2 });
    } else {
        map.flyTo([park.lat, park.lng], 16, { duration: 1 });
    }
}

function fitAllMarkers() {
    if (!parksData.length) return;
    if (document.body.classList.contains('mode-3d') && map3d) {
        const bounds = new maplibregl.LngLatBounds();
        parksData.forEach(p => bounds.extend([p.lng, p.lat]));
        map3d.fitBounds(bounds, { padding: 60, pitch: 50 });
    } else {
        const bounds = L.latLngBounds(parksData.map(p => [p.lat, p.lng]));
        map.fitBounds(bounds, { padding: [40, 40] });
    }
    closeDetailPanel();
}

function clearAllParks() {
    if (!confirm('Барлық деректерді өшіресіз бе?')) return;
    parksData = []; saveData(); renderMapView(); renderParkList();
    closeDetailPanel();
    toast('Барлық деректер өшірілді', true);
}

function restoreDefaults() {
    if (!confirm('Үлгі деректерін қалпына келтіресіз бе?')) return;
    parksData = JSON.parse(JSON.stringify(DEFAULTS));
    parksData.forEach(migratePark);
    saveData(); renderMapView(); renderParkList();
    closeDetailPanel();
    toast('✓ ' + DEFAULTS.length + ' үлгі нысан қалпына келтірілді');
}

async function copyCoords(id) {
    const park = parksData.find(p => p.id === id);
    if (!park) return;
    const text = park.lat.toFixed(6) + ', ' + park.lng.toFixed(6);
    try {
        await navigator.clipboard.writeText(text);
        toast('📋 Координаттар көшірілді: ' + text);
    } catch {
        toast('Көшіру мүмкін болмады', true);
    }
}

async function sharePark(id) {
    const park = parksData.find(p => p.id === id);
    if (!park) return;
    const text = '🌳 ' + park.name + '\n📍 ' + park.lat.toFixed(5) + ', ' + park.lng.toFixed(5) + '\n🗺 https://maps.google.com/?q=' + park.lat + ',' + park.lng;
    if (navigator.share) {
        try { await navigator.share({ title: park.name, text }); return; } catch {}
    }
    try { await navigator.clipboard.writeText(text); toast('📤 Ақпарат көшірілді'); }
    catch { toast('Бөлісу мүмкін болмады', true); }
}

function renderParkList() {
    const container = document.getElementById('park-list');
    if (!container) return;
    const search = (document.getElementById('search-input') || {}).value || '';
    const sq = search.toLowerCase();

    const filtered = parksData.filter(p => {
        let mt;
        if (activeFilter === 'all') mt = true;
        else if (activeFilter === 'fav') mt = favorites.has(p.id);
        else mt = p.type === activeFilter;
        const ms = !sq || p.name.toLowerCase().includes(sq);
        return mt && ms;
    });

    if (userLatLng) filtered.sort((a, b) => haversineKm(userLatLng.lat,userLatLng.lng,a.lat,a.lng) - haversineKm(userLatLng.lat,userLatLng.lng,b.lat,b.lng));

    const s1 = document.getElementById('stat-total');
    const s2 = document.getElementById('stat-area');
    const s3 = document.getElementById('stat-good');
    if (s1) s1.textContent = parksData.length;
    if (s2) s2.textContent = parksData.reduce((s,p)=>s+(p.area||0),0).toFixed(0);
    if (s3) s3.textContent = parksData.filter(p=>p.status==='good').length;

    if (!filtered.length) {
        container.innerHTML = '<div style="text-align:center;padding:30px 16px;color:var(--muted);"><div style="font-size:32px;margin-bottom:8px;">🌿</div><div style="font-size:12px;">' + (activeFilter==='fav'?'Таңдаулы нысандар жоқ':'Нысандар табылмады') + '</div></div>';
        return;
    }

    container.innerHTML = filtered.map(park => {
        const isFav = favorites.has(park.id);
        const idx = computeIndex(park);
        const dist = userLatLng ? haversineKm(userLatLng.lat,userLatLng.lng,park.lat,park.lng) : null;
        const fc = (park.flags||[]).length;
        const cc = (park.complaints||[]).filter(c=>c.status!=='resolved').length;
        const typeIco = {park:'🌳',square:'🏛',alley:'🌿',forest:'🌲',garden:'🌺'}[park.type]||'🌳';
        return '<div class="park-card type-' + park.type + '" id="card-' + park.id + '" onclick="openDetailPanel(' + park.id + ')">' +
            '<button class="card-star ' + (isFav?'fav':'') + '" onclick="toggleFavorite(' + park.id + ',event)">' + (isFav?'★':'☆') + '</button>' +
            '<div class="card-name">' + park.name + '</div>' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-top:5px;">' +
            '<span style="font-size:10px;padding:2px 7px;border-radius:10px;background:var(--pale);color:var(--leaf);">' + typeIco + ' ' + (typeLabel[park.type]||park.type) + '</span>' +
            (park.area ? '<span style="font-size:10px;color:var(--muted);">📐 ' + park.area + ' га</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:6px;align-items:center;margin-top:5px;">' +
            '<span class="index-badge" style="background:' + indexColor(idx) + '20;color:' + indexColor(idx) + '">' + idx + '/100</span>' +
            (fc ? '<span style="font-size:10px;color:var(--red);background:#ffeaea;padding:1px 6px;border-radius:8px;">🚩 ' + fc + '</span>' : '') +
            (cc ? '<span style="font-size:10px;color:var(--orange);background:#fff4e0;padding:1px 6px;border-radius:8px;">📩 ' + cc + '</span>' : '') +
            (dist!==null ? '<span style="font-size:10px;color:var(--leaf);margin-left:auto;">📏 ' + formatDist(dist) + '</span>' : '') +
            '</div>' +
            '</div>';
    }).join('');
}

function highlightCard(id) {
    document.querySelectorAll('.park-card').forEach(c => c.classList.remove('highlighted'));
    const card = document.getElementById('card-' + id);
    if (card) { card.classList.add('highlighted'); card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
}

const _origOpenDetail = openDetailPanel;
const _origRender = renderMapView;

const _baseRenderMapView = renderMapView;
renderMapView = function() {
    _baseRenderMapView();
    renderParkList();
};

document.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && document.getElementById('modal-overlay').classList.contains('open')) {
        saveModal();
    }
});

const navSearch = document.getElementById('nav-search-input');
if (navSearch) {
    navSearch.addEventListener('input', function() {
        const si = document.getElementById('search-input');
        if (si) { si.value = this.value; renderParkList(); }
    });
}

const origShowView = showView;

renderParkList();

function toggleParkSidebar() {
    const sidebar = document.getElementById('park-sidebar');
    const btn = document.getElementById('btn-toggle-sidebar');
    if (!sidebar) return;
    if (sidebar.style.display === 'none') {
        sidebar.style.display = 'flex';
        if (btn) btn.classList.add('active');
    } else {
        sidebar.style.display = 'none';
        if (btn) btn.classList.remove('active');
    }
    setTimeout(() => map && map.invalidateSize(), 100);
}

const ALL_VIEWS = ['map','dashboard','ecology','news','complaints','users','settings'];

showView = function(v) {
    ALL_VIEWS.forEach(id => {
        const el = document.getElementById('view-' + id);
        if (!el) return;
        el.style.display = (id === v) ? 'flex' : 'none';
    });
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
    const ntab = document.getElementById('ntab-' + v);
    if (ntab) ntab.classList.add('active');
    document.querySelectorAll('.lnav-item').forEach(b => b.classList.remove('active'));
    const lnav = document.getElementById('lnav-' + v);
    if (lnav) lnav.classList.add('active');
    if (v === 'map') setTimeout(() => { map && map.invalidateSize(); renderParkList(); }, 120);
    else if (v === 'dashboard') renderDashboardCharts();
    else if (v === 'ecology') renderEcologyView();
    else if (v === 'news') renderNewsView();
    else if (v === 'complaints') renderComplaintsView();
    else if (v === 'users') renderUsersView();
    else if (v === 'settings') renderSettingsView();
};

let ecoActiveTab = 'overview';
let ecoLineChart=null,ecoDonutChart=null,ecoTrendG=null,ecoTrendA=null,ecoTrendT=null,ecoTrendAr=null,ecoCompChart=null;

function setEcoTab(tab) {
    ecoActiveTab = tab;
    ['overview','index','trends','compare'].forEach(t => {
        const el = document.getElementById('eco-content-' + t);
        if (el) el.style.display = t === tab ? 'block' : 'none';
        const btn = document.getElementById('eco-tab-' + t);
        if (btn) btn.classList.toggle('active', t === tab);
    });
    document.querySelectorAll('.lnav-sub-item').forEach(b => b.classList.remove('active'));
    if (tab === 'overview') renderEcoOverview();
    else if (tab === 'index') renderEcoIndex();
    else if (tab === 'trends') renderEcoTrends();
    else if (tab === 'compare') renderEcoCompare();
}

function renderEcologyView() {
    const scores = parksData.map(p => computeIndex(p));
    const avg = Math.round(scores.reduce((a,b) => a+b, 0) / scores.length);
    const el = document.getElementById('eco-avg');
    if (el) { el.textContent = avg; el.style.color = indexColor(avg); }
    setEcoTab(ecoActiveTab);
}

function renderEcoOverview() {
    const months = ['Қаң','Ақп','Нау','Сәу','Мам','Мау','Шіл','Там','Қыр','Қаз','Қар','Жел'];
    const scores = parksData.map(p => computeIndex(p));
    const avg = Math.round(scores.reduce((a,b) => a+b, 0) / scores.length);
    const lineData = months.map((_,i) => Math.round(avg - 8 + Math.sin(i*0.8)*6 + i*0.3));
    const lc = document.getElementById('eco-line-chart');
    if (lc) {
        if (ecoLineChart) ecoLineChart.destroy();
        ecoLineChart = new Chart(lc, {
            type: 'line',
            data: { labels: months, datasets: [{ data: lineData, borderColor: '#2d8a56', backgroundColor: 'rgba(45,138,86,.1)', fill: true, tension: 0.4, pointBackgroundColor: '#2d8a56', pointRadius: 3 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 40, max: 100, ticks: { font: { size: 10 } } }, x: { grid: { display: false }, ticks: { font: { size: 10 } } } } }
        });
    }
    const vg=scores.filter(s=>s>=81).length, g=scores.filter(s=>s>=61&&s<81).length,
          m=scores.filter(s=>s>=41&&s<61).length, p=scores.filter(s=>s>=21&&s<41).length, vp=scores.filter(s=>s<21).length;
    const dc = document.getElementById('eco-donut-chart');
    if (dc) {
        if (ecoDonutChart) ecoDonutChart.destroy();
        ecoDonutChart = new Chart(dc, {
            type: 'doughnut',
            data: { labels: ['Өте жақсы','Жақсы','Қанағ.','Нашар','Өте нашар'], datasets: [{ data: [vg,g,m,p,vp], backgroundColor: ['#1a7a40','#4caf7d','#c4a020','#e08c3a','#e05252'], borderWidth: 0 }] },
            options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false } } }
        });
    }
    const dl = document.getElementById('eco-donut-legend');
    if (dl) dl.innerHTML = [['#1a7a40','Өте жақсы (81-100)',vg],['#4caf7d','Жақсы (61-80)',g],['#c4a020','Қанағ. (41-60)',m],['#e08c3a','Нашар (21-40)',p],['#e05252','Өте нашар (0-20)',vp]].map(c=>`<span style="display:flex;align-items:center;gap:5px;"><span style="width:8px;height:8px;border-radius:2px;background:${c[0]};flex-shrink:0"></span><span style="font-size:10px;color:var(--muted)">${c[1]}</span><strong style="font-size:10px;margin-left:auto;">${c[2]}</strong></span>`).join('');
}

function renderEcoIndex() {
    const list = document.getElementById('eco-index-list');
    if (!list) return;
    const sorted = [...parksData].map(p => ({...p, _idx: computeIndex(p)})).sort((a,b) => b._idx - a._idx);
    list.innerHTML = sorted.map((p, i) => `<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:8px;cursor:pointer;margin-bottom:3px;transition:.15s;" onmouseover="this.style.background='var(--bg)'" onmouseout="this.style.background=''" onclick="showView('map');setTimeout(()=>openDetailPanel(${p.id}),200)">
        <span style="font-family:'Unbounded',sans-serif;font-size:12px;color:var(--muted);width:22px;text-align:right;">${i+1}</span>
        <span style="font-size:18px;">${p.type==='park'?'🌳':p.type==='forest'?'🌲':p.type==='garden'?'🌺':p.type==='square'?'🏛':'🌿'}</span>
        <div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:500;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.name}</div><div style="font-size:11px;color:var(--muted);">${typeLabel[p.type]||p.type}${p.area?' · '+p.area+' га':''}</div></div>
        <div style="text-align:right;flex-shrink:0;"><span style="font-family:'Unbounded',sans-serif;font-size:14px;font-weight:700;color:${indexColor(p._idx)}">${p._idx}</span><div style="font-size:10px;color:var(--muted);">/100</div></div>
        <div style="width:70px;height:6px;background:var(--bg);border-radius:3px;overflow:hidden;"><div style="height:100%;width:${p._idx}%;background:${indexColor(p._idx)};border-radius:3px;"></div></div>
    </div>`).join('');
}

function renderEcoTrends() {
    const years = ['2020','2021','2022','2023','2024'];
    const defs = [
        {id:'eco-trend-green', data:[28,30,31,33,34], color:'#2d8a56', type:'line', ref:'ecoTrendG'},
        {id:'eco-trend-aqi',   data:[52,49,47,44,42], color:'#4a90d9', type:'line', ref:'ecoTrendA'},
        {id:'eco-trend-trees', data:[180,240,320,450,580], color:'#e08c3a', type:'bar', ref:'ecoTrendT'},
        {id:'eco-trend-area',  data:[6200,6380,6520,6680,6724], color:'#9c6fd6', type:'bar', ref:'ecoTrendAr'},
    ];
    defs.forEach(d => {
        const canvas = document.getElementById(d.id);
        if (!canvas) return;
        const chart = new Chart(canvas, {
            type: d.type,
            data: { labels: years, datasets: [{ data: d.data, borderColor: d.color, backgroundColor: d.type==='bar'?d.color+'80':d.color+'20', fill: d.type==='line', tension: 0.4, borderWidth: 2 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { font: { size: 10 } } }, x: { grid: { display: false }, ticks: { font: { size: 10 } } } } }
        });
    });
}

function renderEcoCompare() {
    const districts = [{name:'Медеу',val:78},{name:'Бостандық',val:76},{name:'Алмалы',val:72},{name:'Наурызбай',val:68},{name:'Ауэзов',val:64},{name:'Жетісу',val:61},{name:'Түрксіб',val:58}];
    const canvas = document.getElementById('eco-compare-chart');
    if (canvas) {
        if (ecoCompChart) ecoCompChart.destroy();
        ecoCompChart = new Chart(canvas, {
            type: 'bar',
            data: { labels: districts.map(d=>d.name), datasets: [{ data: districts.map(d=>d.val), backgroundColor: districts.map(d=>indexColor(d.val)+'cc'), borderColor: districts.map(d=>indexColor(d.val)), borderWidth: 1.5, borderRadius: 6 }] },
            options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { min: 40, max: 100 }, y: { ticks: { font: { size: 11 } } } } }
        });
    }
    const typeGrid = document.getElementById('eco-type-compare');
    if (typeGrid) {
        const types = [{type:'park',ico:'🌳'},{type:'forest',ico:'🌲'},{type:'garden',ico:'🌺'},{type:'square',ico:'🏛'},{type:'alley',ico:'🌿'}];
        typeGrid.innerHTML = types.map(t => {
            const parks = parksData.filter(p => p.type === t.type);
            if (!parks.length) return '';
            const avg = Math.round(parks.map(p => computeIndex(p)).reduce((a,b)=>a+b,0) / parks.length);
            return `<div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:12px;text-align:center;"><div style="font-size:24px;margin-bottom:4px;">${t.ico}</div><div style="font-family:'Unbounded',sans-serif;font-size:16px;font-weight:700;color:${indexColor(avg)}">${avg}</div><div style="font-size:11px;color:var(--muted);margin-top:2px;">${typeLabel[t.type]||t.type}<br><span style="color:var(--muted)">${parks.length} нысан</span></div></div>`;
        }).join('');
    }
}

const NEWS_DATA = [
    {id:1,cat:'event',ico:'🌱',title:'Жаңа саябақ ашылды',desc:'Алатау ауданында жаңа саябақ пайдаланушыларға берілді. Велосипед жолдары, фонтан және ойын алаңы бар.',date:'30.05.2024',tag:'Іс-шара',tagColor:'#2d8a56'},
    {id:2,cat:'event',ico:'🌳',title:'Ағаш отырғызу акциясы',desc:'Қалалық акцияға 1200-ден астам адам қатысты. Жалпы 5000-нан астам ағаш отырғызылды.',date:'25.05.2024',tag:'Іс-шара',tagColor:'#2d8a56'},
    {id:3,cat:'eco',ico:'💨',title:'Ауа сапасы жақсарды',desc:'Соңғы айда ауа сапасының нақты жақсарғаны байқалды. AQI 52-ден 42-ге дейін төмендеді.',date:'20.05.2024',tag:'Экология',tagColor:'#4a90d9'},
    {id:4,cat:'infra',ico:'🚿',title:'Суару жүйесі жаңартылды',desc:'Орталық саябақтың суару жүйесі жаңартылды. Су тиімділігі 30%-ға артты.',date:'15.05.2024',tag:'Инфрақұрылым',tagColor:'#9c6fd6'},
    {id:5,cat:'eco',ico:'📊',title:'Жылдық экологиялық есеп',desc:'2023 жылдың қорытынды есебі жарияланды. Жасылдану 1.8%-ға артқаны анықталды.',date:'10.05.2024',tag:'Экология',tagColor:'#4a90d9'},
    {id:6,cat:'event',ico:'🎪',title:'Экология күні іс-шарасы',desc:'5 маусым — Дүниежүзілік экология күні. Алматыда арнайы шаралар ұйымдастырылады.',date:'05.05.2024',tag:'Іс-шара',tagColor:'#2d8a56'},
    {id:7,cat:'infra',ico:'🏗',title:'Жетісу ауданы сквері жаңарту',desc:'Реконструкция жұмыстары басталды. Аяқталу мерзімі — тамыз 2024.',date:'01.05.2024',tag:'Инфрақұрылым',tagColor:'#9c6fd6'},
    {id:8,cat:'eco',ico:'🌡',title:'Температура зерттеуі',desc:'Жасыл аймақтарда температура 2–3°C төмен болатыны анықталды.',date:'28.04.2024',tag:'Экология',tagColor:'#4a90d9'},
];
let newsFilter = 'all';
function filterNews(cat, btn) {
    newsFilter = cat;
    document.querySelectorAll('#view-news .news-filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderNewsView();
}
function renderNewsView() {
    const list = document.getElementById('news-full-list');
    if (!list) return;
    const filtered = newsFilter === 'all' ? NEWS_DATA : NEWS_DATA.filter(n => n.cat === newsFilter);
    list.innerHTML = filtered.map(n => `<div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px;margin-bottom:12px;transition:.15s;cursor:pointer;" onmouseover="this.style.borderColor='var(--leaf)'" onmouseout="this.style.borderColor='var(--border)'">
        <div style="display:flex;align-items:flex-start;gap:14px;">
            <div style="width:44px;height:44px;border-radius:10px;background:var(--pale);display:grid;place-items:center;font-size:22px;flex-shrink:0;">${n.ico}</div>
            <div style="flex:1;">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;flex-wrap:wrap;">
                    <span style="font-size:14px;font-weight:600;color:var(--text);">${n.title}</span>
                    <span style="font-size:10px;padding:2px 8px;border-radius:10px;background:${n.tagColor}20;color:${n.tagColor};font-weight:600;">${n.tag}</span>
                </div>
                <div style="font-size:13px;color:var(--muted);line-height:1.5;margin-bottom:8px;">${n.desc}</div>
                <div style="font-size:11px;color:var(--muted);">📅 ${n.date}</div>
            </div>
        </div></div>`).join('') || '<div style="text-align:center;padding:40px;color:var(--muted);background:var(--card);border-radius:12px;">Жаңалықтар табылмады</div>';
}

let complaintsFilter = 'all';
function filterComplaints(status, btn) {
    complaintsFilter = status;
    document.querySelectorAll('#view-complaints .news-filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderComplaintsView();
}
function renderComplaintsView() {
    const kpi = document.getElementById('complaint-kpi-row');
    const allC = parksData.flatMap(p => (p.complaints||[]).map(c => ({...c, parkName: p.name, parkId: p.id})));
    const open = allC.filter(c => c.status !== 'resolved').length;
    const solved = allC.filter(c => c.status === 'resolved').length;
    if (kpi) kpi.innerHTML = [{l:'Барлығы',v:allC.length,c:'var(--text)'},{l:'Жаңа',v:open,c:'var(--red)'},{l:'Шешілді',v:solved,c:'var(--leaf)'},{l:'Белгіленген',v:parksData.reduce((s,p)=>s+(p.flags||[]).length,0),c:'var(--orange)'}].map(k=>`<div style="background:var(--card);border:1px solid var(--border);border-radius:10px;padding:14px;text-align:center;"><div style="font-family:'Unbounded',sans-serif;font-size:22px;font-weight:700;color:${k.c}">${k.v}</div><div style="font-size:11px;color:var(--muted);margin-top:4px;text-transform:uppercase;">${k.l}</div></div>`).join('');
    const list = document.getElementById('complaints-full-list');
    if (!list) return;
    const filtered = allC.filter(c => complaintsFilter==='all' || (complaintsFilter==='open'&&c.status!=='resolved') || c.status===complaintsFilter).sort((a,b)=>b.date-a.date);
    const FI = {garbage:'🗑','dead-tree':'🪵',lighting:'💡',watering:'🚱',vandalism:'🧨','broken-infra':'🧰',general:'📝'};
    list.innerHTML = filtered.length ? filtered.map(c=>`<div style="background:var(--card);border:1px solid var(--border);border-left:3px solid ${c.status==='resolved'?'var(--leaf)':'var(--orange)'};border-radius:12px;padding:14px 16px;margin-bottom:10px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:18px;">${FI[c.category]||'📝'}</span><div><div style="font-size:13px;font-weight:600;color:var(--text);">${c.parkName}</div><div style="font-size:11px;color:var(--muted);">${c.userName||'Қонақ'} · ${new Date(c.date).toLocaleDateString('ru-RU')}</div></div></div>
            <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
                <span style="font-size:11px;padding:3px 10px;border-radius:10px;font-weight:600;background:${c.status==='resolved'?'#e6f9ef':'#fff4e0'};color:${c.status==='resolved'?'#1f7a47':'#a85e00'}">${c.status==='resolved'?'✓ Шешілді':'⏳ Ашық'}</span>
                <button onclick="resolveComplaint(${c.parkId},${c.id});renderComplaintsView()" style="font-size:11px;padding:3px 10px;border-radius:6px;border:1px solid var(--border);background:transparent;cursor:pointer;color:var(--leaf);font-family:'DM Sans',sans-serif;">${c.status==='resolved'?'↻ Ашу':'✓ Шешілді'}</button>
            </div>
        </div>
        <div style="font-size:13px;color:var(--text);line-height:1.4;">${c.text}</div>
    </div>`).join('') : '<div style="text-align:center;padding:40px;background:var(--card);border:1px solid var(--border);border-radius:12px;color:var(--muted);"><div style="font-size:32px;margin-bottom:8px;">📩</div><div>Шағымдар жоқ</div></div>';
}

function renderUsersView() {
    const t = document.getElementById('users-total');
    const c = document.getElementById('users-contributions');
    const l = document.getElementById('users-list');
    const e = document.getElementById('users-empty');
    if (t) t.textContent = allUsers.length;
    if (c) c.textContent = allUsers.reduce((s,u)=>s+(u.contributions||0),0);
    if (!l) return;
    if (!allUsers.length) { l.style.display='none'; if(e)e.style.display='block'; return; }
    if (e) e.style.display = 'none';
    l.style.display = 'block';
    l.innerHTML = [...allUsers].sort((a,b)=>(b.contributions||0)-(a.contributions||0)).map((u,i)=>{
        const ini = u.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
        return `<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:8px;transition:.15s;" onmouseover="this.style.background='var(--bg)'" onmouseout="this.style.background=''">
            <span style="font-family:'Unbounded',sans-serif;font-size:12px;color:var(--muted);width:20px;text-align:right;">${i+1}</span>
            <div style="width:36px;height:36px;border-radius:50%;background:${u.avatarColor||'var(--leaf)'};display:grid;place-items:center;font-weight:700;font-size:12px;color:#fff;font-family:'Unbounded',sans-serif;flex-shrink:0;">${ini}</div>
            <div style="flex:1;"><div style="font-size:13px;font-weight:600;color:var(--text);">${u.name}</div><div style="font-size:11px;color:var(--muted);">${u.email}</div></div>
            <div style="text-align:right;"><div style="font-family:'Unbounded',sans-serif;font-size:13px;font-weight:700;color:var(--leaf);">${u.contributions||0}</div><div style="font-size:10px;color:var(--muted);">үлес</div></div>
        </div>`;
    }).join('');
}

let showPolygons = true;
function updateDarkToggle() {
    const isDark = document.body.classList.contains('dark');
    const wrap = document.getElementById('dark-toggle-wrap');
    const thumb = document.getElementById('dark-toggle-thumb');
    if (wrap) wrap.style.background = isDark ? 'var(--leaf)' : 'var(--border)';
    if (thumb) thumb.style.left = isDark ? '22px' : '2px';
}
let polyOn = true;
function updatePolyToggle() {
    const wrap = document.getElementById('poly-toggle-wrap');
    const thumb = document.getElementById('poly-toggle-thumb');
    if (wrap) wrap.style.background = polyOn ? 'var(--leaf)' : 'var(--border)';
    if (thumb) thumb.style.left = polyOn ? '22px' : '2px';
}
function togglePolygons() {
    polyOn = !polyOn;
    polygonLayers.forEach(l => {
        if (polyOn) { if (!map.hasLayer(l)) l.addTo(map); }
        else { if (map.hasLayer(l)) map.removeLayer(l); }
    });
    toast(polyOn ? '✓ Полигондар қосылды' : 'Полигондар өшірілді');
    updatePolyToggle();
}
const TILES = {
    carto: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    osm: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
};
function changeTile(style) {
    if (document.body.classList.contains('mode-3d')) { toast('2D картаға өтіңіз', true); return; }
    map.removeLayer(tileLayer);
    tileLayer = L.tileLayer(TILES[style]||TILES.carto, { maxZoom: 19, attribution: '© CartoDB | OSM' }).addTo(map);
    toast('✓ Карта тайлі өзгерді');
}
function renderSettingsView() {
    updateDarkToggle();
    updatePolyToggle();
}

const _origToggleTheme = toggleTheme;
toggleTheme = function() {
    _origToggleTheme();
    updateDarkToggle();
};

let currentLang = 'kk';
function toggleLang() {
    currentLang = currentLang === 'kk' ? 'ru' : 'kk';
    const btn = document.getElementById('lang-btn');
    if (btn) btn.textContent = currentLang === 'kk' ? 'ҚАЗ' : 'РУС';
    const ni = document.getElementById('nav-search-input');
    const si = document.getElementById('search-input');
    if (ni) ni.placeholder = currentLang === 'kk' ? 'Аймақты іздеу...' : 'Поиск зон...';
    if (si) si.placeholder = currentLang === 'kk' ? 'Іздеу...' : 'Поиск...';
    toast(currentLang === 'kk' ? '🇰🇿 Қазақ тілі' : '🇷🇺 Русский язык');
}

let chartPeriod = 'month';
function setChartPeriod(period, btn) {
    chartPeriod = period;
    document.querySelectorAll('.chart-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const months = ['Қаң','Ақп','Нау','Сәу','Мам','Мау','Шіл','Там','Қыр','Қаз','Қар','Жел'];
    const years  = ['2019','2020','2021','2022','2023','2024'];
    const scores = parksData.map(p => computeIndex(p));
    const base   = Math.round(scores.reduce((a,b) => a+b, 0) / scores.length);
    const labels = period === 'month' ? months : years;
    const data   = period === 'month'
        ? months.map((_,i) => Math.round(base - 8 + Math.sin(i*0.8)*6 + i*0.3))
        : [base-12, base-10, base-7, base-4, base-2, base];
    const canvas = document.getElementById('chart-line');
    if (!canvas) return;
    if (chartLine) { chartLine.destroy(); chartLine = null; }
    chartLine = new Chart(canvas, {
        type: 'line',
        data: { labels, datasets: [{ data, borderColor: '#2d8a56', backgroundColor: 'rgba(45,138,86,.1)', fill: true, tension: 0.4, pointBackgroundColor: '#2d8a56', pointRadius: 3 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 40, max: 100, ticks: { font: { size: 11 } } }, x: { grid: { display: false }, ticks: { font: { size: 11 } } } } }
    });
    toast(period === 'month' ? '📅 Ай бойынша' : '📅 Жыл бойынша');
}

let layerStates = { markers: true, polygons: true };
function openLayerPanel() {
    const p = document.getElementById('layer-panel');
    if (!p) return;
    const isOpen = p.style.display === 'block';
    p.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) {
        updateLayerToggles();
        setTimeout(() => document.addEventListener('click', _closeLayerOutside, { once: true }), 50);
    }
}
function closeLayerPanel() {
    const p = document.getElementById('layer-panel');
    if (p) p.style.display = 'none';
}
function _closeLayerOutside(e) {
    const p   = document.getElementById('layer-panel');
    const btn = document.querySelector('[onclick="openLayerPanel()"]');
    if (p && !p.contains(e.target) && btn && !btn.contains(e.target)) closeLayerPanel();
    else document.addEventListener('click', _closeLayerOutside, { once: true });
}
function updateLayerToggles() {
    ['markers','polygons'].forEach(key => {
        const t = document.getElementById('t-' + key);
        if (!t) return;
        t.style.background = layerStates[key] ? 'var(--leaf)' : 'var(--border)';
        const thumb = t.querySelector('div');
        if (thumb) thumb.style.left = layerStates[key] ? '20px' : '2px';
    });
    const t3 = document.getElementById('t-3d');
    if (t3) {
        const on = document.body.classList.contains('mode-3d');
        t3.style.background = on ? 'var(--leaf)' : 'var(--border)';
        const th = t3.querySelector('div');
        if (th) th.style.left = on ? '20px' : '2px';
    }
}
function toggleLayer(type) {
    layerStates[type] = !layerStates[type];
    updateLayerToggles();
    if (type === 'markers') {
        Object.values(mapMarkers).forEach(m => {
            if (layerStates.markers) { if (!map.hasLayer(m)) m.addTo(map); }
            else { if (map.hasLayer(m)) map.removeLayer(m); }
        });
        toast(layerStates.markers ? '📍 Маркерлер қосылды' : '📍 Маркерлер өшірілді');
    } else {
        polygonLayers.forEach(l => {
            if (layerStates.polygons) { if (!map.hasLayer(l)) l.addTo(map); }
            else { if (map.hasLayer(l)) map.removeLayer(l); }
        });
        toast(layerStates.polygons ? '🟢 Полигондар қосылды' : '🟢 Полигондар өшірілді');
    }
}
function setActiveTile(btn) {
    document.querySelectorAll('.tile-select-btn').forEach(b => {
        b.style.borderColor = 'var(--border)';
        b.style.background = 'transparent';
        b.style.color = 'var(--muted)';
    });
    btn.style.borderColor = 'var(--leaf)';
    btn.style.background = 'var(--pale)';
    btn.style.color = 'var(--leaf)';
}

function openHelpModal() {
    const m = document.getElementById('help-modal');
    if (m) m.style.display = 'grid';
}
function closeHelpModal() {
    const m = document.getElementById('help-modal');
    if (m) m.style.display = 'none';
}

function resolveComplaintGlobal(complaintId, parkId) {
    resolveComplaint(parkId, complaintId);
    renderComplaintsView();
}

document.querySelectorAll('.kpi-card').forEach((card, i) => {
    card.style.cursor = 'pointer';
    card.addEventListener('mouseenter', () => card.style.transform = 'translateY(-2px)');
    card.addEventListener('mouseleave', () => card.style.transform = '');
    card.addEventListener('click', () => showView('ecology'));
});

document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const hm = document.getElementById('help-modal');
    const lp = document.getElementById('layer-panel');
    if (hm && hm.style.display !== 'none') { closeHelpModal(); return; }
    if (lp && lp.style.display === 'block') { closeLayerPanel(); return; }
});
