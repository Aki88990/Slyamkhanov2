function locateMe(){
  if(!navigator.geolocation){toast('Браузер геолокацияны қолдамайды',true);return;}
  toast('Орның ізделуде...');
  navigator.geolocation.getCurrentPosition(pos=>{
    const{latitude,longitude}=pos.coords;userLatLng={lat:latitude,lng:longitude};
    if(userMarker)map.removeLayer(userMarker);
    const pi=L.divIcon({html:'<div class="geo-pulse"></div>',className:'',iconSize:[18,18],iconAnchor:[9,9]});
    userMarker=L.marker([latitude,longitude],{icon:pi,zIndexOffset:1000}).addTo(map);
    map.flyTo([latitude,longitude],15,{duration:1});toast('Орның табылды ✓');renderMapView();
  },()=>toast('Орынды анықтау қатесі',true),{enableHighAccuracy:true,timeout:10000});
}

function init3DMap(){
  const isDark=document.body.classList.contains('dark');
  const styleUrl=isDark?'https://tiles.openfreemap.org/styles/dark':'https://tiles.openfreemap.org/styles/liberty';
  const c=map.getCenter();
  map3d=new maplibregl.Map({container:'map3d',style:styleUrl,center:[c.lng,c.lat],zoom:map.getZoom()-1,pitch:55,bearing:-17,antialias:true});
  map3d.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-right');
  map3d.on('load',()=>{map3dReady=true;add3DBuildingsLayer();refresh3DMarkers();});
  map3d.on('click',e=>openAddModal({lat:e.lngLat.lat,lng:e.lngLat.lng}));
  map3d.on('moveend',()=>{const c3=map3d.getCenter();map.setView([c3.lat,c3.lng],Math.min(19,Math.round(map3d.getZoom()+1)),{animate:false});});
}
function add3DBuildingsLayer(){
  if(!map3d||!map3d.isStyleLoaded())return;
  const layers=map3d.getStyle().layers;let fsi=null;for(const l of layers){if(l.type==='symbol'){fsi=l.id;break;}}
  if(map3d.getLayer('3d-buildings'))map3d.removeLayer('3d-buildings');
  try{
    const isDark=document.body.classList.contains('dark');
    map3d.addLayer({id:'3d-buildings',source:'openmaptiles','source-layer':'building',type:'fill-extrusion',minzoom:13,paint:{'fill-extrusion-color':isDark?'#3a3528':'#f2e9d8','fill-extrusion-height':['interpolate',['linear'],['zoom'],13,0,15.5,['coalesce',['get','render_height'],['get','height'],5]],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':0.92}},fsi);
  }catch(e){console.warn('3D buildings:',e);}
}
function refresh3DMarkers(){
  markers3d.forEach(m=>m.remove());markers3d.length=0;
  parksData.forEach(park=>{
    const color=STATUS_COLORS[park.status]||STATUS_COLORS.good;
    const el=document.createElement('div');el.className='marker-3d';
    el.innerHTML=`<svg width="24" height="32" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg"><path d="M15 0C6.7 0 0 6.7 0 15c0 10 15 25 15 25S30 25 30 15C30 6.7 23.3 0 15 0z" fill="${color}" stroke="white" stroke-width="1.5"/><circle cx="15" cy="15" r="6" fill="white" opacity=".9"/></svg>`;
    const marker=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([park.lng,park.lat]).addTo(map3d);
    el.addEventListener('click',ev=>{ev.stopPropagation();openDetailPanel(park.id);});
    markers3d.push(marker);
  });
}
function toggle3D(){
  const body=document.body,btn=document.getElementById('btn-3d'),btn2=document.getElementById('btn-3d-side');
  const going3D=!body.classList.contains('mode-3d');
  if(going3D){
    if(!map3d)init3DMap();else{const c=map.getCenter();map3d.jumpTo({center:[c.lng,c.lat],zoom:Math.max(1,map.getZoom()-1),pitch:55,bearing:-17});if(map3dReady)refresh3DMarkers();}
    body.classList.add('mode-3d');if(btn)btn.classList.add('active');if(btn2)btn2.classList.add('active');
    setTimeout(()=>{if(map3d)map3d.resize();},50);toast('3D көрінісі ✓');
  }else{
    if(map3d){const c=map3d.getCenter();map.setView([c.lat,c.lng],Math.min(19,Math.round(map3d.getZoom()+1)),{animate:false});}
    body.classList.remove('mode-3d');if(btn)btn.classList.remove('active');if(btn2)btn2.classList.remove('active');
    map.invalidateSize();
  }
}

function toggleTheme(){
  const isDark=document.body.classList.toggle('dark');
  document.getElementById('btn-theme').textContent=isDark?'☀️':'🌙';
  map.removeLayer(tileLayer);
  tileLayer=L.tileLayer(isDark?TILE_DARK:TILE_LIGHT,{maxZoom:19,attribution:'© CartoDB | OSM'}).addTo(map);
  if(map3d){const su=isDark?'https://tiles.openfreemap.org/styles/dark':'https://tiles.openfreemap.org/styles/liberty';map3d.setStyle(su);map3d.once('style.load',()=>{add3DBuildingsLayer();refresh3DMarkers();});}
  localStorage.setItem('gz_theme',isDark?'dark':'light');
}
if(localStorage.getItem('gz_theme')==='dark'){
  document.body.classList.add('dark');document.getElementById('btn-theme').textContent='☀️';
  map.removeLayer(tileLayer);tileLayer=L.tileLayer(TILE_DARK,{maxZoom:19,attribution:'© CartoDB | OSM'}).addTo(map);
}

function exportData(){
  const blob=new Blob([JSON.stringify(parksData,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`green-zones-almaty-${new Date().toISOString().slice(0,10)}.json`;a.click();
}

function openLightbox(src){document.getElementById('lightbox-img').src=src;document.getElementById('lightbox').classList.add('open');}
function closeLightbox(){document.getElementById('lightbox').classList.remove('open');}
