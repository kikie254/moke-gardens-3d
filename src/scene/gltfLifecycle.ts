import * as THREE from 'three'

/** Clone scene-owned mesh resources without duplicating texture maps. */
export function cloneGltfScene(source: THREE.Object3D): THREE.Object3D {
  const root = source.clone(true)
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) {
      const mesh = object as THREE.Mesh
      mesh.geometry = mesh.geometry.clone()
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => material.clone())
        : mesh.material.clone()
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  })
  return root
}

/** Dispose only resources cloned for this mount; GLTF cache textures stay shared. */
export function disposeGltfSceneClone(root: THREE.Object3D): void {
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) {
      const mesh = object as THREE.Mesh
      mesh.geometry.dispose()
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        material.dispose()
      }
    }
  })
}
