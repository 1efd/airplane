import { buildTerrainChunk, type ChunkBuildParams } from './geometry'
interface RequestPayload extends ChunkBuildParams { id: number }
const scope = self as unknown as {
  postMessage: (message: unknown, transfer?: Transferable[]) => void
  addEventListener: (type: 'message', listener: (e: MessageEvent<RequestPayload>) => void) => void
}
scope.addEventListener('message', (event) => {
  const { id, ...params } = event.data
  const result = buildTerrainChunk(params)
  scope.postMessage({ id, ...result }, [result.positions.buffer, result.colors.buffer, result.uvs.buffer, result.indices.buffer, result.buildingMatrices.buffer, result.buildingColors.buffer] as Transferable[])
})
