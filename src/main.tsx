import {useEffect,useMemo,useState,useDeferredValue} from 'react';
import {createRoot} from 'react-dom/client';
import Papa from 'papaparse';
import {parse,apply,bookstoreTrackingKey,parseBookstores,type Data,type Filter,type Column,type Bookstore} from './data';
import MapView,{type LocationMode} from './MapView';
import './index.css';
type Cache=Record<string,[number,number]>;
const getCache=():Promise<Cache>=>fetch('data/geocache.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
type Route={page:'map'|'meets'|'tracking'}|{page:'meet';id:number};
const readRoute=():Route=>{
  const detail=window.location.hash.match(/^#\/meets\/(\d+)$/);
  if(detail) return {page:'meet',id:Number(detail[1])};
  if(window.location.hash==='#/book-store-tracking') return {page:'tracking'};
  return window.location.hash==='#/meets'?{page:'meets'}:{page:'map'};
};
const columnValue=(row:Record<string,string>,...aliases:string[])=>{
  const keys=Object.keys(row);
  for(const alias of aliases){
    const key=keys.find(k=>k.trim().toLowerCase()===alias.toLowerCase());
    if(key&&row[key]?.trim()) return row[key].trim();
  }
  return '';
};
const meetMonth=(date:string)=>{
  const iso=date.match(/^(\d{4})-(\d{2})/);
  if(iso) return `${iso[1]}-${iso[2]}`;
  const parsed=new Date(date);
  return Number.isNaN(parsed.getTime())?'':`${parsed.getFullYear()}-${String(parsed.getMonth()+1).padStart(2,'0')}`;
};
const monthLabel=(month:string)=>{
  const [year,value]=month.split('-').map(Number);
  return new Date(Date.UTC(year,value-1,1)).toLocaleString(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
};
const STORE_TRACKING_KEY='tiny-print-meet-map:visited-bookstores';
const isVisitedRecord=(value:unknown):value is Record<string,boolean>=>
  typeof value==='object'&&value!==null&&!Array.isArray(value)&&
  Object.values(value).every(item=>typeof item==='boolean');

function BookStoreTrackingPage({stores,visited,ready,error,onToggle}:{stores:Bookstore[];visited:Record<string,boolean>;ready:boolean;error:string;onToggle:(key:string)=>void}){
  const entries=stores.map(store=>{
    const key=bookstoreTrackingKey(store);
    const location=[store.city,store.state].filter(Boolean).join(', ');
    return {key,name:store.name,location};
  }).sort((a,b)=>a.name.localeCompare(b.name)||a.location.localeCompare(b.location));
  const visitedCount=entries.filter(store=>visited[store.key]).length;
  return <section aria-labelledby="bookstore-tracking-heading">
    <h2 id="bookstore-tracking-heading" className="mb-2 text-2xl font-bold">Book Store Tracking</h2>
    <p className="mb-4">{visitedCount} of {stores.length} bookstores visited. Checking a store also marks it on the map. Your checklist is saved in this browser.</p>
    {error&&<p role="alert" className="mb-4 text-red-700 dark:text-red-300">{error}</p>}
    {!ready
      ? <p>Loading saved checklist…</p>
      : stores.length
        ? <ul className="divide-y divide-slate-300 dark:divide-slate-700">
          {entries.map((store,index)=><li key={`${store.key}-${index}`} className="flex items-start gap-3 py-3">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={Boolean(visited[store.key])}
              onChange={()=>onToggle(store.key)} aria-label={`Mark ${store.name} in ${store.location||'unknown location'} as visited`}/>
            <div><p className={visited[store.key]?'font-semibold line-through opacity-70':'font-semibold'}>{store.name}</p>
              {store.location&&<p className="text-sm text-slate-600 dark:text-slate-300">{store.location}</p>}
            </div>
          </li>)}
        </ul>
        : <p>No bookstore locations were found in data/bookstores.csv.</p>}
  </section>;
}

function MeetsPage({data}:{data:Data}){
  const [state,setState]=useState('');
  const [month,setMonth]=useState('');
  const states=[...new Set(data.rows.map(row=>columnValue(row.v,'State')).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const months=[...new Set(data.rows.map(row=>meetMonth(columnValue(row.v,'Date'))).filter(Boolean))].sort();
  const filteredRows=data.rows.filter(row=>
    (!state||columnValue(row.v,'State')===state)&&
    (!month||meetMonth(columnValue(row.v,'Date'))===month)
  );
  return <section aria-labelledby="meets-heading">
    <h2 id="meets-heading" className="mb-4 text-2xl font-bold">Meets</h2>
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <label className="grid gap-1 font-semibold">State
        <select value={state} onChange={event=>setState(event.target.value)}>
          <option value="">All states</option>
          {states.map(value=><option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label className="grid gap-1 font-semibold">Month
        <select value={month} onChange={event=>setMonth(event.target.value)}>
          <option value="">All months</option>
          {months.map(value=><option key={value} value={value}>{monthLabel(value)}</option>)}
        </select>
      </label>
      {(state||month)&&<button type="button" onClick={()=>{setState('');setMonth('')}}>Clear filters</button>}
      <p aria-live="polite">{filteredRows.length} of {data.rows.length} meets</p>
    </div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filteredRows.map(row=>{
        const name=columnValue(row.v,'Meet Name')||'Untitled meet';
        const location=columnValue(row.v,'Location (City, State)')||
          [columnValue(row.v,'City'),columnValue(row.v,'State')].filter(Boolean).join(', ');
        const date=columnValue(row.v,'Date');
        return <a key={row.id} href={`#/meets/${row.id}`} className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700">
          <article className="h-full overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-800">
            <div className="flex h-64 items-center justify-center bg-slate-50 p-4 dark:bg-slate-900">
              {row.logo
                ? <img src={row.logo} alt={`${name} logo`} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain"/>
                : <span className="text-sm text-slate-500">No logo available</span>}
            </div>
            <div className="space-y-1 p-4">
              <h3 className="text-lg font-bold">{name}</h3>
              {location&&<p>{location}</p>}
              {date&&<p><time>{date}</time></p>}
            </div>
          </article>
        </a>;
      })}
    </div>
    {!filteredRows.length&&<p>No meets match these filters.</p>}
  </section>;
}

function MeetDetailPage({row,data}:{row:Data['rows'][number];data:Data}){
  const name=columnValue(row.v,'Meet Name')||'Meet details';
  return <section className="mx-auto max-w-3xl" aria-labelledby="meet-detail-heading">
    <a href="#/meets" className="mb-4 inline-block text-blue-700 underline dark:text-blue-300">← All meets</a>
    <article className="overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      {row.logo&&<div className="flex min-h-64 items-center justify-center bg-slate-50 p-6 dark:bg-slate-900">
        <img src={row.logo} alt={`${name} logo`} className="max-h-96 max-w-full object-contain"/>
      </div>}
      <div className="p-5">
        <h2 id="meet-detail-heading" className="mb-4 text-3xl font-bold">{name}</h2>
        <dl className="divide-y divide-slate-200 dark:divide-slate-700">
          {data.columns.map(column=>{
            const value=row.v[column.name]?.trim()??'';
            return <div key={column.name} className="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <dt className="font-semibold">{column.name}</dt>
              <dd className="break-words whitespace-pre-wrap">
                {column.logo
                  ? row.logo
                    ? <img src={row.logo} alt={`${name} logo`} className="max-h-32 max-w-full object-contain"/>
                    : value?'Logo image unavailable':'—'
                  : /^https?:\/\//i.test(value)
                    ? <a href={value} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline dark:text-blue-300">{value}</a>
                    : value||'—'}
              </dd>
            </div>;
          })}
        </dl>
      </div>
    </article>
  </section>;
}

function Field({c,f={},set}:{c:Column;f?:Filter;set:(f?:Filter)=>void}){
  const up=(p:Filter)=>set({...f,...p});
  return <details className="border-b border-slate-300 py-2"><summary>{c.name}{Object.values(f).some(x=>x?.length)&&' ●'}</summary>
    <div className="mt-2 grid gap-2">
      {c.kind==='number'||c.kind==='date'?(['min','max'] as const).map(k=><input key={k} aria-label={`${c.name} ${k}`} placeholder={k} type={c.kind} value={f[k]??''} onChange={e=>up({[k]:e.target.value})}/>)
      :<>{c.kind==='text'&&<input placeholder="Contains" value={f.q??''} onChange={e=>up({q:e.target.value})}/>}
        <select multiple aria-label={`${c.name} exact values`} value={f.picked??[]} onChange={e=>{const options=e.currentTarget.options;const picked:string[]=[];for(let i=0;i<options.length;i++){const option=options.item(i);if(option?.selected)picked.push(option.value)}up({picked})}}>{c.options.slice(0,500).map(o=><option key={o}>{o}</option>)}</select></>}
      <button onClick={()=>set()}>Clear</button>
    </div></details>;
}

function App(){
  const [data,setData]=useState<Data>(),[error,setError]=useState(''),[info,setInfo]=useState('');
  const [route,setRoute]=useState<Route>(readRoute);
  const [visitedStores,setVisitedStores]=useState<Record<string,boolean>>({});
  const [bookstores,setBookstores]=useState<Bookstore[]>([]);
  const [bookstoreError,setBookstoreError]=useState('');
  const [trackingReady,setTrackingReady]=useState(false);
  const [trackingError,setTrackingError]=useState('');
  const [locationMode,setLocationMode]=useState<LocationMode>('gyms');
  const [filters,setFilters]=useState<Record<string,Filter>>({}),[search,setSearch]=useState('');
  const [sort,setSort]=useState<{c:string;d:number}>(),[page,setPage]=useState(0),[selected,setSelected]=useState<number>();
  const [dark,setDark]=useState(matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(()=>{document.documentElement.classList.toggle('dark',dark)},[dark]);
  useEffect(()=>{
    const syncRoute=()=>setRoute(readRoute());
    addEventListener('hashchange',syncRoute);
    return ()=>removeEventListener('hashchange',syncRoute);
  },[]);
  useEffect(()=>{
    try{
      const saved=localStorage.getItem(STORE_TRACKING_KEY);
      if(saved){
        const parsed:unknown=JSON.parse(saved);
        if(!isVisitedRecord(parsed)) throw new Error('Saved bookstore checklist has an invalid format.');
        setVisitedStores(parsed);
      }
    }catch(error){
      setTrackingError(error instanceof Error?error.message:'Could not load the saved bookstore checklist.');
    }finally{
      setTrackingReady(true);
    }
  },[]);
  const toggleVisitedStore=(key:string)=>{
    const next={...visitedStores,[key]:!visitedStores[key]};
    try{
      localStorage.setItem(STORE_TRACKING_KEY,JSON.stringify(next));
      setVisitedStores(next);
      setTrackingError('');
    }catch(error){
      setTrackingError(error instanceof Error?`Could not save your checklist: ${error.message}`:'Could not save your checklist.');
    }
  };
  const show=(text:string,cache:Cache,label:string)=>{
    try{setData(parse(text,cache));setInfo(label);setError('');setFilters({});setSelected(undefined);setPage(0)}
    catch(e){setError((e as Error).message)}
  };
  useEffect(()=>{
    let last='';
    const load=async()=>{
      try{
        const r=await fetch('data/locations.csv',{cache:'no-store'});
        if(!r.ok) throw new Error(`Could not load data/locations.csv (${r.status})`);
        const text=await r.text(); if(text===last) return;
        const when=r.headers.get('last-modified');
        show(text,await getCache(),when?`Updated ${new Date(when).toLocaleDateString()}`:''); last=text;
      }catch(e){setError((e as Error).message)}
    };
    load(); addEventListener('focus',load); return ()=>removeEventListener('focus',load);
  },[]);
  useEffect(()=>{
    let active=true;
    const loadBookstores=async()=>{
      try{
        const response=await fetch('data/bookstores.csv',{cache:'no-store'});
        if(!response.ok) throw new Error(`Could not load data/bookstores.csv (${response.status})`);
        const parsed=parseBookstores(await response.text());
        if(active){
          setBookstores(parsed.rows);
          setBookstoreError(parsed.warnings.length?`${parsed.rows.length} bookstores loaded with ${parsed.warnings.length} CSV warning(s): ${parsed.warnings.slice(0,5).join('; ')}`:'');
        }
      }catch(error){
        if(active) setBookstoreError(error instanceof Error?error.message:'Could not load data/bookstores.csv.');
      }
    };
    loadBookstores();
    return ()=>{active=false};
  },[]);
  const q=useDeferredValue(search),f=useDeferredValue(filters);
  const rows=useMemo(()=>data?apply(data,f,q):[],[data,f,q]);
  const sorted=useMemo(()=>sort?[...rows].sort((a,b)=>sort.d*(a.v[sort.c]??'').localeCompare(b.v[sort.c]??'',undefined,{numeric:true})):rows,[rows,sort]);
  if(!data) return <main className="mx-auto max-w-7xl p-3">
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="mr-auto text-3xl font-black">USAPL meet map</h1>
      <nav aria-label="Main navigation" className="flex flex-wrap gap-2">
        <a href="#/map" aria-current={route.page==='map'?'page':undefined} className={`rounded px-3 py-2 ${route.page==='map'?'bg-red-700 text-white':'underline'}`}>Map</a>
        <a href="#/meets" aria-current={route.page==='meets'||route.page==='meet'?'page':undefined} className={`rounded px-3 py-2 ${route.page==='meets'||route.page==='meet'?'bg-red-700 text-white':'underline'}`}>Meets</a>
        <a href="#/book-store-tracking" aria-current={route.page==='tracking'?'page':undefined} className={`rounded px-3 py-2 ${route.page==='tracking'?'bg-red-700 text-white':'underline'}`}>Book Store Tracking</a>
      </nav>
    </header>
    {error?<p role="alert" className="mt-4 text-red-600">{error}</p>:<div className="mt-4 h-96 animate-pulse rounded bg-slate-300">Loading meets…</div>}
  </main>;
  const detailRow=route.page==='meet'?data.rows.find(meet=>meet.id===route.id):undefined;
  const distinct=(c?:string,s?:string)=>c?new Set(rows.map(r=>r.v[c]+(s?r.v[s]:''))).size:0;
  const pages=Math.max(1,Math.ceil(sorted.length/50)),p=Math.min(page,pages-1);
  const download=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([Papa.unparse(sorted.map(r=>r.v),{escapeFormulae:true})],{type:'text/csv'}));
    a.download='filtered.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  return <main className="mx-auto max-w-7xl p-3">
    <header className="flex flex-wrap items-center gap-3"><h1 className="mr-auto text-3xl font-black">USAPL meet map</h1>
      <nav aria-label="Main navigation" className="flex gap-2">
        <a href="#/map" aria-current={route.page==='map'?'page':undefined} className={`rounded px-3 py-2 ${route.page==='map'?'bg-red-700 text-white':'underline'}`}>Map</a>
        <a href="#/meets" aria-current={route.page==='meets'||route.page==='meet'?'page':undefined} className={`rounded px-3 py-2 ${route.page==='meets'||route.page==='meet'?'bg-red-700 text-white':'underline'}`}>Meets</a>
        <a href="#/book-store-tracking" aria-current={route.page==='tracking'?'page':undefined} className={`rounded px-3 py-2 ${route.page==='tracking'?'bg-red-700 text-white':'underline'}`}>Book Store Tracking</a>
      </nav><span>{info}</span>
      <label>Preview a CSV <input type="file" accept=".csv" onChange={async e=>{const file=e.target.files?.[0];if(file)show(await file.text(),await getCache(),`Preview of ${file.name} (not published)`)}}/></label>
      <button onClick={()=>setDark(!dark)}>{dark?'Light':'Dark'} mode</button></header>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    {route.page==='meet'
      ? detailRow?<MeetDetailPage row={detailRow} data={data}/>:<section><p>Meet not found.</p><a href="#/meets" className="text-blue-700 underline dark:text-blue-300">Return to meets</a></section>
      :route.page==='tracking'?<BookStoreTrackingPage stores={bookstores} visited={visitedStores} ready={trackingReady} error={[bookstoreError,trackingError].filter(Boolean).join(' ')} onToggle={toggleVisitedStore}/>
      :route.page==='meets'?<MeetsPage data={data}/>:<>
    <p className="my-3 flex flex-wrap gap-6 border-y-4 border-red-700 py-2">{([['Total',data.rows.length],['Shown',rows.length],['States',distinct(data.state)],['Cities',distinct(data.city,data.state)],['On map',rows.filter(r=>r.pos).length]] as const).map(([k,v])=><span key={k}><b className="text-2xl">{v}</b> {k}</span>)}</p>
    {data.warnings.length>0&&<details><summary>{data.warnings.length} data warnings</summary><pre className="max-h-40 overflow-auto">{data.warnings.slice(0,200).join('\n')}</pre></details>}
    <fieldset className="my-3 flex flex-wrap items-center gap-2">
      <legend className="font-semibold">Map locations</legend>
      {([['gyms','Gyms only'],['bookstores','Bookstores only'],['both','Both']] as const).map(([value,label])=>
        <button key={value} type="button" aria-pressed={locationMode===value} onClick={()=>setLocationMode(value)}
          className="map-location-button">{label}</button>)}
    </fieldset>
    <div className="grid gap-3 md:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="self-start md:sticky md:top-2 md:max-h-screen md:overflow-auto">
        <input className="w-full" placeholder="Search all columns" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/>
        <button className="my-2 w-full" onClick={()=>{setFilters({});setSearch('')}}>Reset all filters</button>
        {data.columns.filter(c=>!c.logo).map(c=><Field key={c.name} c={c} f={filters[c.name]} set={v=>{setFilters(o=>{const n={...o};if(v)n[c.name]=v;else delete n[c.name];return n});setPage(0)}}/>)}
      </aside>
      <section>{bookstoreError&&<p role="alert" className="mb-2 text-red-700 dark:text-red-300">{bookstoreError}</p>}
        <MapView rows={rows} bookstores={bookstores} selected={selected} onSelect={setSelected} locationMode={locationMode} visitedStores={visitedStores}/>
        <div className="my-2 flex items-center gap-2"><button disabled={!p} onClick={()=>setPage(p-1)}>Previous</button>Page {p+1} of {pages}<button disabled={p+1>=pages} onClick={()=>setPage(p+1)}>Next</button><button className="ml-auto" onClick={download}>Export CSV</button></div>
        <div className="overflow-auto"><table className="w-full text-left text-sm"><thead><tr>{data.columns.map(c=><th key={c.name} className="p-1"><button onClick={()=>setSort({c:c.name,d:sort?.c===c.name?-sort.d:1})}>{c.name}</button></th>)}</tr></thead>
          <tbody>{sorted.slice(p*50,p*50+50).map(r=><tr key={r.id} tabIndex={0} onClick={()=>setSelected(r.id)} onKeyDown={e=>e.key==='Enter'&&setSelected(r.id)} className={`cursor-pointer border-t border-slate-300 ${selected===r.id?'bg-blue-200 dark:bg-blue-900':''}`}>{data.columns.map(c=><td key={c.name} className="p-1">{c.logo?(r.logo?<img src={r.logo} alt={`${r.v['Meet Name']||'Meet'} logo`} className="h-10 w-10 object-contain"/>:'—'):c.name.trim().toLowerCase()==='registration link'&&/^https?:\/\//i.test(r.v[c.name]??'')?<a href={r.v[c.name]} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline dark:text-blue-300" onClick={e=>e.stopPropagation()}>{r.v[c.name]}</a>:r.v[c.name]}</td>)}</tr>)}</tbody></table></div>
        {!rows.length&&<p>No meets match. Reset the filters to see all.</p>}
      </section></div></>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
