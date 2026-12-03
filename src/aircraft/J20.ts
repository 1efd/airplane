import * as THREE from 'three'
interface Section { z: number; w: number; t: number; b: number }
const SECTIONS: Section[] = [
  { z: -9.4, w: 0.05, t: 0.02, b: -0.02 }, { z: -8.6, w: 0.3, t: 0.1, b: -0.1 },
  { z: -7.4, w: 0.55, t: 0.22, b: -0.2 }, { z: -6.0, w: 0.78, t: 0.34, b: -0.3 },
  { z: -4.4, w: 0.95, t: 0.46, b: -0.38 }, { z: -2.6, w: 1.1, t: 0.54, b: -0.44 },
  { z: -0.6, w: 1.24, t: 0.56, b: -0.5 }, { z: 1.8, w: 1.32, t: 0.52, b: -0.52 },
  { z: 4.2, w: 1.24, t: 0.46, b: -0.48 }, { z: 6.4, w: 1.02, t: 0.36, b: -0.4 },
  { z: 8.2, w: 0.8, t: 0.28, b: -0.32 }, { z: 8.9, w: 0.74, t: 0.26, b: -0.3 },
]
const RING_CHAMFER = 0.62
function ringPoints(s: Section): [number, number][] {
  const { w, t, b } = s; const c = RING_CHAMFER
  return [[w, b*c],[w*c, b],[0, b],[-w*c, b],[-w, b*c],[-w, t*c],[-w*c, t],[0, t],[w*c, t],[w, t*c]]
}
function buildHull(): THREE.BufferGeometry {
  const positions: number[] = []; const indices: number[] = []
  const rings = SECTIONS.map(s => ringPoints(s).map(([x,y]) => [x,y,s.z] as const))
  const ringLen = rings[0].length
  for (const ring of rings) for (const [x,y,z] of ring) positions.push(x,y,z)
  for (let s = 0; s < rings.length - 1; s++) {
    for (let i = 0; i < ringLen; i++) {
      const a = s*ringLen+i, b = s*ringLen+((i+1)%ringLen), c = (s+1)*ringLen+((i+1)%ringLen), d = (s+1)*ringLen+i
      indices.push(a,b,c,a,c,d)
    }
  }
  const tail = (rings.length - 1) * ringLen
  for (let i = 1; i < ringLen - 1; i++) { indices.push(0, i+1, i); indices.push(tail, tail+i, tail+i+1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(indices); g.computeVertexNormals(); return g
}
function buildSlab(outline: [number, number][], thickness: number, map: (u:number,v:number,o:number)=>[number,number,number]): THREE.BufferGeometry {
  const positions: number[] = []; const indices: number[] = []
  const half = thickness * 0.5; const n = outline.length
  for (const [u,v] of outline) positions.push(...map(u,v,half))
  for (const [u,v] of outline) positions.push(...map(u,v,-half))
  for (let i = 1; i < n - 1; i++) { indices.push(0,i,i+1); indices.push(n, n+i+1, n+i) }
  for (let i = 0; i < n; i++) { const a = i, b = (i+1)%n; indices.push(a,b,n+b,a,n+b,n+a) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(indices); g.computeVertexNormals(); return g
}
const WING: [number, number][] = [[1.25,-1.4],[2.8,0.4],[5.6,2.4],[5.6,4.3],[1.25,7.4]]
const CANARD: [number, number][] = [[1.05,-6.9],[2.55,-5.3],[2.55,-4.4],[1.05,-4.0]]
const FIN: [number, number][] = [[4.6,0],[7.3,2.15],[8.6,2.15],[8.9,0]]
export interface J20Model { group: THREE.Group; update(pitchInput: number, throttle: number, dt: number): void }
export function createJ20(): J20Model {
  const group = new THREE.Group()
  const hullMat = new THREE.MeshLambertMaterial({ color: 0x8a94a1, flatShading: true, side: THREE.FrontSide })
  const wingMat = new THREE.MeshLambertMaterial({ color: 0x7e8895, flatShading: true, side: THREE.FrontSide })
  const finMat = new THREE.MeshLambertMaterial({ color: 0x848e9b, flatShading: true, side: THREE.FrontSide })
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x353a41, flatShading: true })
  const canopyMat = new THREE.MeshPhongMaterial({ color: 0x18293a, shininess: 100, specular: 0x88aacc, transparent: true, opacity: 0.86, flatShading: true })
  group.add(new THREE.Mesh(buildHull(), hullMat))
  const wingGeo = (sign: number) => buildSlab(WING.map(([x,z]) => [x*sign,z] as [number,number]), 0.16, (x,z,off) => [x,off,z])
  const rightWing = new THREE.Mesh(wingGeo(1), wingMat); rightWing.position.y = 0.02; group.add(rightWing)
  const leftWing = new THREE.Mesh(wingGeo(-1), wingMat); leftWing.position.y = 0.02; group.add(leftWing)
  const canards: THREE.Group[] = []
  for (const sign of [1, -1]) {
    const pivot = new THREE.Group()
    pivot.add(new THREE.Mesh(buildSlab(CANARD.map(([x,z]) => [x*sign,z] as [number,number]), 0.12, (x,z,off) => [x,off,z]), wingMat))
    group.add(pivot); canards.push(pivot)
  }
  for (const sign of [1, -1]) {
    const fin = new THREE.Mesh(buildSlab(FIN.map(([z,y]) => [z,y] as [number,number]), 0.12, (z,y,off) => [off,y,z]), finMat)
    fin.position.x = 0.72*sign; fin.rotation.z = -0.28*sign; group.add(fin)
  }
  const nozzleGeo = new THREE.CylinderGeometry(0.34, 0.42, 1.1, 8, 1, true); nozzleGeo.rotateX(Math.PI / 2)
  for (const sign of [1, -1]) { const n = new THREE.Mesh(nozzleGeo, darkMat); n.position.set(0.52*sign, -0.06, 9.1); group.add(n) }
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.9 })
  const glows: THREE.Mesh[] = []
  for (const sign of [1, -1]) { const g = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), glowMat); g.position.set(0.52*sign, -0.06, 9.5); glows.push(g); group.add(g) }
  const intakeGeo = new THREE.BoxGeometry(0.52, 0.42, 2.6)
  for (const sign of [1, -1]) { const i = new THREE.Mesh(intakeGeo, hullMat); i.position.set(1.0*sign, -0.16, -3.5); group.add(i) }
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 7), canopyMat)
  canopy.scale.set(0.52, 0.34, 1.3); canopy.position.set(0, 0.4, -4.3); group.add(canopy)
  group.traverse(c => { if (c instanceof THREE.Mesh) { c.castShadow = true; c.receiveShadow = false } })
  let glowScale = 1
  return { group, update(pitchInput, throttle, dt) {
    const target = -pitchInput * 0.26
    for (const c of canards) c.rotation.z += (target - c.rotation.z) * Math.min(1, dt * 10)
    const wanted = 0.35 + throttle * 1.1
    glowScale += (wanted - glowScale) * Math.min(1, dt * 6)
    glowMat.opacity = 0.25 + throttle * 0.6
    for (const g of glows) g.scale.setScalar(glowScale)
  }}
}
