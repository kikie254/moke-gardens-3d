import React, { Component, Suspense, useEffect, useMemo } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import * as THREE from 'three'

interface ModelBoundaryProps {
  fallback: React.ReactNode
  children: React.ReactNode
}

class ModelErrorBoundary extends Component<
  ModelBoundaryProps,
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function LoadedGltf({
  modelUrl,
  position,
  rotationY,
  onSelect,
  blockId,
}: {
  modelUrl: string
  position: [number, number, number]
  rotationY: number
  blockId: string
  onSelect?: (id: string) => void
}) {
  const gl = useThree((state) => state.gl)

  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    const draco = new DRACOLoader()
    draco.setDecoderPath('/draco/')
    loader.setDRACOLoader(draco)

    const ktx2 = new KTX2Loader()
    ktx2.setTranscoderPath('/basis/')
    ktx2.detectSupport(gl)
    loader.setKTX2Loader(ktx2)
  })

  const clonedScene = useMemo(() => {
    const root = gltf.scene.clone(true)
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    return root
  }, [gltf.scene])

  useEffect(() => {
    return () => {
      clonedScene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh
          mesh.geometry?.dispose()
        }
      })
    }
  }, [clonedScene])

  return (
    <primitive
      object={clonedScene}
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        if (!onSelect) return
        e.stopPropagation()
        onSelect(blockId)
      }}
    />
  )
}

export default function BlockGltfModel({
  modelUrl,
  position,
  rotationY,
  blockId,
  onSelect,
  fallback,
}: {
  modelUrl: string
  position: [number, number, number]
  rotationY: number
  blockId: string
  onSelect?: (id: string) => void
  fallback: React.ReactNode
}) {
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGltf
          modelUrl={modelUrl}
          position={position}
          rotationY={rotationY}
          blockId={blockId}
          onSelect={onSelect}
        />
      </Suspense>
    </ModelErrorBoundary>
  )
}
