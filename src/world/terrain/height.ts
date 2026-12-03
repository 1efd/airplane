import { Noise2D, clamp, fbm, ridged, smoothstep } from './noise'
export const SEA_LEVEL = 0.6
const continentNoise = new Noise2D(1337)
const mountainNoise = new Noise2D(20250812)
const detailNoise = new Noise2D(99117)
const riverNoise = new Noise2D(424242)
const cityNoise = new Noise2D(777001)
export interface TerrainSample { height: number; water: boolean; river: number; city: boolean }
const scratch: TerrainSample = { height: 0, water: false, river: 0, city: false }
export function sampleTerrain(x: number, z: number, out: TerrainSample = scratch): TerrainSample {
  const continent = fbm(continentNoise, x*0.00005, z*0.00005, 4)
  const mountainMask = smoothstep(0.05, 0.48, continent)
  const ridge = ridged(mountainNoise, x*0.00085, z*0.00085, 4)
  const detail = fbm(detailNoise, x*0.0045, z*0.0045, 2)
  let h = (continent + 0.22) * 66 + mountainMask * Math.pow(ridge, 1.6) * 285 + detail * 5
  const rn = Math.abs(fbm(riverNoise, x*0.0011, z*0.0011, 3))
  const riverWidth = 0.05; let river = 0
  if (rn < riverWidth) { river = 1 - rn / riverWidth; const depth = clamp(h*0.2, 2.5, 11); h -= depth * (0.3 + 0.7 * river) }
  h = Math.round(h / 2) * 2
  out.height = h; out.water = h <= SEA_LEVEL; out.river = river
  out.city = h > 4 && h < 96 && river < 0.45 && fbm(cityNoise, x*0.00022, z*0.00022, 2) > 0.28
  return out
}
const heightScratch: TerrainSample = { height: 0, water: false, river: 0, city: false }
export function terrainHeight(x: number, z: number): number { return sampleTerrain(x, z, heightScratch).height }
