import * as THREE from 'three'
import { CONFIG } from '../config'
import { TerrainLayer, type LayerSpec } from './TerrainLayer'
import { TerrainWorkerClient } from './terrain/workerClient'
import { SEA_LEVEL } from './terrain/height'
function createGrainTexture(): THREE.Texture {
  const size = 16; const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size
  const ctx = canvas.getContext('2d')!; const image = ctx.createImageData(size, size)
  for (let i = 0; i < size * size; i++) { const v = 202 + Math.floor(Math.random() * 53); image.data[i*4]=v; image.data[i*4+1]=v; image.data[i*4+2]=v; image.data[i*4+3]=255 }
  ctx.putImageData(image, 0, 0)
  const t = new THREE.CanvasTexture(canvas)
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t
}
function createSkyTexture(): THREE.Texture {
  const canvas = document.createElement('canvas'); canvas.width = 4; canvas.height = 256
  const ctx = canvas.getContext('2d')!; const gradient = ctx.createLinearGradient(0, 0, 0, 256)
  gradient.addColorStop(0, '#3d7cb0'); gradient.addColorStop(0.55, '#96c2d8'); gradient.addColorStop(1, '#cfe0e8')
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 4, 256)
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t
}
export class World {
  readonly root = new THREE.Group()
  private readonly layers: TerrainLayer[] = []
  private readonly ocean: THREE.Mesh
  private readonly sky: THREE.Mesh
  private readonly client = new TerrainWorkerClient()
  constructor(scene: THREE.Scene, camera: THREE.Camera) {
    scene.add(this.root)
    const grain = createGrainTexture()
    const terrainMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: grain, side: THREE.DoubleSide })
    const buildingMaterial = new THREE.MeshLambertMaterial({ vertexColors: false, flatShading: true })
    const specs: readonly LayerSpec[] = CONFIG.world.layers
    for (const spec of specs) {
      const layer = new TerrainLayer(spec, this.client, terrainMaterial, spec.buildings ? buildingMaterial : null, CONFIG.world.maxBuildings)
      layer.addTo(this.root); this.layers.push(layer)
    }
    const oceanGeo = new THREE.PlaneGeometry(CONFIG.world.oceanSize, CONFIG.world.oceanSize, 1, 1)
    oceanGeo.rotateX(-Math.PI / 2)
    this.ocean = new THREE.Mesh(oceanGeo, new THREE.MeshLambertMaterial({ color: 0x2c6d92 }))
    this.ocean.position.y = SEA_LEVEL; this.ocean.frustumCulled = false; this.root.add(this.ocean)
    const skyGeo = new THREE.SphereGeometry(11000, 24, 16)
    this.sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: createSkyTexture(), side: THREE.BackSide, depthWrite: false, fog: false }))
    this.sky.frustumCulled = false; this.sky.renderOrder = -1; camera.add(this.sky)
  }
  update(playerWorld: THREE.Vector3, origin: THREE.Vector3) {
    for (const layer of this.layers) layer.update(playerWorld, origin)
    this.ocean.position.set(playerWorld.x - origin.x, SEA_LEVEL, playerWorld.z - origin.z)
  }
  invalidate() { for (const layer of this.layers) layer.invalidate() }
  dispose() { for (const layer of this.layers) layer.dispose(); this.client.dispose() }
}
