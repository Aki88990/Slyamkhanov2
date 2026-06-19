let currentUser=JSON.parse(localStorage.getItem('gz_currentUser')||'null');
let allUsers=JSON.parse(localStorage.getItem('gz_users')||'[]');
function simpleHash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return h.toString(36);}
function registerUser(name,email,password){
  email=email.trim().toLowerCase();
  if(!name.trim()||!email||password.length<4)return'Барлық өрістерді толтырыңыз (құпиясөз ≥4 таңба)';
  if(allUsers.find(u=>u.email===email))return'Бұл email бұрыннан тіркелген';
  const cols=['#2d8a56','#4a90d9','#9c6fd6','#e08c3a','#c4a020','#e05252'];
  const u={id:Date.now(),name:name.trim(),email,pwHash:simpleHash(password),avatarColor:cols[Math.floor(Math.random()*cols.length)],joined:Date.now(),contributions:0,role:'user'};
  allUsers.push(u);localStorage.setItem('gz_users',JSON.stringify(allUsers));
  currentUser={...u};delete currentUser.pwHash;localStorage.setItem('gz_currentUser',JSON.stringify(currentUser));return null;
}
function loginUser(email,password){
  email=email.trim().toLowerCase();const u=allUsers.find(x=>x.email===email);
  if(!u)return'Қолданушы табылмады';if(u.pwHash!==simpleHash(password))return'Құпиясөз қате';
  currentUser={...u};delete currentUser.pwHash;localStorage.setItem('gz_currentUser',JSON.stringify(currentUser));return null;
}
function logoutUser(){currentUser=null;localStorage.removeItem('gz_currentUser');renderUserBadge();toast('👋 Шықтыңыз');}
function renderUserBadge(){
  const box=document.getElementById('user-badge-nav');if(!box)return;
  if(currentUser){
    const initials=currentUser.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
    box.innerHTML=`<button class="user-btn-nav" onclick="openUserMenu()"><span class="user-avatar-sm" style="background:${currentUser.avatarColor}">${initials}</span><span>${currentUser.name.split(/\s+/)[0]}</span></button>`;
  }else{
    box.innerHTML=`<button class="nav-icon-btn" onclick="openAuthModal()" title="Кіру">👤</button>`;
  }
}
function openAuthModal(){document.getElementById('auth-overlay').classList.add('open');}
function closeAuthModal(){document.getElementById('auth-overlay').classList.remove('open');}
function switchAuthTab(tab){
  document.querySelectorAll('.auth-tab').forEach(b=>b.classList.toggle('active',b.textContent.trim()===(tab==='login'?'Кіру':'Тіркелу')));
  document.getElementById('auth-body-login').style.display=tab==='login'?'flex':'none';
  document.getElementById('auth-body-register').style.display=tab==='register'?'flex':'none';
}
function doLogin(){
  const err=loginUser(document.getElementById('auth-login-email').value,document.getElementById('auth-login-pass').value);
  const errEl=document.getElementById('auth-login-err');
  if(err){errEl.textContent=err;errEl.classList.add('show');return;}
  closeAuthModal();renderUserBadge();toast(`👋 Қош келдіңіз, ${currentUser.name}!`);
}
function doRegister(){
  const err=registerUser(document.getElementById('auth-reg-name').value,document.getElementById('auth-reg-email').value,document.getElementById('auth-reg-pass').value);
  const errEl=document.getElementById('auth-reg-err');
  if(err){errEl.textContent=err;errEl.classList.add('show');return;}
  closeAuthModal();renderUserBadge();toast(`🎉 Тіркелдіңіз! Сәлем, ${currentUser.name}`);
}
document.getElementById('auth-overlay').addEventListener('click',e=>{if(e.target.id==='auth-overlay')closeAuthModal();});

function openUserMenu(){
  const menu=document.getElementById('user-menu');
  if(menu.classList.contains('open')){menu.classList.remove('open');return;}
  menu.innerHTML=`
    <div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:8px;">
      <span class="user-avatar-sm" style="background:${currentUser.avatarColor};width:34px;height:34px;font-size:13px;">${currentUser.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()}</span>
      <div><div style="font-weight:600;font-size:13px;">${currentUser.name}</div><div style="font-size:11px;color:var(--muted);">${currentUser.email}</div></div>
    </div>
    <button class="user-menu-item" onclick="closeUserMenu();showView('dashboard')">📊 Дашборд</button>
    <button class="user-menu-item logout" onclick="closeUserMenu();logoutUser()">🚪 Шығу</button>`;
  menu.classList.add('open');
  setTimeout(()=>document.addEventListener('click',closeUserMenuOnce,{once:true}),0);
}
function closeUserMenu(){document.getElementById('user-menu').classList.remove('open');}
function closeUserMenuOnce(e){if(!e.target.closest('#user-menu')&&!e.target.closest('.user-btn-nav'))closeUserMenu();else document.addEventListener('click',closeUserMenuOnce,{once:true});}
