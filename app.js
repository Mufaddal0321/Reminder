
/* ========= Cute Floating Hearts Background ========= */
(function heartsBG(){
  const canvas = document.getElementById('hearts');
  const ctx = canvas.getContext('2d');
  let W,H,hearts=[];
  const resize=()=>{W=canvas.width=innerWidth;H=canvas.height=innerHeight}
  addEventListener('resize',resize); resize();
  function spawn(){
    const x = Math.random()*W;
    const y = H+20;
    const s = 8 + Math.random()*12;
    const vy = 0.5 + Math.random()*1.2;
    const rot = Math.random()*Math.PI;
    hearts.push({x,y,s,vy,rot});
    if(hearts.length>80) hearts.shift();
  }
  function drawHeart(x,y,s,rot){
    ctx.save(); ctx.translate(x,y); ctx.rotate(rot);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    const k = s/16;
    ctx.moveTo(0,-4*k);
    ctx.bezierCurveTo( -6*k,-12*k, -16*k,-2*k, 0,10*k );
    ctx.bezierCurveTo( 16*k,-2*k, 6*k,-12*k, 0,-4*k );
    ctx.fill(); ctx.restore();
  }
  function tick(){
    ctx.clearRect(0,0,W,H);
    if(Math.random()<0.6) spawn();
    hearts.forEach(h=>{ h.y-=h.vy; h.x+=Math.sin(h.y/30)*0.3; h.rot+=0.002; drawHeart(h.x,h.y,h.s,h.rot); });
    requestAnimationFrame(tick);
  }
  tick();
})();

/* ========= Surprise Messages ========= */
const surprises = [
  "You’re my favorite notification 💖",
  "Hydrate, shine, repeat 💧✨",
  "I picked you. I pick you every day 💘",
  "Your smile = my superpower 🌈",
  "Proud of you, always 💪💕"
];

