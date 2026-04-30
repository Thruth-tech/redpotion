// ─── Craft Your Potion: drag physics + state ──────────────────────────────
(function(){
  const STRATS = [
    {id:'lend',  label:'Lending',         color:'#ff4d4d', apr:6.2,  risk:1},
    {id:'trade', label:'Trading',         color:'#a78bfa', apr:9.4,  risk:2},
    {id:'loop',  label:'Looping',         color:'#f97316', apr:14.8, risk:3},
    {id:'dn',    label:'Delta Neutral',   color:'#22d3ee', apr:8.1,  risk:1},
    {id:'stake', label:'Staking',         color:'#a3e635', apr:5.4,  risk:1},
    {id:'lp',    label:'LP',              color:'#f472b6', apr:11.2, risk:2},
    {id:'deriv', label:'Derivative',      color:'#60a5fa', apr:10.6, risk:2},
    {id:'spot',  label:'Spot Holding',    color:'#fbbf24', apr:3.2,  risk:1},
    {id:'pred',  label:'Prediction Market',color:'#34d399',apr:12.4, risk:3},
  ];
  const MAX_PICKS = 3;
  const picked = [];

  // build tray
  const tray = document.getElementById('tray');
  STRATS.forEach(s => {
    const el = document.createElement('div');
    el.className = 'strat';
    el.dataset.id = s.id;
    el.style.setProperty('--c', s.color);
    el.innerHTML = `<span class="swatch"></span>${s.label}`;
    tray.appendChild(el);
    attachDrag(el, s);
  });

  // refs
  const flaskWrap = document.getElementById('potion-wrap');
  const aprFill = document.getElementById('apr-fill');
  const aprVal  = document.getElementById('apr-val');
  const riskDots= document.getElementById('risk-dots');
  const riskVal = document.getElementById('risk-val');
  const stepEl  = document.getElementById('step-num');
  const leftEl  = document.getElementById('left-count');
  const titleEl = document.getElementById('title');
  const stage   = document.getElementById('stage');
  const liquid  = document.getElementById('liquid-main');
  const liquidBack = document.getElementById('liquid-back');
  const meniscus = document.getElementById('meniscus-line');
  const liquidColorStop1 = document.getElementById('liq-stop-1');
  const liquidColorStop2 = document.getElementById('liq-stop-2');
  const liquidColorStop3 = document.getElementById('liq-stop-3');

  function updateStats(){
    const apr = picked.reduce((s,p)=>s+p.apr,0);
    const risk = Math.min(4, picked.reduce((s,p)=>s+p.risk,0));
    aprFill.style.height = Math.min(100, (apr/30)*100) + '%';
    aprVal.textContent = apr.toFixed(2) + '%';
    [...riskDots.children].forEach((d,i)=> d.classList.toggle('on', i<risk));
    riskVal.textContent = ['—','LOW','MED','HIGH','EXTREME'][risk] || '—';
    stepEl.textContent = 'Step ' + String(Math.min(picked.length+1, MAX_PICKS)).padStart(2,'0');
    leftEl.textContent = Math.max(0, MAX_PICKS - picked.length);

    // blend liquid color from picked strats
    if(picked.length){
      const cs = picked.map(p=>p.color);
      liquidColorStop1.setAttribute('stop-color', lighten(cs[0], 35));
      liquidColorStop2.setAttribute('stop-color', cs[Math.min(1,cs.length-1)]);
      liquidColorStop3.setAttribute('stop-color', darken(cs[cs.length-1], 60));
    }
  }

  // simple color helpers
  function hex2rgb(h){h=h.replace('#','');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}
  function rgb2hex(r,g,b){return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('')}
  function lighten(h,p){const [r,g,b]=hex2rgb(h);return rgb2hex(r+(255-r)*p/100, g+(255-g)*p/100, b+(255-b)*p/100)}
  function darken(h,p){const [r,g,b]=hex2rgb(h);return rgb2hex(r*(1-p/100), g*(1-p/100), b*(1-p/100))}

  // liquid level animation
  let levelT = 0; // 0..1
  let levelTarget = 0;
  let phase = 0;
  function buildLiquidPath(t, freq, ph, amp){
    // flask interior approx: bottle bowl from y=200 (top) to y=560 (bottom)
    const TOP = 220, BOT = 560;
    const surfaceY = BOT - (BOT-TOP)*t;
    const halfW = 200;
    const cx = 200;
    let d = '';
    const steps = 36;
    for(let i=0;i<=steps;i++){
      const u = i/steps;
      const x = cx - halfW + u*halfW*2;
      const wave = Math.sin(u*Math.PI*2*freq + ph) * amp * (t>0?1:0);
      const y = surfaceY + wave;
      d += (i===0?'M':'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' ';
    }
    d += `L ${cx+halfW} ${BOT+40} L ${cx-halfW} ${BOT+40} Z`;
    return d;
  }
  function buildMeniscus(t, freq, ph, amp){
    const TOP=220, BOT=560;
    const surfaceY = BOT - (BOT-TOP)*t;
    const halfW = 200, cx=200;
    const steps=36;
    let top='', bot='';
    for(let i=0;i<=steps;i++){
      const u=i/steps;
      const x=cx-halfW+u*halfW*2;
      const wave=Math.sin(u*Math.PI*2*freq+ph)*amp;
      top += (i===0?'M':'L') + x.toFixed(1)+','+(surfaceY+wave).toFixed(1)+' ';
    }
    for(let i=steps;i>=0;i--){
      const u=i/steps;
      const x=cx-halfW+u*halfW*2;
      const wave=Math.sin(u*Math.PI*2*freq+ph)*amp;
      bot += 'L'+x.toFixed(1)+','+(surfaceY+wave+5).toFixed(1)+' ';
    }
    return top+bot+'Z';
  }

  function tick(){
    levelT += (levelTarget - levelT) * 0.08;
    phase += 0.05 + (Math.abs(levelTarget-levelT)*0.4);
    const amp = 3 + Math.abs(levelTarget-levelT)*40;
    if(liquid)     liquid.setAttribute('d', buildLiquidPath(levelT, 1.4, phase, amp));
    if(liquidBack) liquidBack.setAttribute('d', buildLiquidPath(levelT, 1.8, phase+1, amp*0.6));
    if(meniscus)   meniscus.setAttribute('d', buildMeniscus(levelT, 1.4, phase, amp));
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ─── drag handling ──────────────────────────────────────────────
  // helper: animate the chip flying into the flask, then commit pick
  function flyIntoFlask(el, strat){
    const flaskBox = flaskWrap.getBoundingClientRect();
    const elBox = el.getBoundingClientRect();
    const targetX = flaskBox.left + flaskBox.width/2;
    const targetY = flaskBox.top + flaskBox.height*0.55;
    const tx = targetX - (elBox.left + elBox.width/2);
    const ty = targetY - (elBox.top + elBox.height/2);
    el.style.transition = 'transform .55s cubic-bezier(.5,0,.6,1.1), opacity .35s';
    el.style.transform = `translate(${tx}px, ${ty}px) scale(.4)`;
    el.style.opacity = '0';
    setTimeout(() => {
      el.classList.add('used');
      el.style.transform = '';
      el.style.opacity = '';
      el.style.transition = '';
    }, 560);
    commitPick(strat);
  }

  function attachDrag(el, strat){
    let dragging = false, moved = false, startX=0, startY=0;
    const DRAG_THRESHOLD = 6; // px before considered a real drag

    el.addEventListener('pointerdown', e => {
      if(picked.length >= MAX_PICKS || el.classList.contains('used')) return;
      dragging = true; moved = false;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      startX = e.clientX; startY = e.clientY;
    });
    el.addEventListener('pointermove', e => {
      if(!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if(!moved && Math.hypot(dx,dy) > DRAG_THRESHOLD){
        moved = true;
        el.classList.add('dragging');
      }
      if(moved){
        el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
      }
    });
    el.addEventListener('pointerup', e => {
      if(!dragging) return;
      dragging = false;
      el.classList.remove('dragging');

      // CLICK (no drag) → fly into flask
      if(!moved){
        flyIntoFlask(el, strat);
        return;
      }

      // DRAG → hit-test against flask
      const flaskBox = flaskWrap.getBoundingClientRect();
      const hit = e.clientX > flaskBox.left && e.clientX < flaskBox.right &&
                  e.clientY > flaskBox.top  && e.clientY < flaskBox.bottom;
      if(hit){
        flyIntoFlask(el, strat);
      } else {
        // miss: fade + shrink in place (matches flyIntoFlask timing), then silently reset & fade back
        el.style.transition = 'transform .55s cubic-bezier(.5,0,.6,1.1), opacity .35s';
        el.style.transform += ' scale(.4)';
        el.style.opacity = '0';
        setTimeout(()=>{
          el.style.transition = 'none';
          el.style.transform = '';
          // force reflow so the next transition takes effect
          void el.offsetWidth;
          el.style.transition = 'opacity .25s ease';
          el.style.opacity = '';
          setTimeout(()=>{ el.style.transition=''; }, 260);
        }, 560);
      }
    });
    el.addEventListener('pointercancel', () => {
      dragging = false; moved = false;
      el.classList.remove('dragging');
      el.style.transform='';
    });
  }

  function commitPick(s){
    picked.push(s);
    levelTarget = picked.length / MAX_PICKS;
    flaskWrap.classList.add('over');
    setTimeout(()=>flaskWrap.classList.remove('over'), 450);
    updateStats();
    if(picked.length >= MAX_PICKS){
      setTimeout(finalize, 600);
    }
  }

  function finalize(){
    flaskWrap.classList.add('glow');
    titleEl.innerHTML = 'Potion <span class="red">crafted</span>';
    document.querySelector('.subtitle').innerHTML = '<span class="step">Ready</span> · entering vault...';
    setTimeout(()=>{
      stage.classList.add('fading');
      document.body.classList.add('handing-off');
      try { localStorage.setItem('rp.intro.done','1'); } catch(e){}
    }, 1100);
    setTimeout(()=>{
      window.location.href = 'landing.html';
    }, 1900);
  }

  updateStats();
})();
