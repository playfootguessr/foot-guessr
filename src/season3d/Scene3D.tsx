import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SCENES } from './scenes'
import { loadFigure } from './actors'

/**
 * Short animated 3D scenes for the season story, drawn in code (no downloaded models, so no licences).
 * Characters, stadium, crowd, goal and lights live in kit.ts; the ten scenes in scenes.ts.
 * `at` freezes the animation at that second (used for screenshots only).
 */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

export default function Scene3D({ id, at }: { id: string; at?: number }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    const build = SCENES[id]
    if (!el || !build) return
    let stop = (): void => {}
    let gone = false
    // the figure (a small bundled file, parsed from memory) must be ready before a scene is built
    loadFigure().then(() => {
      if (!gone) stop = start(el, build)
    })
    return () => {
      gone = true
      stop()
    }
  }, [id, at])
  const start = (el: HTMLDivElement, build: (typeof SCENES)[string]) => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    el.appendChild(renderer.domElement)
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block'
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.95
    const built = build({ scene, cam: camera, renderer })
    // Bloom makes lamps, rays, gold and sparks glow like the reference art. It is switched off by itself if the device is slow.
    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.5, 0.95)
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    let bloomOn = true
    let slow = 0
    const size = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 170
      renderer.setSize(w, h, false)
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
      composer.setSize(w, h)
      camera.aspect = w / h
      camera.fov = w / h < 0.8 ? 66 : w / h < 1.6 ? 50 : 42 // wider on a narrow card, much wider on a tall portrait frame
      camera.updateProjectionMatrix()
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(el)
    // nothing is drawn while the card is scrolled out of view
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(el)
    let raf = 0
    const t0 = performance.now()
    let last = 0
    const frame = (now = 0) => {
      if (!calm && at === undefined) raf = requestAnimationFrame(frame)
      if (!calm && at === undefined && (document.hidden || !visible || now - last < 33)) return // about 30 frames a second, nothing while the tab is hidden
      last = now
      built.update(at ?? (calm ? 2.4 : (performance.now() - t0) / 1000))
      const c0 = performance.now()
      if (bloomOn) composer.render()
      else renderer.render(scene, camera)
      if (at === undefined && bloomOn && !calm) {
        slow = performance.now() - c0 > 24 ? slow + 1 : Math.max(0, slow - 1)
        if (slow > 45) bloomOn = false // about 1.5 s of slow frames in a row: drop the glow, keep the scene
      }
    }
    frame()
    // screenshots and video frames only: show the scene at an exact second
    if (import.meta.env.DEV && at !== undefined) (window as unknown as { __seek: (t: number) => void }).__seek = (t) => { built.update(t); composer.render() }
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      scene.environment?.dispose()
      ;(scene.background as THREE.Texture | null)?.dispose?.()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose?.()
        ;(Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => {
          ;(x as THREE.MeshBasicMaterial).map?.dispose()
          x.dispose()
        })
      })
      composer.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
  return (
    <div className="relative h-full w-full">
      <div ref={host} className="h-full w-full" />
      {/* cinematic vignette, drawn by the browser (no GPU cost in the scene) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(2,5,18,.55) 100%)' }} />
    </div>
  )
}
