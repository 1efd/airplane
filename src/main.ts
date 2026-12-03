import { Game } from './core/Game'

const canvas = document.getElementById('scene')
const overlay = document.getElementById('overlay')

if (!(canvas instanceof HTMLCanvasElement) || !overlay) {
  throw new Error('页面结构缺失：找不到 canvas 或 overlay')
}

const game = new Game(canvas, overlay)
game.start()
