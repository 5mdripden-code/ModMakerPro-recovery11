/* Texture library catalog logic for the picker (no DOM): search, tags, paging, the virtual grid window and a
   small thumbnail cache. Same search rules as modmaker/texlib/catalog.py (tests check both give the same ids).
   Built for thousands of entries: the grid only creates the rows on screen, thumbnails are asked for lazily. */
'use strict';
(function(root){
function words(text){ return String(text==null?'':text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
function haystack(e){ return [String(e.id||''),String(e.label||'')].concat(e.tags||[]).join(' ').toLowerCase(); }
function matches(e, qw, tags){
  const hay=haystack(e);
  for(const w of qw) if(hay.indexOf(w)<0) return false;
  const have=new Set(e.tags||[]);
  for(const t of tags) if(!have.has(t)) return false;
  return true; }
function tagCounts(list){
  const c={}; list.forEach(e=>(e.tags||[]).forEach(t=>{ c[t]=(c[t]||0)+1; }));
  return Object.keys(c).sort((a,b)=>(c[b]-c[a])||(a<b?-1:a>b?1:0)).map(t=>[t,c[t]]); }
function filter(entries, text, tags){
  const qw=words(text), tg=(tags||[]).map(t=>String(t).trim().toLowerCase()).filter(Boolean);
  return (qw.length||tg.length)?entries.filter(e=>matches(e,qw,tg)):entries.slice(); }
function query(entries, text, tags, page, perPage){
  const per=Math.max(1,Math.min(500,(perPage|0)||60));
  const hits=filter(entries, text, tags);
  const pages=Math.max(1,Math.ceil(hits.length/per));
  const pg=Math.max(0,Math.min(page|0,pages-1));
  return {total:hits.length,page:pg,pages,perPage:per,items:hits.slice(pg*per,(pg+1)*per),tags:tagCounts(hits)}; }
/* The rows a virtual grid draws: only what is on screen plus `overscan` rows each side. */
function gridWindow(total, cols, rowH, scrollTop, viewH, overscan){
  cols=Math.max(1,cols|0); rowH=Math.max(1,+rowH||1); overscan=Math.max(0,overscan==null?2:overscan|0);
  const rows=Math.ceil(Math.max(0,total)/cols);
  const firstRow=Math.max(0,Math.floor(Math.max(0,+scrollTop||0)/rowH)-overscan);
  const lastRow=Math.min(rows,Math.ceil((Math.max(0,+scrollTop||0)+Math.max(0,+viewH||0))/rowH)+overscan);
  return {rows, firstRow, lastRow, first:firstRow*cols, last:Math.min(total,lastRow*cols),
          padTop:firstRow*rowH, padBottom:Math.max(0,(rows-lastRow)*rowH), height:rows*rowH}; }
function columns(width, cell, gap){ cell=Math.max(1,+cell||1); gap=Math.max(0,+gap||0); return Math.max(1,Math.floor((Math.max(0,+width||0)+gap)/(cell+gap))); }
/* A small LRU for thumbnail data URLs (only the ones the grid showed recently stay in memory). */
function LRU(max){ this.max=Math.max(1,max|0||400); this.map=new Map(); }
LRU.prototype.get=function(k){ if(!this.map.has(k)) return undefined; const v=this.map.get(k); this.map.delete(k); this.map.set(k,v); return v; };
LRU.prototype.set=function(k,v){ if(this.map.has(k)) this.map.delete(k); this.map.set(k,v); while(this.map.size>this.max) this.map.delete(this.map.keys().next().value); };
LRU.prototype.size=function(){ return this.map.size; };
const api={words,haystack,matches,tagCounts,filter,query,gridWindow,columns,LRU};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
if(root) root.MMTexlibCatalog=api;
})(typeof window!=='undefined'?window:(typeof globalThis!=='undefined'?globalThis:null));
