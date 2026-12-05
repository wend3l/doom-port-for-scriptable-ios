(function(){
 const F={{FRAMES_JSON}}; // from src/assets/skins/frames.json
 const $=id=>document.getElementById(id), probe=$('fitProbe'), m=$('machine');
 let last='';
 function size(){const de=document.documentElement;return [probe.clientWidth||de.clientWidth||innerWidth||0, probe.clientHeight||de.clientHeight||innerHeight||0];}
 function place(el,f,v){if(!el||!f)return;const s=el.style;s.left=f[0]/v.w*100+'%';s.top=f[1]/v.h*100+'%';s.width=f[2]/v.w*100+'%';s.height=f[3]/v.h*100+'%';}
 function pin(){if(scrollX||scrollY)scrollTo(0,0);for(const e of [document.body,m])if(e&&(e.scrollTop||e.scrollLeft)){e.scrollTop=0;e.scrollLeft=0;}}
 const safe=$('safeProbe');
 function insets(){
  if(!safe)return [0,0,0,0];
  const cs=getComputedStyle(safe);
  return ['paddingTop','paddingRight','paddingBottom','paddingLeft'].map(k=>parseFloat(cs[k])||0);
 }
 function fit(){
  const [W0,H0]=size();if(W0<=0||H0<=0)return;
  // Respect the safe areas (Dynamic Island, rounded corners, home indicator).
  // In portrait the case's blank top cap (about 7.5% of its height) may sit
  // behind the island, so only the part of the top inset beyond that counts.
  const [it,ir,ib,il]=insets(), portrait0=W0<=H0;
  const top=portrait0?Math.max(0,it-H0*0.075):it, W=Math.max(1,W0-il-ir), H=Math.max(1,H0-top-ib);
  const orient=W0>H0?'landscape':'portrait', v=F[orient], lay=m.dataset.skin==='keyboard'?'keyboard':'pad';
  last=W0+'x'+H0+':'+lay;
  if(m.dataset.orient!==orient){
   m.dataset.orient=orient;
   place(m.querySelector('.screen'),v.screen,v);
   place($('pad'),v.dpad,v);
   for(const name of ['pad','keyboard'])for(const b of document.querySelectorAll('[data-layout="'+name+'"] .skin-key'))
    place(b,v[name][b.dataset.key+(b.dataset.slot?'#'+b.dataset.slot:'')],v);
  }
  let scale=Math.min(W/v.w,H/v.h);
  if(orient==='landscape'){
   // Scriptable keeps landscape pages out of the side safe areas; zoom until the
   // outermost control is just inside the edge, trimming only the blank case rim.
   let lo=v.screen[0],hi=v.screen[0]+v.screen[2];
   const rects=Object.values(v[lay]);if(lay==='pad')rects.push(v.dpad);
   for(const r of rects){lo=Math.min(lo,r[0]);hi=Math.max(hi,r[0]+r[2]);}
   const trim=Math.max(0,Math.min(lo,v.w-hi)-4);
   scale=Math.max(scale,Math.min(H/v.h,W/(v.w-2*trim)));
  }
  const dpr=window.devicePixelRatio||1, snap=n=>Math.round(n*dpr)/dpr, rw=snap(v.w*scale), rh=snap(v.h*scale);
  Object.assign(m.style,{width:rw+'px',height:rh+'px',left:snap(il+(W-rw)/2)+'px',top:snap(top+(H-rh)/2)+'px'});
  pin();
 }
 function check(){const [W,H]=size(),lay=m.dataset.skin==='keyboard'?'keyboard':'pad';if(W+'x'+H+':'+lay!==last)fit();}
 fit();
 requestAnimationFrame(fit);setTimeout(fit,150);setTimeout(fit,700);
 addEventListener('resize',fit);addEventListener('orientationchange',()=>{fit();setTimeout(fit,250)});
 addEventListener('pageshow',fit);document.addEventListener('visibilitychange',()=>{if(!document.hidden)fit()});
 window.visualViewport?.addEventListener('resize',fit);
 if('ResizeObserver' in window)new ResizeObserver(check).observe(probe);
 new MutationObserver(check).observe(m,{attributes:true,attributeFilter:['data-skin']});
 setInterval(check,500);
 addEventListener('scroll',pin,{passive:true});
 for(const t of ['gesturestart','gesturechange','gestureend'])document.addEventListener(t,e=>{if(e.cancelable)e.preventDefault()},{passive:false});
})();
