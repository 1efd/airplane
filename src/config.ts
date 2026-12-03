/** 全局可调参数：想改手感、画质、世界尺度，先看这里。 */
export const CONFIG = {
  render: {
    pixelRatio: 0.85,
    fovBase: 58,
    fovSpeedGain: 20,
  },
  flight: {
    startSpeed: 180,
    minSpeed: 60,
    maxSpeed: 520,
    pitchRate: 1.15,
    rollRate: 2.6,
    yawRate: 0.5,
    bankTurn: 1.35,
    energyGain: 18,
    groundClearance: 2.5,
  },
  world: {
    seaLevel: 0.6,
    layers: [
      { inner: 0, outer: 420, cell: 6, margin: 100, buildings: true },
      { inner: 420, outer: 1400, cell: 20, margin: 180, buildings: false },
      { inner: 1400, outer: 4200, cell: 100, margin: 360, buildings: false },
    ],
    fogNear: 1100,
    fogFar: 4300,
    oceanSize: 24000,
    maxBuildings: 4000,
  },
  floatingOrigin: 6000,
} as const
