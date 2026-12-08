import {useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {MAP_CONFIG} from './config';
import {bookstoreTrackingKey,type Row,type Bookstore} from './data';
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const GYM_COLOR='#c8102e',GYM_WITH_BOOKSTORE_COLOR='#7c3aed',BOOKSTORE_COLOR='#2563eb';
const LOGO_ZOOM=8;
const CLUSTER_RADIUS=60;
export type LocationMode='gyms'|'bookstores'|'both';
const logoIcon=(row:Row,selected:boolean,showLogo:boolean,color=row.bookstore?GYM_WITH_BOOKSTORE_COLOR:GYM_COLOR):L.DivIcon=>{
  const size=selected?44:36;
  return L.divIcon({
    className:'',
    html:row.logo&&showLogo
      ?`<img src="${row.logo}" alt="" style="width:${size}px;height:${size}px;object-fit:contain;border:3px solid ${color};border-radius:50%;background:white;box-shadow:0 1px 5px #0008">`
      :`<span style="display:block;width:${selected?20:16}px;height:${selected?20:16}px;border:2px solid ${selected?'#1d4ed8':color};border-radius:50%;background:${color};box-shadow:0 1px 4px #0008"></span>`,
    iconSize:[size,size],
    iconAnchor:[size/2,size/2]
  });
};
const bookstoreIcon=(visited:boolean)=>L.divIcon({
  className:'',
  html:visited
    ?`<span aria-label="Visited bookstore" style="display:flex;align-items:center;justify-content:center;width:22px;height:22px;border:2px solid white;border-radius:50%;background:#15803d;color:white;font-size:16px;font-weight:bold;box-shadow:0 1px 4px #0008">✓</span>`
    :`<span style="display:block;width:16px;height:16px;border:2px solid white;border-radius:50%;background:${BOOKSTORE_COLOR};box-shadow:0 1px 4px #0008"></span>`,
  iconSize:visited?[26,26]:[20,20],
  iconAnchor:visited?[13,13]:[10,10]
});
export default function MapView({rows,bookstores:storeRows,selected,onSelect,locationMode,visitedStores}:{rows:Row[];bookstores:Bookstore[];selected?:number;onSelect:(id:number)=>void;locationMode:LocationMode;visitedStores:Record<string,boolean>}){
  const el=useRef<HTMLDivElement>(null),map=useRef<L.Map>(),group=useRef<L.MarkerClusterGroup>(),marks=useRef(new Map<number,L.Marker>()),bookstores=useRef(new Map<number,L.Marker[]>());
  const fit=()=>{
    const points=[
      ...(locationMode!=='bookstores'?rows.flatMap(row=>row.pos?[row.pos]:[]):[]),
      ...(locationMode!=='gyms'?storeRows.map(store=>store.pos):[])
    ];
    if(points.length) map.current!.fitBounds(points,{padding:[30,30],maxZoom:11,animate:false});
  };
  useEffect(()=>{
    const m=L.map(el.current!).setView(MAP_CONFIG.defaultCenter,MAP_CONFIG.defaultZoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(m);
    group.current=L.markerClusterGroup({maxClusterRadius:CLUSTER_RADIUS}).addTo(m); map.current=m;
    return ()=>{m.remove()};
  },[]);
  useEffect(()=>{
    group.current!.clearLayers();
    const showLogo=(id:number)=>id===selected||map.current!.getZoom()>=LOGO_ZOOM;
    marks.current=new Map();
    bookstores.current=new Map();
    const markers:L.Layer[]=[];
    rows.filter(row=>row.pos).forEach(r=>{
      const marker=L.marker(r.pos!,{icon:logoIcon(r,r.id===selected,showLogo(r.id))})
        .bindPopup(`<b>Gym</b><br>${Object.entries(r.v).map(([k,v])=>`<b>${esc(k)}</b>: ${esc(k===r.logoField?(r.logo?'Logo available':'Unsupported logo'):v||'—')}`).join('<br>')}`)
        .on('click',()=>onSelect(r.id));
      marks.current.set(r.id,marker);
      if(locationMode!=='bookstores') markers.push(marker);
    });
    storeRows.forEach(store=>{
      const storeKey=bookstoreTrackingKey(store);
      const details=[
        ['Street Address',store.address],['City',store.city],['State',store.state],['ZIP',store.zip],
        ['USAPL Meet in City?',store.meetsInCity],['Meets in City',store.meetNames],
        ['Meet Count in City',store.meetCount],['Notes',store.notes]
      ].filter(([,value])=>value).map(([label,value])=>`<b>${esc(label)}</b>: ${esc(value)}<br>`).join('');
      const marker=L.marker(store.pos,{icon:bookstoreIcon(Boolean(visitedStores[storeKey]))})
        .bindPopup(`<b>${esc(store.name)}</b><br>${details}`);
      bookstores.current.set(store.id,[marker]);
      if(locationMode!=='gyms') markers.push(marker);
    });
    group.current!.addLayers(markers);
    const rowsById=new Map(rows.map(row=>[row.id,row]));
    const updateLogoVisibility=()=>{
      marks.current.forEach((marker,id)=>{
        const row=rowsById.get(id);
        if(row&&locationMode!=='bookstores') marker.setIcon(logoIcon(row,id===selected,showLogo(id)));
      });
    };
    map.current!.on('zoomend',updateLogoVisibility);
    const gym=selected===undefined?undefined:marks.current.get(selected);
    const selectedMarker=locationMode==='bookstores'?undefined:gym;
    if(selectedMarker){
      group.current!.zoomToShowLayer(selectedMarker,()=>selectedMarker.openPopup());
    }else{
      fit();
    }
    return ()=>{map.current?.off('zoomend',updateLogoVisibility)};
  },[rows,storeRows,selected,onSelect,locationMode,visitedStores]);
  useEffect(()=>{
    storeRows.forEach(store=>{
      const markers=bookstores.current.get(store.id);
      if(!markers) return;
      const key=bookstoreTrackingKey(store);
      markers.forEach(marker=>marker.setIcon(bookstoreIcon(Boolean(key&&visitedStores[key]))));
    });
  },[storeRows,visitedStores]);
  return <div className="relative isolate"><div ref={el} className="h-[55vh]"/><button onClick={fit} className="absolute right-2 top-2 z-[1000]">Fit results</button>
    <div className="absolute bottom-2 left-2 z-[1000] rounded bg-white/90 p-2 text-sm text-slate-900 shadow dark:bg-slate-800/90 dark:text-slate-100">
      <div><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#c8102e]"/>Gym</div>
      <div><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#7c3aed]"/>Gym with bookstore</div>
      <div><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#2563eb]"/>Bookstore</div>
      <div><span className="mr-2 inline-flex h-4 w-4 items-center justify-center rounded-full bg-green-700 text-xs font-bold text-white">✓</span>Visited bookstore</div>
    </div>
  </div>;
}
