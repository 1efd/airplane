import { SEA_LEVEL } from './height'
export const PALETTE = {
  deepWater: 0x1c4a66, shallowWater: 0x2f7396, riverWater: 0x3d87a8,
  sand: 0xc7b78c, grassA: 0x5f8f45, grassB: 0x6fa14e, grassC: 0x4d7a38,
  forest: 0x3e6b33, rock: 0x7a756b, rockDark: 0x5e5a52, snow: 0xe4eaec, asphalt: 0x8b887f,
} as const
export const BUILDING_COLORS = [0xa9a59b, 0x928d83, 0x7d8896, 0x6e7a86, 0xb5b0a4] as const
function pickGrass(v: number): number {
  if (v < 0.22) return PALETTE.forest
  if (v < 0.52) return PALETTE.grassC
  if (v < 0.78) return PALETTE.grassA
  return PALETTE.grassB
}
export function pickTerrainColor(height: number, slope: number, water: boolean, river: number, city: boolean, variant: number): number {
  if (water) { if (height < -16) return PALETTE.deepWater; if (river > 0.5) return PALETTE.riverWater; return PALETTE.shallowWater }
  if (river > 0.55) return PALETTE.riverWater
  if (height < SEA_LEVEL + 3) return PALETTE.sand
  if (slope > 2.6) return PALETTE.rockDark
  if (height > 220) return PALETTE.snow
  if (height > 150) return variant > 0.55 ? PALETTE.snow : PALETTE.rock
  if (city) return PALETTE.asphalt
  if (height > 96) return variant > 0.62 ? PALETTE.rock : PALETTE.grassC
  return pickGrass(variant)
}
export function srgbToLinear(c: number): number {
  const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}
