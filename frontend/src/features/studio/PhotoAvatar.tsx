import { Suspense, useEffect, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { CanvasTexture, DoubleSide, SRGBColorSpace } from 'three'
import type { CaptureData } from './session'
import type { BodyShape } from './bodyShape'
import { photoGeometry, type BodyShapeAnchors } from './mesh'

function Figure({
  data,
  height,
  width,
  bodyShape,
}: {
  data: CaptureData
  height: number
  width: number
  bodyShape?: BodyShape
}) {
  const texture = useMemo(() => {
    const surface = new CanvasTexture(data.image)
    surface.colorSpace = SRGBColorSpace
    return surface
  }, [data])
  const backTexture = useMemo(() => {
    const image = data.views?.back?.image
    if (!image) return undefined
    const surface = new CanvasTexture(image)
    surface.colorSpace = SRGBColorSpace
    return surface
  }, [data])
  const leftProfileTexture = useMemo(() => {
    const image = data.views?.leftProfile?.image
    if (!image) return undefined
    const surface = new CanvasTexture(image)
    surface.colorSpace = SRGBColorSpace
    surface.channel = 1
    return surface
  }, [data])
  const rightProfileTexture = useMemo(() => {
    const image = data.views?.rightProfile?.image
    if (!image) return undefined
    const surface = new CanvasTexture(image)
    surface.colorSpace = SRGBColorSpace
    surface.channel = 2
    return surface
  }, [data])
  useEffect(() => () => {
    texture.dispose()
    backTexture?.dispose()
    leftProfileTexture?.dispose()
    rightProfileTexture?.dispose()
  }, [texture, backTexture, leftProfileTexture, rightProfileTexture])
  const anchors = useMemo<BodyShapeAnchors>(() => ({
    headY: data.landmarks[0]?.y ?? 0.1,
    shoulderY: ((data.landmarks[11]?.y ?? 0.28) + (data.landmarks[12]?.y ?? 0.28)) / 2,
    waistY: data.widths.find((region) => region.label === 'Cintura')?.y ?? 0.52,
    hipY: data.widths.find((region) => region.label === 'Cadera')?.y
      ?? ((data.landmarks[23]?.y ?? 0.55) + (data.landmarks[24]?.y ?? 0.55)) / 2,
    kneeY: ((data.landmarks[25]?.y ?? 0.72) + (data.landmarks[26]?.y ?? 0.72)) / 2,
  }), [data])
  const geometry = useMemo(
    () => photoGeometry(data.mask, data.width, data.height, data.image.width / data.image.height, bodyShape, anchors, data.views),
    [data, bodyShape, anchors],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} scale={[width, height, width]}>
      <meshBasicMaterial attach="material-0" map={texture} side={DoubleSide} />
      <meshBasicMaterial
        attach="material-1"
        map={backTexture}
        color={backTexture ? '#ffffff' : '#378695'}
        side={DoubleSide}
      />
      <meshBasicMaterial
        attach="material-2"
        map={leftProfileTexture}
        color={leftProfileTexture ? '#ffffff' : '#378695'}
        side={DoubleSide}
      />
      <meshBasicMaterial
        attach="material-3"
        map={rightProfileTexture}
        color={rightProfileTexture ? '#ffffff' : '#378695'}
        side={DoubleSide}
      />
      <meshStandardMaterial
        attach="material-4"
        color="#378695"
        side={DoubleSide}
      />
    </mesh>
  )
}
export function PhotoAvatar({
  data,
  height,
  width,
  bodyShape,
}: {
  data: CaptureData
  height: number
  width: number
  bodyShape?: BodyShape
}) {
  return (
    <Canvas
      camera={{ position: [0, 1.05, 4], fov: 40 }}
      fallback={<p>Activa WebGL para visualizar la malla.</p>}
    >
      <ambientLight intensity={1.3} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <gridHelper args={[5, 20, '#288492', '#1c414c']} />
      <Suspense fallback={null}>
        <Figure data={data} height={height} width={width} bodyShape={bodyShape} />
      </Suspense>
      <OrbitControls
        target={[0, 0.95, 0]}
        enablePan={false}
        autoRotate={Boolean(data.views)}
        autoRotateSpeed={0.4}
        minDistance={1}
        maxDistance={8}
      />
    </Canvas>
  )
}
