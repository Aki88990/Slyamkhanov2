let chartsRendered=false;
let chartLine=null,chartDonut=null,chartComplaints=null;

function renderDashboardCharts(){
  const scores=parksData.map(p=>computeIndex(p));
  const avg=Math.round(scores.reduce((a,b)=>a+b,0)/scores.length);
  const totalArea=parksData.reduce((s,p)=>s+(p.area||0),0).toFixed(1);
  const totalComplaints=parksData.reduce((s,p)=>s+(p.complaints||[]).filter(c=>c.status!=='resolved').length,0);

  const kpiIdx=document.getElementById('kpi-idx');const kpiIdxLbl=document.getElementById('kpi-idx-lbl');
  const kpiCount=document.getElementById('kpi-count');const kpiArea=document.getElementById('kpi-area');
  if(kpiIdx)kpiIdx.textContent=avg;
  if(kpiIdxLbl){kpiIdxLbl.textContent=indexLabel(avg);kpiIdxLbl.style.background=indexColor(avg)+'20';kpiIdxLbl.style.color=indexColor(avg);}
  if(kpiCount)kpiCount.textContent=parksData.length;
  if(kpiArea)kpiArea.textContent=totalArea;

  const total=document.getElementById('donut-total-label');if(total)total.textContent=`${parksData.length} аймақ`;
  const ctotal=document.getElementById('complaint-total-label');if(ctotal)ctotal.textContent=`Жалпы: ${totalComplaints}`;

  const months=['Қаң','Ақп','Нау','Сәу','Мам','Мау','Шіл','Там','Қыр','Қаз','Қар','Жел'];
  const baseIdx=avg;
  const lineData=months.map((_,i)=>Math.round(baseIdx-8+Math.sin(i*0.8)*6+Math.random()*4));
  const lc=document.getElementById('chart-line');
  if(lc){
    if(chartLine)chartLine.destroy();
    chartLine=new Chart(lc,{
      type:'line',
      data:{labels:months,datasets:[{label:'Экологиялық индекс',data:lineData,borderColor:'#2d8a56',backgroundColor:'rgba(45,138,86,.1)',fill:true,tension:0.4,pointBackgroundColor:'#2d8a56',pointRadius:3}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{mode:'index',callbacks:{label:ctx=>`${ctx.dataset.label}: ${ctx.parsed.y}`}}},scales:{y:{min:40,max:100,grid:{color:'rgba(0,0,0,.05)'},ticks:{font:{size:11}}},x:{grid:{display:false},ticks:{font:{size:11}}}}}
    });
  }

  const veryGood=scores.filter(s=>s>=81).length;
  const good=scores.filter(s=>s>=61&&s<81).length;
  const medium=scores.filter(s=>s>=41&&s<61).length;
  const poor=scores.filter(s=>s>=21&&s<41).length;
  const veryPoor=scores.filter(s=>s<21).length;
  const dc=document.getElementById('chart-donut');
  if(dc){
    if(chartDonut)chartDonut.destroy();
    chartDonut=new Chart(dc,{
      type:'doughnut',
      data:{labels:['Өте жақсы','Жақсы','Қанағ.','Нашар','Өте нашар'],datasets:[{data:[veryGood,good,medium,poor,veryPoor],backgroundColor:['#1a7a40','#4caf7d','#c4a020','#e08c3a','#e05252'],borderWidth:0}]},
      options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{display:false}}}
    });
  }
  const dl=document.getElementById('donut-legend');
  if(dl){
    const cats=[{l:'Өте жақсы (81-100)',c:'#1a7a40',v:veryGood},{l:'Жақсы (61-80)',c:'#4caf7d',v:good},{l:'Қанағаттанарлық (41-60)',c:'#c4a020',v:medium},{l:'Нашар (21-40)',c:'#e08c3a',v:poor},{l:'Өте нашар (0-20)',c:'#e05252',v:veryPoor}];
    dl.innerHTML=cats.map(c=>`<span style="display:flex;align-items:center;gap:5px;"><span style="width:9px;height:9px;border-radius:2px;background:${c.c};flex-shrink:0"></span>${c.l} — <strong>${c.v}</strong> (${Math.round(c.v/parksData.length*100)}%)</span>`).join('');
  }

  const openC=parksData.reduce((s,p)=>s+(p.complaints||[]).filter(c=>c.status==='open').length,0);
  const inReview=parksData.reduce((s,p)=>s+(p.complaints||[]).filter(c=>c.status==='review').length,0);
  const solved=parksData.reduce((s,p)=>s+(p.complaints||[]).filter(c=>c.status==='resolved').length,0);
  const totalC=openC+inReview+solved;
  const cc=document.getElementById('chart-complaints');
  if(cc){
    if(chartComplaints)chartComplaints.destroy();
    chartComplaints=new Chart(cc,{
      type:'doughnut',
      data:{labels:['Жаңа','Қарастырылуда','Шешілді'],datasets:[{data:[openC,inReview,solved],backgroundColor:['#e05252','#e08c3a','#4caf7d'],borderWidth:0}]},
      options:{responsive:true,maintainAspectRatio:false,cutout:'65%',plugins:{legend:{display:false}}}
    });
  }
  const cl=document.getElementById('complaint-legend');
  if(cl){cl.innerHTML=[{l:`Жаңа`,c:'#e05252',v:openC},{l:'Қарастырылуда',c:'#e08c3a',v:inReview},{l:'Шешілді',c:'#4caf7d',v:solved}].map(x=>`<span style="display:flex;align-items:center;gap:5px;"><span style="width:9px;height:9px;border-radius:50%;background:${x.c};flex-shrink:0"></span>${x.l}: <strong>${x.v}</strong></span>`).join('');}
  const sl=document.getElementById('complaint-stats-list');
  if(sl){sl.innerHTML=`<div class="complaint-stat-row"><span class="complaint-dot" style="background:#e05252"></span><span class="complaint-stat-label">Жаңа</span><span class="complaint-stat-val">${openC}</span></div><div class="complaint-stat-row"><span class="complaint-dot" style="background:#e08c3a"></span><span class="complaint-stat-label">Қарастырылуда</span><span class="complaint-stat-val">${inReview}</span></div><div class="complaint-stat-row"><span class="complaint-dot" style="background:#4caf7d"></span><span class="complaint-stat-label">Шешілді</span><span class="complaint-stat-val">${solved}</span></div><div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-size:13px;font-weight:600;"><span>Барлығы</span><span>${totalC}</span></div>`;}

  const districts=[
    {name:'Медеу ауданы',val:78},{name:'Бостандық ауданы',val:76},{name:'Алмалы ауданы',val:72},
    {name:'Наурызбай ауданы',val:68},{name:'Ауэзов ауданы',val:64},{name:'Жетісу ауданы',val:61},{name:'Түрксіб ауданы',val:58}
  ];
  const db=document.getElementById('district-bars');
  if(db){db.innerHTML=districts.map(d=>`<div class="district-bar-row"><span class="district-name">${d.name}</span><div class="district-bar-wrap"><div class="district-bar-fill" style="width:${d.val}%"></div></div><span class="district-idx">${d.val}</span></div>`).join('');}

  const tg=document.getElementById('trends-grid');
  if(tg){
    const trendData=[
      {label:'Жасылдық деңгейі',val:'34%',delta:'+1.8%',up:true,mini:[32,33,33,34,34,35,34]},
      {label:'Ауа сапасы (AQI)',val:'42',delta:'-6',up:true,mini:[48,47,45,44,43,42,42]},
      {label:'Аймақ ылғалдылығы',val:'58%',delta:'+3%',up:true,mini:[54,55,56,57,57,58,58]},
      {label:'Орташа температура',val:'16.2°C',delta:'+1.1°C',up:false,mini:[14,15,15.5,16,16,16.2,16.2]},
    ];
    tg.innerHTML=trendData.map(t=>`
      <div style="background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:12px;">
        <div style="font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px;">${t.label}</div>
        <div style="display:flex;align-items:flex-end;justify-content:space-between;">
          <div>
            <div style="font-family:'Unbounded',sans-serif;font-size:18px;font-weight:700;color:var(--text);">${t.val}</div>
            <span class="trend-delta ${t.up?'up':'down'}">${t.delta}</span>
          </div>
          <svg width="60" height="30" viewBox="0 0 60 30" style="overflow:visible">
            <polyline points="${t.mini.map((v,i)=>`${i*10},${30-(v-Math.min(...t.mini))/(Math.max(...t.mini)-Math.min(...t.mini)+1)*25}`).join(' ')}" fill="none" stroke="${t.up?'#2d8a56':'#e05252'}" stroke-width="1.5" stroke-linejoin="round"/>
          </svg>
        </div>
      </div>`).join('');
  }

  const nl=document.getElementById('news-list');
  if(nl){
    const news=[
      {ico:'🌱',title:'Жаңа саябақ ашылды',desc:'Алатау ауданында жаңа саябақ пайдаланушыларға берілді.',date:'30.05.2024'},
      {ico:'🌳',title:'Ағаш отырғызу акциясы',desc:'Қалалық акцияға 1200-ден астам адам қатысты.',date:'25.05.2024'},
      {ico:'💨',title:'Ауа сапасы жақсарды',desc:'Соңғы айда ауа сапасының нақты жақсарғаны байқалды.',date:'20.05.2024'},
    ];
    nl.innerHTML=news.map(n=>`<div class="news-item"><div class="news-ico-wrap">${n.ico}</div><div class="news-body"><div class="news-title">${n.title}</div><div class="news-desc">${n.desc}</div><div class="news-date">${n.date}</div></div></div>`).join('');
  }
}

document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(document.getElementById('lightbox').classList.contains('open')){closeLightbox();return;}
  if(document.getElementById('auth-overlay').classList.contains('open')){closeAuthModal();return;}
  if(document.getElementById('modal-overlay').classList.contains('open')){closeModal();return;}
  closeDetailPanel();closeRoutePanel();
});
