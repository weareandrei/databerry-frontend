'use client'
import { ShaderGradientCanvas, ShaderGradient } from '@shadergradient/react'
import { BRAND_SHADER_COLORS } from '@/constants/brand'

/**
 * The animated three.js shader behind `CanvasBackground`. Kept in its own
 * module so `CanvasBackground` can load it with `next/dynamic` — three.js
 * and @shadergradient stay out of the initial bundle of every page that
 * shows the backdrop, and the static CSS gradient covers the gap.
 */
const [color1, color2, color3] = BRAND_SHADER_COLORS

const GradientProps = {
  animate: 'on',
  brightness: 1.3,
  cAzimuthAngle: 180,
  cDistance: 2.4,
  cPolarAngle: 95,
  cameraZoom: 1,
  color1,
  color2,
  color3,
  destination: 'onCanvas',
  embedMode: 'off',
  envPreset: 'city',
  format: 'gif',
  fov: 45,
  frameRate: 10,
  gizmoHelper: 'hide',
  grain: 'off',
  lightType: '3d',
  pixelDensity: 1,
  positionX: 0,
  positionY: -2.1,
  positionZ: 0,
  range: 'disabled',
  rangeEnd: 40,
  rangeStart: 0,
  reflection: 0,
  rotationX: 0,
  rotationY: 0,
  rotationZ: 225,
  shader: 'defaults',
  type: 'waterPlane',
  uAmplitude: 0,
  uDensity: 1.8,
  uFrequency: 5.5,
  uSpeed: 0.2,
  uStrength: 3,
  uTime: 0.2,
  wireframe: false,
} as any

export default function ShaderGradientLayer() {
  return (
    <ShaderGradientCanvas style={{ width: '100%', height: '100%' }} pixelDensity={1.5} fov={45}>
      <ShaderGradient {...GradientProps} />
    </ShaderGradientCanvas>
  )
}
