import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import type { Simplify } from './thin.ts'

// The simplifier of meshoptimizer collapses edges in the order of the damage that does, and
// stops where the surface or its looks would stray too far. It keeps the vertices as they are.
export const ready: Promise<void> = MeshoptSimplifier.ready
export const simplify: Simplify = (idx, pos, looks, weights, stray, rim) =>
  MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, looks, weights.length, weights, null, 0, stray, ['ErrorAbsolute', ...(rim ? (['LockBorder'] as const) : [])])[0]
