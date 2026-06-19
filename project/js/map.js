function showView(v){
  ['map','dashboard'].forEach(id=>{
    const el=document.getElementById('view-'+id);
    if(el) el.style.display=(id===v)?'flex':'none';
  });
  document.querySelectorAll('.nav-tab').forEach(b=>b.classList.remove('active'));
  const tab=document.getElementById('ntab-'+v);if(tab)tab.classList.add('active');
  document.querySelectorAll('.lnav-item').forEach(b=>b.classList.remove('active'));
  const lnav=document.getElementById('lnav-'+v);if(lnav)lnav.classList.add('active');
  if(v==='map'){setTimeout(()=>{map&&map.invalidateSize();renderParkList();},100);}
  if(v==='dashboard'){renderDashboardCharts();}
}

const map=L.map('map',{zoomControl:true}).setView([43.2389,76.8897],13);
let tileLayer=L.tileLayer(TILE_LIGHT,{maxZoom:19,attribution:'© CartoDB | OSM'}).addTo(map);
let mapMarkers={};
let polygonLayers=[];
let editingId=null,pendingLatLng=null,userLatLng=null,userMarker=null;
let routingControl=null,routeMode='foot',routeTargetId=null;
let map3d=null,map3dReady=false;
const markers3d=[];
let currentDetailId=null;
let favorites=new Set(JSON.parse(localStorage.getItem('gz_favorites')||'[]'));
function saveFavorites(){localStorage.setItem('gz_favorites',JSON.stringify([...favorites]));}

function makeIcon(status){
  const c=STATUS_COLORS[status]||STATUS_COLORS.good;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40"><path d="M15 0C6.7 0 0 6.7 0 15c0 10 15 25 15 25S30 25 30 15C30 6.7 23.3 0 15 0z" fill="${c}" stroke="white" stroke-width="1.5"/><circle cx="15" cy="15" r="6" fill="white" opacity=".9"/></svg>`;
  return L.divIcon({html:svg,className:'',iconSize:[30,40],iconAnchor:[15,40],popupAnchor:[0,-42]});
}

function getPolygonForPark(park){
  const r=Math.sqrt(park.area||1)*0.003;
  const pts=[];
  const sides=park.type==='square'?4:(park.type==='alley'?6:8);
  for(let i=0;i<sides;i++){
    const angle=(i/sides)*Math.PI*2+(park.id%10)*0.1;
    const rr=r*(0.7+0.3*Math.sin(i*7+park.id));
    pts.push([park.lat+rr*Math.sin(angle),park.lng+rr*Math.cos(angle)]);
  }
  return pts;
}

function renderMapPolygons(){
  polygonLayers.forEach(l=>map.removeLayer(l));
  polygonLayers=[];
  parksData.forEach(park=>{
    if(!['park','forest','garden'].includes(park.type))return;
    const color=POLY_COLORS[park.type]||'#4caf7d';
    const poly=L.polygon(getPolygonForPark(park),{
      color:color,fillColor:color,fillOpacity:0.25,weight:1.5,opacity:0.7
    }).addTo(map);
    poly.on('click',()=>openDetailPanel(park.id));
    polygonLayers.push(poly);
  });
}

function renderMapMarkers(){
  Object.values(mapMarkers).forEach(m=>map.removeLayer(m));
  mapMarkers={};
  parksData.forEach(park=>{
    const marker=L.marker([park.lat,park.lng],{icon:makeIcon(park.status)})
      .addTo(map)
      .bindTooltip(park.name,{className:'poi-tooltip',direction:'top',offset:[0,-38],opacity:1});
    marker.on('click',()=>{openDetailPanel(park.id);map.flyTo([park.lat,park.lng],Math.max(15,map.getZoom()),{duration:.6});});
    mapMarkers[park.id]=marker;
  });
}

