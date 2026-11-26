# Viðarspor Íslands

[Gagnvirkt kort á GitHub Pages](https://utsendari-haflida.github.io/vidarspor-islands/)

Íslenskur atlas yfir staði sem tengjast virðiskeðju íslensks viðar og annarra skógarafurða. Hér má leita að stöðum, aðilum og afurðum, sía eftir hlutverkum, landshluta og stöðu, opna heimildir að hverjum punkti og flytja út gögn sem CSV eða GeoJSON. Á farsíma er skipt á milli korts og staðaskrár.

## Afmörkun

- Staður er skráður þegar hægt er að tengja hann við skilgreint þrep: fræ og plöntur, skógarumhirðu eða uppskeru, högg og flutninga, sögun, úrvinnslu, sölu eða fræðslu. Sama færsla getur haft fleiri en eitt hlutverk. Forritið sýnir fyrsta hlutverk í pinna, en síar á öll hlutverk.
- Sögunarmylluskrá Íslensks timburs og skrá Viðarmiðlunar eru samkeyrðar við starfsstöðvar og afurðasíður rekstraraðila. Aðrir punktar koma úr staðbundnum heimildum, svo sem kynningum á skógarbýlum, lýsingum á mannvirkjum og vörusíðum. Þetta er heimildasafn, ekki opinber heildarskrá eða staðfesting á lager, leyfum, vottun eða umferðarrétti.
- Aðeins opinberar starfsstöðvar og staðir sem heimildir hafa nafngreint eru sýndir. Skógarbýli eru merkt við jörð eða svæði, ekki við heimili, inngang eða skógarreit. Brotin útlína merkir nálgun. Fyrir sumar heimildir er aðeins skráð dæmi frá tilteknu ári; dagsetningar staðfesta ekki núverandi starfssemi.
- Færslurnar ná ekki til allra skógarreita, verktaka, afurða eða útsölustaða. Það vantar til dæmis heimildir um nokkra sölustaði og nákvæm hnit sumra vinnslna. Ekki eru merktar inn almennar timburverslanir án tengingar við tiltekna íslenska skógarafurð.

## Gögn og leiðréttingar

[Staðaskráin](assets/data/places.json) er ein JSON-skrá. `places` geymir færslur og `sources` heimildalista. `refs` vísar á heimildir um hlutverk staðarins; `geoRef` vísar á staðfangaskrá, kort eða staðlýsingu. Hnit eru WGS84 (`lat`, `lon`). `precision` er annaðhvort `address` (skráð starfsstaðfang), `site` (staður, hnit nálguð) eða `area` (svæðispunktur). Í útfluttu GeoJSON eru hnit í röðinni `[lon, lat]`.

Til að bæta við stað eða leiðrétta færslu: opnaðu mál í geymslunni með nafni, hlutverki og tengli á opinbera heimild. Taktu fram hvort hnitin séu staðfang eða nálgun. Ekki birta persónulegar samskiptaupplýsingar eða nákvæm hnit að heimili. `updated` er dagsetning yfirferðar gagnaskrár, ekki sjálfvirk vöktun.

## Keyrsla og prófanir

Engin uppsetning, API-lykill eða byggingarskref eru nauðsynleg. Keyrðu staðbundinn vefþjón úr rót:

```sh
python3 -m http.server 8000
```

Opnaðu `http://localhost:8000`. Prófanir á síum, hnitum, heimildum og útflutningi:

```sh
node --test tests/atlas.test.mjs
```

Kóðinn og grunnkortið hlaðast frá sama vef. Vefurinn notar ekki kökur, fjarmælingu eða kortaflísar frá þriðja aðila; heimilda- og OpenStreetMap-tenglar opna aðra vefi þegar smellt er á þá.

## Grunnkort og leyfi

- Strandlína, jöklar og helstu byggðarnöfn: [Natural Earth 1:10m, v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson), [public domain](https://www.naturalearthdata.com/about/terms-of-use/). Landið er dregið út úr `ne_10m_admin_0_countries`, jöklar úr `ne_10m_glaciated_areas` og byggðarnöfn úr `ne_10m_populated_places`. Grunnkortið er til yfirlits, ekki leiðsagnar.
- Viðmiðun við Seltjörn: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Staðföng eftir atvikum úr [Staðfangaskrá HMS](https://hms.is/gogn-og-maelabord/grunngogntilnidurhals/stadfangaskra).
- Leaflet 1.9.4 og Leaflet.markercluster 1.5.3 eru í `assets/vendor` með sínum leyfum. [MIT-leyfið](LICENSE) nær til eigin kóða verkefnisins, ekki til þess efnis sem vísað er á í heimildum.
