import React, { useEffect, useRef, useState, useMemo } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { HeartPulse, Activity, RotateCcw, Eye, Info, RefreshCw, Sparkles, ShieldAlert } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import RiskBadge from './RiskBadge'

function riskHex(level) {
  if (/high/i.test(level || '')) return 0xe65353
  if (/mod/i.test(level || '')) return 0xf0a83c
  if (/low/i.test(level || '')) return 0x22a77a
  return 0x35b9d8
}

function riskCss(level) {
  if (/high/i.test(level || '')) return '#E65353'
  if (/mod/i.test(level || '')) return '#F0A83C'
  if (/low/i.test(level || '')) return '#22A77A'
  return '#35B9D8'
}

export default function DigitalHealthTwin({
  profile = null,
  metrics = {},
  diabetesRisk = null,
  diabetesProbability = null,
  cvRisk = null,
  cvProbability = null,
}) {
  const { t, trRisk, trTerm, isHindi } = useLanguage()
  const mountRef = useRef(null)
  const controlsRef = useRef(null)
  const cameraRef = useRef(null)
  const autoRotateRef = useRef(true)
  const layerRef = useRef('full')

  const [selectedMarker, setSelectedMarker] = useState('heart')
  const [layer, setLayer] = useState('full')
  const [autoRotate, setAutoRotate] = useState(true)
  const [webglError, setWebglError] = useState(false)

  const L = (en, hi) => (isHindi ? hi : en)

  const glucoseVal = metrics.glucose ?? null
  const hba1cVal = metrics.hba1c ?? null
  const sbpVal = metrics.systolic_bp ?? profile?.systolic_bp ?? null
  const dbpVal = metrics.diastolic_bp ?? profile?.diastolic_bp ?? null
  const bmiVal = metrics.bmi ?? profile?.bmi ?? null
  const cholTier = metrics.cholesterol ?? null
  const cholText = [null, L('Normal', 'सामान्य'), L('Above Normal', 'सामान्य से अधिक'), L('Well Above Normal', 'बहुत अधिक')][cholTier] || (cholTier ?? '—')

  const bpElevated = (sbpVal != null && Number(sbpVal) >= 130) || (dbpVal != null && Number(dbpVal) >= 85)
  const glucoseElevated = (glucoseVal != null && Number(glucoseVal) >= 126) || (hba1cVal != null && Number(hba1cVal) >= 6.5)

  const markerCards = useMemo(() => ({
    heart: {
      id: 'heart',
      title: t('twin.markers.heart'),
      risk: cvRisk || 'Not Assessed',
      color: riskCss(cvRisk),
      icon: HeartPulse,
      stats: [
        { label: L('CVD Screening', 'हृदय जोखिम'), value: cvProbability != null ? `${cvProbability}% (${trRisk(cvRisk || 'Not Assessed')})` : trRisk(cvRisk || 'Not Assessed') },
        { label: L('Cholesterol Tier', 'कोलेस्ट्रॉल स्तर'), value: cholTier != null ? cholText : L('Not recorded', 'दर्ज नहीं') },
        { label: L('Physical Activity', 'शारीरिक सक्रियता'), value: profile?.physical_activity ? trTerm(profile.physical_activity) : L('Not recorded', 'दर्ज नहीं') },
      ],
      note: L(
        'Cardiovascular marker mirrors your trained CVD ML screening and lipid profile.',
        'हृदय मार्कर आपके प्रशिक्षित CVD मॉडल आकलन और लिपिड स्थिति को दर्शाता है।'
      ),
    },
    vascular: {
      id: 'vascular',
      title: t('twin.markers.vascular'),
      risk: bpElevated ? 'Moderate' : sbpVal != null ? 'Low' : 'Not Assessed',
      color: bpElevated ? '#F0A83C' : sbpVal != null ? '#22A77A' : '#35B9D8',
      icon: Activity,
      stats: [
        { label: L('Blood Pressure', 'रक्तचाप (BP)'), value: sbpVal != null ? `${sbpVal}/${dbpVal ?? '—'} mmHg` : L('Not recorded', 'दर्ज नहीं') },
        { label: L('Smoking Status', 'धूम्रपान स्थिति'), value: profile?.smoking ? trTerm(profile.smoking) : L('Not recorded', 'दर्ज नहीं') },
      ],
      note: L(
        'Systemic vascular pathways highlight arterial pressure indicators from your latest checkup.',
        'धमनी मार्ग आपके नवीनतम रक्तचाप और संवहनी संकेतकों को दर्शाते हैं।'
      ),
    },
    pancreas: {
      id: 'pancreas',
      title: t('twin.markers.pancreas'),
      risk: diabetesRisk || (glucoseElevated ? 'Moderate' : 'Not Assessed'),
      color: riskCss(diabetesRisk || (glucoseElevated ? 'Moderate' : null)),
      icon: Sparkles,
      stats: [
        { label: L('Diabetes Screening', 'मधुमेह जोखिम'), value: diabetesProbability != null ? `${diabetesProbability}% (${trRisk(diabetesRisk || 'Not Assessed')})` : trRisk(diabetesRisk || 'Not Assessed') },
        { label: L('Blood Glucose', 'रक्त शर्करा'), value: glucoseVal != null ? `${glucoseVal} mg/dL` : L('Not recorded', 'दर्ज नहीं') },
        { label: 'HbA1c', value: hba1cVal != null ? `${hba1cVal}%` : L('Not recorded', 'दर्ज नहीं') },
      ],
      note: L(
        'Endocrine/pancreatic node visualizes glycemic measurements and Type-2 Diabetes screening output.',
        'अग्न्याशय नोड आपके शुगर मान, HbA1c और टाइप-2 मधुमेह मॉडल अनुमान को दर्शाता है।'
      ),
    },
    metabolic: {
      id: 'metabolic',
      title: t('twin.markers.metabolic'),
      risk: bmiVal != null && Number(bmiVal) >= 30 ? 'High' : bmiVal != null && Number(bmiVal) >= 25 ? 'Moderate' : bmiVal != null ? 'Low' : 'Not Assessed',
      color: bmiVal != null && Number(bmiVal) >= 30 ? '#E65353' : bmiVal != null && Number(bmiVal) >= 25 ? '#F0A83C' : bmiVal != null ? '#22A77A' : '#35B9D8',
      icon: Eye,
      stats: [
        { label: 'BMI', value: bmiVal != null ? `${bmiVal} kg/m²` : L('Not recorded', 'दर्ज नहीं') },
        { label: L('Height / Weight', 'ऊँचाई / वज़न'), value: profile?.height_cm ? `${profile.height_cm} cm · ${profile.weight_kg ?? '—'} kg` : L('Not recorded', 'दर्ज नहीं') },
        { label: L('Family History', 'पारिवारिक इतिहास'), value: profile?.family_diabetes === 'Yes' || profile?.family_heart === 'Yes' ? L('Reported', 'दर्ज है') : L('None reported', 'नहीं') },
      ],
      note: L(
        'Metabolic body composition combines anthropometric BMI and hereditary risk context.',
        'चयापचय संकेतक आपके BMI और पारिवारिक स्वास्थ्य इतिहास को जोड़कर दिखाता है।'
      ),
    },
  }), [cvRisk, cvProbability, diabetesRisk, diabetesProbability, cholTier, cholText, sbpVal, dbpVal, glucoseVal, hba1cVal, bmiVal, bpElevated, glucoseElevated, profile, t, trRisk, trTerm, isHindi])

  useEffect(() => {
    autoRotateRef.current = autoRotate
  }, [autoRotate])

  useEffect(() => {
    layerRef.current = layer
  }, [layer])

  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer
    let scene
    let camera
    let controls
    let animId
    let disposed = false

    try {
      const width = container.clientWidth || 380
      const height = container.clientHeight || 420

      scene = new THREE.Scene()
      camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100)
      camera.position.set(0.35, 0.55, 4.35)
      cameraRef.current = camera

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(width, height)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      container.innerHTML = ''
      container.appendChild(renderer.domElement)

      controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.dampingFactor = 0.06
      controls.enablePan = false
      controls.minDistance = 2.6
      controls.maxDistance = 6.5
      controls.target.set(0, 0.15, 0)
      controlsRef.current = controls

      // Lighting
      scene.add(new THREE.AmbientLight(0xd8ebff, 1.4))
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.5)
      keyLight.position.set(3, 5, 4)
      scene.add(keyLight)
      const rimLight = new THREE.PointLight(0x35b9d8, 2.2, 12)
      rimLight.position.set(-2.5, 1.5, 2.2)
      scene.add(rimLight)
      const backLight = new THREE.PointLight(0x1557a6, 1.8, 12)
      backLight.position.set(2.5, -1, -2.5)
      scene.add(backLight)

      // Root anatomical rig
      const root = new THREE.Group()
      scene.add(root)

      // Translucent Hologram Body Material
      const bodyShellMat = new THREE.MeshPhysicalMaterial({
        color: 0x35b9d8,
        emissive: 0x1557a6,
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.1,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })

      const bodyWireMat = new THREE.MeshBasicMaterial({
        color: 0x7fd6eb,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
      })

      const addBodyPart = (geometry, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => {
        const mesh = new THREE.Mesh(geometry, bodyShellMat)
        mesh.position.set(...pos)
        mesh.rotation.set(...rot)
        mesh.scale.set(...scale)
        const wire = new THREE.Mesh(geometry, bodyWireMat)
        wire.position.set(...pos)
        wire.rotation.set(...rot)
        wire.scale.set(...scale)
        root.add(mesh)
        root.add(wire)
        return mesh
      }

      // Head & Neck
      addBodyPart(new THREE.SphereGeometry(0.24, 24, 20), [0, 1.48, 0], [0, 0, 0], [0.9, 1.08, 0.96])
      addBodyPart(new THREE.CylinderGeometry(0.095, 0.115, 0.2, 16), [0, 1.2, 0])

      // Thoracic Cage & Abdomen & Pelvis
      addBodyPart(new THREE.CylinderGeometry(0.42, 0.33, 0.58, 24), [0, 0.84, 0], [0, 0, 0], [1, 1, 0.62])
      addBodyPart(new THREE.CylinderGeometry(0.32, 0.3, 0.44, 24), [0, 0.35, 0], [0, 0, 0], [1, 1, 0.64])
      addBodyPart(new THREE.CylinderGeometry(0.31, 0.26, 0.26, 20), [0, 0.02, 0], [0, 0, 0], [1.05, 1, 0.66])

      // Shoulders & Arms
      addBodyPart(new THREE.SphereGeometry(0.11, 16, 14), [-0.47, 1.03, 0])
      addBodyPart(new THREE.SphereGeometry(0.11, 16, 14), [0.47, 1.03, 0])
      addBodyPart(new THREE.CylinderGeometry(0.085, 0.068, 0.56, 14), [-0.54, 0.72, 0.02], [0.05, 0, -0.14])
      addBodyPart(new THREE.CylinderGeometry(0.085, 0.068, 0.56, 14), [0.54, 0.72, 0.02], [0.05, 0, 0.14])
      addBodyPart(new THREE.CylinderGeometry(0.066, 0.05, 0.52, 14), [-0.63, 0.22, 0.08], [-0.12, 0, -0.08])
      addBodyPart(new THREE.CylinderGeometry(0.066, 0.05, 0.52, 14), [0.63, 0.22, 0.08], [-0.12, 0, 0.08])

      // Legs
      addBodyPart(new THREE.CylinderGeometry(0.14, 0.105, 0.78, 16), [-0.18, -0.48, 0], [0, 0, -0.03])
      addBodyPart(new THREE.CylinderGeometry(0.14, 0.105, 0.78, 16), [0.18, -0.48, 0], [0, 0, 0.03])
      addBodyPart(new THREE.CylinderGeometry(0.1, 0.072, 0.72, 14), [-0.2, -1.2, 0])
      addBodyPart(new THREE.CylinderGeometry(0.1, 0.072, 0.72, 14), [0.2, -1.2, 0])

      // Anatomical Spine Nodes
      const spineGroup = new THREE.Group()
      const spineMat = new THREE.MeshStandardMaterial({
        color: 0xd8ebff,
        emissive: 0x35b9d8,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.55,
      })
      for (let i = 0; i < 12; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.055, 12), spineMat)
        seg.position.set(0, 1.05 - i * 0.09, -0.13)
        spineGroup.add(seg)
      }
      root.add(spineGroup)

      // Vascular Arterial Network (Aorta + Carotids + Iliac branches)
      const vascularColor = bpElevated ? 0xf0a83c : riskHex(cvRisk)
      const vascularMat = new THREE.MeshStandardMaterial({
        color: vascularColor,
        emissive: vascularColor,
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.8,
        roughness: 0.2,
      })
      const createVessel = (points, radius = 0.022) => {
        const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
        const geo = new THREE.TubeGeometry(curve, 32, radius, 10, false)
        return new THREE.Mesh(geo, vascularMat)
      }
      const vascularGroup = new THREE.Group()
      vascularGroup.add(createVessel([[0.06, 0.82, 0.05], [0.02, 1.05, 0.02], [-0.01, 0.86, -0.04], [0, 0.08, -0.02]], 0.026))
      vascularGroup.add(createVessel([[0.01, 1.03, 0.02], [-0.06, 1.38, 0.01]], 0.016))
      vascularGroup.add(createVessel([[0.03, 1.03, 0.02], [0.06, 1.38, 0.01]], 0.016))
      vascularGroup.add(createVessel([[0, 0.08, -0.02], [-0.18, -0.58, 0.02]], 0.018))
      vascularGroup.add(createVessel([[0, 0.08, -0.02], [0.18, -0.58, 0.02]], 0.018))
      vascularGroup.add(createVessel([[0.02, 0.98, 0.02], [-0.45, 0.96, 0.01], [-0.59, 0.3, 0.06]], 0.014))
      vascularGroup.add(createVessel([[0.02, 0.98, 0.02], [0.45, 0.96, 0.01], [0.59, 0.3, 0.06]], 0.014))
      root.add(vascularGroup)

      // Pulsing 3D Heart inside Thorax (left-center anatomical position)
      const heartColor = riskHex(cvRisk)
      const heartGroup = new THREE.Group()
      heartGroup.position.set(0.11, 0.84, 0.06)
      const heartMat = new THREE.MeshStandardMaterial({
        color: heartColor,
        emissive: heartColor,
        emissiveIntensity: 0.9,
        roughness: 0.22,
        metalness: 0.15,
      })
      const mainVent = new THREE.Mesh(new THREE.SphereGeometry(0.125, 24, 20), heartMat)
      mainVent.scale.set(0.95, 1.25, 0.88)
      mainVent.rotation.z = 0.25
      const rightAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 16), heartMat)
      rightAtrium.position.set(-0.07, 0.06, 0.01)
      heartGroup.add(mainVent)
      heartGroup.add(rightAtrium)

      // Heart glow aura
      const heartGlowMat = new THREE.MeshBasicMaterial({
        color: heartColor,
        transparent: true,
        opacity: 0.22,
      })
      const heartAura = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), heartGlowMat)
      heartGroup.add(heartAura)
      root.add(heartGroup)

      // Pancreas / Endocrine Glycemic Node
      const diabColor = riskHex(diabetesRisk || (glucoseElevated ? 'Moderate' : null))
      const pancreasGroup = new THREE.Group()
      pancreasGroup.position.set(0.13, 0.43, 0.05)
      const pancreasMat = new THREE.MeshStandardMaterial({
        color: diabColor,
        emissive: diabColor,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
      const pancreasMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.15, 10, 16), pancreasMat)
      pancreasMesh.rotation.z = 1.15
      pancreasGroup.add(pancreasMesh)
      const pancreasAura = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 18, 14),
        new THREE.MeshBasicMaterial({ color: diabColor, transparent: true, opacity: 0.2 })
      )
      pancreasGroup.add(pancreasAura)
      root.add(pancreasGroup)

      // Metabolic Halo Rings & Floor Hologram Grid
      const scanRingMat = new THREE.MeshBasicMaterial({
        color: 0x35b9d8,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
      const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.58, 64), scanRingMat)
      scanRing.rotation.x = Math.PI / 2
      scanRing.position.y = 0.35
      root.add(scanRing)

      const floorRingOuter = new THREE.Mesh(
        new THREE.RingGeometry(0.88, 0.92, 64),
        new THREE.MeshBasicMaterial({ color: 0x35b9d8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      )
      floorRingOuter.rotation.x = Math.PI / 2
      floorRingOuter.position.y = -1.56
      root.add(floorRingOuter)

      // Clickable Interactive 3D Organ Markers
      const interactiveMarkers = []
      const addMarker = (id, pos, hexColor) => {
        const markerGroup = new THREE.Group()
        markerGroup.position.set(...pos)
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 16, 16),
          new THREE.MeshBasicMaterial({ color: hexColor })
        )
        core.userData = { markerId: id }
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.075, 0.1, 24),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
        )
        ring.userData = { markerId: id }
        markerGroup.add(core)
        markerGroup.add(ring)
        root.add(markerGroup)
        interactiveMarkers.push({ id, group: markerGroup, core, ring })
      }

      addMarker('heart', [0.22, 0.88, 0.24], heartColor)
      addMarker('vascular', [-0.14, 1.06, 0.2], vascularColor)
      addMarker('pancreas', [0.21, 0.43, 0.23], diabColor)
      addMarker('metabolic', [-0.25, 0.2, 0.24], riskHex(bmiVal >= 30 ? 'High' : bmiVal >= 25 ? 'Moderate' : bmiVal ? 'Low' : null))

      // Raycasting for marker clicks & hover cursor
      const raycaster = new THREE.Raycaster()
      const pointer = new THREE.Vector2()

      const getIntersectedMarker = (event) => {
        const rect = renderer.domElement.getBoundingClientRect()
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(pointer, camera)
        const targets = interactiveMarkers.flatMap((m) => [m.core, m.ring])
        const hits = raycaster.intersectObjects(targets, false)
        return hits.length > 0 ? hits[0].object.userData.markerId : null
      }

      const handleClick = (e) => {
        const hitId = getIntersectedMarker(e)
        if (hitId) setSelectedMarker(hitId)
      }

      const handleMove = (e) => {
        const hitId = getIntersectedMarker(e)
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab'
      }

      renderer.domElement.addEventListener('click', handleClick)
      renderer.domElement.addEventListener('pointermove', handleMove)

      const handleResize = () => {
        if (!container || disposed) return
        const w = container.clientWidth || 300
        const h = container.clientHeight || 360
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h)
      }
      renderer.domElement.style.display = 'block'
      renderer.domElement.style.maxWidth = '100%'
      window.addEventListener('resize', handleResize)
      let resizeObserver = null
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(handleResize)
        resizeObserver.observe(container)
      }

      const clock = new THREE.Clock()
      const heartbeatSpeed = /high/i.test(cvRisk || '') ? 6.5 : /mod/i.test(cvRisk || '') ? 5.2 : 4.2

      const animate = () => {
        if (disposed) return
        animId = requestAnimationFrame(animate)
        const tElapsed = clock.getElapsedTime()

        // Physiological heartbeat pulse
        const beat = 1 + 0.1 * Math.pow(Math.max(0, Math.sin(tElapsed * heartbeatSpeed)), 3)
        heartGroup.scale.setScalar(beat)
        heartGlowMat.opacity = 0.18 + 0.18 * Math.sin(tElapsed * heartbeatSpeed)

        // Pancreas subtle glycemic pulse
        pancreasAura.scale.setScalar(1 + 0.12 * Math.sin(tElapsed * 2.4))

        // Vertical holographic scan wave
        scanRing.position.y = -0.3 + Math.sin(tElapsed * 1.1) * 1.25
        scanRingMat.opacity = 0.25 + 0.2 * Math.cos(tElapsed * 1.1)

        // Layer visibility focus
        const activeLayer = layerRef.current
        heartGroup.visible = activeLayer === 'full' || activeLayer === 'cardio'
        vascularGroup.visible = activeLayer === 'full' || activeLayer === 'cardio'
        pancreasGroup.visible = activeLayer === 'full' || activeLayer === 'metabolic'
        bodyShellMat.opacity = activeLayer === 'full' ? 0.22 : 0.12

        // Billboard marker rings to camera + pulse
        interactiveMarkers.forEach((m, idx) => {
          m.ring.lookAt(camera.position)
          const pulse = 1 + 0.15 * Math.sin(tElapsed * 3 + idx)
          m.ring.scale.setScalar(pulse)
        })

        if (autoRotateRef.current) {
          root.rotation.y += 0.0045
        }

        controls.update()
        renderer.render(scene, camera)
      }

      animate()

      return () => {
        disposed = true
        cancelAnimationFrame(animId)
        window.removeEventListener('resize', handleResize)
        resizeObserver?.disconnect()
        renderer.domElement.removeEventListener('click', handleClick)
        renderer.domElement.removeEventListener('pointermove', handleMove)
        controls.dispose()
        renderer.dispose()
      }
    } catch {
      setWebglError(true)
    }
  }, [cvRisk, diabetesRisk, bpElevated, glucoseElevated, bmiVal])

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0.35, 0.55, 4.35)
      controlsRef.current.target.set(0, 0.15, 0)
      controlsRef.current.update()
    }
  }

  const activeInfo = markerCards[selectedMarker] || markerCards.heart
  const ActiveIcon = activeInfo.icon

  return (
    <div className="glass-panel p-5 sm:p-6 flex flex-col justify-between gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#EAF4FF] text-[#1557A6] border border-[#D8EBFF]">
            <Sparkles className="w-3.5 h-3.5 text-[#35B9D8]" />
            {t('twin.badge')}
          </span>
          <h2 className="text-lg font-bold text-[#103B70] mt-2">{t('twin.title')}</h2>
          <p className="text-xs text-[#71849A] mt-0.5">{t('twin.subtitle')}</p>
        </div>

        {/* Layer Toggle Pills */}
        <div className="flex items-center gap-1 bg-[#EAF4FF] border border-[#D8EBFF] rounded-full p-1 text-[11px] font-semibold">
          {[
            { id: 'full', label: t('twin.fullBody') },
            { id: 'cardio', label: t('twin.cardioLayer') },
            { id: 'metabolic', label: t('twin.metabolicLayer') },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayer(item.id)}
              className={`px-2.5 py-1 rounded-full transition-all ${
                layer === item.id
                  ? 'bg-[#1557A6] text-white shadow-sm'
                  : 'text-[#71849A] hover:text-[#103B70]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 3D Stage + Organ Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* 3D Canvas Stage */}
        <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-[#D8EBFF] bg-gradient-to-b from-[#0C2D56] via-[#103B70] to-[#1557A6] min-h-[360px] flex flex-col justify-between">
          {webglError ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-white text-center">
              <svg viewBox="0 0 180 280" className="w-40 h-56 drop-shadow-lg">
                <circle cx="90" cy="36" r="20" fill="rgba(53,185,216,0.28)" stroke="#35B9D8" strokeWidth="2" />
                <path d="M55 68 C55 58, 125 58, 125 68 L134 150 L115 150 L112 245 L95 245 L90 175 L85 245 L68 245 L65 150 L46 150 Z" fill="rgba(53,185,216,0.22)" stroke="#35B9D8" strokeWidth="2" />
                <circle cx="98" cy="96" r="13" fill={riskCss(cvRisk)} opacity="0.88" className="cursor-pointer" onClick={() => setSelectedMarker('heart')} />
                <ellipse cx="96" cy="132" rx="14" ry="8" fill={riskCss(diabetesRisk)} opacity="0.88" className="cursor-pointer" onClick={() => setSelectedMarker('pancreas')} />
              </svg>
              <p className="text-xs text-[#D8EBFF] mt-2">{L('Interactive Anatomical View (SVG Mode)', 'इंटरैक्टिव एनाटॉमिकल व्यू')}</p>
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-[360px] sm:h-[390px]" />
          )}

          {/* Top-left telemetry badge */}
          <div className="absolute top-3 left-3 pointer-events-none flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white">
            <span className="w-2 h-2 rounded-full bg-[#35B9D8] animate-ping" />
            <span>{L('3D Live Twin', '3D लाइव ट्विन')}</span>
          </div>

          {/* Bottom Canvas Controls */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
            <span className="px-2.5 py-1 rounded-full bg-[#071D3B]/65 backdrop-blur text-[10px] text-[#D8EBFF] border border-white/15">
              {t('twin.rotateHint')}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  autoRotate
                    ? 'bg-[#35B9D8] text-[#103B70] border-[#35B9D8]'
                    : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                {t('twin.autoRotate')}
              </button>
              <button
                type="button"
                onClick={resetCamera}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/15 text-white border border-white/25 hover:bg-white/25 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                {t('twin.resetView')}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Interactive Organ Marker Selector & Biomarker Card */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-[#71849A]">{t('twin.inspectPrompt')}</p>
            <div className="grid grid-cols-2 gap-2">
              {Object.values(markerCards).map((m) => {
                const Icon = m.icon
                const active = selectedMarker === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMarker(m.id)}
                    className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-[#1557A6] text-white border-[#1557A6] shadow-sm'
                        : 'bg-[#EAF4FF]/70 hover:bg-[#D8EBFF]/70 text-[#18324D] border-[#D8EBFF]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: m.color }}
                    />
                    <Icon className={`w-3.5 h-3.5 flex-shrink-0 ${active ? 'text-[#35B9D8]' : 'text-[#1557A6]'}`} />
                    <span className="text-[11px] font-semibold leading-tight line-clamp-2">{m.title}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Active Marker Details Panel */}
          <div className="rounded-2xl bg-[#EAF4FF]/75 border border-[#D8EBFF] p-4 space-y-3 flex-1 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shadow-sm">
                  <ActiveIcon className="w-4 h-4 text-[#1557A6]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#103B70] leading-snug">{activeInfo.title}</h3>
                </div>
              </div>
              <RiskBadge level={activeInfo.risk} />
            </div>

            <div className="space-y-2">
              {activeInfo.stats.map((st) => (
                <div key={st.label} className="flex items-center justify-between gap-2 bg-white/85 rounded-xl px-3 py-2 border border-white text-xs">
                  <span className="text-[#71849A]">{st.label}</span>
                  <span className="font-bold text-[#103B70] text-right">{st.value}</span>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-[#71849A] leading-relaxed flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#35B9D8] flex-shrink-0 mt-0.5" />
              <span>{activeInfo.note}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Explicit Medical Disclaimer */}
      <div className="rounded-2xl bg-[#EAF4FF]/70 border border-[#D8EBFF] px-3.5 py-2.5 text-[11px] text-[#71849A] flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-[#1557A6] flex-shrink-0" />
        <span>{t('twin.disclaimer')}</span>
      </div>
    </div>
  )
}
