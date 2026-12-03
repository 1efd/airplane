import * as THREE from 'three'
import type { ChunkBuildResult } from './terrain/geometry'
import type { TerrainWorkerClient } from './terrain/workerClient'
export interface LayerSpec { inner: number; outer: number; cell: number; margin: number; buildings: boolean }
const tmpMatrix = new THREE.Matrix4(); const tmpColor = new THREE.Color()
export class TerrainLayer {
  readonly mesh: THREE.Mesh
  private readonly buildings: THREE.InstancedMesh | null = null
  private centerX = Number.POSITIVE_INFINITY; private centerZ = Number.POSITIVE_INFINITY
  private pending = false; private ready = false; private origin = new THREE.Vector3()
  constructor(
    private readonly spec: LayerSpec, private readonly client: TerrainWorkerClient,
    material: THREE.Material, buildingMaterial: THREE.Material | null,
    private readonly maxBuildings: number,
  ) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material)
    this.mesh.visible = false; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false
    if (buildingMaterial) {
      const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
      this.buildings = new THREE.InstancedMesh(geo, buildingMaterial, maxBuildings)
      this.buildings.count = 0; this.buildings.visible = false
      this.buildings.castShadow = true; this.buildings.receiveShadow = true; this.buildings.frustumCulled = false
    }
  }
  addTo(parent: THREE.Object3D) { parent.add(this.mesh); if (this.buildings) parent.add(this.buildings) }
  update(player: THREE.Vector3, origin: THREE.Vector3) {
    this.origin.copy(origin)
    const dx = player.x - this.centerX; const dz = player.z - this.centerZ
    const outOfRange = !this.ready || dx*dx + dz*dz > this.spec.margin * this.spec.margin
    if (this.pending) { this.place(); return }
    if (!outOfRange) { this.place(); return }
    this.pending = true
    const cell = this.spec.cell
    const cx = Math.round(player.x / cell) * cell; const cz = Math.round(player.z / cell) * cell
    void this.client.request({
      centerX: cx, centerZ: cz, innerHalf: this.spec.inner, outerHalf: this.spec.outer,
      cell, withBuildings: this.spec.buildings, maxBuildings: this.maxBuildings,
    }).then(result => {
      this.centerX = cx; this.centerZ = cz; this.apply(result)
      this.ready = true; this.pending = false; this.place()
    })
  }
  invalidate() { this.ready = false; this.centerX = Number.NEGATIVE_INFINITY; this.centerZ = Number.NEGATIVE_INFINITY }
  private place() {
    if (!this.ready) return
    const x = this.centerX - this.origin.x; const z = this.centerZ - this.origin.z
    this.mesh.position.set(x, 0, z)
    if (this.buildings) this.buildings.position.set(x, 0, z)
  }
  private apply(result: ChunkBuildResult) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(result.positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(result.colors, 3))
    geometry.setAttribute('uv', new THREE.BufferAttribute(result.uvs, 2))
    geometry.setIndex(new THREE.BufferAttribute(result.indices, 1))
    geometry.computeVertexNormals(); geometry.computeBoundingSphere()
    this.mesh.geometry.dispose(); this.mesh.geometry = geometry; this.mesh.visible = true
    if (!this.buildings) return
    const buildings = this.buildings
    const count = Math.min(result.buildingCount, this.maxBuildings)
    buildings.count = count
    for (let i = 0; i < count; i++) {
      tmpMatrix.fromArray(result.buildingMatrices, i * 16); buildings.setMatrixAt(i, tmpMatrix)
      tmpColor.setRGB(result.buildingColors[i*3], result.buildingColors[i*3+1], result.buildingColors[i*3+2])
      buildings.setColorAt(i, tmpColor)
    }
    buildings.instanceMatrix.needsUpdate = true
    if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true
    buildings.visible = count > 0
  }
  dispose() { this.mesh.geometry.dispose(); this.buildings?.geometry.dispose() }
}