/* ========= Install Prompt ========= */
let deferredPrompt = null;
const installBtn = document.getElementById('installBtn');
window.addEventListener('beforeinstallprompt', (e)=>{
  e.preventDefault(); deferredPrompt = e; installBtn.style.display='inline-flex';
});
installBtn.addEventListener('click', async()=>{
  if(!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null; installBtn.style.display='none';
});

/* ========= Notification Permission ========= */
const notifyBtn = document.getElementById('notifyBtn');
notifyBtn.addEventListener('click', async ()=>{
  try{
    const perm = await Notification.requestPermission();
    if(perm==='granted'){
      const reg = await navigator.serviceWorker.getRegistration();
      if(reg) reg.showNotification('💌 Thanks!',{ body:'Notifications are enabled.'});
      toast('Notifications enabled!');
    }else{
      toast('Notifications blocked. We will use in‑app popups instead.');
    }
  }catch(e){ toast('Notifications not supported here.'); }
});

/* ========= Data Model ========= */
const defaultReminders = [
  {
    id: 'good-morning',
    icon: '🌅',
    title: 'Good Morning Message',
    kind: 'time',
    enabled: true,
    timesByDay: {0:'06:20',1:'06:20',2:'06:20',3:'06:20',4:'06:20',5:'06:20',6:'06:20'}
  },
  {
    id: 'medicine',
    icon: '💊',
    title: 'Medicine Reminder',
    kind: 'time',
    enabled: true,
    timesByDay: {0:'07:00',1:'07:00',2:'07:00',3:'07:00',4:'07:00',5:'07:00',6:'07:00'}
  },
  {
    id: 'text-him',
    icon: '💬',
    title: 'Text Him',
    kind: 'time',
    enabled: true,
    // weekdays only (Mon-Fri) default 10:20, weekends empty
    timesByDay: {0:'',1:'10:20',2:'10:20',3:'10:20',4:'10:20',5:'10:20',6:''}
  },
  {
    id: 'nap-time',
    icon: '😴',
    title: 'Nap Time',
    kind: 'range',
    enabled: true,
    range: { from:'17:00', to:'19:00' } // 5pm to 7pm
  }
];

const storeKey = 'loveReminders.v1';
function loadState(){
  try{
    const raw = localStorage.getItem(storeKey);
    if(!raw) return defaultReminders;
    const parsed = JSON.parse(raw);
    // merge in case of new fields
    const byId = Object.fromEntries(parsed.map(r=>[r.id,r]));
    defaultReminders.forEach(def=>{ if(!byId[def.id]) parsed.push(def); });
    return parsed;
  }catch(e){ return defaultReminders; }
}
function saveState(state){ localStorage.setItem(storeKey, JSON.stringify(state)); }
let reminders = loadState();

/* ========= Render ========= */
const cardsEl = document.getElementById('cards');
const template = document.getElementById('cardTemplate');

function render(){
  cardsEl.innerHTML='';
  reminders.forEach(rem=>{
    const node = template.content.cloneNode(true);
    const card = node.querySelector('.card');
    card.dataset.id = rem.id;

    node.querySelector('.emoji').textContent = rem.icon || '📝';
    node.querySelector('.title').textContent = rem.title;
    const toggle = node.querySelector('.toggle');
    toggle.checked = !!rem.enabled;

    const modeBadge = node.querySelector('.mode-badge');
    if(rem.kind==='time'){
      modeBadge.textContent = 'Single time (per-day)';
      card.querySelector('.time-mode').style.display='block';
      card.querySelector('.range-mode').style.display='none';
      const perDay = card.querySelectorAll('.per-day .day');
      perDay.forEach(dayEl=>{
        const day = +dayEl.dataset.day;
        const input = dayEl.querySelector('input[type="time"]');
        input.value = (rem.timesByDay && rem.timesByDay[day]) || '';
        input.addEventListener('change',()=>{
          rem.timesByDay = rem.timesByDay || {};
          rem.timesByDay[day] = input.value;
          saveState(reminders);
        });
      });
    }else{
      modeBadge.textContent = 'Time range';
      card.querySelector('.time-mode').style.display='none';
      card.querySelector('.range-mode').style.display='block';
      const from = card.querySelector('.range-editor .from');
      const to = card.querySelector('.range-editor .to');
      from.value = rem.range?.from || '';
      to.value = rem.range?.to || '';
      from.addEventListener('change',()=>{ rem.range = rem.range||{}; rem.range.from = from.value; saveState(reminders); });
      to.addEventListener('change',()=>{ rem.range = rem.range||{}; rem.range.to = to.value; saveState(reminders); });
    }

    // Buttons
    node.querySelector('.test').addEventListener('click',()=> fireReminder(rem, true));
    node.querySelector('.remove').addEventListener('click',()=> {
      if(confirm('Delete this reminder?')){
        reminders = reminders.filter(r=>r.id!==rem.id);
        saveState(reminders); render();
      }
    });
    toggle.addEventListener('change',()=>{ rem.enabled = toggle.checked; saveState(reminders); });

    cardsEl.appendChild(node);
  });
}

render();

/* ========= Add Your Own ========= */
const newKind = document.getElementById('newKind');
const newTimeRow = document.getElementById('newTimeRow');
const newRangeRow = document.getElementById('newRangeRow');
newKind.addEventListener('change',()=>{
  const v = newKind.value;
  newTimeRow.style.display = (v==='time')?'flex':'none';
  newRangeRow.style.display = (v==='range')?'flex':'none';
});
document.getElementById('addBtn').addEventListener('click',()=>{
  const title = document.getElementById('newTitle').value.trim();
  if(!title){ toast('Please enter a title'); return; }
  const kind = newKind.value;
  const id = (title.toLowerCase().replace(/[^a-z0-9]+/g,'-') + '-' + Math.random().toString(36).slice(2,6));
  const item = { id, title, icon:'📝', kind, enabled:true };

  if(kind==='time'){
    const t = document.getElementById('newTime').value;
    item.timesByDay = {0:t,1:t,2:t,3:t,4:t,5:t,6:t};
  }else{
    item.range = { from: document.getElementById('newFrom').value || '', to: document.getElementById('newTo').value || '' };
  }
  reminders.push(item);
  saveState(reminders);
  document.getElementById('newTitle').value='';
  render();
  toast('Added!');
});

/* ========= Scheduler (when app is open) ========= */
function pad(n){ return (n<10?'0':'')+n; }
function nowKey(){
  const d = new Date();
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  return { day: d.getDay(), time: `${hh}:${mm}` };
}

let lastMinute = '';
setInterval(()=>{
  const d = new Date();
  const currentMinute = d.getHours()+':'+d.getMinutes();
  if(currentMinute===lastMinute) return;
  lastMinute = currentMinute;

  const {day,time} = nowKey();
  reminders.forEach(rem=>{
    if(!rem.enabled) return;
    if(rem.kind==='time'){
      const t = rem.timesByDay?.[day];
      if(t && t===time){ fireReminder(rem); }
    }else if(rem.kind==='range'){
      const from = rem.range?.from, to = rem.range?.to;
      if(from===time){ fireReminder(rem, false, 'It’s nap time!'); }
      if(to===time){ fireReminder(rem, false, 'Nap time over 💪'); }
    }
  });
}, 1000); // check every second (lightweight)

async function fireReminder(rem, isTest=false, overrideBody=''){
  const title = rem.title + (isTest?' (Test)':'');
  const body = overrideBody || pickBody(rem);
  // Try system notification
  try{
    if(Notification.permission==='granted'){
      const reg = await navigator.serviceWorker.getRegistration();
      if(reg){ await reg.showNotification('⏰ '+title,{ body, icon:'icon-192.png', badge:'icon-192.png' }); }
    }
  }catch(e){ /* fall back to toast */ }
  // In-app toast
  toast('⏰ '+title+' — '+body);
}

function pickBody(rem){
  if(rem.id==='good-morning') return 'Good morning, beautiful! 💖 Have a lovely day.';
  if(rem.id==='medicine') return 'Time to take your medicine 💊';
  if(rem.id==='text-him') return 'Ping him a sweet message 💬';
  if(rem.id==='nap-time') return 'Time to recharge 😴';
  return 'You got this! ✨';
}

/* ========= Surprise ========= */
document.getElementById('surpriseBtn').addEventListener('click', ()=>{
  const msg = surprises[Math.floor(Math.random()*surprises.length)];
  document.getElementById('surpriseText').textContent = msg;
  toast('💌 '+msg);
});

/* ========= Toast ========= */
const toastEl = document.getElementById('toast');
let toastTimer=null;
function toast(msg){
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toastEl.classList.remove('show'), 3500);
}

/* ========= Service Worker ========= */
if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('./service-worker.js');
  });
}
