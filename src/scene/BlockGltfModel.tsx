import React, { Component, Suspense, useEffect, useMemo } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import * as THREE from 'three'
import { cloneGltfScene, disposeGltfSceneClone } from './gltfLifecycle'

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

const decoderBase = `${import.meta.env.BASE_URL}draco/`
const transcoderBase = `${import.meta.env.BASE_URL}basis/`
const sharedDracoLoader = new DRACOLoader()
sharedDracoLoader.setDecoderPath(decoderBase)
const ktx2Loaders = new WeakMap<THREE.WebGLRenderer, KTX2Loader>()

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

  const gl = useThree((state) => state.gl)

  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    let ktx2 = ktx2Loaders.get(gl)
    if (!ktx2) {
      ktx2 = new KTX2Loader()
      ktx2.setTranscoderPath(transcoderBase)
      ktx2.detectSupport(gl)
      ktx2Loaders.set(gl, ktx2)
    }
    loader.setDRACOLoader(sharedDracoLoader)
    loader.setKTX2Loader(ktx2)
  })

  // useLoader caches the source GLTF; this mount owns only its cloned resources.
  const clonedScene = useMemo(() => cloneGltfScene(gltf.scene), [gltf.scene])

  useEffect(() => {
    return () => disposeGltfSceneClone(clonedScene)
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
