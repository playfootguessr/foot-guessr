/** True when this browser can create a WebGL context (3D scenes are skipped otherwise). */
export function hasWebGL(): boolean {
  try {
    if (typeof document === 'undefined') return false
    const c = document.createElement('canvas')
    const gl = window.WebGLRenderingContext ? (c.getContext('webgl2') ?? c.getContext('webgl')) : null
    // Release the probe context at once: phones allow only a handful of live WebGL contexts.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
