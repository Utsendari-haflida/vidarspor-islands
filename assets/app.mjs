import {ROLE, REGION, STATUS, PIN, filterPlaces, validateAtlas, csvFor, asGeoJSON} from './model.mjs';

const el = (tag, className, text) => {
  const x=document.createElement(tag);
  if(className) x.className=className;
  if(text!==undefined) x.textContent=text;
  return x;
};
const byId=id=>document.getElementById(id);
const atlas=byId('atlas'), query=byId('query'), region=byId('region'), status=byId('status');
const detail=byId('detail'), download=byId('download');
const state={roles:new Set(), matches:[]};
const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
const mobile=matchMedia('(max-width: 790px)');
const bounds=[[63.21,-24.66],[66.59,-13.37]];
const mapLimits=[[61.8,-28.8],[67.5,-9.4]];
let map, group, markers, doc, placeIndex, sources, initialFit=false;
let wasTriggeredBy;

async function json(name){
  const res=await fetch(new URL(`./data/${name}`,import.meta.url));
  if(!res.ok) throw new Error(`HTTP ${res.status}: ${name}`);
  return res.json();
}
function link(label,url,className){
  const a=el('a',className,label);
  a.href=url;
  a.target='_blank'; a.rel='noopener noreferrer';
  return a;
}
function mark(role){
  const r=ROLE[role], node=el('span','role-badge',r.letter);
  node.setAttribute('aria-hidden','true');node.style.setProperty('--role',r.color);
  return node;
}
function button(text, className){const b=el('button',className,text);b.type='button';return b;}
function option(value,label){const o=el('option','',label);o.value=value;return o;}
function setView(view){
  if(!['map','list'].includes(view)) return;
  atlas.dataset.view=view;
  document.querySelectorAll('.mobile-views button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
  if(view==='map'&&map&&byId('map').clientWidth){map.invalidateSize({pan:false});if(!initialFit) showIceland();}
}
function showIceland(){
  if(!map || !byId('map').clientWidth) return;
  map.fitBounds(bounds,{paddingTopLeft:[25,55],paddingBottomRight:[25,30],animate:false});
  initialFit=true;
}
function mapText(label, className, lat, lon, layer, anchor=[0,0]){
  L.marker([lat,lon],{interactive:false,keyboard:false,pane:'labels',icon:L.divIcon({className,html:el('span','',label),iconSize:[0,0],iconAnchor:anchor})}).addTo(layer);
}
function setupMap(base){
  map=L.map('map',{zoomControl:false,worldCopyJump:false,maxBounds:mapLimits,maxBoundsViscosity:0.84,minZoom:4.2,maxZoom:15,zoomSnap:0.25,zoomDelta:0.75,scrollWheelZoom:false,attributionControl:true,zoomAnimation:!noMotion.matches,fadeAnimation:!noMotion.matches});
  map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>');
  map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</a>');
  L.control.zoom({position:'bottomleft',zoomInTitle:'Þysja inn',zoomOutTitle:'Þysja út'}).addTo(map);
  L.control.scale({position:'bottomright',imperial:false,maxWidth:92}).addTo(map);
  map.createPane('grid'); map.getPane('grid').style.zIndex=300;
  map.createPane('labels'); map.getPane('labels').style.zIndex=425; map.getPane('labels').style.pointerEvents='none';
  const grid=L.layerGroup().addTo(map), labels=L.layerGroup().addTo(map), carto=L.layerGroup().addTo(map);
  for(const lat of [63,64,65,66,67]) L.polyline([[lat,-28],[lat,-10]],{pane:'grid',interactive:false,color:'#7ea49c',opacity:0.43,weight:1,dashArray:'3 5'}).addTo(grid);
  for(const lon of [-26,-24,-22,-20,-18,-16,-14,-12]) {
    L.polyline([[61.9,lon],[67.3,lon]],{pane:'grid',interactive:false,color:'#7ea49c',opacity:0.43,weight:1,dashArray:'3 5'}).addTo(grid);
    if(lon>=-24&&lon<=-14) mapText(`${-lon}° V`,'graticule-label',63.30,lon,carto);
  }
  mapText('NORÐUR-ATLANTSHAF','cartographic-label',63.15,-21.75,carto);
  mapText('GRÆNLANDSSUND','cartographic-label',66.40,-24.28,carto);
  mapText('NORÐURÍSHAF','cartographic-label',66.50,-19.60,carto);
  const kinds={land:{color:'#7e896e',weight:1,fillColor:'#e9e6c9',fillOpacity:1},lake:{color:'#8caaa5',weight:.65,fillColor:'#c0d5d2',fillOpacity:0.95},ice:{color:'#a1bab3',weight:.7,fillColor:'#f6f8eb',fillOpacity:.9}};
  for(const kind of ['land','ice','lake'])L.geoJSON(base,{filter:f=>f.properties.kind===kind,style:kinds[kind],interactive:false,smoothFactor:.65}).addTo(map);
  for(const f of base.features.filter(f=>f.properties.kind==='town')) mapText(f.properties.name,'place-label',f.geometry.coordinates[1],f.geometry.coordinates[0],labels,[-4,-2]);
  map.on('zoomend',()=>{if(map.getZoom()>=8.5){if(map.hasLayer(carto))map.removeLayer(carto);}else if(!map.hasLayer(carto))map.addLayer(carto);});
  // Counts stay readable where locations overlap. Spiderfy also separates shared locations.
  group=L.markerClusterGroup({showCoverageOnHover:false,animate:!noMotion.matches,maxClusterRadius:z=>z<7?32:37,spiderfyOnMaxZoom:true,iconCreateFunction:cluster=>{
    const count=cluster.getChildCount(), icon=el('span','',String(count));
    return L.divIcon({className:'atlas-cluster',html:icon,iconSize:[39,39],iconAnchor:[19,19]});
  }}).addTo(map);
  group.on('clusterclick',event=>{const node=event.layer.getElement();if(node) node.setAttribute('aria-label',`${event.layer.getChildCount()} staðir. Smelltu til að þysja.`);});
  const labelClusters=()=>{
    for(const node of byId('map').querySelectorAll('.atlas-cluster')) node.setAttribute('aria-label',`${node.textContent} staðir. Ýttu á Enter til að þysja.`);
  };
  group.on('animationend spiderfied unspiderfied',labelClusters); map.on('moveend',labelClusters);
  map.setView([65,-19],5.8);
  showIceland();
  byId('map-home').disabled=false;
  byId('map-home').addEventListener('click',showIceland);
  new ResizeObserver(()=>{if(map&&byId('map').clientWidth) {map.invalidateSize({pan:false});if(!initialFit) showIceland();}}).observe(byId('map'));
  markers=new Map(doc.places.map(p=>{
    const r=ROLE[p.roles[0]], icon=el('span','',r.letter);
    icon.style.setProperty('--role',r.color);
    const m=L.marker([p.lat,p.lon],{title:p.name, alt:p.name, icon:L.divIcon({className:`atlas-pin${p.precision==='address'?'':' approx'}`,html:icon,iconSize:[29,29],iconAnchor:[14,14]}),riseOnHover:true});
    m.on('add',()=>m.getElement()?.setAttribute('aria-label',`${p.name} — ${r.name}`));
    m.bindTooltip(el('span','',p.name),{direction:'top',offset:[0,-9]});
    m.on('click',()=>openPlace(p,m.getElement()));
    return [p.id,m];
  }));
  return labelClusters;
}

function replaceHash(id){
  const u=new URL(location.href);u.hash=id?`stadur=${id}`:'';
  history.replaceState(history.state,'',u);
}
function fromHash(){const match=location.hash.match(/^#stadur=([a-z0-9-]+)$/);return match ? placeIndex?.get(match[1]) : null;}
function showOnMap(p){
  if(!map) return;
  if(!state.matches.some(q=>q.id===p.id)) reset();
  if(mobile.matches) setView('map');
  atlas.scrollIntoView({block:'start',behavior:'instant'});
  map.invalidateSize({pan:false});
  const m=markers.get(p.id);
  if(!m||!group.hasLayer(m)) return;
  map.setView([p.lat,p.lon],Math.max(map.getZoom(),10.75),{animate:false});
  group.zoomToShowLayer(m,()=>{m.openTooltip();m.getElement()?.focus({preventScroll:true});});
}
function downloadFile(name,data,type){
  const u=URL.createObjectURL(new Blob([data],{type}));
  const a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),1500);
}
function openPlace(p,trigger){
  if(!detail.open) wasTriggeredBy=trigger || document.activeElement;
  if(download.open) download.close();
  const body=byId('detail-body'), title=el('h2','',p.name); title.id='detail-title';
  const tags=el('div','role-tags');
  for(const r of p.roles){const tag=el('span','tag');tag.append(mark(r),document.createTextNode(ROLE[r].name));tags.append(tag);}
  const facts=el('dl','data-list');
  for(const [k,v] of [['Staða',STATUS[p.status]],['Afurðir eða þjónusta',p.products.join(' · ')],['Nákvæmni',PIN[p.precision]],['Hnit',`${p.lat.toFixed(p.precision==='address'?5:3)}, ${p.lon.toFixed(p.precision==='address'?5:3)}`]]){
    if(v) facts.append(el('dt','',k),el('dd','',v));
  }
  const refs=el('ul','references');
  const refItem=(id,isGeo=false)=>{
    const s=sources.get(id), li=el('li');
    li.append(link(`${isGeo?'Staðsetning: ':''}${s.title} ↗`,s.url));return li;
  };
  for(const id of p.refs) refs.append(refItem(id));
  if(!p.refs.includes(p.geoRef)) refs.append(refItem(p.geoRef,true));
  const actions=el('div','detail-actions');
  if(map){const b=button('Sjá á korti','secondary');b.addEventListener('click',()=>{wasTriggeredBy=undefined;detail.close();showOnMap(p);});actions.append(b);}
  const osmUrl=`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=13/${p.lat}/${p.lon}`;
  actions.append(link('Opna í OpenStreetMap ↗',osmUrl,'secondary'));
  const feedback=el('p','detail-feedback','');feedback.setAttribute('aria-live','polite');
  const share=button('Afrita tengil','secondary');
  share.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(location.href);feedback.textContent='Tengill afritaður.';}
    catch{feedback.textContent='Afritaðu slóðina úr veffangastikunni.';}
  });
  actions.append(share);
  body.replaceChildren(title,el('p','sub',`${p.operator} · ${p.location} · ${REGION[p.region]}`),tags,el('p','',p.description),facts,el('hr'),el('h3','','Heimildir'),refs,actions,feedback);
  replaceHash(p.id);
  if(!detail.open) detail.showModal();
}

