import { useState } from 'react'
import { Sun, Moon, Building2, Trees, CarFront, Route } from 'lucide-react'
import DevelopmentScene from './scene/DevelopmentScene'

type Layers={buildings:boolean;landscape:boolean;vehicles:boolean;roads:boolean}
export default function App(){
 const [hour,setHour]=useState(15)
 const [layers,setLayers]=useState<Layers>({buildings:true,landscape:true,vehicles:true,roads:true})
 const night=hour<6||hour>=19
 const toggle=(key:keyof Layers)=>setLayers(v=>({...v,[key]:!v[key]}))
 return <main className="app-shell">
  <header className="topbar"><div className="brand"><b>MG</b><div><strong>MOKE GARDENS</strong><span>INTERACTIVE 3D DEVELOPMENT</span></div></div><span className="live">● LIVE SCENE</span></header>
  <section className="viewer">
   <DevelopmentScene hour={hour} layers={layers}/>
   <div className="scene-title"><small>ARCHITECTURAL VISUALISATION</small><h1>Moke Gardens</h1><p>Residential development · Concept reconstruction</p></div>
   <aside className="control-panel"><small>SCENE CONTROLS</small><h2>Environment</h2>
    <div className="time-row">{night?<Moon/>:<Sun/>}<b>{String(hour).padStart(2,'0')}:00 — {night?'NIGHT':'DAYLIGHT'}</b></div>
    <input aria-label="Time of day" type="range" min="0" max="23" value={hour} onChange={e=>setHour(Number(e.target.value))}/>
    <div className="presets"><button onClick={()=>setHour(9)}>Morning</button><button onClick={()=>setHour(15)}>Afternoon</button><button onClick={()=>setHour(20)}>Night</button></div>
    <hr/><small>VISIBLE ELEMENTS</small>
    {([['buildings','Buildings',Building2],['landscape','Landscape & trees',Trees],['vehicles','Vehicles',CarFront],['roads','Roads & markings',Route]] as const).map(([key,label,Icon])=><button className="layer" key={key} onClick={()=>toggle(key)}><Icon size={16}/>{label}<span>{layers[key]?'ON':'OFF'}</span></button>)}
    <p className="hint">Drag to orbit · Scroll to zoom · Right-drag to pan</p>
   </aside>
   <div className="bottom-note">DRAG TO ROTATE　·　SCROLL TO ZOOM　·　RIGHT-CLICK TO PAN</div>
  </section>
  <footer>3D DEVELOPMENT VIEWER · THREE.JS + REACT THREE FIBER</footer>
 </main>
}
