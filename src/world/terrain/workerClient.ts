import type { ChunkBuildParams, ChunkBuildResult } from './geometry'
interface WorkerResponse extends ChunkBuildResult { id: number }
export class TerrainWorkerClient {
  private worker: Worker; private nextId = 1; private tail: Promise<unknown> = Promise.resolve()
  constructor() { this.worker = new Worker(new URL('./terrainWorker.ts', import.meta.url), { type: 'module' }) }
  request(params: ChunkBuildParams): Promise<ChunkBuildResult> {
    const id = this.nextId++
    const run = () => new Promise<ChunkBuildResult>(resolve => {
      const handler = (event: MessageEvent<WorkerResponse>) => {
        if (event.data.id !== id) return
        this.worker.removeEventListener('message', handler); resolve(event.data)
      }
      this.worker.addEventListener('message', handler); this.worker.postMessage({ id, ...params })
    })
    const task = this.tail.then(run, run); this.tail = task.catch(() => undefined); return task
  }
  dispose() { this.worker.terminate() }
}
