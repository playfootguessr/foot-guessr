/** True when this browser can create a WebGL context (3D scenes are skipped otherwise). */
export function hasWebGL(): boolean {
  try {
    if (typeof document === 'undefined') return false
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}
