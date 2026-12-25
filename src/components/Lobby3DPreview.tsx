import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createContactShadowTexture } from '../game/textures';
import { CharacterSkinId, EmoteStyleId, GraphicsSettings, WeaponId, WeaponSkinId } from '../game/types';
import { createSoldierModel, SoldierRig } from '../game/world';

interface Lobby3DPreviewProps {
  characterSkin: CharacterSkinId;
  weaponId: WeaponId;
  weaponSkin: WeaponSkinId;
  graphics: GraphicsSettings;
  previewEmote?: EmoteStyleId | null;
}

export function Lobby3DPreview({
  characterSkin,
  weaponId,
  weaponSkin,
  graphics,
  previewEmote = null,
}: Lobby3DPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<SoldierRig | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const isSoftRef = useRef(false);
  const skinRef = useRef<CharacterSkinId>(characterSkin);
  skinRef.current = characterSkin;
  const emoteRef = useRef<EmoteStyleId | null>(previewEmote);
  emoteRef.current = previewEmote;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();
    isSoftRef.current = isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, Math.min(graphics.renderScale, 1.5)));
    renderer.shadowMap.enabled = !isSoftwareGl && graphics.shadows !== 'off';
    renderer.shadowMap.type = THREE.PCFShadowMap;
    rendererRef.current = renderer;

    const w = mount.clientWidth || 480;
    const h = mount.clientHeight || 480;
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(0.22, 1.16, 3.22);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xf3f7ff, 0x2c3244, 1.08);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7e8, 2.55);
    key.position.set(2.4, 4.4, 4.6);
    key.castShadow = !isSoftwareGl && graphics.shadows !== 'off';
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    // Soft cool fill so face & armor bevels never crush dark
    const fill = new THREE.DirectionalLight(0xd4e4ff, 1.15);
    fill.position.set(-3.4, 2.3, 2.8);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xc084fc, 1.65);
    rim.position.set(-2.4, 2.9, -3.2);
    scene.add(rim);

    const warmRim = new THREE.DirectionalLight(0xfbbf24, 0.95);
    warmRim.position.set(2.8, 2.1, -2.8);
    scene.add(warmRim);

    // Sleek neon-lit studio podium pedestal
    const podiumGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(1.08, 1.24, 0.16, 40);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x161822, roughness: 0.28, metalness: 0.85 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.08;
    baseMesh.receiveShadow = true;
    podiumGroup.add(baseMesh);

    const ringGeo = new THREE.RingGeometry(0.96, 1.03, 56);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.004;
    podiumGroup.add(ringMesh);
    scene.add(podiumGroup);

    const shadowTex = createContactShadowTexture();
    const rig = createSoldierModel({
      isPlayer: true,
      skinId: characterSkin,
      shadowTexture: shadowTex,
    });
    rig.setCharacterSkin(characterSkin);
    rig.setWeapon(weaponId, weaponSkin);
    rig.root.rotation.y = 0.14;
    scene.add(rig.root);
    rigRef.current = rig;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.96, 0);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 1.65;
    controls.maxDistance = 4.9;
    controls.minPolarAngle = Math.PI / 5;
    controls.maxPolarAngle = Math.PI / 2;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;
    controls.update();

    let frameId = 0;
    let disposed = false;
    const startMs = performance.now();

    const onResize = () => {
      if (disposed || !mount) return;
      const nw = mount.clientWidth || 480;
      const nh = mount.clientHeight || 480;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const timeSec = (performance.now() - startMs) * 0.001;
      rig.animateLocomotion({
        stridePhase: 0,
        moveSpeedRatio: 0,
        strafeRatio: 0,
        aimPitch: 0.02,
        isCrouching: false,
        isGrounded: true,
        isAds: false,
        recoil: 0,
        timeSec,
        lobbyPose: skinRef.current === 'street_panda' || skinRef.current === 'alok_admin',
        emote: emoteRef.current,
        emoteTime: timeSec,
      });
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 16);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      rig.dispose();
      rigRef.current = null;
      baseGeo.dispose();
      baseMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      shadowTex.dispose();
      renderer.dispose();
      rendererRef.current = null;
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.setCharacterSkin(characterSkin);
    rig.setWeapon(weaponId, weaponSkin);
  }, [characterSkin, weaponId, weaponSkin]);

  useEffect(() => {
    if (rendererRef.current && !isSoftRef.current) {
      rendererRef.current.setPixelRatio(Math.min(window.devicePixelRatio || 1, graphics.renderScale));
    }
  }, [graphics.renderScale]);

  return (
    <div className="relative h-full w-full min-h-[340px]">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] text-zinc-400">
        Kéo để xoay 360° nhân vật & skin súng
      </div>
    </div>
  );
}
