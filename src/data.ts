import Papa from 'papaparse';
import {COLUMNS} from './config';
export type Row={id:number;v:Record<string,string>;pos?:[number,number];bookstore?:{name:string;pos:[number,number]};logo?:string;logoField?:string};
export type Bookstore={id:number;name:string;address:string;city:string;state:string;zip:string;meetsInCity:string;meetNames:string;meetCount:string;notes:string;pos:[number,number]};
export type Column={name:string;kind:'text'|'number'|'date'|'boolean';options:string[];logo?:boolean};
export type Filter={q?:string;min?:string;max?:string;picked?:string[]};
export type Data={rows:Row[];columns:Column[];warnings:string[];city?:string;state?:string};
export function bookstoreTrackingKey(store:Pick<Bookstore,'name'|'city'|'state'>):string{
  const place=[store.city,store.state].filter(Boolean).join(', ');
  return `${store.name.trim().toLowerCase()}|${place.toLowerCase()}`;
}
export function parseBookstores(text:string):{rows:Bookstore[];warnings:string[]}{
  const parsed=Papa.parse<Record<string,string>>(text.replace(/^\uFEFF/,''),{header:true,skipEmptyLines:'greedy'});
  const names=parsed.meta.fields??[];
  const normalize=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,' ');
  const find=(header:string)=>names.find(name=>normalize(name)===normalize(header));
  const columns={
    name:find('Location Name'),address:find('Street Address'),city:find('City'),state:find('State'),
    zip:find('ZIP'),coordinates:find('Coordinates'),latitude:find('Latitude'),longitude:find('Longitude'),
    meetsInCity:find('USAPL Meet in City?'),meetNames:find('Meets in City'),
    meetCount:find('Meet Count in City'),notes:find('Notes')
  };
  if(!columns.name) throw new Error('Bookstores CSV is missing the Location Name column.');
  if(!columns.city) throw new Error('Bookstores CSV is missing the City column.');
  if(!columns.state) throw new Error('Bookstores CSV is missing the State column.');
  const warnings=parsed.errors.map(error=>`Row ${(error.row??0)+2}: ${error.message}`);
  const rows:Bookstore[]=[];
  parsed.data.forEach((value,index)=>{
    const name=columns.name?value[columns.name]?.trim()??'':'';
    if(!name) return;
    const latitude=columns.latitude?value[columns.latitude]?.trim()??'':'';
    const longitude=columns.longitude?value[columns.longitude]?.trim()??'':'';
    const coordinateText=columns.coordinates?value[columns.coordinates]?.trim()??'':'';
    const pos=(latitude&&longitude?coordinates(`${latitude}, ${longitude}`):undefined)||
      (coordinateText?coordinates(coordinateText):undefined);
    if(!pos){
      warnings.push(`Row ${index+2}: missing or invalid bookstore coordinates for ${name}`);
      return;
    }
    const field=(column?:string)=>column?value[column]?.trim()??'':'';
    rows.push({
      id:index,name,address:field(columns.address),city:field(columns.city),state:field(columns.state),
      zip:field(columns.zip),meetsInCity:field(columns.meetsInCity),meetNames:field(columns.meetNames),
      meetCount:field(columns.meetCount),notes:field(columns.notes),pos
    });
  });
  return {rows,warnings};
}
export function parse(text:string,cache:Record<string,[number,number]>):Data{
  const r=Papa.parse<Record<string,string>>(text.replace(/^\uFEFF/,''),{header:true,skipEmptyLines:'greedy'});
  const names=r.meta.fields??[];
  const normalize=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
  const find=(aliases:string[])=>{
    for(const alias of aliases){
      const exact=names.find(n=>normalize(n)===normalize(alias));
      if(exact) return exact;
    }
    return names.find(n=>aliases.some(a=>normalize(n).includes(normalize(a))));
  };
  const [lat,lng,gymCoordinates,bookstoreCoordinates,logoColumn,city,state]=[
    COLUMNS.lat,COLUMNS.lng,COLUMNS.gymCoordinates,COLUMNS.bookstoreCoordinates,COLUMNS.logo,COLUMNS.city,COLUMNS.state
  ].map(find);
  const imageBase64Column=names.find(n=>{
    const header=n.trim().toLowerCase();
    return header.includes('image')&&header.includes('base64');
  });
  const logo=logoColumn??imageBase64Column??names.find(n=>/\b(?:meet\s+)?logo\b|\bimage\b/i.test(n));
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
    return {id,v,pos,bookstore,logo:logo?imageDataUrl(v[logo]):undefined,logoField:logo};
  });
  const columns=names.map((name):Column=>{
    const options=name===logo?[]:[...new Set(rows.map(x=>x.v[name]??'').filter(Boolean))].sort();
    const all=(re:RegExp)=>options.length>0&&options.every(o=>re.test(o));
    const kind=all(/^(yes|no|true|false)$/i)?'boolean':all(/^\d{4}-\d\d-\d\d$/)?'date':all(/^-?\d+(\.\d+)?$/)?'number':'text';
    return {name,kind,options,logo:name===logo};
  });
  return {rows,columns,warnings,city,state};
}
function coordinates(value:string):[number,number]|undefined{
  const match=value.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if(!match) return;
  const lat=Number(match[1]),lng=Number(match[2]);
  return Math.abs(lat)<=90&&Math.abs(lng)<=180?[lat,lng]:undefined;
}
function imageDataUrl(value?:string):string|undefined{
  if(!value?.trim()) return;
  const input=value.trim();
  if(input.startsWith('<svg')||input.startsWith('<?xml')){
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(input)}`;
  }
  const dataUrl=input.match(/^data:image\/(png|jpeg|jpg|gif|webp|avif|svg\+xml);base64,([\w+/=-\s]+)$/i);
  let payload=(dataUrl?dataUrl[2]:input).replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/');
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(payload)||payload.length%4===1) return;
  payload=payload.replace(/=+$/,'').padEnd(Math.ceil(payload.length/4)*4,'=');
  const mime=dataUrl?dataUrl[1].toLowerCase().replace('jpg','jpeg'):
    payload.startsWith('iVBOR')?'png':
    payload.startsWith('/9j/')?'jpeg':
    payload.startsWith('R0lGOD')?'gif':
    payload.startsWith('UklGR')?'webp':
    payload.startsWith('PHN2Zy')||payload.startsWith('PD94bWw')?'svg+xml':
    payload.startsWith('AAAAIGZ0eXBhdmlm')?'avif':undefined;
  return mime?`data:image/${mime};base64,${payload}`:undefined;
}
export function apply(d:Data,f:Record<string,Filter>,search:string){
  const s=search.toLowerCase();
  const searchColumns=d.columns.filter(c=>!c.logo);
  return d.rows.filter(r=>(!s||searchColumns.some(c=>r.v[c.name]?.toLowerCase().includes(s)))&&d.columns.every(c=>{
    const x=f[c.name]; if(!x) return true;
    const v=r.v[c.name]??'';
    if(x.q&&!v.toLowerCase().includes(x.q.toLowerCase())) return false;
    if(x.picked?.length&&!x.picked.includes(v)) return false;
    const cmp=(b:string)=>c.kind==='number'?Number(v)-Number(b):v.localeCompare(b);
    if(x.min&&(!v||cmp(x.min)<0)) return false;
    return !(x.max&&(!v||cmp(x.max)>0));
  }));
}
