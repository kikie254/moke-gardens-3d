import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const assets = [
  [
    'node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js',
    'public/draco/draco_decoder.js',
  ],
  [
    'node_modules/three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js',
    'public/draco/draco_wasm_wrapper.js',
  ],
  [
    'node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.wasm',
    'public/draco/draco_decoder.wasm',
  ],
  [
    'node_modules/three/examples/jsm/libs/basis/basis_transcoder.js',
    'public/basis/basis_transcoder.js',
  ],
  [
    'node_modules/three/examples/jsm/libs/basis/basis_transcoder.wasm',
    'public/basis/basis_transcoder.wasm',
  ],
]

for (const [source, destination] of assets) {
  const target = resolve(destination)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(resolve(source), target)
}
