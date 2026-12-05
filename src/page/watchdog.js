(function () {
 window.__doomStage="loading the page";
 window.__doomReport=function (stage, reason) {
   var info=document.getElementById("status");
   if (!info) return;
   document.getElementById("boot").hidden=false;
   var power=document.getElementById("power"); if(power)power.disabled=true;
   document.getElementById("boot").classList.add("boot-error");
   info.textContent="Startup stopped while "+stage+": "+String(reason || "unknown error").slice(0,150);
 };
 window.addEventListener("error",function(e){window.__doomReport(window.__doomStage,e.message)});
 window.addEventListener("unhandledrejection",function(e){window.__doomReport(window.__doomStage,e.reason && (e.reason.message || e.reason))});
 // Progress-based watchdog: every startup stage calls __doomProgress(), which
 // re-arms a 25 s timer. Only a stage that makes no progress for 25 s is reported.
 var timer=0;
 function stalled(){
   var st=window.DoomPocket&&window.DoomPocket.inspect();
   if(st&&(st.started||st.failed))return;
   window.__doomReport(window.__doomStage,"No progress for 25 seconds. Close this screen and run the script again. If it keeps happening, restart Scriptable to free memory.");
 }
 window.__doomProgress=function(){
   clearTimeout(timer);
   var st=window.DoomPocket&&window.DoomPocket.inspect();
   if(st&&(st.started||st.failed))return;
   timer=setTimeout(stalled,25000);
 };
 window.__doomProgress();
})();
