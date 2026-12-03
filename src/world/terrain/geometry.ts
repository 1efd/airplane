import { sampleTerrain, type TerrainSample } from './height'
import { BUILDING_COLORS, pickTerrainColor, srgbToLinear } from './colors'
import { hash2 } from './noise'
export interface ChunkBuildParams { centerX: number; centerZ: number; innerHalf: number; outerHalf: number; cell: number; withBuildings: boolean; maxBuildings: number }
export interface ChunkBuildResult { positions: Float32Array; colors: Float32Array; uvs: Float32Array; indices: Uint32Array; buildingMatrices: Float32Array; buildingColors: Float32Array; buildingCount: number; quads: number }
const sample: TerrainSample = { height: 0, water: false, river: 0, city: false }
const rgbCache = new Map<number, [number, number, number]>()
function rgbOf(hex: number): [number, number, number] {
  let c = rgbCache.get(hex)
  if (!c) { c = [srgbToLinear((hex>>16)&255), srgbToLinear((hex>>8)&255), srgbToLinear(hex&255)]; rgbCache.set(hex, c) }
  return c
}
export function buildTerrainChunk(p: ChunkBuildParams): ChunkBuildResult {
  const { centerX, centerZ, innerHalf, outerHalf, cell, withBuildings, maxBuildings } = p
  const cells = Math.round((outerHalf * 2) / cell); const n = cells + 1; const cellCount = n * n
  const heights = new Float32Array(cellCount); const water = new Uint8Array(cellCount)
  const river = new Float32Array(cellCount); const city = new Uint8Array(cellCount)
  for (let j = 0; j < n; j++) {
    const wz = centerZ - outerHalf + j * cell
    for (let i = 0; i < n; i++) {
      const wx = centerX - outerHalf + i * cell; const s = sampleTerrain(wx, wz, sample); const k = j * n + i
      heights[k] = s.height; water[k] = s.water ? 1 : 0; river[k] = s.river; city[k] = s.city ? 1 : 0
    }
  }
  const maxQuads = cells * cells + cells * 12
  const pos = new Float32Array(maxQuads*12); const col = new Float32Array(maxQuads*12); const uvs = new Float32Array(maxQuads*8); const ids = new Uint32Array(maxQuads*6)
  let vCount = 0; let iCount = 0
  const iLeft = Math.round((outerHalf - innerHalf) / cell); const iRight = Math.round((outerHalf + innerHalf) / cell) - 1
  const hasHole = innerHalf > 0; const skirtDepth = Math.min(60, cell*6+12); const half = cell*0.5
  const addQuad = (x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,x3:number,y3:number,z3:number,r:number,g:number,b:number,u0:number,v0:number,u1:number,v1:number) => {
    const base = vCount
    pos[vCount*3]=x0; pos[vCount*3+1]=y0; pos[vCount*3+2]=z0; pos[(vCount+1)*3]=x1; pos[(vCount+1)*3+1]=y1; pos[(vCount+1)*3+2]=z1
    pos[(vCount+2)*3]=x2; pos[(vCount+2)*3+1]=y2; pos[(vCount+2)*3+2]=z2; pos[(vCount+3)*3]=x3; pos[(vCount+3)*3+1]=y3; pos[(vCount+3)*3+2]=z3
    for (let v=0;v<4;v++) { col[(vCount+v)*3]=r; col[(vCount+v)*3+1]=g; col[(vCount+v)*3+2]=b }
    uvs[vCount*2]=u0; uvs[vCount*2+1]=v0; uvs[(vCount+1)*2]=u1; uvs[(vCount+1)*2+1]=v0; uvs[(vCount+2)*2]=u1; uvs[(vCount+2)*2+1]=v1; uvs[(vCount+3)*2]=u0; uvs[(vCount+3)*2+1]=v1
    vCount += 4; ids[iCount++]=base; ids[iCount++]=base+1; ids[iCount++]=base+2; ids[iCount++]=base; ids[iCount++]=base+2; ids[iCount++]=base+3
  }
  const addSkirt = (x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,r:number,g:number,b:number) => {
    const dr=r*0.55; const dg=g*0.55; const db=b*0.55; const base = vCount
    pos[vCount*3]=x0; pos[vCount*3+1]=y0; pos[vCount*3+2]=z0; pos[(vCount+1)*3]=x1; pos[(vCount+1)*3+1]=y1; pos[(vCount+1)*3+2]=z1
    pos[(vCount+2)*3]=x1; pos[(vCount+2)*3+1]=y1-skirtDepth; pos[(vCount+2)*3+2]=z1
    pos[(vCount+3)*3]=x0; pos[(vCount+3)*3+1]=y0-skirtDepth; pos[(vCount+3)*3+2]=z0
    for (let v=0;v<4;v++) { const mul=v<2?1:0; col[(vCount+v)*3]=mul?dr:r; col[(vCount+v)*3+1]=mul?dg:g; col[(vCount+v)*3+2]=mul?db:b; uvs[(vCount+v)*2]=0; uvs[(vCount+v)*2+1]=0 }
    vCount += 4; ids[iCount++]=base; ids[iCount++]=base+1; ids[iCount++]=base+2; ids[iCount++]=base; ids[iCount++]=base+2; ids[iCount++]=base+3
  }
  let buildingCount = 0
  const buildingMatrices = new Float32Array(maxBuildings*16); const buildingColors = new Float32Array(maxBuildings*3)
  for (let j=0; j<cells; j++) {
    const lz = -outerHalf + (j+0.5)*cell; const z0=lz-half; const z1=lz+half; const wz = centerZ + lz
    for (let i=0; i<cells; i++) {
      const lx = -outerHalf + (i+0.5)*cell
      if (Math.abs(lx)+half<=innerHalf && Math.abs(lz)+half<=innerHalf) continue
      const k00=j*n+i, k10=k00+1, k01=k00+n, k11=k01+1
      const h00=heights[k00], h10=heights[k10], h01=heights[k01], h11=heights[k11]
      const x0=lx-half, x1=lx+half, wx=centerX+lx
      const hAvg = (h00+h10+h01+h11)*0.25
      const isWater = water[k00]===1||water[k10]===1||water[k01]===1||water[k11]===1
      const riverStrength = (river[k00]+river[k10]+river[k01]+river[k11])*0.25
      const isCity = city[k00]===1&&city[k10]===1&&city[k01]===1&&city[k11]===1
      const slope = Math.max(Math.abs(h10-h00),Math.abs(h01-h00),Math.abs(h11-h10),Math.abs(h11-h01))/cell
      const variant = hash2(Math.floor(wx/32), Math.floor(wz/32))
      const hex = pickTerrainColor(hAvg, slope, isWater, riverStrength, isCity, variant)
      const [r,g,b] = rgbOf(hex)
      addQuad(x0,h00,z0, x0,h01,z1, x1,h11,z1, x1,h10,z0, r,g,b, wx/16,wz/16,(wx+cell)/16,(wz+cell)/16)
      if (hasHole) { if (i===iLeft) addSkirt(x0,h00,z0,x0,h01,z1,r,g,b); if (i===iRight) addSkirt(x1,h10,z0,x1,h11,z1,r,g,b); if (j===iLeft) addSkirt(x0,h00,z0,x1,h10,z0,r,g,b); if (j===iRight) addSkirt(x0,h01,z1,x1,h11,z1,r,g,b) }
      else if (i===0||j===0||i===cells-1||j===cells-1) { if (i===0) addSkirt(x0,h00,z0,x0,h01,z1,r,g,b); if (i===cells-1) addSkirt(x1,h10,z0,x1,h11,z1,r,g,b); if (j===0) addSkirt(x0,h00,z0,x1,h10,z0,r,g,b); if (j===cells-1) addSkirt(x0,h01,z1,x1,h11,z1,r,g,b) }
      if (withBuildings && isCity && !isWater && slope<0.9 && buildingCount<maxBuildings) {
        const blockSize=56, street=13
        const bx=((wx%blockSize)+blockSize)%blockSize, bz=((wz%blockSize)+blockSize)%blockSize
        const gx=Math.floor(wx/28), gz=Math.floor(wz/28), rnd=hash2(gx,gz)
        if (bx>street && bz>street && rnd>0.12) {
          const heightM = 7 + Math.pow(hash2(gx+91, gz+17), 2.2) * 68
          const colorHex = BUILDING_COLORS[Math.floor(rnd*BUILDING_COLORS.length)]
          const [br,bg,bb] = rgbOf(colorHex)
          const o = buildingCount*16, m = buildingMatrices
          m[o]=cell*0.92; m[o+5]=heightM; m[o+10]=cell*0.92; m[o+12]=lx; m[o+13]=Math.min(h00,h10,h01,h11)-0.4; m[o+14]=lz; m[o+15]=1
          const c = buildingCount*3; buildingColors[c]=br; buildingColors[c+1]=bg; buildingColors[c+2]=bb; buildingCount++
        }
      }
    }
  }
  return { positions: pos.slice(0,vCount*3), colors: col.slice(0,vCount*3), uvs: uvs.slice(0,vCount*2), indices: ids.slice(0,iCount), buildingMatrices: buildingMatrices.slice(0,buildingCount*16), buildingColors: buildingColors.slice(0,buildingCount*3), buildingCount, quads: vCount/4 }
}
