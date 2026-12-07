import {useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {MAP_CONFIG} from './config';
import type {Row} from './data';
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
export default function MapView({rows,selected,onSelect}:{rows:Row[];selected?:number;onSelect:(id:number)=>void}){
  const el=useRef<HTMLDivElement>(null),map=useRef<L.Map>(),group=useRef<L.MarkerClusterGroup>(),marks=useRef(new Map<number,L.CircleMarker>());
  const fit=()=>{const p=rows.flatMap(r=>r.pos?[r.pos]:[]); if(p.length) map.current!.fitBounds(p,{padding:[30,30],maxZoom:11,animate:false})};
  useEffect(()=>{
    const m=L.map(el.current!).setView(MAP_CONFIG.defaultCenter,MAP_CONFIG.defaultZoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(m);
    group.current=L.markerClusterGroup().addTo(m); map.current=m;
    return ()=>{m.remove()};
  },[]);
  useEffect(()=>{
    marks.current=new Map(rows.filter(r=>r.pos).map(r=>[r.id,L.circleMarker(r.pos!,{radius:8,color:'#c8102e',fillOpacity:.7})
      .bindPopup(Object.entries(r.v).map(([k,v])=>`<b>${esc(k)}</b>: ${esc(v||'—')}`).join('<br>'))
      .on('click',()=>onSelect(r.id))]));
    fit(); group.current!.clearLayers().addLayers([...marks.current.values()]);
  },[rows]);
  useEffect(()=>{
    const m=selected===undefined?undefined:marks.current.get(selected);
    if(!m) return;
    m.setStyle({color:'#1d4ed8'}).setRadius(12);
    group.current!.zoomToShowLayer(m as unknown as L.Marker,()=>m.openPopup());
    return ()=>{m.setStyle({color:'#c8102e'}).setRadius(8)};
  },[selected,rows]);
  return <div className="relative isolate"><div ref={el} className="h-[55vh]"/><button onClick={fit} className="absolute right-2 top-2 z-[1000]">Fit results</button></div>;
}
