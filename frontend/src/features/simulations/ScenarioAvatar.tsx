import { Canvas } from '@react-three/fiber'
import { Environment, OrbitControls } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { BodyShape } from '../studio/bodyShape'

type Point3 = [number, number, number]

type ScenarioAvatarProps = {
  heightScale?: number
  modelScale?: number
  bodyShape?: BodyShape
}

const neutralShape: BodyShape = { weight: 0, waist: 0, hip: 0 }
const skinColor = '#d5a080'
const hairColor = '#352a2a'

function AvatarLimb({ start, end, radius, color = skinColor }: {
  start: Point3
  end: Point3
  radius: number
  color?: string
}) {
  const from = new THREE.Vector3(...start)
  const to = new THREE.Vector3(...end)
  const direction = to.clone().sub(from)
  const rotation = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.clone().normalize(),
  )

  return (
    <mesh position={from.add(to).multiplyScalar(0.5)} quaternion={rotation} castShadow>
      <capsuleGeometry args={[radius, Math.max(0.001, direction.length() - radius * 2), 8, 24]} />
      <meshStandardMaterial color={color} roughness={0.76} />
    </mesh>
  )
}

function AvatarEllipsoid({ position, scale, color = skinColor }: {
  position: Point3
  scale: Point3
  color?: string
}) {
  return (
    <mesh position={position} scale={scale} castShadow>
      <sphereGeometry args={[1, 32, 24]} />
      <meshStandardMaterial color={color} roughness={0.76} />
    </mesh>
  )
}

function StylizedBody({ bodyShape, modelScale, heightScale }: {
  bodyShape: BodyShape
  modelScale: number
  heightScale: number
}) {
  const profile = useMemo(() => {
    const sections: [number, number][] = [
      [0, 0], [0.13, 0], [0.20, 0.07], [0.235, 0.16], [0.205, 0.27],
      [0.175, 0.38], [0.19, 0.48], [0.225, 0.58], [0.25, 0.66],
      [0.225, 0.73], [0.15, 0.79], [0.09, 0.81], [0, 0.81],
    ]

    return sections.map(([radius, y]) => {
      const abdomen = Math.exp(-0.5 * ((y - 0.43) / 0.16) ** 2)
      const hips = Math.exp(-0.5 * ((y - 0.16) / 0.12) ** 2)
      const chest = Math.exp(-0.5 * ((y - 0.64) / 0.14) ** 2)
      const radialScale = 1 + bodyShape.weight * (abdomen * 0.17 + hips * 0.12 + chest * 0.1)
        + bodyShape.waist * abdomen * 0.25 + bodyShape.hip * hips * 0.2
      return new THREE.Vector2(radius * Math.max(0.7, radialScale), y)
    })
  }, [bodyShape.hip, bodyShape.waist, bodyShape.weight])

  return (
    <group scale={[modelScale, heightScale, modelScale]}>
      <mesh position={[0, 0.82, 0]} scale={[1, 1, 0.78]} castShadow>
        <latheGeometry args={[profile, 48]} />
        <meshStandardMaterial color={skinColor} roughness={0.76} />
      </mesh>

      <AvatarLimb start={[0, 1.55, 0]} end={[0, 1.66, 0]} radius={0.055} />
      <AvatarEllipsoid position={[0, 1.75, 0]} scale={[0.108, 0.13, 0.103]} />
      <AvatarEllipsoid position={[0, 1.83, -0.003]} scale={[0.109, 0.055, 0.105]} color={hairColor} />
      <AvatarEllipsoid position={[-0.108, 1.74, 0]} scale={[0.022, 0.04, 0.025]} />
      <AvatarEllipsoid position={[0.108, 1.74, 0]} scale={[0.022, 0.04, 0.025]} />
      <AvatarEllipsoid position={[-0.037, 1.765, 0.091]} scale={[0.012, 0.012, 0.008]} color="#342d2a" />
      <AvatarEllipsoid position={[0.037, 1.765, 0.091]} scale={[0.012, 0.012, 0.008]} color="#342d2a" />
      <mesh position={[0, 1.728, 0.104]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.019, 0.045, 16]} />
        <meshStandardMaterial color={skinColor} roughness={0.76} />
      </mesh>
      <AvatarEllipsoid position={[0, 1.69, 0.099]} scale={[0.026, 0.004, 0.004]} color="#995f52" />

      {[-1, 1].map((side) => (
        <group key={side}>
          <AvatarLimb start={[side * 0.23, 1.49, 0]} end={[side * 0.29, 1.16, 0]} radius={0.067} />
          <AvatarLimb start={[side * 0.29, 1.18, 0]} end={[side * 0.34, 0.86, 0]} radius={0.052} />
          <AvatarEllipsoid position={[side * 0.35, 0.81, 0.005]} scale={[0.047, 0.082, 0.035]} />

          <AvatarLimb start={[side * 0.12, 0.87, 0]} end={[side * 0.13, 0.49, 0]} radius={0.09} />
          <AvatarLimb start={[side * 0.13, 0.51, 0]} end={[side * 0.14, 0.12, 0]} radius={0.062} />
          <AvatarEllipsoid position={[side * 0.14, 0.075, 0.065]} scale={[0.069, 0.048, 0.125]} />
        </group>
      ))}
    </group>
  )
}

export default function ScenarioAvatar({ modelScale = 1, heightScale = 1, bodyShape }: ScenarioAvatarProps) {
  return (
    <Canvas
      className="scenario-model-canvas"
      dpr={[1, 1.5]}
      camera={{ position: [0.35, 1.55, 4.15], fov: 36 }}
      aria-label="Avatar 3D del escenario"
    >
      <color attach="background" args={['#071827']} />
      <fog attach="fog" args={['#071827', 5.5, 9]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[3, 4, 5]} intensity={2.3} color="#fff1df" />
      <directionalLight position={[-3, 2, -3]} intensity={1.25} color="#61d6e8" />
      <Environment preset="studio" />
      <gridHelper args={[3, 24, '#2b6477', '#17364a']} position={[0, 0.005, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.45, 0.46, 80]} />
        <meshBasicMaterial color="#43c4d5" transparent opacity={0.55} />
      </mesh>
      <StylizedBody bodyShape={bodyShape ?? neutralShape} modelScale={modelScale} heightScale={heightScale} />
      <OrbitControls
        makeDefault
        target={[0, 0.95, 0]}
        enablePan={false}
        enableDamping
        minPolarAngle={Math.PI / 2 - 0.35}
        maxPolarAngle={Math.PI / 2 + 0.35}
        autoRotate
        autoRotateSpeed={0.35}
      />
    </Canvas>
  )
}