function applyFilters(){
  const filters={query:query.value,region:region.value,status:status.value,roles:[...state.roles]};
  state.matches=filterPlaces(doc.places,filters);
  const eligible=filterPlaces(doc.places,{...filters,roles:[]});
  for(const b of byId('roles').querySelectorAll('button')){
    b.setAttribute('aria-pressed',String(state.roles.has(b.dataset.role)));
    b.querySelector('.role-count').textContent=String(eligible.filter(p=>p.roles.includes(b.dataset.role)).length);
  }
  const n=state.matches.length,total=doc.places.length;
  byId('results-count').textContent=`${n} af ${total} stöðum`;
  if(map){
    group.clearLayers();group.addLayers(state.matches.map(p=>markers.get(p.id)));state.labelClusters?.();
    byId('map-count').textContent=`${n} / ${total} staðir`;
  }
  byId('reset').disabled=!filters.query&&!filters.region&&!filters.status&&!filters.roles.length;
  byId('empty').hidden=Boolean(n);
  const items=state.matches.map(p=>{
    const li=el('li','result'), b=button('');b.dataset.place=p.id;
    const text=el('span');text.append(el('span','result-label',p.name),el('span','result-meta',`${p.location} · ${REGION[p.region]}`));
    const chevron=el('span','chevron','›');chevron.setAttribute('aria-hidden','true');
    b.append(mark(p.roles[0]),text,chevron);
    b.addEventListener('click',()=>openPlace(p,b));li.append(b);return li;
  });
  const list=byId('results');list.replaceChildren(...items);list.scrollTop=0;
}
function reset(){query.value='';region.value='';status.value='';state.roles.clear();applyFilters();}
function setupControls(){
  for(const [id,r] of Object.entries(ROLE)){
    const b=button('','role-button');b.dataset.role=id;
    b.append(mark(id),el('span','',r.name),el('span','role-count'));
    b.addEventListener('click',()=>{if(state.roles.has(id))state.roles.delete(id);else state.roles.add(id);applyFilters();});
    byId('roles').append(b);
  }
  for(const [id,text] of Object.entries(REGION))region.append(option(id,text));
  for(const [id,text] of Object.entries(STATUS))status.append(option(id,text));
  query.addEventListener('input',applyFilters);region.addEventListener('change',applyFilters);status.addEventListener('change',applyFilters);
  byId('reset').addEventListener('click',()=>{reset();query.focus();});
  byId('exports').disabled=false;
  byId('exports').addEventListener('click',()=>download.showModal());
  for(const b of download.querySelectorAll('[data-format]')) b.addEventListener('click',()=>{
    const subset=byId('export-filtered').checked ? state.matches : doc.places;
    if(b.dataset.format==='csv')downloadFile('vidarspor-islands.csv',csvFor(subset,doc.sources),'text/csv;charset=utf-8');
    else downloadFile('vidarspor-islands.geojson',JSON.stringify(asGeoJSON(subset,doc.sources),null,2),'application/geo+json');
  });
  for(const d of [detail,download]) d.querySelector('[data-close]').addEventListener('click',()=>d.close());
  detail.addEventListener('close',()=>{if(detail.open)return;if(fromHash())replaceHash();if(wasTriggeredBy?.isConnected)wasTriggeredBy.focus({preventScroll:true});});
  addEventListener('hashchange',()=>{
    const place=fromHash();if(place)openPlace(place);
    else if(detail.open)detail.close();
  });
}

