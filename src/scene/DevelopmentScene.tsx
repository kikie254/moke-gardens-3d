import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera, ContactShadows, Stars, Environment } from '@react-three/drei'
import * as THREE from 'three'

type Props={hour:number;layers:{buildings:boolean;landscape:boolean;vehicles:boolean;roads:boolean}}
function Building({position,floors=8,warm=false}:{position:[number,number,number];floors?:number;warm?:boolean}){
 const rows=useMemo(()=>Array.from({length:floors},(_,i)=>i),[floors])
 return <group position={position}>
  <mesh position={[0,floors*1.3,0]} castShadow receiveShadow><boxGeometry args={[10,floors*2.6,8]}/><meshStandardMaterial color={warm?'#d9b38e':'#e9e0d3'} roughness={.82}/></mesh>
  {rows.map(f=><group key={f} position={[0,1.7+f*2.6,0]}>
   {[-1,1].map(side=><group key={side} position={[0,0,side*4.05]}>
    {[-3.4,-1.15,1.15,3.4].map(x=><group key={x} position={[x,0,0]}>
     <mesh><boxGeometry args={[1.45,1.45,.12]}/><meshStandardMaterial color="#c7b9a7"/></mesh>
     <mesh position={[0,0,side*.08]}><boxGeometry args={[1.18,1.16,.04]}/><meshPhysicalMaterial color="#263d4b" metalness={.3} roughness={.2}/></mesh>
     <mesh position={[0,-.8,side*.42]}><boxGeometry args={[1.6,.09,.85]}/><meshStandardMaterial color="#d8cbb9"/></mesh>
     <mesh position={[0,-.4,side*.85]}><boxGeometry args={[1.55,.7,.04]}/><meshStandardMaterial color="#45535a" metalness={.65}/></mesh>
    </group>)}
   </group>)}
  </group>)}
  <mesh position={[0,floors*2.6+.2,0]}><boxGeometry args={[10.4,.35,8.4]}/><meshStandardMaterial color="#eee7dc"/></mesh>
 </group>
}
function Tree({position}:{position:[number,number,number]}){
 return <group position={position}><mesh position={[0,1,0]}><cylinderGeometry args={[.15,.22,2,8]}/><meshStandardMaterial color="#69513b"/></mesh><mesh position={[0,2.6,0]}><icosahedronGeometry args={[1.25,1]}/><meshStandardMaterial color="#376345"/></mesh><mesh position={[.45,2.2,.1]}><icosahedronGeometry args={[.8,1]}/><meshStandardMaterial color="#47764c"/></mesh></group>
}
function Car({x,color}:{x:number;color:string}){
 return <group position={[x,.2,-13]}><mesh position={[0,.5,0]}><boxGeometry args={[2.2,.65,1.05]}/><meshStandardMaterial color={color} metalness={.3} roughness={.35}/></mesh><mesh position={[0,.95,0]}><boxGeometry args={[1.2,.4,.88]}/><meshPhysicalMaterial color="#9db5bf" roughness={.2}/></mesh>{[-.7,.7].flatMap(a=>[-.55,.55].map(b=><mesh key={a+':'+b} position={[a,.25,b]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.22,.22,.15,16]}/><meshStandardMaterial color="#17191b"/></mesh>))}</group>
}
export default function DevelopmentScene({hour,layers}:Props){
 const night=hour<6||hour>=19, daylight=Math.max(0,Math.sin(((hour-6)/13)*Math.PI))
 const sky=night?'#071321':hour<8?'#d9a879':hour>17?'#e7a16f':'#87b9d8'
 return <Canvas shadows dpr={[1,1.7]} gl={{antialias:true,toneMapping:THREE.ACESFilmicToneMapping}}>
  <color attach="background" args={[sky]}/><fog attach="fog" args={[sky,90,190]}/>
  <PerspectiveCamera makeDefault position={[65,45,72]} fov={39}/>
  <ambientLight intensity={night?.16:.35+daylight*.45} color={night?'#9ab5df':'#fff1dc'}/>
  <directionalLight position={[-35,65,25]} intensity={night?.12:.5+daylight*2} castShadow shadow-mapSize={[2048,2048]}/>
  {night?<Stars radius={120} depth={50} count={1800} factor={3} fade/>:<Environment preset="city"/>}
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.2,0]} receiveShadow><planeGeometry args={[240,240]}/><meshStandardMaterial color={night?'#18251f':'#52774c'}/></mesh>
  {layers.roads&&<><mesh rotation={[-Math.PI/2,0,0]} position={[0,-.08,-29]}><planeGeometry args={[240,11]}/><meshStandardMaterial color="#24292d"/></mesh><mesh rotation={[-Math.PI/2,0,0]} position={[-34,-.07,0]}><planeGeometry args={[11,240]}/><meshStandardMaterial color="#24292d"/></mesh></>}
  {layers.landscape&&Array.from({length:22},(_,i)=><Tree key={i} position={[-24+(i%11)*4.8,0,i<11?-15:15]}/>)}
  {layers.buildings&&<>{[-15,0,15].map((x,i)=><Building key={x} position={[x,0,-5]} warm={i===1}/>) }{[-15,0,15].map((x,i)=><Building key={'b'+x} position={[x,0,8]} floors={8} warm={i===0}/>)}</>}
  {layers.vehicles&&[-18,-8,8,18].map((x,i)=><Car key={x} x={x} color={['#c8c9c5','#c13f31','#e2b83b','#228b76'][i]}/>)}
  {night&&<pointLight position={[0,12,0]} intensity={2.5} color="#ffd9a0" distance={65}/>}
  <ContactShadows position={[0,-.08,0]} opacity={night?.2:.35} scale={100} blur={2.8} far={20}/>
  <OrbitControls makeDefault minDistance={18} maxDistance={150} maxPolarAngle={Math.PI/2.02} target={[0,10,0]} enableDamping/>
 </Canvas>
}
