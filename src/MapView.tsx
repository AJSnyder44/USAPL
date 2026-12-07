import {useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {MAP_CONFIG} from './config';
import type {Row} from './data';
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const GYM_COLOR='#c8102e',GYM_WITH_BOOKSTORE_COLOR='#7c3aed',BOOKSTORE_COLOR='#2563eb';
export default function MapView({rows,selected,onSelect}:{rows:Row[];selected?:number;onSelect:(id:number)=>void}){
  const el=useRef<HTMLDivElement>(null),map=useRef<L.Map>(),group=useRef<L.MarkerClusterGroup>(),split=useRef<L.LayerGroup>(),marks=useRef(new Map<number,L.CircleMarker>());
  const fit=()=>{const p=rows.flatMap(r=>r.pos?[r.pos]:[]); if(p.length) map.current!.fitBounds(p,{padding:[30,30],maxZoom:11,animate:false})};
  useEffect(()=>{
    const m=L.map(el.current!).setView(MAP_CONFIG.defaultCenter,MAP_CONFIG.defaultZoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(m);
    group.current=L.markerClusterGroup().addTo(m); split.current=L.layerGroup().addTo(m); map.current=m;
    return ()=>{m.remove()};
  },[]);
  useEffect(()=>{
    group.current!.clearLayers(); split.current!.clearLayers();
    marks.current=new Map(rows.filter(r=>r.pos).map(r=>{
      const color=r.bookstore?GYM_WITH_BOOKSTORE_COLOR:GYM_COLOR;
      return [r.id,L.circleMarker(r.pos!,{radius:8,color,fillOpacity:.7})
        .bindPopup(`<b>Gym</b><br>${Object.entries(r.v).map(([k,v])=>`<b>${esc(k)}</b>: ${esc(v||'—')}`).join('<br>')}`)
        .on('click',()=>onSelect(r.id))];
    }));
    const active=rows.find(r=>r.id===selected),gym=active&&marks.current.get(active.id);
    if(active?.bookstore&&active.pos){
      split.current!.addLayer(L.circleMarker(active.pos,{radius:9,color:GYM_COLOR,fillOpacity:.8})
        .bindPopup('<b>Gym</b>').on('click',()=>onSelect(active.id)));
      split.current!.addLayer(L.circleMarker(active.bookstore.pos,{radius:9,color:BOOKSTORE_COLOR,fillOpacity:.8})
        .bindPopup(`<b>${esc(active.bookstore.name||'Bookstore')}</b>`).on('click',()=>onSelect(active.id)));
      group.current!.addLayers([...marks.current].filter(([id])=>id!==active.id).map(([,marker])=>marker));
      map.current!.fitBounds([active.pos,active.bookstore.pos],{padding:[40,40],maxZoom:15,animate:false});
    }else{
      group.current!.addLayers([...marks.current.values()]);
      if(gym){
        gym.setStyle({color:'#1d4ed8'}).setRadius(12);
        group.current!.zoomToShowLayer(gym as unknown as L.Marker,()=>gym.openPopup());
      }else fit();
    }
  },[rows,selected,onSelect]);
  return <div className="relative isolate"><div ref={el} className="h-[55vh]"/><button onClick={fit} className="absolute right-2 top-2 z-[1000]">Fit results</button>
    <div className="absolute bottom-2 left-2 z-[1000] rounded bg-white/90 p-2 text-sm text-slate-900 shadow dark:bg-slate-800/90 dark:text-slate-100">
      <div><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#c8102e]"/>Gym</div>
      <div><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#7c3aed]"/>Gym with bookstore</div>
      <div><span className="mr-2 inline-block h-3 w-3 rounded-full bg-[#2563eb]"/>Bookstore (when selected)</div>
    </div>
  </div>;
}
