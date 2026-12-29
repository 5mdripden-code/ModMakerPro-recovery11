/* 1.7.6 (Jay, Dec 14 2026: "when they auth discord can their modmaker profile picture show as that").
   The Discord avatar is the ModMaker profile picture wherever the app shows the account:
     - header account chip (#acct-chip): the user icon becomes the round picture
     - account popout (#pop-license .rs-av): the initial tile becomes the picture
     - Account page (#mm-account, "Signed in as ..."): a small round picture before the line
   The host downloads and checks the picture (modmaker/discord_avatar.py) and sends it in the licence view as
   account.avatar = {src: "data:image/...;base64,...", rev}. The page never loads a remote address.
   No picture (no Discord avatar, Discord not linked, signed out, offline before the first download, a picture that
   fails to decode): nothing is added and the current default (icon / initial / plain line) stays as it is. */
(function(){
  'use strict';
  var SRC_RE=/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/]+={0,2}$/;
  var broken={};          /* rev -> true once an <img> could not decode it: never tried again this session */
  function lic(){ try{ return (window.MMLicense&&MMLicense.state&&MMLicense.state())||(window.MM&&MM.S&&MM.S.license)||null; }catch(e){ return null; } }
  /* The picture to show, or null for the default. Same signed-in rule as the account chip and the popout. */
  function pick(L){
    var A=(L&&L.account)||{}, av=A.avatar;
    if(!av||typeof av!=='object'||!A.signedIn||!A.discordLinked||A.signedOut||A.sessionStale||(L&&L.needsRegistration)) return null;
    if(typeof av.src!=='string'||av.src.length>400000||!SRC_RE.test(av.src)) return null;
    var rev=String(av.rev||'').slice(0,40); if(!rev||broken[rev]) return null;
    return {src:av.src,rev:rev};
  }
  function img(cls,a){
    var i=document.createElement('img'); i.className='mm-dav '+cls; i.alt=''; i.draggable=false;
    i.setAttribute('aria-hidden','true'); i.setAttribute('data-rev',a.rev);
    i.addEventListener('error',function(){ broken[a.rev]=true; apply(); });   /* never a broken image: back to the default */
    i.src=a.src; return i;
  }
  /* Put the picture in `box` (or take it out). `on` is the class that hides the default under it. */
  function place(box,cls,a,first){
    if(!box) return;
    var cur=box.querySelector('img.'+cls);
    if(!a){ if(cur) cur.remove(); box.classList.remove('mm-dav-on'); return; }
    if(cur&&cur.getAttribute('data-rev')===a.rev&&box.classList.contains('mm-dav-on')) return;
    if(cur) cur.remove();
    var n=img(cls,a); if(first) box.insertBefore(n,box.firstChild); else box.appendChild(n);
    box.classList.add('mm-dav-on');
  }
  function acctLine(){
    var root=document.getElementById('mm-account'); if(!root||root.hidden) return null;
    var lines=root.querySelectorAll('.cur .mut');
    for(var i=0;i<lines.length;i++){ if(/^\s*Signed in as\b/.test(lines[i].textContent||'')) return lines[i]; }
    return null;
  }
  var busy=false;
  function apply(){
    if(busy) return; busy=true;
    try{
      var a=pick(lic());
      place(document.getElementById('acct-chip'),'mm-dav-chip',a,true);
      document.querySelectorAll('#pop-license .rs-av').forEach(function(t){ place(t,'mm-dav-tile',a,false); });
      var line=acctLine(); if(line) place(line,'mm-dav-acct',a,true);
    }catch(e){}
    busy=false;
  }
  var queued=false;
  function soon(){ if(queued) return; queued=true; setTimeout(function(){ queued=false; apply(); },0); }
  function start(){
    new MutationObserver(soon).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    setInterval(apply,1500);   /* a picture that arrives after the account text was drawn */
    apply();
  }
  window.MMDiscordAvatar={pick:pick,apply:apply,_broken:broken};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();
