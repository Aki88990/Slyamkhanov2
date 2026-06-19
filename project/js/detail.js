function openAddModal(latlng){
  pendingLatLng=latlng;editingId=null;
  document.getElementById('modal-title').textContent='Жаңа жасыл аймақ қосу';
  ['f-name','f-area','f-note'].forEach(id=>{document.getElementById(id).value='';});
  document.getElementById('f-type').value='park';document.getElementById('f-status').value='good';
  document.getElementById('f-lat').value=latlng.lat.toFixed(6);document.getElementById('f-lng').value=latlng.lng.toFixed(6);
  document.getElementById('modal-overlay').classList.add('open');setTimeout(()=>document.getElementById('f-name').focus(),250);
}
function openEditModal(id){
  const park=parksData.find(p=>p.id===id);if(!park)return;editingId=id;pendingLatLng=null;
  document.getElementById('modal-title').textContent='Аймақты өңдеу';
  document.getElementById('f-name').value=park.name;document.getElementById('f-type').value=park.type||'park';
  document.getElementById('f-area').value=park.area||'';document.getElementById('f-status').value=park.status||'good';
  document.getElementById('f-note').value=park.note||'';document.getElementById('f-lat').value=park.lat.toFixed(6);document.getElementById('f-lng').value=park.lng.toFixed(6);
  document.getElementById('modal-overlay').classList.add('open');setTimeout(()=>document.getElementById('f-name').focus(),250);
}
function closeModal(){document.getElementById('modal-overlay').classList.remove('open');pendingLatLng=null;editingId=null;}
function saveModal(){
  const name=document.getElementById('f-name').value.trim();const type=document.getElementById('f-type').value;const area=parseFloat(document.getElementById('f-area').value)||0;const status=document.getElementById('f-status').value;const note=document.getElementById('f-note').value.trim();
  if(!name){document.getElementById('f-name').focus();return;}
  const wasEditing=!!editingId;
  if(editingId){const park=parksData.find(p=>p.id===editingId);if(park)Object.assign(park,{name,type,area,status,note});}
  else if(pendingLatLng){parksData.push({id:Date.now(),name,type,area,status,note,lat:pendingLatLng.lat,lng:pendingLatLng.lng});migratePark(parksData[parksData.length-1]);}
  saveData();closeModal();renderMapView();if(currentDetailId&&parksData.find(p=>p.id===currentDetailId))renderDetailPanel(currentDetailId);
  toast(wasEditing?`✓ "${name}" жаңартылды`:`✓ "${name}" қосылды`);
}
document.getElementById('modal-overlay').addEventListener('click',e=>{if(e.target===document.getElementById('modal-overlay'))closeModal();});

function deletePark(id){
  const park=parksData.find(p=>p.id===id);if(!park)return;
  if(!confirm(`"${park.name}" өшіресіз бе?`))return;
  parksData=parksData.filter(p=>p.id!==id);saveData();renderMapView();closeDetailPanel();toast(`🗑 "${park.name}" өшірілді`);
}
