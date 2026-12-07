import fs from 'node:fs';
import Papa from 'papaparse';
const file='public/data/geocache.json';
const cache=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
const {data}=Papa.parse(fs.readFileSync('public/data/locations.csv','utf8').replace(/^\uFEFF/,''),{header:true,skipEmptyLines:true});
const get=(r,n)=>r[Object.keys(r).find(k=>k.trim().toLowerCase()===n)]?.trim();
for(const key of new Set(data.filter(r=>get(r,'city')&&get(r,'state')).map(r=>`${get(r,'city')}, ${get(r,'state')}`))){
  if(cache[key]) continue;
  await new Promise(r=>setTimeout(r,1100));
  try{
    const res=await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(key)}`,{headers:{'User-Agent':`meet-map (${process.env.GITHUB_REPOSITORY??'local'})`}});
    const [hit]=await res.json();
    if(hit) cache[key]=[+hit.lat,+hit.lon]; else console.warn('Not found:',key);
  }catch(e){console.warn('Failed:',key,e.message)}
}
fs.writeFileSync(file,JSON.stringify(cache));
