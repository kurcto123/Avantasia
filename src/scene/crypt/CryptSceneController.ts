import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { resolveModelUrl } from '../../assets/assetManifest';
import type { AvantasiaSettings, Quality3Level } from '../../types/menu';
import {
  buildCharactersGroup,
  buildCryptArchitecture,
  buildFallenKing,
  buildNecroticMagicAltar,
  buildRaiderCamp,
  buildRoyalSarcophagus,
  createCryptMaterials,
  groundHeightAt,
  type CampVisualHandles,
  type CryptArchitectureHandles,
  type CryptMagicAltarHandles,
  type CryptMaterialSet,
  type FallenKingHandles,
  type HumanoidCharacterHandles,
} from './cryptModels';
import {
  createCryptTextureBundle,
  type CryptTextureBundle,
} from './cryptTextures';

export type CryptCameraPresetId =
  | 'general'
  | 'campamento'
  | 'saqueadores'
  | 'altar'
  | 'rey_caido';

export type GlbExportScope = 'all' | 'king_sarcophagus' | 'characters_camp';

export interface BlenderOverrideStatus {
  customModelsLoaded: string[];
}

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CryptCameraPresetId, CameraPreset> = {
  general: {
    position: new THREE.Vector3(11.4, 9.8, 16.4),
    target: new THREE.Vector3(0, 1.3, -6.8),
  },
  campamento: {
    position: new THREE.Vector3(-0.6, 5.2, 11.4),
    target: new THREE.Vector3(-3.3, 0.85, 5.4),
  },
  saqueadores: {
    position: new THREE.Vector3(1.2, 3.3, 7.6),
    target: new THREE.Vector3(-4.4, 1.0, 3.8),
  },
  altar: {
    position: new THREE.Vector3(4.8, 4.4, -9.8),
    target: new THREE.Vector3(0, 2.0, -19.0),
  },
  rey_caido: {
    position: new THREE.Vector3(-2.6, 3.7, -13.6),
    target: new THREE.Vector3(0, 2.55, -18.9),
  },
};

const MAX_PARTICLES = 360;

