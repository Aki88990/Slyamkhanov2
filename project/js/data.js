let parksData = JSON.parse(localStorage.getItem('greenZonesV5')) || null;
function migratePark(p){p.photos=p.photos||[];p.flags=p.flags||[];p.complaints=p.complaints||[];p.reviews=p.reviews||[];p.treeCount=p.treeCount||Math.floor(p.area*12+Math.random()*200);p.plantTypes=p.plantTypes||Math.floor(10+Math.random()*80);p.humidity=p.humidity||Math.floor(40+Math.random()*40);p.yearBuilt=p.yearBuilt||(1950+Math.floor(Math.random()*70));return p;}
if(parksData)parksData.forEach(migratePark);

const DEFAULTS=[
  {id:1001,name:"Тұңғыш Президент саябағы",lat:43.19365,lng:76.88680,type:"park",area:72,status:"good",note:"Ірі саябақ, жапон бақшасы, бұрқақтар."},
  {id:1002,name:"28 панфиловшылар саябағы",lat:43.25883,lng:76.95413,type:"park",area:18,status:"good",note:"Тарихи ескерткіш саябақ. Мәңгілік от."},
  {id:1003,name:"Орталық саябақ (Горький)",lat:43.26129,lng:76.96517,type:"park",area:22,status:"warning",note:"Мәдениет және демалыс саябағы."},
  {id:1004,name:"Сейфуллин саябағы",lat:43.27499,lng:76.92654,type:"park",area:8,status:"good",note:"Солтүстік тұрғын аудандағы демалыс саябағы."},
  {id:1005,name:"Жастар саябағы",lat:43.24210,lng:76.87450,type:"park",area:14,status:"warning",note:"Суару жүйесі ескірген."},
  {id:1006,name:"Atatürk саябағы",lat:43.24000,lng:76.94170,type:"park",area:6,status:"good",note:"Түркия үкіметінің сыйы."},
  {id:1007,name:"Наурызбай ауданы тоғай",lat:43.17340,lng:76.85030,type:"park",area:35,status:"good",note:"Жаңадан салынған саябақ."},
  {id:1008,name:"Көк-Төбе демалыс аймағы",lat:43.23405,lng:76.97584,type:"park",area:16,status:"good",note:"Алматының символы. Теле мұнара."},
  {id:1009,name:"Баум бағы (орман алқабы)",lat:43.32050,lng:76.95663,type:"forest",area:750,status:"good",note:"1867 жылы отырғызылған ежелгі орман."},
  {id:1010,name:"Алматы орман шаруашылығы",lat:43.31020,lng:76.92100,type:"forest",area:1200,status:"warning",note:"Ірі орман массиві."},
  {id:1011,name:"Іле-Алатау ұлттық паркі",lat:43.15763,lng:77.04877,type:"forest",area:3500,status:"good",note:"Таулы орман зонасы."},
  {id:1013,name:"Ботаникалық бақша",lat:43.21967,lng:76.91334,type:"garden",area:104,status:"warning",note:"3000-нан астам өсімдік түрі."},
  {id:1014,name:"Дендрологиялық саябақ",lat:43.23800,lng:76.97200,type:"garden",area:42,status:"good",note:"Сирек кездесетін ағаш түрлері."},
  {id:1015,name:"Розариум (Раушан бақшасы)",lat:43.26100,lng:76.94700,type:"garden",area:3.5,status:"good",note:"250-ден астам раушан сорты."},
  {id:1016,name:"Абай алаңы сквері",lat:43.24312,lng:76.95820,type:"square",area:2,status:"critical",note:"Жарықтандыру жүйесі істен шыққан."},
  {id:1017,name:"Республика алаңы сквері",lat:43.23920,lng:76.90890,type:"square",area:4.2,status:"good",note:"Орталық алаң маңындағы аймақ."},
  {id:1018,name:"Достық/Сәтбаев сквері",lat:43.24900,lng:76.93200,type:"square",area:1.8,status:"warning",note:"Жаңа екпе отырғызу жоспарда."},
  {id:1019,name:"Байзақов к-сіндегі сквер",lat:43.25500,lng:76.92000,type:"square",area:1.2,status:"good",note:"Тұрғын аудандардағы демалыс аймағы."},
  {id:1020,name:"Момышұлы/Рысқұлов сквері",lat:43.27800,lng:76.91000,type:"square",area:0.9,status:"warning",note:"Фонтан жұмыс істемейді."},
  {id:1021,name:"Алмалы ауданы сквері",lat:43.26300,lng:76.96600,type:"square",area:2.5,status:"good",note:"Тұрғындар арасында танымал."},
  {id:1022,name:"Жетісу ауданы сквері",lat:43.28500,lng:76.97800,type:"square",area:3.1,status:"critical",note:"Топырақ эрозиясы байқалған."},
  {id:1023,name:"Достық даңғылы аллеясы",lat:43.22867,lng:76.96071,type:"alley",area:4.5,status:"good",note:"Алматының басты аллеясы."},
  {id:1024,name:"Назарбаев даңғылы аллеясы",lat:43.24300,lng:76.89800,type:"alley",area:6.2,status:"good",note:"Орталық магистраль бойындағы аллея."},
  {id:1025,name:"Әль-Фараби даңғылы аллеясы",lat:43.22000,lng:76.93500,type:"alley",area:8.4,status:"warning",note:"Кейбір ағаштар ауруға шалдыққан."},
  {id:1026,name:"Абай даңғылы аллеясы",lat:43.25700,lng:76.96500,type:"alley",area:3.8,status:"good",note:"Тарихи аллея. Жасы 50+ жылдан."},
  {id:1027,name:"Тимирязев к-сі аллеясы",lat:43.22300,lng:76.91500,type:"alley",area:2.1,status:"good",note:"Ботан. бақшаға жақын."},
  {id:1028,name:"Сейфуллин даңғылы аллеясы",lat:43.29000,lng:76.94300,type:"alley",area:3.0,status:"warning",note:"Жол кеңейту жұмыстары."},
  {id:1029,name:"Гагарин даңғылы саябағы",lat:43.23920,lng:76.89448,type:"park",area:5.2,status:"good",note:"Тыныш аллея-саябақ."},
  {id:1030,name:"Апта саябағы",lat:43.24890,lng:76.94407,type:"park",area:3.4,status:"good",note:"Жеті аркалы фонтан."},
  {id:1031,name:"Есентай өзені жағалауы",lat:43.22937,lng:76.92306,type:"alley",area:7.8,status:"good",note:"Өзен бойымен велосипед жолы."},
  {id:1032,name:"31 канал аллеясы",lat:43.22306,lng:76.91342,type:"alley",area:1.4,status:"warning",note:"Жаңа ағаштар отырғызылды."},
  {id:1033,name:"Отбасылық (Family) саябағы",lat:43.22647,lng:76.85487,type:"park",area:40,status:"good",note:"Аттракциондар, аквапарк."},
  {id:1034,name:"Панфилов к-сі аллеясы",lat:43.25600,lng:76.94800,type:"alley",area:2.6,status:"good",note:"Орталық көшедегі аллея."},
  {id:1035,name:"Самал ауданы саябағы",lat:43.22490,lng:76.93890,type:"park",area:4.1,status:"good",note:"Серуендеу жолдары."},
  {id:1036,name:"Орбита ауданы саябағы",lat:43.22640,lng:76.89110,type:"park",area:6.8,status:"warning",note:"Ескі ағаштар бар."},
  {id:1037,name:"Жапон бақшасы",lat:43.19420,lng:76.88770,type:"garden",area:2.1,status:"good",note:"Дәстүрлі жапон стиліндегі бақша."},
  {id:1038,name:"Алатау ауданы жасыл белдеуі",lat:43.30500,lng:76.95000,type:"forest",area:180,status:"good",note:"Жаңа отырғызулар."},
  {id:1039,name:"Медеу жолы орман алқабы",lat:43.19000,lng:77.03000,type:"forest",area:420,status:"good",note:"Тянь-Шань шыршалары."},
  {id:1040,name:"Ақсай ауданы сквері",lat:43.23971,lng:76.83445,type:"square",area:2.8,status:"good",note:"Батыс Алматыдағы жаңа сквер."},
  {id:1041,name:"Көктем-1 ықшамауданы сквері",lat:43.22470,lng:76.91810,type:"square",area:1.9,status:"good",note:"Ойын алаңдары."},
  {id:1042,name:"Боралдай даңғылы аллеясы",lat:43.34200,lng:76.89500,type:"alley",area:4.3,status:"warning",note:"Жас аллея."},
  {id:1043,name:"Ақбұлақ ықшамауданы саябағы",lat:43.17200,lng:77.00800,type:"park",area:7.5,status:"good",note:"Велосипед жолдары, фонтандар."},
  {id:1044,name:"Таугүл ауданы жасыл аймағы",lat:43.19850,lng:76.82300,type:"park",area:9.2,status:"warning",note:"Ағаштар жас."},
  {id:1045,name:"Калқаман орман алқабы",lat:43.19500,lng:76.80300,type:"forest",area:95,status:"good",note:"Табиғи ландшафт."},
  {id:1046,name:"Кокжиек ықшамауданы сквері",lat:43.30400,lng:76.89800,type:"square",area:1.6,status:"critical",note:"Толық қайта құру қажет."},
  {id:1047,name:"Горный Гигант аллеясы",lat:43.21650,lng:76.97550,type:"alley",area:2.4,status:"good",note:"Суару автоматтандырылған."},
  {id:1048,name:"Мамыр ауданы саябағы",lat:43.20700,lng:76.85500,type:"park",area:5.8,status:"good",note:"Су бүріккіштер, кафе."},
  {id:1049,name:"Думан ауданы жасыл белдеуі",lat:43.28900,lng:76.81500,type:"forest",area:65,status:"warning",note:"Қосымша суару керек."},
  {id:1050,name:"Шанырақ ықшамауданы сквері",lat:43.32800,lng:76.88900,type:"square",area:2.1,status:"warning",note:"Қатты пайдаланылады."},
  {id:1051,name:"Каргалы өзені жағалауы",lat:43.17850,lng:76.96200,type:"alley",area:5.6,status:"good",note:"Табиғи серуен жолы."},
  {id:1052,name:"Тасқала ботаникалық бақшасы",lat:43.19100,lng:76.93400,type:"garden",area:12.8,status:"good",note:"Эндемик өсімдіктер жинағы."},
];
if(!parksData){parksData=JSON.parse(JSON.stringify(DEFAULTS));saveData();}
parksData.forEach(migratePark);