function updateBottomBar(){
  const total=parksData.length;
  const area=parksData.reduce((s,p)=>s+(p.area||0),0).toFixed(0);
  const complaints=parksData.reduce((s,p)=>s+(p.complaints||[]).filter(c=>c.status!=='resolved').length,0);
  const el1=document.getElementById('mbb-count');const el2=document.getElementById('mbb-area');const el3=document.getElementById('mbb-complaints');
  if(el1)el1.textContent=total;if(el2)el2.textContent=area;if(el3)el3.textContent=complaints;
  const badge=document.getElementById('lnav-badge');if(badge)badge.textContent=complaints;
}

map.on('click',e=>{
  if(document.body.classList.contains('mode-3d')) return;
  if(pickingFromMap) return;
  openAddModal(e.latlng);
});

function renderMapView(){
  renderMapPolygons();
  renderMapMarkers();
  updateBottomBar();
  if(map3d&&map3dReady)refresh3DMarkers();
}

const FLAG_TYPES={garbage:{label:'Қоқыс',icon:'🗑'},'dead-tree':{label:'Қураған ағаш',icon:'🪵'},lighting:{label:'Жарық жоқ',icon:'💡'},watering:{label:'Суару жоқ',icon:'🚱'},vandalism:{label:'Вандализм',icon:'🧨'},'broken-infra':{label:'Сынған жабдық',icon:'🧰'}};
const PHOTO_CATEGORIES={general:{label:'Жалпы',icon:'🖼'},garbage:{label:'Қоқыс',icon:'🗑'},'dead-tree':{label:'Қураған ағаш',icon:'🪵'},infra:{label:'Инфрақұрылым',icon:'🪑'},nature:{label:'Табиғат',icon:'🌸'}};

function openDetailPanel(id){
  const park=parksData.find(p=>p.id===id);if(!park)return;
  currentDetailId=id;
  renderDetailPanel(id);
  const wrap=document.getElementById('detail-panel-wrap');
  wrap.classList.add('open');
  if(!document.body.classList.contains('mode-3d')){map.panTo([park.lat,park.lng],{animate:true,duration:.5});}
}
function closeDetailPanel(){
  currentDetailId=null;
  document.getElementById('detail-panel-wrap').classList.remove('open');
}

