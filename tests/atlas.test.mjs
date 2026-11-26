import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const local = path => new URL(path, import.meta.url);
const atlas = async () => (await import('../assets/model.mjs'));
const places = [
  {id:'thjorsardalur', name:'Þjórsárdalur', operator:'Land og skógur', location:'Skriðufell', region:'south', roles:['mill', 'sale'], products:['Borðviður'], status:'listed'},
  {id:'vaglir', name:'Vaglir', operator:'Land og skógur', location:'Fnjóskadalur', region:'north', roles:['grow', 'mill'], products:['Trjáfræ'], status:'listed'},
  {id:'tunguskogur', name:'Tunguskógur', operator:'Skógræktarfélag Ísafjarðar', location:'Tungudalur', region:'westfjords', roles:['grow'], products:['Sveppir'], status:'forest'},
];

test('leit finnur séríslensk heiti án brodda og samsetningar leitarorða', async () => {
  const {filterPlaces} = await atlas();
  assert.deepEqual(filterPlaces(places, {query:'thjorsardalur bordvidur'}).map(x=>x.id), ['thjorsardalur']);
  assert.deepEqual(filterPlaces(places, {query:'isafjardar sveppir'}).map(x=>x.id), ['tunguskogur']);
  assert.deepEqual(filterPlaces(places, {query:'ísafjarðar möl'}), []);
});

test('síur sameina landshluta, stöðu og eitt af völdum hlutverkum', async () => {
  const {filterPlaces} = await atlas();
  assert.deepEqual(filterPlaces(places,{roles:['mill','sale'],region:'north',status:'listed'}).map(x=>x.id), ['vaglir']);
  assert.equal(filterPlaces(places,{roles:['mill','sale']}).length, 2);
  assert.equal(filterPlaces(places,{roles:['grow'],status:'forest'}).length, 1);
});

test('allar kortafærslur eru einstakar, innan Íslands og með heimildir um stað og starfsemi', async () => {
  const {validateAtlas, ROLE, REGION, STATUS, PIN} = await atlas();
  const doc=JSON.parse(await readFile(local('../assets/data/places.json'),'utf8'));
  assert.equal(validateAtlas(doc), true);
  assert.ok(doc.places.length >= 30);
  assert.ok(doc.sources.length >= 15);
  assert.deepEqual([...new Set(doc.places.flatMap(p=>p.roles))].sort(),Object.keys(ROLE).sort());
  assert.deepEqual([...new Set(doc.places.map(p=>p.region))].sort(),Object.keys(REGION).sort());
  for(const p of doc.places){
    assert.ok(STATUS[p.status] && PIN[p.precision]);
    assert.ok(p.refs.some(id=>doc.sources.some(s=>s.id===id)));
  }
});

test('gagnaafrit með tvíteknu auðkenni eða óþekktri heimild er hafnað', async () => {
  const {validateAtlas} = await atlas();
  const doc=JSON.parse(await readFile(local('../assets/data/places.json'),'utf8'));
  assert.throws(()=>validateAtlas({...doc,places:[...doc.places,doc.places[0]]}), /auðkenni/i);
  const bad=structuredClone(doc); bad.places[0].geoRef='missing';
  assert.throws(()=>validateAtlas(bad), /heimild/i);
});

test('hnit færslna og tengdar heimildir skila sér í útflutt GeoJSON', async () => {
  const {asGeoJSON, csvFor} = await atlas();
  const doc=JSON.parse(await readFile(local('../assets/data/places.json'),'utf8'));
  const f=asGeoJSON([doc.places[0]],doc.sources).features[0];
  assert.deepEqual(f.geometry.coordinates,[doc.places[0].lon,doc.places[0].lat]);
  assert.match(f.properties.heimildir[0],/^https:\/\//);
  assert.match(csvFor([{...doc.places[0],name:'=1+1'}],doc.sources),/"'=1\+1"/);
});
