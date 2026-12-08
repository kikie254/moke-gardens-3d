import * as THREE from 'three'

function hash2D(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123
  return n - Math.floor(n)
}

function valueNoise(x: number, y: number, seed = 1): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash2D(ix, iy, seed)
  const b = hash2D(ix + 1, iy, seed)
  const c = hash2D(ix, iy + 1, seed)
  const d = hash2D(ix + 1, iy + 1, seed)
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
}

function fbm(x: number, y: number, octaves = 4, seed = 1): number {
  let sum = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + i * 17)
    freq *= 2.02
    amp *= 0.5
  }
  return sum
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  return [canvas, ctx]
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb: boolean,
  anisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = anisotropy
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

export interface PBRTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

function buildAsphaltTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  const imgCol = ctxCol.createImageData(size, size)
  const imgBump = ctxBump.createImageData(size, size)
  const imgRough = ctxRough.createImageData(size, size)
  const scale = 256 / size

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const sx = x * scale
      const sy = y * scale
      const fine = hash2D(sx, sy, 3)
      const coarse = fbm(sx * 0.04, sy * 0.04, 3, 11)
      const grit = fine * 0.55 + coarse * 0.45

      const base = 36 + grit * 26
      imgCol.data[idx] = base
      imgCol.data[idx + 1] = base + 2
      imgCol.data[idx + 2] = base + 5
      imgCol.data[idx + 3] = 255

      const bVal = Math.round(90 + grit * 145)
      imgBump.data[idx] = bVal
      imgBump.data[idx + 1] = bVal
      imgBump.data[idx + 2] = bVal
      imgBump.data[idx + 3] = 255

      const rVal = Math.round(185 + coarse * 55)
      imgRough.data[idx] = rVal
      imgRough.data[idx + 1] = rVal
      imgRough.data[idx + 2] = rVal
      imgRough.data[idx + 3] = 255
    }
  }

  ctxCol.putImageData(imgCol, 0, 0)
  ctxBump.putImageData(imgBump, 0, 0)
  ctxRough.putImageData(imgRough, 0, 0)

  return {
    map: configureTexture(cCol, 8, 8, true, anisotropy),
    bumpMap: configureTexture(cBump, 8, 8, false, anisotropy),
    roughnessMap: configureTexture(cRough, 8, 8, false, anisotropy),
  }
}

function buildGrassTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  const imgCol = ctxCol.createImageData(size, size)
  const imgBump = ctxBump.createImageData(size, size)
  const imgRough = ctxRough.createImageData(size, size)
  const scale = 256 / size

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const sx = x * scale
      const sy = y * scale
      const patch = fbm(sx * 0.025, sy * 0.025, 4, 21)
      const blade = hash2D(sx * 1.3, sy * 1.3, 41)
      const dry = fbm(sx * 0.06, sy * 0.06, 2, 73)

      const r = Math.round(62 + patch * 24 + dry * 16 + blade * 10)
      const g = Math.round(94 + patch * 32 + blade * 18)
      const b = Math.round(54 + patch * 16 + dry * 10 + blade * 8)

      imgCol.data[idx] = r
      imgCol.data[idx + 1] = g
      imgCol.data[idx + 2] = b
      imgCol.data[idx + 3] = 255

      const bVal = Math.round(90 + blade * 120 + patch * 40)
      imgBump.data[idx] = bVal
      imgBump.data[idx + 1] = bVal
      imgBump.data[idx + 2] = bVal
      imgBump.data[idx + 3] = 255

      const rVal = Math.round(215 + blade * 35)
      imgRough.data[idx] = rVal
      imgRough.data[idx + 1] = rVal
      imgRough.data[idx + 2] = rVal
      imgRough.data[idx + 3] = 255
    }
  }

  ctxCol.putImageData(imgCol, 0, 0)
  ctxBump.putImageData(imgBump, 0, 0)
  ctxRough.putImageData(imgRough, 0, 0)

  return {
    map: configureTexture(cCol, 28, 28, true, anisotropy),
    bumpMap: configureTexture(cBump, 28, 28, false, anisotropy),
    roughnessMap: configureTexture(cRough, 28, 28, false, anisotropy),
  }
}

function buildPaverTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  ctxCol.fillStyle = '#9b9183'
  ctxCol.fillRect(0, 0, size, size)
  ctxBump.fillStyle = '#383838'
  ctxBump.fillRect(0, 0, size, size)
  ctxRough.fillStyle = '#e5e5e5'
  ctxRough.fillRect(0, 0, size, size)

  const rows = 8
  const cols = 4
  const rowH = size / rows
  const colW = size / cols
  const gap = Math.max(1, Math.round(size / 128))

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5)
    for (let c = -1; c <= cols; c++) {
      const px = c * colW + offset
      const py = r * rowH
      const shade = hash2D(c + 10, r + 10, 99)
      const warm = Math.round(192 + shade * 24)
      const mid = Math.round(181 + shade * 22)
      const cool = Math.round(163 + shade * 20)
      ctxCol.fillStyle = `rgb(${warm},${mid},${cool})`
      ctxCol.fillRect(px + gap, py + gap, colW - gap * 2, rowH - gap * 2)

      ctxCol.fillStyle = `rgba(110,100,88,0.10)`
      for (let s = 0; s < 5; s++) {
        const sx = px + gap * 2 + hash2D(c * 7 + s, r, 5) * (colW - gap * 4)
        const sy = py + gap * 2 + hash2D(c, r * 7 + s, 6) * (rowH - gap * 4)
        ctxCol.fillRect(sx, sy, gap, gap)
      }

      const bTone = Math.round(185 + shade * 45)
      ctxBump.fillStyle = `rgb(${bTone},${bTone},${bTone})`
      ctxBump.fillRect(px + gap, py + gap, colW - gap * 2, rowH - gap * 2)

      const rTone = Math.round(190 + shade * 35)
      ctxRough.fillStyle = `rgb(${rTone},${rTone},${rTone})`
      ctxRough.fillRect(px + gap, py + gap, colW - gap * 2, rowH - gap * 2)
    }
  }

  return {
    map: configureTexture(cCol, 6, 6, true, anisotropy),
    bumpMap: configureTexture(cBump, 6, 6, false, anisotropy),
    roughnessMap: configureTexture(cRough, 6, 6, false, anisotropy),
  }
}

function buildStuccoTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  const imgCol = ctxCol.createImageData(size, size)
  const imgBump = ctxBump.createImageData(size, size)
  const imgRough = ctxRough.createImageData(size, size)
  const scale = 256 / size

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const sx = x * scale
      const sy = y * scale
      const n1 = fbm(sx * 0.05, sy * 0.05, 3, 17)
      const n2 = hash2D(sx, sy, 55)
      const val = 236 + (n1 - 0.5) * 18 + (n2 - 0.5) * 10
      const clamped = Math.max(200, Math.min(255, Math.round(val)))
      imgCol.data[idx] = clamped
      imgCol.data[idx + 1] = clamped - 2
      imgCol.data[idx + 2] = clamped - 6
      imgCol.data[idx + 3] = 255

      const bVal = Math.round(115 + n1 * 70 + n2 * 45)
      imgBump.data[idx] = bVal
      imgBump.data[idx + 1] = bVal
      imgBump.data[idx + 2] = bVal
      imgBump.data[idx + 3] = 255

      const rVal = Math.round(188 + n1 * 48)
      imgRough.data[idx] = rVal
      imgRough.data[idx + 1] = rVal
      imgRough.data[idx + 2] = rVal
      imgRough.data[idx + 3] = 255
    }
  }

  ctxCol.putImageData(imgCol, 0, 0)
  ctxBump.putImageData(imgBump, 0, 0)
  ctxRough.putImageData(imgRough, 0, 0)

  return {
    map: configureTexture(cCol, 3, 3, true, anisotropy),
    bumpMap: configureTexture(cBump, 3, 3, false, anisotropy),
    roughnessMap: configureTexture(cRough, 3, 3, false, anisotropy),
  }
}

function buildStoneTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  ctxCol.fillStyle = '#6f695f'
  ctxCol.fillRect(0, 0, size, size)
  ctxBump.fillStyle = '#404040'
  ctxBump.fillRect(0, 0, size, size)
  ctxRough.fillStyle = '#dcdcdc'
  ctxRough.fillRect(0, 0, size, size)

  const scale = size / 256
  const rows = 6
  const rowH = size / rows
  const gap = Math.max(1, Math.round(2 * scale))
  for (let r = 0; r < rows; r++) {
    let x = -((r % 2) * 26 * scale)
    let c = 0
    while (x < size) {
      const w = (44 + Math.round(hash2D(c, r, 108) * 38)) * scale
      const hRand = hash2D(c * 3, r * 5, 211)
      const red = Math.round(136 + hRand * 32)
      const grn = Math.round(128 + hRand * 30)
      const blu = Math.round(118 + hRand * 26)
      ctxCol.fillStyle = `rgb(${red},${grn},${blu})`
      ctxCol.fillRect(x + gap, r * rowH + gap, w - gap * 2, rowH - gap * 2)

      const bTone = Math.round(155 + hRand * 75)
      ctxBump.fillStyle = `rgb(${bTone},${bTone},${bTone})`
      ctxBump.fillRect(x + gap, r * rowH + gap, w - gap * 2, rowH - gap * 2)

      const rTone = Math.round(195 + hRand * 45)
      ctxRough.fillStyle = `rgb(${rTone},${rTone},${rTone})`
      ctxRough.fillRect(x + gap, r * rowH + gap, w - gap * 2, rowH - gap * 2)

      x += w
      c++
    }
  }

  return {
    map: configureTexture(cCol, 3, 1.5, true, anisotropy),
    bumpMap: configureTexture(cBump, 3, 1.5, false, anisotropy),
    roughnessMap: configureTexture(cRough, 3, 1.5, false, anisotropy),
  }
}

function buildWoodTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  const imgCol = ctxCol.createImageData(size, size)
  const imgBump = ctxBump.createImageData(size, size)
  const imgRough = ctxRough.createImageData(size, size)

  const planks = 6
  const plankH = size / planks
  const scale = 256 / size

  for (let y = 0; y < size; y++) {
    const p = Math.min(planks - 1, Math.floor(y / plankH))
    const localY = y - p * plankH
    const isSeam = localY < Math.max(1, size / 128)
    const shade = hash2D(p, 4, 303)
    const sy = localY * scale

    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      if (isSeam) {
        imgCol.data[idx] = 91
        imgCol.data[idx + 1] = 64
        imgCol.data[idx + 2] = 42
        imgCol.data[idx + 3] = 255

        imgBump.data[idx] = 48
        imgBump.data[idx + 1] = 48
        imgBump.data[idx + 2] = 48
        imgBump.data[idx + 3] = 255

        imgRough.data[idx] = 220
        imgRough.data[idx + 1] = 220
        imgRough.data[idx + 2] = 220
        imgRough.data[idx + 3] = 255
      } else {
        const sx = x * scale
        const grain = Math.sin((sy + fbm(sx * 0.03, sy * 0.25, 2, p + 5) * 8) * 0.9) * 0.5 + 0.5
        imgCol.data[idx] = Math.round(148 + shade * 30 + grain * 24)
        imgCol.data[idx + 1] = Math.round(108 + shade * 24 + grain * 18)
        imgCol.data[idx + 2] = Math.round(72 + shade * 16 + grain * 12)
        imgCol.data[idx + 3] = 255

        const bVal = Math.round(140 + grain * 70)
        imgBump.data[idx] = bVal
        imgBump.data[idx + 1] = bVal
        imgBump.data[idx + 2] = bVal
        imgBump.data[idx + 3] = 255

        const rVal = Math.round(135 + (1 - grain) * 55)
        imgRough.data[idx] = rVal
        imgRough.data[idx + 1] = rVal
        imgRough.data[idx + 2] = rVal
        imgRough.data[idx + 3] = 255
      }
    }
  }

  ctxCol.putImageData(imgCol, 0, 0)
  ctxBump.putImageData(imgBump, 0, 0)
  ctxRough.putImageData(imgRough, 0, 0)

  return {
    map: configureTexture(cCol, 2, 2, true, anisotropy),
    bumpMap: configureTexture(cBump, 2, 2, false, anisotropy),
    roughnessMap: configureTexture(cRough, 2, 2, false, anisotropy),
  }
}

function buildLobbyTileTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  ctxCol.fillStyle = '#b4aba0'
  ctxCol.fillRect(0, 0, size, size)
  ctxBump.fillStyle = '#505050'
  ctxBump.fillRect(0, 0, size, size)
  ctxRough.fillStyle = '#c8c8c8'
  ctxRough.fillRect(0, 0, size, size)

  const grid = 4
  const cell = size / grid
  const gap = Math.max(1, Math.round(size / 128))
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const shade = hash2D(c, r, 412)
      const v = Math.round(212 + shade * 18)
      ctxCol.fillStyle = `rgb(${v},${v - 4},${v - 11})`
      ctxCol.fillRect(c * cell + gap, r * cell + gap, cell - gap * 2, cell - gap * 2)

      ctxBump.fillStyle = '#d4d4d4'
      ctxBump.fillRect(c * cell + gap, r * cell + gap, cell - gap * 2, cell - gap * 2)

      const rv = Math.round(70 + shade * 35)
      ctxRough.fillStyle = `rgb(${rv},${rv},${rv})`
      ctxRough.fillRect(c * cell + gap, r * cell + gap, cell - gap * 2, cell - gap * 2)
    }
  }

  return {
    map: configureTexture(cCol, 4, 3, true, anisotropy),
    bumpMap: configureTexture(cBump, 4, 3, false, anisotropy),
    roughnessMap: configureTexture(cRough, 4, 3, false, anisotropy),
  }
}

function buildConcreteTextures(size: number, anisotropy: number): PBRTextureSet {
  const [cCol, ctxCol] = createCanvas(size)
  const [cBump, ctxBump] = createCanvas(size)
  const [cRough, ctxRough] = createCanvas(size)

  const imgCol = ctxCol.createImageData(size, size)
  const imgBump = ctxBump.createImageData(size, size)
  const imgRough = ctxRough.createImageData(size, size)
  const scale = 256 / size

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const sx = x * scale
      const sy = y * scale
      const n = fbm(sx * 0.04, sy * 0.04, 3, 88)
      const grain = hash2D(sx, sy, 89)
      const val = Math.round(188 + n * 24 + (grain - 0.5) * 14)
      imgCol.data[idx] = val
      imgCol.data[idx + 1] = val - 2
      imgCol.data[idx + 2] = val - 5
      imgCol.data[idx + 3] = 255

      const bVal = Math.round(120 + n * 65 + grain * 30)
      imgBump.data[idx] = bVal
      imgBump.data[idx + 1] = bVal
      imgBump.data[idx + 2] = bVal
      imgBump.data[idx + 3] = 255

      const rVal = Math.round(195 + n * 42)
      imgRough.data[idx] = rVal
      imgRough.data[idx + 1] = rVal
      imgRough.data[idx + 2] = rVal
      imgRough.data[idx + 3] = 255
    }
  }

  ctxCol.putImageData(imgCol, 0, 0)
  ctxBump.putImageData(imgBump, 0, 0)
  ctxRough.putImageData(imgRough, 0, 0)

  return {
    map: configureTexture(cCol, 4, 4, true, anisotropy),
    bumpMap: configureTexture(cBump, 4, 4, false, anisotropy),
    roughnessMap: configureTexture(cRough, 4, 4, false, anisotropy),
  }
}

export interface MaterialLibrary {
  asphalt: PBRTextureSet
  grass: PBRTextureSet
  paver: PBRTextureSet
  stucco: PBRTextureSet
  stone: PBRTextureSet
  wood: PBRTextureSet
  lobbyTile: PBRTextureSet
  concrete: PBRTextureSet
}