export class CryptSceneController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly environmentTarget: THREE.WebGLRenderTarget;
  private readonly isSoftwareGl: boolean;

  private videoSettings: AvantasiaSettings['video'];
  private textures: CryptTextureBundle;
  private materials: CryptMaterialSet;

  // Scene root exported as full map
  private readonly mapRoot: THREE.Group;
  private readonly archHandles: CryptArchitectureHandles;
  private readonly sarcophagusGroup: THREE.Group;
  private readonly fallenKingHandles: FallenKingHandles;
  private readonly campHandles: CampVisualHandles;
  private readonly charactersGroup: THREE.Group;
  private readonly characters: HumanoidCharacterHandles[];
  private readonly magicAltarHandles: CryptMagicAltarHandles;

  // Lights
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly moonKeyLight: THREE.DirectionalLight;
  private readonly campfireLight: THREE.PointLight;
  private readonly necroticAltarLight: THREE.PointLight;
  private readonly wallTorchLights: THREE.PointLight[] = [];

  // Particle system
  private readonly particlePoints: THREE.Points;
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particleMat: THREE.PointsMaterial;
  private readonly particlePositions = new Float32Array(MAX_PARTICLES * 3);
  private readonly particleVelocities = new Float32Array(MAX_PARTICLES * 3);
  private readonly particleColors = new Float32Array(MAX_PARTICLES * 3);
  private readonly particleKinds = new Uint8Array(MAX_PARTICLES); // 0=ember, 1=dust, 2=necrotic spore
  private readonly particleLife = new Float32Array(MAX_PARTICLES);

  // External Blender GLB animation mixers
  private readonly mixers: THREE.AnimationMixer[] = [];
  private readonly customModelsLoaded: string[] = [];
  private readonly onStatusChange?: (status: BlenderOverrideStatus) => void;

  // Camera transition & keyboard pan state
  private transitionGoalPos: THREE.Vector3 | null = null;
  private transitionGoalTarget: THREE.Vector3 | null = null;
  private readonly keysPressed = new Set<string>();

  // Pre-allocated scratch vectors for zero GC in RAF loop
  private readonly scratchForward = new THREE.Vector3();
  private readonly scratchRight = new THREE.Vector3();
  private readonly scratchPan = new THREE.Vector3();

  // Loop & timing state
  private rafId = 0;
  private timeoutId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedTime = 0;
  private animQuantizeAccum = 0;

  private readonly onResizeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;

  constructor(
    container: HTMLElement,
    initialVideo: AvantasiaSettings['video'],
    onStatusChange?: (status: BlenderOverrideStatus) => void
  ) {
    this.container = container;
    this.videoSettings = structuredClone(initialVideo);
    this.onStatusChange = onStatusChange;

    // 1. Software WebGL probe (affects render budget only, never scene content)
    this.isSoftwareGl = CryptSceneController.detectSoftwareWebGL();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    );
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.computeExposure(
      initialVideo.brightness
    );
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && initialVideo.unitShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Fog & IBL Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050807);
    this.scene.fog = new THREE.FogExp2(0x060a08, 0.023);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.environmentTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.environmentTarget.texture;
    this.scene.environmentIntensity = 0.65;

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.25, 115);
    this.camera.position.copy(CAMERA_PRESETS.general.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.general.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.maxPolarAngle = Math.PI * 0.465;
    this.controls.minPolarAngle = 0.2;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 36;
    this.controls.addEventListener('start', () => {
      // Cancel preset lerp immediately if user grabs the camera
      this.transitionGoalPos = null;
      this.transitionGoalTarget = null;
    });
    this.controls.update();

    // 4. Procedural PBR Textures & Material Set
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createCryptTextureBundle(
      initialVideo.textureQuality,
      maxAniso,
      () => this.materials.updateTextures(this.textures)
    );
    this.materials = createCryptMaterials(
      this.textures,
      initialVideo.occlusion,
      initialVideo.spellDetail
    );

    // 5. Build Crypt Map & Characters
    this.mapRoot = new THREE.Group();
    this.mapRoot.name = 'Cripta_Capitulo_1_Avantasia';
    this.scene.add(this.mapRoot);

    this.archHandles = buildCryptArchitecture(
      this.materials,
      initialVideo.modelDetail
    );
    this.sarcophagusGroup = buildRoyalSarcophagus(this.materials);
    this.fallenKingHandles = buildFallenKing(this.materials);
    this.campHandles = buildRaiderCamp(this.materials);
    const charResult = buildCharactersGroup(this.materials);
    this.charactersGroup = charResult.group;
    this.characters = charResult.characters;
    this.magicAltarHandles = buildNecroticMagicAltar(
      this.materials,
      initialVideo.spellDetail
    );

    this.mapRoot.add(
      this.archHandles.group,
      this.sarcophagusGroup,
      this.fallenKingHandles.group,
      this.campHandles.group,
      this.charactersGroup,
      this.magicAltarHandles.group
    );

    // 6. Lighting Rig (strictly <= 2 shadow casters for GTX 1060 6GB efficiency)
    this.hemiLight = new THREE.HemisphereLight(0x4c6870, 0x161a17, 0.58);
    this.scene.add(this.hemiLight);

    // Key 1: Cool moonlight shaft pouring down through the collapsed south entrance
    this.moonKeyLight = new THREE.DirectionalLight(0x90bcdb, 1.25);
    this.moonKeyLight.position.set(5.5, 22, 24);
    this.moonKeyLight.target.position.set(0, 0.5, -5);
    this.moonKeyLight.castShadow = !this.isSoftwareGl && initialVideo.unitShadows;
    this.moonKeyLight.shadow.mapSize.set(1024, 1024);
    this.moonKeyLight.shadow.camera.near = 4;
    this.moonKeyLight.shadow.camera.far = 65;
    this.moonKeyLight.shadow.camera.left = -16;
    this.moonKeyLight.shadow.camera.right = 16;
    this.moonKeyLight.shadow.camera.top = 24;
    this.moonKeyLight.shadow.camera.bottom = -24;
    this.moonKeyLight.shadow.bias = -0.0006;
    this.scene.add(this.moonKeyLight, this.moonKeyLight.target);

    // Key 2: Warm Raiders' Campfire glow
    this.campfireLight = new THREE.PointLight(0xff8433, 14, 18, 1.7);
    this.campfireLight.position.set(-3.5, 1.75, 5.2);
    this.campfireLight.castShadow = false;
    this.scene.add(this.campfireLight);

    // Key 3: Cold Necrotic Emerald aura rising out of the Fallen King's Sarcophagus
    this.necroticAltarLight = new THREE.PointLight(0x38f293, 18, 22, 1.6);
    this.necroticAltarLight.position.set(0, 3.1, -18.8);
    this.necroticAltarLight.castShadow =
      !this.isSoftwareGl &&
      initialVideo.unitShadows &&
      initialVideo.lightingQuality === 'Alto';
    this.necroticAltarLight.shadow.mapSize.set(512, 512);
    this.necroticAltarLight.shadow.bias = -0.001;
    this.scene.add(this.necroticAltarLight);

    // Sconce Accent Lights along the gothic columns (non-shadow-casting)
    const torchCoords: [number, number, number][] = [
      [-7.7, 4.1, -10.5],
      [7.7, 4.1, -10.5],
      [-7.7, 4.1, -2.5],
      [7.7, 4.1, 5.5],
    ];
    torchCoords.forEach(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xff9b45, 7.5, 12.5, 1.8);
      pl.position.set(lx, ly, lz);
      this.scene.add(pl);
      this.wallTorchLights.push(pl);
    });

    // 7. GPU-Efficient Atmospheric Particle System
    this.particleGeo = new THREE.BufferGeometry();
    this.initParticleData();
    this.particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3)
    );
    this.particleGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(this.particleColors, 3)
    );
    this.particleMat = new THREE.PointsMaterial({
      size: 0.24,
      map: this.textures.particleSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    this.particlePoints.name = 'Particulas_Cripta';
    this.scene.add(this.particlePoints);

    // Apply initial lighting & particle budgets
    this.applyLightingAndParticleBudgets();

    // 8. Probe optional Blender .glb overrides (zero 404s via assetManifest)
    void this.tryLoadBlenderOverrides();

    // 9. Listeners & Start Frame Loop
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      this.keysPressed.add(e.key.toLowerCase());
    };
    this.onKeyUpBound = (e: KeyboardEvent) => {
      this.keysPressed.delete(e.key.toLowerCase());
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);

    this.scheduleNextFrame();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl =
        probe.getContext('webgl2') ||
        probe.getContext('webgl') ||
        probe.getContext('experimental-webgl');
      if (!gl || !('getExtension' in gl)) return false;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (!ext) return false;
      const rendererStr = String(
        gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ''
      );
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
        rendererStr
      );
    } catch {
      return false;
    }
  }

  private computeExposure(brightness: number): number {
    return 0.65 + (brightness / 100) * 0.52;
  }

  private initParticleData(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      // Distribute across 3 atmospheric roles:
      // 0: Campfire embers (30%), 1: Crypt dust motes (35%), 2: Necrotic sarcophagus spores (35%)
      const mod = i % 20;
      const kind = mod < 6 ? 0 : mod < 13 ? 1 : 2;
      this.particleKinds[i] = kind;
      this.particleLife[i] = (i * 0.137) % 1;
      this.respawnParticle(i, true);
    }
  }

  private respawnParticle(i: number, randomHeight = false): void {
    const kind = this.particleKinds[i];
    const p3 = i * 3;
    const hRand = randomHeight ? Math.random() : 0;

    if (kind === 0) {
      // Rising campfire embers around (-3.5, 5.2)
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.45;
      this.particlePositions[p3] = -3.5 + Math.cos(ang) * rad;
      this.particlePositions[p3 + 1] = 0.3 + hRand * 4.5;
      this.particlePositions[p3 + 2] = 5.2 + Math.sin(ang) * rad;
      this.particleVelocities[p3] = (Math.random() - 0.5) * 0.25;
      this.particleVelocities[p3 + 1] = 0.7 + Math.random() * 0.85;
      this.particleVelocities[p3 + 2] = (Math.random() - 0.5) * 0.25;
      this.particleColors[p3] = 1.0;
      this.particleColors[p3 + 1] = 0.42 + Math.random() * 0.35;
      this.particleColors[p3 + 2] = 0.12;
    } else if (kind === 1) {
      // Drifting subterranean dust motes across the nave & moonlight shaft
      this.particlePositions[p3] = (Math.random() - 0.5) * 20;
      this.particlePositions[p3 + 1] = 0.4 + Math.random() * 6.5;
      this.particlePositions[p3 + 2] = -20 + Math.random() * 40;
      this.particleVelocities[p3] = (Math.random() - 0.5) * 0.16;
      this.particleVelocities[p3 + 1] = (Math.random() - 0.5) * 0.08;
      this.particleVelocities[p3 + 2] = (Math.random() - 0.5) * 0.16;
      this.particleColors[p3] = 0.65;
      this.particleColors[p3 + 1] = 0.78;
      this.particleColors[p3 + 2] = 0.85;
    } else {
      // Swirling necrotic soul spores rising out of the Fallen King's sarcophagus
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.4 + Math.random() * 2.2;
      this.particlePositions[p3] = Math.cos(ang) * rad;
      this.particlePositions[p3 + 1] = 1.2 + hRand * 4.2;
      this.particlePositions[p3 + 2] = -19.2 + Math.sin(ang) * rad;
      this.particleVelocities[p3] = (Math.random() - 0.5) * 0.2;
      this.particleVelocities[p3 + 1] = 0.35 + Math.random() * 0.45;
      this.particleVelocities[p3 + 2] = (Math.random() - 0.5) * 0.2;
      this.particleColors[p3] = 0.2;
      this.particleColors[p3 + 1] = 0.98;
      this.particleColors[p3 + 2] = 0.55;
    }
  }

  private applyLightingAndParticleBudgets(): void {
    const lq = this.videoSettings.lightingQuality;
    const pd = this.videoSettings.particleDensity;
    const sd = this.videoSettings.spellDetail;

    const particleCount = pd === 'Alto' ? 360 : pd === 'Medio' ? 180 : 60;
    this.particleGeo.setDrawRange(0, particleCount);

    // Wall torches active based on lightingQuality
    this.wallTorchLights.forEach((light, idx) => {
      if (lq === 'Bajo') {
        light.visible = false;
      } else if (lq === 'Medio') {
        light.visible = idx < 2;
        light.intensity = 5.8;
      } else {
        light.visible = true;
        light.intensity = 7.8;
      }
    });

    this.hemiLight.intensity = lq === 'Alto' ? 0.62 : lq === 'Medio' ? 0.54 : 0.45;
    this.moonKeyLight.intensity = lq === 'Alto' ? 1.3 : lq === 'Medio' ? 1.15 : 0.95;

    const spellBoost = sd === 'Alto' ? 1.0 : sd === 'Medio' ? 0.78 : 0.55;
    this.necroticAltarLight.userData.baseIntensity =
      (lq === 'Alto' ? 19 : lq === 'Medio' ? 14 : 10) * spellBoost;

    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && this.videoSettings.unitShadows;
    this.moonKeyLight.castShadow =
      !this.isSoftwareGl && this.videoSettings.unitShadows;
    this.necroticAltarLight.castShadow =
      !this.isSoftwareGl &&
      this.videoSettings.unitShadows &&
      lq === 'Alto';
    this.renderer.shadowMap.needsUpdate = true;
  }

  public applyVideoSettings(next: AvantasiaSettings['video']): void {
    const prev = this.videoSettings;
    this.videoSettings = structuredClone(next);

    this.renderer.toneMappingExposure = this.computeExposure(next.brightness);

    if (prev.modelDetail !== next.modelDetail) {
      this.archHandles.setModelDetail(next.modelDetail);
    }

    if (prev.textureQuality !== next.textureQuality) {
      const oldTextures = this.textures;
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures = createCryptTextureBundle(
        next.textureQuality,
        maxAniso,
        () => this.materials.updateTextures(this.textures)
      );
      this.materials.updateTextures(this.textures);
      this.particleMat.map = this.textures.particleSprite;
      this.particleMat.needsUpdate = true;
      oldTextures.dispose();
    }

    this.materials.applySettings(next.occlusion, next.spellDetail);
    this.magicAltarHandles.applySpellDetail(next.spellDetail);
    this.applyLightingAndParticleBudgets();
  }

  public focusPreset(presetId: CryptCameraPresetId): void {
    const preset = CAMERA_PRESETS[presetId];
    this.transitionGoalPos = preset.position.clone();
    this.transitionGoalTarget = preset.target.clone();
  }

  private async tryLoadBlenderOverrides(): Promise<void> {
    const slots: {
      relBase: string;
      label: string;
      replaceTarget: THREE.Object3D;
      placePos?: THREE.Vector3;
    }[] = [
      {
        relBase: 'models/props/ataud_rey_caido',
        label: 'Ataúd (.glb)',
        replaceTarget: this.sarcophagusGroup,
        placePos: new THREE.Vector3(0, groundHeightAt(0, -19.2), -19.2),
      },
      {
        relBase: 'models/characters/rey_caido',
        label: 'Rey Caído (.glb)',
        replaceTarget: this.fallenKingHandles.group,
        placePos: new THREE.Vector3(0, groundHeightAt(0, -19.2) + 0.58, -18.85),
      },
      {
        relBase: 'models/environment/cripta_mapa',
        label: 'Entorno Cripta (.glb)',
        replaceTarget: this.archHandles.group,
      },
    ];

    const hits = slots.filter((s) => resolveModelUrl(s.relBase) !== null);
    if (hits.length === 0) return;

    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
    );
    loader.setDRACOLoader(dracoLoader);

    for (const slot of hits) {
      const url = resolveModelUrl(slot.relBase);
      if (!url || this.disposed) continue;
      try {
        const gltf = await loader.loadAsync(url);
        if (this.disposed) return;

        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        // Ground bottom center to y=0 before positioning
        const box = new THREE.Box3().setFromObject(gltf.scene);
        if (isFinite(box.min.y)) {
          gltf.scene.position.y -= box.min.y;
        }
        if (slot.placePos) {
          gltf.scene.position.add(slot.placePos);
        }

        slot.replaceTarget.visible = false;
        this.mapRoot.add(gltf.scene);

        if (gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(gltf.scene);
          gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
          this.mixers.push(mixer);
        }

        this.customModelsLoaded.push(slot.label);
      } catch {
        // Keep procedural fallback intact if external file fails to parse
      }
    }

    dracoLoader.dispose();
    if (this.customModelsLoaded.length > 0) {
      this.onStatusChange?.({
        customModelsLoaded: [...this.customModelsLoaded],
      });
    }
  }

  public async exportToGlb(scope: GlbExportScope): Promise<void> {
    const exporter = new GLTFExporter();
    let target: THREE.Object3D = this.mapRoot;
    let filename = 'avantasia_cripta_completa.glb';

    if (scope === 'king_sarcophagus') {
      const tempGroup = new THREE.Group();
      tempGroup.name = 'ReyCaido_y_Ataud';
      tempGroup.add(this.sarcophagusGroup.clone(true));
      tempGroup.add(this.fallenKingHandles.group.clone(true));
      target = tempGroup;
      filename = 'avantasia_rey_y_ataud.glb';
    } else if (scope === 'characters_camp') {
      const tempGroup = new THREE.Group();
      tempGroup.name = 'Campamento_y_Personajes';
      tempGroup.add(this.campHandles.group.clone(true));
      tempGroup.add(this.charactersGroup.clone(true));
      target = tempGroup;
      filename = 'avantasia_campamento_y_personajes.glb';
    }

    return new Promise((resolve, reject) => {
      exporter.parse(
        target,
        (result) => {
          if (result instanceof ArrayBuffer) {
            const blob = new Blob([result], {
              type: 'model/gltf-binary',
            });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          }
          resolve();
        },
        (error) => reject(error),
        { binary: true }
      );
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private updateCameraAndPan(dt: number): void {
    // 1. Smooth preset transition if active
    if (this.transitionGoalPos && this.transitionGoalTarget) {
      const lambda = 4.6;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.transitionGoalPos.x,
        lambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.transitionGoalPos.y,
        lambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.transitionGoalPos.z,
        lambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.transitionGoalTarget.x,
        lambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.transitionGoalTarget.y,
        lambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.transitionGoalTarget.z,
        lambda,
        dt
      );

      if (
        this.camera.position.distanceTo(this.transitionGoalPos) < 0.08 &&
        this.controls.target.distanceTo(this.transitionGoalTarget) < 0.08
      ) {
        this.transitionGoalPos = null;
        this.transitionGoalTarget = null;
      }
    }

    // 2. WASD / Arrow keyboard pan along ground plane
    const moveFwd =
      (this.keysPressed.has('w') || this.keysPressed.has('arrowup') ? 1 : 0) -
      (this.keysPressed.has('s') || this.keysPressed.has('arrowdown') ? 1 : 0);
    const moveSide =
      (this.keysPressed.has('d') || this.keysPressed.has('arrowright') ? 1 : 0) -
      (this.keysPressed.has('a') || this.keysPressed.has('arrowleft') ? 1 : 0);

    if (moveFwd !== 0 || moveSide !== 0) {
      this.transitionGoalPos = null;
      this.transitionGoalTarget = null;
      this.camera.getWorldDirection(this.scratchForward);
      this.scratchForward.y = 0;
      if (this.scratchForward.lengthSq() > 0.0001) {
        this.scratchForward.normalize();
      }
      this.scratchRight.crossVectors(this.scratchForward, this.camera.up).normalize();

      const panSpeed = 10.5 * dt;
      this.scratchPan
        .set(0, 0, 0)
        .addScaledVector(this.scratchForward, moveFwd * panSpeed)
        .addScaledVector(this.scratchRight, moveSide * panSpeed);

      this.camera.position.add(this.scratchPan);
      this.controls.target.add(this.scratchPan);

      // Keep target inside crypt bounds
      this.controls.target.x = THREE.MathUtils.clamp(
        this.controls.target.x,
        -12,
        12
      );
      this.controls.target.z = THREE.MathUtils.clamp(
        this.controls.target.z,
        -22,
        19
      );
    }

    this.controls.update();
  }

  private updateSceneAnimations(dt: number, t: number): void {
    const aq = this.videoSettings.animationQuality;

    // Update external GLB mixers
    for (const mixer of this.mixers) {
      mixer.update(dt);
    }

    // Quantize procedural animation time at 'Bajo' to lower CPU churn while preserving motion
    let animTime = t;
    if (aq === 'Bajo') {
      this.animQuantizeAccum += dt;
      if (this.animQuantizeAccum < 0.075) return;
      this.animQuantizeAccum = 0;
      animTime = Math.floor(t * 13) / 13;
    }

    // 1. Fallen King idle awakening animation
    const king = this.fallenKingHandles;
    if (king.group.visible) {
      king.torso.position.y = 0.72 + Math.sin(animTime * 1.45) * 0.035;
      king.headCrown.rotation.y = Math.sin(animTime * 0.7) * 0.14;
      king.armRight.rotation.x = -0.82 + Math.sin(animTime * 1.3) * 0.07;
      king.armLeft.rotation.x = -0.65 + Math.cos(animTime * 1.15) * 0.08;
      king.soulCore.rotation.y = animTime * 1.4;
      const corePulse = 1 + Math.sin(animTime * 3.0) * 0.14;
      king.soulCore.scale.setScalar(corePulse);
      king.cape.rotation.x = 0.24 + Math.sin(animTime * 2.1) * 0.04;
    }

    // 2. Raiders & Explorers subtle idle motion
    for (const ch of this.characters) {
      const p = animTime * 1.8 + ch.phase;
      ch.torso.position.y = 0.78 + Math.sin(p) * 0.014;
      ch.head.rotation.y = Math.sin(p * 0.55) * 0.22;
      if (ch.role === 'explorer') {
        ch.armRight.rotation.z = Math.sin(p * 0.8) * 0.04;
      } else {
        ch.armLeft.rotation.x = Math.sin(p * 0.9) * 0.08;
      }
    }

    // 3. Campfire & Wall Torch Flames flicker
    const fireScale = 0.92 + Math.sin(animTime * 11.5) * 0.11 + Math.cos(animTime * 17.3) * 0.06;
    this.campHandles.flamesGroup.scale.set(1, fireScale, 1);
    this.campfireLight.intensity = 12.5 + Math.sin(animTime * 13.0) * 2.4;

    this.archHandles.wallFlameMeshes.forEach((flame, idx) => {
      const s = 0.9 + Math.sin(animTime * 9.5 + idx * 1.7) * 0.14;
      flame.scale.set(1, s, 1);
    });

    // 4. Necrotic Magic Altar rotation & wisps
    const altar = this.magicAltarHandles;
    altar.outerRing.rotation.z = animTime * 0.35;
    altar.innerRing.rotation.z = -animTime * 0.55;
    altar.wispsGroup.rotation.y = animTime * 0.65;
    altar.crystalPillars.forEach((crystal, idx) => {
      crystal.position.y = 1.48 + Math.sin(animTime * 1.9 + idx) * 0.09;
      crystal.rotation.y = animTime * 0.9 + idx;
    });

    const baseNecro =
      (this.necroticAltarLight.userData.baseIntensity as number | undefined) ?? 16;
    this.necroticAltarLight.intensity =
      baseNecro + Math.sin(animTime * 2.4) * 2.8;

    // 5. GPU-efficient Points particles update (only active drawRange count)
    const activeCount =
      this.videoSettings.particleDensity === 'Alto'
        ? 360
        : this.videoSettings.particleDensity === 'Medio'
        ? 180
        : 60;
    const stepDt = aq === 'Bajo' ? 0.075 : dt;
    for (let i = 0; i < activeCount; i++) {
      const p3 = i * 3;
      const kind = this.particleKinds[i];
      this.particlePositions[p3] += this.particleVelocities[p3] * stepDt;
      this.particlePositions[p3 + 1] += this.particleVelocities[p3 + 1] * stepDt;
      this.particlePositions[p3 + 2] += this.particleVelocities[p3 + 2] * stepDt;

      if (kind === 2) {
        // Gentle vortex curl around the sarcophagus
        const dx = this.particlePositions[p3];
        const dz = this.particlePositions[p3 + 2] + 19.2;
        this.particlePositions[p3] += -dz * 0.25 * stepDt;
        this.particlePositions[p3 + 2] += dx * 0.25 * stepDt;
      }

      if (
        this.particlePositions[p3 + 1] > 6.6 ||
        this.particlePositions[p3 + 1] < 0.15
      ) {
        this.respawnParticle(i, false);
      }
    }
    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;
    this.elapsedTime += dt;

    this.updateCameraAndPan(dt);
    this.updateSceneAnimations(dt, this.elapsedTime);

    this.renderer.render(this.scene, this.camera);

    // Software WebGL throttle (fenceSync + flush + 16ms yield) to avoid UI thread lockup
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext();
      if (gl && 'fenceSync' in gl) {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        if (sync) gl2.deleteSync(sync);
      }
      this.timeoutId = window.setTimeout(() => this.scheduleNextFrame(), 16);
      return;
    }

    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.timeoutId) window.clearTimeout(this.timeoutId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);

    this.controls.dispose();
    this.mixers.forEach((m) => m.stopAllAction());

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const geom = (obj as THREE.Mesh).geometry;
        geom?.dispose();
      }
    });

    this.particleMat.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.environmentTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
