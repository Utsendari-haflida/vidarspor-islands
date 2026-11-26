export const ROLE = Object.freeze({
  grow:{name:'Fræ og plöntur', letter:'F', color:'#637127'},
  forest:{name:'Skógur og uppskera', letter:'S', color:'#2f694a'},
  harvest:{name:'Högg og flutningur', letter:'H', color:'#8d5a2d'},
  mill:{name:'Sögun og timbur', letter:'T', color:'#923b2e'},
  product:{name:'Úrvinnsla og notkun', letter:'Ú', color:'#753f68'},
  sale:{name:'Sala og afhending', letter:'A', color:'#2a6273'},
  knowledge:{name:'Rannsóknir og fræðsla', letter:'R', color:'#485272'},
});
export const REGION = Object.freeze({capital:'Höfuðborgarsvæðið', southwest:'Suðurnes', west:'Vesturland', westfjords:'Vestfirðir', north:'Norðurland', east:'Austurland', south:'Suðurland'});
export const STATUS = Object.freeze({listed:'Skráð starfsemi', seasonal:'Árstíðabundið', forest:'Skógur eða ræktunarsvæði', documented:'Skráð framkvæmd', research:'Rannsóknir eða fræðsla'});
export const PIN = Object.freeze({address:'Skráð starfsstaðfang', site:'Staður; hnit nálguð', area:'Svæðispunktur; ekki nákvæmt heimilisfang'});
const collator = new Intl.Collator('is', {sensitivity:'base', numeric:true});

export function normalize(text='') {
  return String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ð','d').replaceAll('þ','th').replaceAll('æ','ae').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
export function filterPlaces(places, {query='', roles=[], region='', status=''}={}) {
  const tokens = normalize(query).split(' ').filter(Boolean);
  return places.filter(p => (!region || p.region===region) && (!status || p.status===status) &&
    (!roles.length || roles.some(role=>p.roles.includes(role))) && (!tokens.length || (()=>{
      const hay=normalize([p.name,p.location,p.operator,REGION[p.region],p.description,...p.roles.map(r=>ROLE[r]?.name),...p.products].join(' '));
      return tokens.every(token=>hay.includes(token));
    })())).sort((a,b)=>collator.compare(a.name,b.name));
}
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const filled=x=>typeof x==='string' && x.trim().length>0;
const slug=x=>typeof x==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(x);
const validUrl=s=> { try { const u=new URL(s); return u.protocol==='https:' && !u.username && !u.password; } catch { return false; } };
export function validateAtlas(atlas) {
  if(!atlas || !/^\d{4}-\d{2}-\d{2}$/.test(atlas.updated) || !Array.isArray(atlas.sources) || !Array.isArray(atlas.places) || !atlas.places.length) throw new Error('Ógild gagnaskrá');
  const sources=new Set();
  for(const s of atlas.sources){
    if(!slug(s.id)||sources.has(s.id)||!filled(s.title)||!validUrl(s.url)) throw new Error('Ógild heimild');
    sources.add(s.id);
  }
  const seen=new Set();
  for(const p of atlas.places){
    if(!slug(p.id)||seen.has(p.id)) throw new Error(`Ógilt eða tvítekið auðkenni: ${p.id}`);
    seen.add(p.id);
    if(![p.name,p.operator,p.location,p.description].every(filled)||!own(REGION,p.region)||!own(STATUS,p.status)||!own(PIN,p.precision)) throw new Error(`Ógild lýsing: ${p.id}`);
    if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||p.lat<63.25||p.lat>66.65||p.lon< -24.65||p.lon> -13.05) throw new Error(`Ógild hnit: ${p.id}`);
    if(!Array.isArray(p.roles)||!p.roles.length||new Set(p.roles).size!==p.roles.length||p.roles.some(r=>!own(ROLE,r))||!Array.isArray(p.products)||p.products.some(x=>!filled(x))) throw new Error(`Ógild flokkun: ${p.id}`);
    if(!Array.isArray(p.refs)||!p.refs.length||p.refs.some(s=>!sources.has(s))||!sources.has(p.geoRef)) throw new Error(`Heimild vantar: ${p.id}`);
  }
  return true;
}

export function asGeoJSON(places,sources) {
  const urls=new Map(sources.map(s=>[s.id,s.url]));
  return {type:'FeatureCollection',features:places.map(p=>({type:'Feature',id:p.id,geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{heiti:p.name,adilli:p.operator,stadur:p.location,landshluti:REGION[p.region],hlutverk:p.roles.map(r=>ROLE[r].name),afurdir:p.products,stada:STATUS[p.status],nakvaemni:PIN[p.precision],lysing:p.description,heimildir:p.refs.map(r=>urls.get(r)),hnitaheimild:urls.get(p.geoRef)}}))};
}
export function csvFor(places,sources) {
  const cols=['id','heiti','adilli','stadur','landshluti','hlutverk','afurdir','stada','nakvaemni','breidd','lengd','lysing','heimildir','hnitaheimild'];
  const field=value=>{
    let s=Array.isArray(value)?value.join(' | '):String(value ?? '');
    if(typeof value!=='number' && /^[\s]*[=+@-]|^[\t\r\n]/u.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+[cols.join(','),...asGeoJSON(places,sources).features.map(f=>{
    const p=f.properties;
    return cols.map(k=>field(k==='id'?f.id:k==='breidd'?f.geometry.coordinates[1]:k==='lengd'?f.geometry.coordinates[0]:p[k])).join(',');
  })].join('\r\n')+'\r\n';
}