let cachedLibrary: MaterialLibrary | null = null
let cachedSize = 0

export function getMaterialLibrary(textureSize = 256, anisotropy = 4): MaterialLibrary {
  if (!cachedLibrary || cachedSize < textureSize) {
    if (cachedLibrary) {
      Object.values(cachedLibrary).forEach((set) => {
        set.map.dispose()
        set.bumpMap.dispose()
        set.roughnessMap.dispose()
      })
    }
    cachedSize = textureSize
    cachedLibrary = {
      asphalt: buildAsphaltTextures(textureSize, anisotropy),
      grass: buildGrassTextures(textureSize, anisotropy),
      paver: buildPaverTextures(textureSize, anisotropy),
      stucco: buildStuccoTextures(textureSize, anisotropy),
      stone: buildStoneTextures(textureSize, anisotropy),
      wood: buildWoodTextures(textureSize, anisotropy),
      lobbyTile: buildLobbyTileTextures(textureSize, anisotropy),
      concrete: buildConcreteTextures(textureSize, anisotropy),
    }
  }
  return cachedLibrary
}

const signTextureCache = new Map<string, THREE.CanvasTexture>()

export function getBuildingSignTexture(
  blockNumber: string,
  title: string,
  subtitle: string,
  accentHex = '#c99e75',
  openBadge = false,
): THREE.CanvasTexture {
  const key = `${blockNumber}|${title}|${subtitle}|${accentHex}|${openBadge}`
  const existing = signTextureCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#1e272e'
  ctx.fillRect(0, 0, 512, 192)

  ctx.strokeStyle = accentHex
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, 496, 176)

  // Block number badge
  ctx.fillStyle = accentHex
  ctx.fillRect(22, 26, 76, 140)
  ctx.fillStyle = '#182026'
  ctx.font = 'bold 42px Manrope, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(blockNumber, 60, 96)

  // Building title
  ctx.textAlign = 'left'
  ctx.fillStyle = '#f3efe7'
  ctx.font = '700 32px Manrope, sans-serif'
  ctx.fillText(title.toUpperCase(), 118, 66)

  // Subtitle
  ctx.fillStyle = '#b4c0c6'
  ctx.font = '500 18px DM Sans, sans-serif'
  ctx.fillText(subtitle, 118, 108)

  // Status badge
  ctx.fillStyle = openBadge ? '#3b7a57' : '#53453c'
  ctx.fillRect(118, 130, openBadge ? 228 : 244, 28)
  ctx.fillStyle = '#f5f2eb'
  ctx.font = '700 13px DM Sans, sans-serif'
  ctx.fillText(
    openBadge ? 'OPEN · WALK INSIDE LOBBY & UNIT 101' : 'RESIDENT ACCESS ONLY',
    130,
    144,
  )

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  signTextureCache.set(key, tex)
  return tex
}

export function getWayfindingSignTexture(
  lines: string[],
  directoryTitle = 'ESTATE DIRECTORY',
): THREE.CanvasTexture {
  const key = `way|${directoryTitle}|${lines.join('|')}`
  const existing = signTextureCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#1b262f'
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = '#c8aa80'
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, 496, 240)

  ctx.fillStyle = '#c8aa80'
  ctx.font = '700 20px Manrope, sans-serif'
  ctx.fillText(directoryTitle, 26, 44)

  ctx.fillStyle = '#eef1f0'
  ctx.font = '600 22px DM Sans, sans-serif'
  lines.forEach((line, idx) => {
    ctx.fillText(line, 26, 92 + idx * 38)
  })

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  signTextureCache.set(key, tex)
  return tex
}

export function disposeMaterialLibrary(): void {
  if (cachedLibrary) {
    Object.values(cachedLibrary).forEach((set) => {
      set.map.dispose()
      set.bumpMap.dispose()
      set.roughnessMap.dispose()
    })
    cachedLibrary = null
  }
  signTextureCache.forEach((tex) => tex.dispose())
  signTextureCache.clear()
}