for(const b of document.querySelectorAll('.mobile-views button')) b.addEventListener('click',()=>setView(b.dataset.view));
document.querySelector('.skip').addEventListener('click',event=>{event.preventDefault();setView('list');byId('directory-title').focus();});
function mapError(){const message=byId('map-error');message.hidden=false;message.textContent='Kortið náðist ekki inn. Prófaðu að endurhlaða síðuna eða notaðu staðaskrána.';byId('map-count').textContent='Kort ótiltækt';}
try{
  doc=await json('places.json');validateAtlas(doc);
  placeIndex=new Map(doc.places.map(p=>[p.id,p]));sources=new Map(doc.sources.map(s=>[s.id,s]));
  setupControls();
  applyFilters();
  try{state.labelClusters=setupMap(await json('basemap.geojson'));}catch(error){map=null;mapError();setView('list');console.error(error);}
  applyFilters();
  const date=new Date(`${doc.updated}T00:00:00Z`);
  byId('updated').textContent=`Gögn yfirfarin ${new Intl.DateTimeFormat('is',{dateStyle:'long',timeZone:'UTC'}).format(date)}.`;
  const anchor=fromHash();if(anchor)openPlace(anchor);
}catch(error){
  mapError();byId('results-count').textContent='Ekki tókst að hlaða staðaskrá. Endurhladdu síðuna.';console.error(error);
}finally{atlas.setAttribute('aria-busy','false');}
