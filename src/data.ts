import Papa from 'papaparse';
import {COLUMNS} from './config';
export type Row={id:number;v:Record<string,string>;pos?:[number,number];bookstore?:{name:string;pos:[number,number]}};
export type Column={name:string;kind:'text'|'number'|'date'|'boolean';options:string[]};
export type Filter={q?:string;min?:string;max?:string;picked?:string[]};
export type Data={rows:Row[];columns:Column[];warnings:string[];city?:string;state?:string};
export function parse(text:string,cache:Record<string,[number,number]>):Data{
  const r=Papa.parse<Record<string,string>>(text.replace(/^\uFEFF/,''),{header:true,skipEmptyLines:'greedy'});
  const names=r.meta.fields??[];
  const find=(aliases:string[])=>names.find(n=>aliases.some(a=>n.trim().toLowerCase().includes(a)));
  const [lat,lng,gymCoordinates,bookstoreCoordinates,city,state]=[
    COLUMNS.lat,COLUMNS.lng,COLUMNS.gymCoordinates,COLUMNS.bookstoreCoordinates,COLUMNS.city,COLUMNS.state
  ].map(find);
  if(!r.data.length) throw new Error('The CSV has no data rows.');
  if(!(lat&&lng)&&!(city&&state)) throw new Error('Missing columns: need latitude and longitude, or City and State.');
  const warnings=r.errors.map(e=>`Row ${(e.row??0)+2}: ${e.message}`);
  const rows=r.data.map((v,id):Row=>{
    let pos:[number,number]|undefined;
    const gymLat=lat&&v[lat]?.trim(),gymLng=lng&&v[lng]?.trim();
    if(gymLat&&gymLng){
      pos=coordinates(`${gymLat}, ${gymLng}`);
      if(!pos) warnings.push(`Row ${id+2}: invalid gym latitude/longitude`);
    }
    if(!pos&&gymCoordinates&&v[gymCoordinates]?.trim()){
      pos=coordinates(v[gymCoordinates]);
      if(!pos) warnings.push(`Row ${id+2}: invalid gym location coordinates`);
    }
    if(!pos&&city&&state) pos=cache[`${v[city]?.trim()}, ${v[state]?.trim()}`];
    if(!pos) warnings.push(`Row ${id+2}: no map location`);
    let bookstore:Row['bookstore'];
    if(bookstoreCoordinates&&v[bookstoreCoordinates]?.trim()){
      const match=v[bookstoreCoordinates].match(/^(.*?)\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/);
      if(match){
        const storePos=coordinates(`${match[2]}, ${match[3]}`);
        if(storePos) bookstore={name:match[1].trim(),pos:storePos};
        else warnings.push(`Row ${id+2}: invalid bookstore coordinates`);
      }else warnings.push(`Row ${id+2}: invalid bookstore location coordinates`);
    }
    return {id,v,pos,bookstore};
  });
  const columns=names.map((name):Column=>{
    const options=[...new Set(rows.map(x=>x.v[name]??'').filter(Boolean))].sort();
    const all=(re:RegExp)=>options.length>0&&options.every(o=>re.test(o));
    const kind=all(/^(yes|no|true|false)$/i)?'boolean':all(/^\d{4}-\d\d-\d\d$/)?'date':all(/^-?\d+(\.\d+)?$/)?'number':'text';
    return {name,kind,options};
  });
  return {rows,columns,warnings,city,state};
}
function coordinates(value:string):[number,number]|undefined{
  const match=value.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if(!match) return;
  const lat=Number(match[1]),lng=Number(match[2]);
  return Math.abs(lat)<=90&&Math.abs(lng)<=180?[lat,lng]:undefined;
}
export function apply(d:Data,f:Record<string,Filter>,search:string){
  const s=search.toLowerCase();
  return d.rows.filter(r=>(!s||Object.values(r.v).join(' ').toLowerCase().includes(s))&&d.columns.every(c=>{
    const x=f[c.name]; if(!x) return true;
    const v=r.v[c.name]??'';
    if(x.q&&!v.toLowerCase().includes(x.q.toLowerCase())) return false;
    if(x.picked?.length&&!x.picked.includes(v)) return false;
    const cmp=(b:string)=>c.kind==='number'?Number(v)-Number(b):v.localeCompare(b);
    if(x.min&&(!v||cmp(x.min)<0)) return false;
    return !(x.max&&(!v||cmp(x.max)>0));
  }));
}