function renderDetailPanel(id){
  const park=parksData.find(p=>p.id===id);if(!park)return;
  migratePark(park);
  const dp=document.getElementById('detail-panel');
  const isFav=favorites.has(id);
  const idx=computeIndex(park);
  const dist=userLatLng?haversineKm(userLatLng.lat,userLatLng.lng,park.lat,park.lng):null;
  const nearby=parksData.filter(p=>p.id!==id).map(p=>({...p,_d:haversineKm(park.lat,park.lng,p.lat,p.lng)})).sort((a,b)=>a._d-b._d).slice(0,3);
  const userFlags=new Set((park.flags||[]).filter(f=>currentUser&&f.userId===currentUser.id).map(f=>f.type));
  const flagCounts={};(park.flags||[]).forEach(f=>{flagCounts[f.type]=(flagCounts[f.type]||0)+1;});

  const leafScore=Math.round(idx/20);
  const leafHtml=[...Array(5)].map((_,i)=>`<span class="dp-leaf ${i<leafScore?'on':''}">🌿</span>`).join('');

  const photoColors={park:'#2d8a56',forest:'#1a4a1f',garden:'#7a3e0d',square:'#1a4a8a',alley:'#5a2d8a'};
  const photoBg=photoColors[park.type]||'#2d8a56';

  dp.innerHTML=`
    <div class="dp-photo-hero" style="background:linear-gradient(135deg,${photoBg} 0%,#0d3320 100%);">
      ${park.photos&&park.photos.length?`<img src="${park.photos[0].data}" alt="${park.name}">`:`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:rgba(255,255,255,.6)"><span style="font-size:48px">${park.type==='park'?'🌳':park.type==='forest'?'🌲':park.type==='garden'?'🌺':park.type==='square'?'🏛':'🌿'}</span><span style="font-size:12px;margin-top:6px">${typeLabel[park.type]||''}</span></div>`}
      <button class="dp-close-btn" onclick="closeDetailPanel()">✕</button>
      ${park.photos&&park.photos.length>1?`<div class="dp-photo-count">1 / ${park.photos.length}</div>`:''}
    </div>
    <div class="dp-hero-body">
      <div class="dp-park-name">${park.name}</div>
      <div class="dp-meta-chips">
        <span class="dp-chip"><span class="ico">📍</span>Алматы қ., ${park.type==='park'?'Медеу ауданы':'Орталық аудан'}</span>
        ${park.area?`<span class="dp-chip"><span class="ico">📐</span>${park.area} га</span>`:''}
        <span class="dp-chip"><span class="ico">🏗</span>Құрылған: ${park.yearBuilt||'—'}</span>
      </div>
    </div>

    <div class="dp-eco-row">
      <div class="dp-eco-label">🌍 Экологиялық индекс</div>
      <div class="dp-eco-score">
        <span class="dp-eco-num">${(idx/20).toFixed(1)}</span>
        <span class="dp-eco-denom">/ 5</span>
        <span class="dp-eco-leaves">${leafHtml}</span>
        <span class="dp-eco-status">${indexLabel(idx)}</span>
      </div>
    </div>

    <div class="dp-stats-grid">
      <div class="dp-stat-card">
        <div class="dp-stat-ico">🌳</div>
        <div class="dp-stat-val">${(park.treeCount||0).toLocaleString()}</div>
        <div class="dp-stat-lbl">Ағаштар</div>
      </div>
      <div class="dp-stat-card">
        <div class="dp-stat-ico">🌸</div>
        <div class="dp-stat-val">${park.plantTypes||0}</div>
        <div class="dp-stat-lbl">Өсімдіктер түрі</div>
      </div>
      <div class="dp-stat-card">
        <div class="dp-stat-ico">💧</div>
        <div class="dp-stat-val">${park.humidity||0}%</div>
        <div class="dp-stat-lbl">Ылғалдылық</div>
      </div>
    </div>

    <div class="dp-actions">
      <button class="dp-act-btn primary" onclick="buildRouteToPark(${id})">🧭 Бағыт</button>
      <button class="dp-act-btn" onclick="copyCoords(${id})">📋 Координат</button>
      <button class="dp-act-btn" onclick="sharePark(${id})">📤 Бөлісу</button>
      <button class="dp-act-btn" onclick="flyTo(${id})">🎯 Центрлеу</button>
    </div>

    <div class="dp-section">
      <div class="dp-section-title">📸 Суреттер ${park.photos.length?`(${park.photos.length})`:''}</div>
      ${park.photos.length?`<div class="photo-grid">${park.photos.map(ph=>`<div class="photo-thumb" onclick="openLightbox('${ph.data}')"><img src="${ph.data}" alt="" loading="lazy"><div class="cat-chip">${PHOTO_CATEGORIES[ph.category]?.icon||'🖼'}</div>${currentUser&&ph.userId===currentUser.id?`<button class="del-btn" onclick="event.stopPropagation();deletePhoto(${id},${ph.id})">✕</button>`:''}</div>`).join('')}</div>`:'<div style="font-size:11px;color:var(--muted);margin-bottom:6px">Алғашқы суретті жүктеңіз!</div>'}
      <div class="photo-upload-area">${Object.entries(PHOTO_CATEGORIES).map(([key,meta])=>`<label class="photo-upload-btn" title="${meta.label}"><span class="ico">${meta.icon}</span><span>${meta.label}</span><input type="file" accept="image/*" capture="environment" style="display:none" onchange="handlePhotoUpload(${id},this,'${key}')"></label>`).join('')}</div>
    </div>

    <div class="dp-section">
      <div class="dp-section-title">🚩 Мәселе белгілеу</div>
      <div class="flag-grid">${Object.entries(FLAG_TYPES).map(([key,meta])=>`<button class="flag-chip ${userFlags.has(key)?'active':''}" onclick="toggleFlag(${id},'${key}')"><span class="ico">${meta.icon}</span><span>${meta.label}</span>${flagCounts[key]?`<span class="cnt">${flagCounts[key]}</span>`:''}</button>`).join('')}</div>
    </div>

    <div class="dp-section">
      <div class="dp-section-title">📩 Шағымдар ${park.complaints.length?`(${park.complaints.length})`:''}</div>
      ${park.complaints.slice().reverse().map(c=>`<div class="complaint-item ${c.status==='resolved'?'resolved':''}"><div class="complaint-head"><span>${FLAG_TYPES[c.category]?.icon||'📝'} ${c.userName||'Қонақ'} · ${new Date(c.date).toLocaleDateString('ru-RU')}</span>${currentUser?`<button class="complaint-resolve" onclick="resolveComplaint(${id},${c.id})">${c.status==='resolved'?'↻':'✓'}</button>`:''}</div><div class="complaint-text">${c.text}</div></div>`).join('')}
      <div class="complaint-form">
        <select id="complaint-cat-${id}">${Object.entries(FLAG_TYPES).map(([k,m])=>`<option value="${k}">${m.icon} ${m.label}</option>`).join('')}</select>
        <textarea id="complaint-text-${id}" placeholder="${currentUser?'Мәселені сипаттаңыз...':'Шағым жазу үшін жүйеге кіріңіз'}" ${currentUser?'':'disabled'}></textarea>
        <button onclick="${currentUser?`submitComplaint(${id})`:'openAuthModal()'}">${currentUser?'📩 Жіберу':'🔐 Кіру'}</button>
      </div>
    </div>

    <div class="dp-section">
      <div class="dp-section-title">Мәліметтер</div>
      <div class="dp-info-row"><span class="dp-info-label">📍 Координаттар</span><span class="dp-info-value">${park.lat.toFixed(5)}, ${park.lng.toFixed(5)}</span></div>
      <div class="dp-info-row"><span class="dp-info-label">🏷 Түрі</span><span class="dp-info-value">${typeLabel[park.type]||park.type}</span></div>
      ${park.area?`<div class="dp-info-row"><span class="dp-info-label">📐 Ауданы</span><span class="dp-info-value">${park.area} га</span></div>`:''}
      <div class="dp-info-row"><span class="dp-info-label">🌿 Күй-жағдайы</span><span class="dp-info-value">${statusLabel[park.status]}</span></div>
      <div class="dp-info-row"><span class="dp-info-label">🌍 Экол. индекс</span><span class="dp-info-value" style="color:${indexColor(idx)};font-weight:700">${idx}/100</span></div>
      ${dist!==null?`<div class="dp-info-row"><span class="dp-info-label">📏 Арақашықтық</span><span class="dp-info-value">${formatDist(dist)}</span></div>`:''}
    </div>

    ${park.note?`<div class="dp-section"><div class="dp-section-title">Сипаттама</div><div class="dp-note">${park.note}</div></div>`:''}

    <div class="dp-section">
      <div class="dp-section-title">Жақын нысандар</div>
      ${nearby.map(p=>`<div class="dp-nearby-item" onclick="openDetailPanel(${p.id})"><span class="status-dot status-${p.status}"></span><div style="flex:1;min-width:0"><div class="dp-nearby-name">${p.name}</div><div class="dp-nearby-meta">${typeLabel[p.type]||''}${p.area?' · '+p.area+' га':''}</div></div><span class="dp-nearby-dist">${formatDist(p._d)}</span></div>`).join('')}
    </div>

    <div style="display:flex;gap:8px;padding:12px 14px;border-top:1px solid var(--border);">
      <button style="flex:1;padding:9px;background:transparent;border:1.5px solid var(--border);border-radius:8px;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:12px;color:var(--muted);" onclick="openEditModal(${id})">✏️ Өңдеу</button>
      <button style="flex:1;padding:9px;background:transparent;border:1.5px solid var(--red);border-radius:8px;cursor:pointer;font-family:'DM Sans',sans-serif;font-size:12px;color:var(--red);" onclick="deletePark(${id})">🗑 Өшіру</button>
    </div>`;
}

async function handlePhotoUpload(parkId,fileInput,category){
  if(!currentUser){toast('🔐 Аккаунт қажет',true);openAuthModal();fileInput.value='';return;}
  const file=fileInput.files[0];if(!file)return;
  if(!file.type.startsWith('image/')){toast('Тек сурет файлдары',true);return;}
  if(file.size>8*1024*1024){toast('Файл тым үлкен (макс 8 МБ)',true);return;}
  try{
    const compressed=await compressImage(file,900,0.72);
    const park=parksData.find(p=>p.id===parkId);if(!park)return;
    park.photos.push({id:Date.now(),data:compressed,category,userId:currentUser.id,userName:currentUser.name,date:Date.now()});
    saveData();if(currentDetailId===parkId)renderDetailPanel(parkId);toast('📸 Сурет жүктелді');
  }catch(e){toast('Жүктеу қатесі',true);}
  fileInput.value='';
}
async function compressImage(file,maxW,quality){
  return new Promise((res,rej)=>{
    const img=new Image();
    img.onload=()=>{const canvas=document.createElement('canvas');const scale=Math.min(1,maxW/img.width);canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);res(canvas.toDataURL('image/jpeg',quality));URL.revokeObjectURL(img.src);};
    img.onerror=rej;img.src=URL.createObjectURL(file);
  });
}
function deletePhoto(parkId,photoId){
  if(!confirm('Суретті өшіресіз бе?'))return;
  const park=parksData.find(p=>p.id===parkId);if(!park)return;
  park.photos=park.photos.filter(p=>p.id!==photoId);saveData();if(currentDetailId===parkId)renderDetailPanel(parkId);toast('🗑 Сурет өшірілді');
}
function toggleFlag(parkId,flagType){
  if(!currentUser){toast('🔐 Аккаунт қажет',true);openAuthModal();return;}
  const park=parksData.find(p=>p.id===parkId);if(!park)return;
  const idx=park.flags.findIndex(f=>f.type===flagType&&f.userId===currentUser.id);
  if(idx>=0){park.flags.splice(idx,1);toast(`🏳️ Белгі алынды`);}
  else{park.flags.push({type:flagType,userId:currentUser.id,userName:currentUser.name,date:Date.now()});toast(`🚩 Белгіленді`);}
  saveData();renderMapView();if(currentDetailId===parkId)renderDetailPanel(parkId);
}
function submitComplaint(parkId){
  if(!currentUser){toast('🔐 Аккаунт қажет',true);openAuthModal();return;}
  const textEl=document.getElementById('complaint-text-'+parkId);const catEl=document.getElementById('complaint-cat-'+parkId);
  if(!textEl||!catEl)return;const text=textEl.value.trim();if(text.length<5){toast('Шағым тым қысқа',true);return;}
  const park=parksData.find(p=>p.id===parkId);if(!park)return;
  park.complaints.push({id:Date.now(),text,category:catEl.value,status:'open',userId:currentUser.id,userName:currentUser.name,date:Date.now()});
  saveData();textEl.value='';if(currentDetailId===parkId)renderDetailPanel(parkId);renderMapView();toast('📩 Шағым жіберілді!');
}
function resolveComplaint(parkId,complaintId){
  const park=parksData.find(p=>p.id===parkId);if(!park)return;
  const c=park.complaints.find(x=>x.id===complaintId);if(!c)return;
  c.status=c.status==='resolved'?'open':'resolved';saveData();renderMapView();if(currentDetailId===parkId)renderDetailPanel(parkId);
}