const TILE_LIGHT='https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const TILE_DARK='https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
const typeLabel={park:'Саябақ',square:'Сквер',alley:'Аллея',forest:'Орман алқабы',garden:'Бақша'};
const statusLabel={good:'Жақсы',warning:'Назар қажет',critical:'Критикалық'};
const STATUS_COLORS={good:'#4caf7d',warning:'#e08c3a',critical:'#e05252'};
const POLY_COLORS={park:'#4caf7d',forest:'#2d5a1b',garden:'#e0804a',square:'#4a90d9',alley:'#9c6fd6'};

function saveData(){
  localStorage.setItem('greenZonesV5',JSON.stringify(parksData));
  const t=new Date();
  const el=document.getElementById('save-indicator');
  if(el)el.textContent=`💾 ${t.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}`;
}
function computeIndex(park){
  let s={good:85,warning:55,critical:25}[park.status]||50;
  s-=Math.min(25,(park.flags||[]).length*5);
  s-=Math.min(20,(park.complaints||[]).filter(c=>c.status!=='resolved').length*3);
  const rev=park.reviews||[];
  if(rev.length>0){const avg=rev.reduce((a,r)=>a+r.rating,0)/rev.length;s+=(avg-3)*3;}
  if(park.area)s+=Math.min(10,park.area/50);
  return Math.max(0,Math.min(100,Math.round(s)));
}
function indexColor(i){if(i>=75)return'#2d8a56';if(i>=55)return'#c4a020';if(i>=35)return'#e08c3a';return'#e05252';}
function indexLabel(i){if(i>=75)return'Өте жақсы';if(i>=55)return'Қанағаттанарлық';if(i>=35)return'Назар қажет';return'Тәуекел аймағы';}
function haversineKm(lat1,lng1,lat2,lng2){
  const R=6371,toRad=d=>d*Math.PI/180,dLat=toRad(lat2-lat1),dLng=toRad(lng2-lng1);
  const a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.sqrt(a));
}
function formatDist(km){if(km<1)return`${Math.round(km*1000)} м`;if(km<10)return`${km.toFixed(1)} км`;return`${Math.round(km)} км`;}

function toast(msg,err=false){
  const el=document.getElementById('toast');
  el.textContent=msg;el.classList.toggle('err',err);el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),2600);
}
