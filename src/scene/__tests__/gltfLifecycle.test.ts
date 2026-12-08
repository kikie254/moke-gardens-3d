import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { cloneGltfScene, disposeGltfSceneClone } from '../gltfLifecycle'

describe('GLTF scene mount lifecycle', () => {
  it('clones geometries and materials while preserving shared texture maps', () => {
    const texture = new THREE.Texture()
    const sourceGeometry = new THREE.BoxGeometry(1, 1, 1)
    const sourceMaterial = new THREE.MeshStandardMaterial({ map: texture })
    const source = new THREE.Group()
    source.add(new THREE.Mesh(sourceGeometry, sourceMaterial))

    const clone = cloneGltfScene(source)
    const clonedMesh = clone.children[0] as THREE.Mesh

    expect(clonedMesh.geometry).not.toBe(sourceGeometry)
    expect(clonedMesh.material).not.toBe(sourceMaterial)
    expect((clonedMesh.material as THREE.MeshStandardMaterial).map).toBe(texture)
    expect(clonedMesh.castShadow).toBe(true)
    expect(clonedMesh.receiveShadow).toBe(true)
  })

  it('disposes cloned geometry and materials without disposing cached source resources or textures', () => {
    const texture = new THREE.Texture()
    const sourceGeometry = new THREE.BoxGeometry(1, 1, 1)
    const sourceMaterial = new THREE.MeshStandardMaterial({ map: texture })
    const source = new THREE.Group()
    source.add(new THREE.Mesh(sourceGeometry, sourceMaterial))
    const clone = cloneGltfScene(source)
    const clonedMesh = clone.children[0] as THREE.Mesh
    const clonedGeometryDispose = vi.fn()
    const clonedMaterialDispose = vi.fn()
    const sourceGeometryDispose = vi.fn()
    const sourceMaterialDispose = vi.fn()
    const textureDispose = vi.fn()

    clonedMesh.geometry.addEventListener('dispose', clonedGeometryDispose)
    ;(clonedMesh.material as THREE.Material).addEventListener('dispose', clonedMaterialDispose)
    sourceGeometry.addEventListener('dispose', sourceGeometryDispose)
    sourceMaterial.addEventListener('dispose', sourceMaterialDispose)
    texture.addEventListener('dispose', textureDispose)

    disposeGltfSceneClone(clone)

    expect(clonedGeometryDispose).toHaveBeenCalledOnce()
    expect(clonedMaterialDispose).toHaveBeenCalledOnce()
    expect(sourceGeometryDispose).not.toHaveBeenCalled()
    expect(sourceMaterialDispose).not.toHaveBeenCalled()
    expect(textureDispose).not.toHaveBeenCalled()
  })
})
