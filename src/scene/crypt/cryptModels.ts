import * as THREE from 'three';
import type { Quality3Level } from '../../types/menu';
import type { CryptTextureBundle } from './cryptTextures';

/**
 * Exact floor elevation at world (x, z) so every prop, pillar, stair, sarcophagus,
 * raider, and explorer stays grounded flush with zero floating or clipping.
 */
export function groundHeightAt(x: number, z: number): number {
  const ax = Math.abs(x);

  // North Royal Dais (3 ascending steps toward the Fallen King sarcophagus at z = -19.2)
  if (z <= -16.2 && ax <= 7.8) return 1.05;
  if (z <= -14.7 && z > -16.2 && ax <= 8.6) return 0.7;
  if (z <= -13.2 && z > -14.7 && ax <= 9.4) return 0.35;

  // South Collapsed Entrance Stairs (descending from surface breach at +Z into the crypt)
  if (z >= 18.6 && ax <= 6.2) return 1.08;
  if (z >= 16.6 && z < 18.6 && ax <= 6.2) return 0.72;
  if (z >= 14.6 && z < 16.6 && ax <= 6.2) return 0.36;

  return 0;
}

export function ensureUv2<T extends THREE.BufferGeometry>(geo: T): T {
  const uv = geo.attributes.uv;
  if (uv && !geo.attributes.uv2) {
    geo.setAttribute('uv2', uv.clone());
  }
  return geo;
}

export interface CryptMaterialSet {
  floorStone: THREE.MeshStandardMaterial;
  daisStone: THREE.MeshStandardMaterial;
  wallStone: THREE.MeshStandardMaterial;
  darkBasalt: THREE.MeshStandardMaterial;
  sarcophagusStone: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  tarnishedBrass: THREE.MeshStandardMaterial;
  goldLoot: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  raiderLeather: THREE.MeshStandardMaterial;
  raiderCloak: THREE.MeshStandardMaterial;
  explorerCloth: THREE.MeshStandardMaterial;
  explorerArmor: THREE.MeshStandardMaterial;
  skinLiving: THREE.MeshStandardMaterial;
  skinUndead: THREE.MeshStandardMaterial;
  kingArmor: THREE.MeshStandardMaterial;
  kingCape: THREE.MeshStandardMaterial;
  necroticEmissive: THREE.MeshStandardMaterial;
  emberEmissive: THREE.MeshStandardMaterial;
  torchFlame: THREE.MeshBasicMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  runeDecal: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  parchment: THREE.MeshStandardMaterial;
  updateTextures: (textures: CryptTextureBundle) => void;
  applySettings: (occlusion: boolean, spellDetail: Quality3Level) => void;
  dispose: () => void;
}

export function createCryptMaterials(
  textures: CryptTextureBundle,
  occlusion: boolean,
  spellDetail: Quality3Level
): CryptMaterialSet {
  const aoIntensity = occlusion ? 0.92 : 0;
  const spellEmissiveMult =
    spellDetail === 'Alto' ? 2.1 : spellDetail === 'Medio' ? 1.35 : 0.7;

  const floorStone = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    normalMap: textures.floorNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: textures.floorRoughness,
    aoMap: textures.floorAo,
    aoMapIntensity: aoIntensity,
    roughness: 0.88,
    metalness: 0.06,
  });

  const daisStone = new THREE.MeshStandardMaterial({
    map: textures.floorAlbedo,
    normalMap: textures.floorNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.floorRoughness,
    aoMap: textures.floorAo,
    aoMapIntensity: aoIntensity,
    color: new THREE.Color(0x9ea8a1),
    roughness: 0.82,
    metalness: 0.08,
  });

  const wallStone = new THREE.MeshStandardMaterial({
    map: textures.wallAlbedo,
    normalMap: textures.wallNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.wallRoughness,
    aoMap: textures.wallAo,
    aoMapIntensity: aoIntensity,
    roughness: 0.9,
    metalness: 0.05,
  });

  const darkBasalt = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x262c29),
    normalMap: textures.wallNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.76,
    metalness: 0.14,
  });

  const sarcophagusStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x3a433e),
    normalMap: textures.wallNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    aoMap: textures.wallAo,
    aoMapIntensity: aoIntensity,
    roughness: 0.72,
    metalness: 0.16,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    normalMap: textures.woodNormal,
    roughnessMap: textures.woodRoughness,
    roughness: 0.84,
    metalness: 0.04,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    normalMap: textures.woodNormal,
    roughnessMap: textures.woodRoughness,
    color: new THREE.Color(0x6d5747),
    roughness: 0.88,
    metalness: 0.04,
  });

  const wroughtIron = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x2d3236),
    roughness: 0.42,
    metalness: 0.86,
  });

  const tarnishedBrass = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xa6833c),
    roughness: 0.34,
    metalness: 0.88,
  });

  const goldLoot = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xe6b94c),
    roughness: 0.24,
    metalness: 0.94,
  });

  const bone = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc2ba9e),
    roughness: 0.74,
    metalness: 0.03,
  });

  const raiderLeather = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x4b3123),
    roughness: 0.78,
    metalness: 0.08,
  });

  const raiderCloak = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x5c231c),
    roughness: 0.88,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });

  const explorerCloth = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x233b4a),
    roughness: 0.82,
    metalness: 0.05,
  });

  const explorerArmor = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x6d7982),
    roughness: 0.36,
    metalness: 0.82,
  });

  const skinLiving = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xc59a7a),
    roughness: 0.66,
    metalness: 0.02,
  });

  const skinUndead = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x738479),
    roughness: 0.62,
    metalness: 0.08,
  });

  const kingArmor = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x222926),
    roughness: 0.3,
    metalness: 0.9,
  });

  const kingCape = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x162b21),
    roughness: 0.86,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const necroticEmissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x246b4b),
    emissive: new THREE.Color(0x34f595),
    emissiveIntensity: spellEmissiveMult,
    roughness: 0.25,
    metalness: 0.2,
  });

  const emberEmissive = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x5a1c08),
    emissive: new THREE.Color(0xff6b21),
    emissiveIntensity: 1.9,
    roughness: 0.4,
    metalness: 0.1,
  });

  const torchFlame = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffae47),
    transparent: true,
    opacity: 0.92,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xffdfa3),
    emissive: new THREE.Color(0xffae47),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const runeDecal = new THREE.MeshBasicMaterial({
    map: textures.runeCircleMap,
    transparent: true,
    opacity: spellDetail === 'Bajo' ? 0.55 : 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: occlusion ? 0.78 : 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const parchment = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xd2c29b),
    roughness: 0.9,
    metalness: 0.02,
  });

  const allMaterials: THREE.Material[] = [
    floorStone,
    daisStone,
    wallStone,
    darkBasalt,
    sarcophagusStone,
    wood,
    darkWood,
    wroughtIron,
    tarnishedBrass,
    goldLoot,
    bone,
    raiderLeather,
    raiderCloak,
    explorerCloth,
    explorerArmor,
    skinLiving,
    skinUndead,
    kingArmor,
    kingCape,
    necroticEmissive,
    emberEmissive,
    torchFlame,
    lanternGlow,
    runeDecal,
    contactShadow,
    parchment,
  ];

  return {
    floorStone,
    daisStone,
    wallStone,
    darkBasalt,
    sarcophagusStone,
    wood,
    darkWood,
    wroughtIron,
    tarnishedBrass,
    goldLoot,
    bone,
    raiderLeather,
    raiderCloak,
    explorerCloth,
    explorerArmor,
    skinLiving,
    skinUndead,
    kingArmor,
    kingCape,
    necroticEmissive,
    emberEmissive,
    torchFlame,
    lanternGlow,
    runeDecal,
    contactShadow,
    parchment,
    updateTextures: (nextTex) => {
      floorStone.map = nextTex.floorAlbedo;
      floorStone.normalMap = nextTex.floorNormal;
      floorStone.roughnessMap = nextTex.floorRoughness;
      floorStone.aoMap = nextTex.floorAo;
      floorStone.needsUpdate = true;

      daisStone.map = nextTex.floorAlbedo;
      daisStone.normalMap = nextTex.floorNormal;
      daisStone.roughnessMap = nextTex.floorRoughness;
      daisStone.aoMap = nextTex.floorAo;
      daisStone.needsUpdate = true;

      wallStone.map = nextTex.wallAlbedo;
      wallStone.normalMap = nextTex.wallNormal;
      wallStone.roughnessMap = nextTex.wallRoughness;
      wallStone.aoMap = nextTex.wallAo;
      wallStone.needsUpdate = true;

      darkBasalt.normalMap = nextTex.wallNormal;
      darkBasalt.needsUpdate = true;

      sarcophagusStone.normalMap = nextTex.wallNormal;
      sarcophagusStone.aoMap = nextTex.wallAo;
      sarcophagusStone.needsUpdate = true;

      wood.map = nextTex.woodAlbedo;
      wood.normalMap = nextTex.woodNormal;
      wood.roughnessMap = nextTex.woodRoughness;
      wood.needsUpdate = true;

      darkWood.map = nextTex.woodAlbedo;
      darkWood.normalMap = nextTex.woodNormal;
      darkWood.roughnessMap = nextTex.woodRoughness;
      darkWood.needsUpdate = true;

      runeDecal.map = nextTex.runeCircleMap;
      runeDecal.needsUpdate = true;

      contactShadow.map = nextTex.contactShadowMap;
      contactShadow.needsUpdate = true;
    },
    applySettings: (nextOcclusion, nextSpellDetail) => {
      const nextAo = nextOcclusion ? 0.92 : 0;
      floorStone.aoMapIntensity = nextAo;
      daisStone.aoMapIntensity = nextAo;
      wallStone.aoMapIntensity = nextAo;
      sarcophagusStone.aoMapIntensity = nextAo;
      contactShadow.opacity = nextOcclusion ? 0.78 : 0;
      contactShadow.visible = nextOcclusion;

      necroticEmissive.emissiveIntensity =
        nextSpellDetail === 'Alto'
          ? 2.15
          : nextSpellDetail === 'Medio'
          ? 1.35
          : 0.7;
      runeDecal.opacity =
        nextSpellDetail === 'Alto'
          ? 0.92
          : nextSpellDetail === 'Medio'
          ? 0.72
          : 0.45;
    },
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}

function makeShadowDecal(
  mats: CryptMaterialSet,
  radius: number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mats.contactShadow);
  mesh.name = 'Sombra_Contacto';
  mesh.position.y = 0.015;
  mesh.renderOrder = 1;
  return mesh;
}

export interface CryptArchitectureHandles {
  group: THREE.Group;
  wallFlameMeshes: THREE.Mesh[];
  highDetailGroup: THREE.Group;
  mediumDetailGroup: THREE.Group;
  setModelDetail: (detail: Quality3Level) => void;
}

/**
 * Builds the Ancient Subterranean Gothic Crypt (~28m wide x 48m long)
 * using InstancedMesh for repeated rubble, ossuary skulls, and candles
 * to keep draw calls lean for 8GB RAM + GTX 1060 6GB.
 */
export function buildCryptArchitecture(
  mats: CryptMaterialSet,
  initialDetail: Quality3Level
): CryptArchitectureHandles {
  const root = new THREE.Group();
  root.name = 'Cripta_Arquitectura';

  const mediumDetailGroup = new THREE.Group();
  mediumDetailGroup.name = 'Detalle_Medio';
  const highDetailGroup = new THREE.Group();
  highDetailGroup.name = 'Detalle_Alto';
  root.add(mediumDetailGroup, highDetailGroup);

  const wallFlameMeshes: THREE.Mesh[] = [];

  // 1. Main nave floor slab (y = 0 top surface)
  const floorGeo = ensureUv2(new THREE.BoxGeometry(28.6, 0.8, 48.6));
  const floorMesh = new THREE.Mesh(floorGeo, mats.floorStone);
  floorMesh.name = 'Suelo_Nave_Principal';
  floorMesh.position.set(0, -0.4, -1.5);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Ceremonial central runner stone path leading to the Royal Dais
  const runnerGeo = ensureUv2(new THREE.BoxGeometry(4.8, 0.04, 27));
  const runnerMesh = new THREE.Mesh(runnerGeo, mats.darkBasalt);
  runnerMesh.name = 'Camino_Ceremonial';
  runnerMesh.position.set(0, 0.02, 0.2);
  runnerMesh.receiveShadow = true;
  root.add(runnerMesh);

  // Brass trim strips bordering ceremonial path
  const trimGeo = new THREE.BoxGeometry(0.14, 0.055, 27);
  [-2.42, 2.42].forEach((tx, idx) => {
    const trim = new THREE.Mesh(trimGeo, mats.tarnishedBrass);
    trim.name = `Cenefa_Bronce_${idx + 1}`;
    trim.position.set(tx, 0.025, 0.2);
    trim.receiveShadow = true;
    mediumDetailGroup.add(trim);
  });

  // 2. North 3-Step Royal Dais (matches groundHeightAt exactly)
  const daisSteps = [
    { name: 'Grada_Altar_1', w: 18.8, h: 0.35, d: 12.6, y: 0.175, z: -19.5 },
    { name: 'Grada_Altar_2', w: 17.2, h: 0.35, d: 11.1, y: 0.525, z: -20.25 },
    { name: 'Plataforma_Real', w: 15.6, h: 0.35, d: 9.6, y: 0.875, z: -21.0 },
  ];
  daisSteps.forEach((st) => {
    const g = ensureUv2(new THREE.BoxGeometry(st.w, st.h, st.d));
    const m = new THREE.Mesh(g, mats.daisStone);
    m.name = st.name;
    m.position.set(0, st.y, st.z);
    m.receiveShadow = true;
    m.castShadow = true;
    root.add(m);
  });

  // 3. South Collapsed Entrance Stairs (+Z breach from surface)
  const southSteps = [
    { name: 'Grada_Entrada_1', w: 12.4, h: 0.36, d: 8.2, y: 0.18, z: 18.7 },
    { name: 'Grada_Entrada_2', w: 12.4, h: 0.36, d: 6.2, y: 0.54, z: 19.7 },
    { name: 'Umbral_Entrada', w: 12.4, h: 0.36, d: 4.2, y: 0.9, z: 20.7 },
  ];
  southSteps.forEach((st) => {
    const g = ensureUv2(new THREE.BoxGeometry(st.w, st.h, st.d));
    const m = new THREE.Mesh(g, mats.daisStone);
    m.name = st.name;
    m.position.set(0, st.y, st.z);
    m.receiveShadow = true;
    root.add(m);
  });

  // Flanking collapsed masonry blocks around south entrance breach
  const breachBlocks = [
    { x: -7.5, y: 1.6, z: 19.8, sx: 3.4, sy: 3.2, sz: 4.4, ry: 0.12 },
    { x: 7.5, y: 1.6, z: 19.8, sx: 3.4, sy: 3.2, sz: 4.4, ry: -0.1 },
    { x: -4.8, y: 0.85, z: 16.2, sx: 1.5, sy: 0.8, sz: 1.3, ry: 0.45 },
    { x: 5.2, y: 0.55, z: 15.1, sx: 1.2, sy: 0.6, sz: 1.1, ry: -0.35 },
  ];
  breachBlocks.forEach((b, idx) => {
    const m = new THREE.Mesh(
      ensureUv2(new THREE.BoxGeometry(b.sx, b.sy, b.sz)),
      mats.wallStone
    );
    m.name = `Escombro_Entrada_${idx + 1}`;
    m.position.set(b.x, b.y, b.z);
    m.rotation.y = b.ry;
    m.receiveShadow = true;
    root.add(m);
  });

  // 4. Perimeter Stone Walls + Carved North Sanctuary Apse
  const wallH = 11.4;
  const sideWallGeo = ensureUv2(new THREE.BoxGeometry(1.4, wallH, 48.6));
  [-14.3, 14.3].forEach((wx, idx) => {
    const wall = new THREE.Mesh(sideWallGeo, mats.wallStone);
    wall.name = idx === 0 ? 'Muro_Oeste' : 'Muro_Este';
    wall.position.set(wx, wallH * 0.5 - 0.1, -1.5);
    wall.receiveShadow = true;
    root.add(wall);
  });

  // North back wall behind the Fallen King
  const northWallGeo = ensureUv2(new THREE.BoxGeometry(28.6, wallH, 1.5));
  const northWall = new THREE.Mesh(northWallGeo, mats.wallStone);
  northWall.name = 'Muro_Norte_Santuario';
  northWall.position.set(0, wallH * 0.5 - 0.1, -25.4);
  northWall.receiveShadow = true;
  root.add(northWall);

  // Carved Gothic Altar Archway Relief behind the Sarcophagus
  const archFrame = new THREE.Group();
  archFrame.name = 'Arco_Real_Norte';
  const archBaseY = groundHeightAt(0, -23.5);
  [-3.8, 3.8].forEach((ax, idx) => {
    const pier = new THREE.Mesh(
      ensureUv2(new THREE.BoxGeometry(1.25, 7.6, 1.3)),
      mats.darkBasalt
    );
    pier.name = `Pilastra_Altar_${idx + 1}`;
    pier.position.set(ax, archBaseY + 3.8, -24.1);
    archFrame.add(pier);
  });
  const lintel = new THREE.Mesh(
    ensureUv2(new THREE.BoxGeometry(9.6, 1.3, 1.5)),
    mats.darkBasalt
  );
  lintel.name = 'Dintel_Altar';
  lintel.position.set(0, archBaseY + 7.9, -24.1);
  archFrame.add(lintel);

  const royalCrest = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    mats.tarnishedBrass
  );
  royalCrest.name = 'Blason_Real';
  royalCrest.scale.set(1.2, 1.6, 0.45);
  royalCrest.position.set(0, archBaseY + 6.4, -23.4);
  archFrame.add(royalCrest);
  root.add(archFrame);

  // South outer wall flanking the collapsed moonlight breach (leaving center gap for light shaft)
  [-9.8, 9.8].forEach((sx, idx) => {
    const sw = new THREE.Mesh(
      ensureUv2(new THREE.BoxGeometry(9.2, wallH, 1.4)),
      mats.wallStone
    );
    sw.name = `Muro_Sur_${idx + 1}`;
    sw.position.set(sx, wallH * 0.5 - 0.1, 22.3);
    root.add(sw);
  });

  // 5. Overhead Gothic Ceiling Vault Ribs & Partial Ceiling (open over central camera corridor, framing silhouette)
  const ribZPositions = [-20, -12, -4, 4, 12];
  ribZPositions.forEach((rz, idx) => {
    const ribGroup = new THREE.Group();
    ribGroup.name = `Arco_Boveda_${idx + 1}`;

    [-10.4, 10.4].forEach((rx, sIdx) => {
      const haunch = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(7.2, 1.0, 1.1)),
        mats.darkBasalt
      );
      haunch.position.set(rx, 9.6, rz);
      haunch.rotation.z = sIdx === 0 ? 0.36 : -0.36;
      ribGroup.add(haunch);
    });

    // Keystone ceiling beam on deep north end so camera stays unobstructed in nave
    if (rz <= -4) {
      const topBeam = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(15.2, 0.95, 1.05)),
        mats.darkBasalt
      );
      topBeam.position.set(0, 11.1, rz);
      ribGroup.add(topBeam);
    }
    mediumDetailGroup.add(ribGroup);
  });

  // 6. Ten Multi-Part Fluted Gothic Columns (5 pairs along the nave)
  const pillarZ = [-18.5, -10.5, -2.5, 5.5, 13.5];
  pillarZ.forEach((pz, pIdx) => {
    [-8.6, 8.6].forEach((px, sideIdx) => {
      const col = new THREE.Group();
      col.name = `Columna_Gotica_${pIdx + 1}_${sideIdx === 0 ? 'Oeste' : 'Este'}`;
      const baseH = groundHeightAt(px, pz);

      const plinth = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(2.0, 0.7, 2.0)),
        mats.darkBasalt
      );
      plinth.position.y = 0.35;
      plinth.receiveShadow = true;
      col.add(plinth);

      const collar = new THREE.Mesh(
        ensureUv2(new THREE.CylinderGeometry(0.86, 0.98, 0.55, 8)),
        mats.sarcophagusStone
      );
      collar.position.y = 0.95;
      col.add(collar);

      const shaft = new THREE.Mesh(
        ensureUv2(new THREE.CylinderGeometry(0.68, 0.78, 7.2, 8)),
        mats.wallStone
      );
      shaft.position.y = 4.8;
      shaft.castShadow = pIdx <= 2;
      shaft.receiveShadow = true;
      col.add(shaft);

      const capital = new THREE.Mesh(
        ensureUv2(new THREE.CylinderGeometry(1.05, 0.72, 0.85, 8)),
        mats.darkBasalt
      );
      capital.position.y = 8.8;
      col.add(capital);

      const abacus = new THREE.Mesh(
        ensureUv2(new THREE.BoxGeometry(2.1, 0.45, 2.1)),
        mats.darkBasalt
      );
      abacus.position.y = 9.45;
      col.add(abacus);

      // Mounted Iron Torch Sconce facing inward toward the nave
      const sconceX = sideIdx === 0 ? 0.82 : -0.82;
      const bracket = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.12, 0.12),
        mats.wroughtIron
      );
      bracket.position.set(sconceX * 0.85, 3.4, 0);
      col.add(bracket);

      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.1, 0.34, 8),
        mats.wroughtIron
      );
      cup.position.set(sconceX, 3.62, 0);
      col.add(cup);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.48, 7),
        mats.torchFlame
      );
      flame.name = `Llama_Antorcha_${pIdx + 1}_${sideIdx}`;
      flame.position.set(sconceX, 3.98, 0);
      col.add(flame);
      wallFlameMeshes.push(flame);

      col.position.set(px, baseH, pz);
      root.add(col);
    });
  });

  // 7. Recessed Wall Ossuary Alcoves with Rusted Iron Grilles
  const alcoveZ = [-14.5, -6.5, 1.5, 9.5];
  const barGeo = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6);
  const skullInstances: { pos: THREE.Vector3; rotY: number }[] = [];

  alcoveZ.forEach((az, aIdx) => {
    [-13.45, 13.45].forEach((ax, sideIdx) => {
      const alcove = new THREE.Group();
      alcove.name = `Nicho_Osario_${aIdx + 1}_${sideIdx === 0 ? 'O' : 'E'}`;
      const dir = sideIdx === 0 ? 1 : -1;

      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 2.8, 3.4),
        mats.darkBasalt
      );
      alcove.add(backing);

      const frameTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.32, 3.8),
        mats.sarcophagusStone
      );
      frameTop.position.set(dir * 0.15, 1.55, 0);
      alcove.add(frameTop);

      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.28, 3.8),
        mats.sarcophagusStone
      );
      shelf.position.set(dir * 0.15, -1.45, 0);
      alcove.add(shelf);

      // Vertical rusted grille bars
      for (let b = -1.2; b <= 1.21; b += 0.48) {
        const bar = new THREE.Mesh(barGeo, mats.wroughtIron);
        bar.position.set(dir * 0.35, 0.05, b);
        alcove.add(bar);
      }

      alcove.position.set(ax, 2.55, az);
      mediumDetailGroup.add(alcove);

      // Collect skull positions inside alcove shelf
      for (let s = -1.0; s <= 1.01; s += 0.65) {
        skullInstances.push({
          pos: new THREE.Vector3(ax + dir * 0.18, 1.48, az + s),
          rotY: sideIdx === 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        });
      }
    });
  });

  // 8. Instanced Ossuary Skulls (1 draw call for all 32 skulls)
  if (skullInstances.length > 0) {
    const skullGeo = new THREE.DodecahedronGeometry(0.18, 1);
    const skullInst = new THREE.InstancedMesh(
      skullGeo,
      mats.bone,
      skullInstances.length
    );
    skullInst.name = 'Calaveras_Osario_Instanced';
    const dummy = new THREE.Object3D();
    skullInstances.forEach((item, i) => {
      dummy.position.copy(item.pos);
      dummy.rotation.set(0.08, item.rotY + (i % 3 - 1) * 0.2, 0);
      dummy.scale.set(0.95, 1.08, 1.1);
      dummy.updateMatrix();
      skullInst.setMatrixAt(i, dummy.matrix);
    });
    skullInst.instanceMatrix.needsUpdate = true;
    skullInst.computeBoundingSphere();
    highDetailGroup.add(skullInst);
  }

  // 9. Instanced Broken Stone Rubble & Cobbles on Crypt Floor (1 draw call)
  const rubbleData: [number, number, number, number][] = [
    [-5.8, -11.4, 0.36, 0.2],
    [6.1, -10.2, 0.42, 1.1],
    [-4.2, -5.8, 0.28, 2.3],
    [4.9, -4.1, 0.34, 0.7],
    [-6.6, 2.8, 0.4, 1.7],
    [7.2, 3.6, 0.32, 2.9],
    [-3.1, 10.6, 0.35, 0.5],
    [4.3, 11.4, 0.44, 1.9],
    [-5.3, 14.2, 0.48, 0.9],
    [5.8, 13.8, 0.42, 2.6],
    [-2.2, -13.9, 0.3, 0.4],
    [2.7, -14.2, 0.26, 1.4],
    [-9.9, -8.3, 0.38, 2.1],
    [10.2, -7.1, 0.34, 0.8],
    [-10.4, 7.9, 0.41, 1.5],
    [10.1, 8.6, 0.37, 2.7],
    [-7.1, -16.8, 0.31, 0.3],
    [7.0, -17.3, 0.33, 1.8],
  ];
  const rubbleGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const rubbleInst = new THREE.InstancedMesh(
    rubbleGeo,
    mats.darkBasalt,
    rubbleData.length
  );
  rubbleInst.name = 'Escombros_Suelo_Instanced';
  const rubbleDummy = new THREE.Object3D();
  rubbleData.forEach(([rx, rz, rScale, rRot], i) => {
    const gy = groundHeightAt(rx, rz);
    rubbleDummy.position.set(rx, gy + rScale * 0.22, rz);
    rubbleDummy.rotation.set(0.2 * (i % 2), rRot, 0.15);
    rubbleDummy.scale.set(rScale * 1.4, rScale * 0.65, rScale * 1.15);
    rubbleDummy.updateMatrix();
    rubbleInst.setMatrixAt(i, rubbleDummy.matrix);
  });
  rubbleInst.instanceMatrix.needsUpdate = true;
  rubbleInst.computeBoundingSphere();
  mediumDetailGroup.add(rubbleInst);

  // 10. Instanced Altar & Ledge Candles (wax cylinders + tiny glow tips)
  const candleCoords: [number, number][] = [
    [-3.6, -16.4],
    [-3.3, -16.7],
    [3.5, -16.4],
    [3.8, -16.6],
    [-4.1, -21.8],
    [4.1, -21.8],
    [-2.9, -15.0],
    [2.9, -15.0],
    [-6.2, -13.6],
    [6.2, -13.6],
  ];
  const candleBodyGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.26, 7);
  const candleFlameGeo = new THREE.ConeGeometry(0.035, 0.11, 5);
  const candleBodies = new THREE.InstancedMesh(
    candleBodyGeo,
    mats.bone,
    candleCoords.length
  );
  candleBodies.name = 'Velas_Altar_Instanced';
  const candleFlames = new THREE.InstancedMesh(
    candleFlameGeo,
    mats.torchFlame,
    candleCoords.length
  );
  candleFlames.name = 'Llamas_Velas_Instanced';
  const cDummy = new THREE.Object3D();
  candleCoords.forEach(([cx, cz], i) => {
    const cy = groundHeightAt(cx, cz);
    const hScale = 0.85 + (i % 3) * 0.28;
    cDummy.position.set(cx, cy + 0.13 * hScale, cz);
    cDummy.rotation.set(0, i * 0.7, 0);
    cDummy.scale.set(1, hScale, 1);
    cDummy.updateMatrix();
    candleBodies.setMatrixAt(i, cDummy.matrix);

    cDummy.position.set(cx, cy + 0.26 * hScale + 0.055, cz);
    cDummy.scale.set(1, 1, 1);
    cDummy.updateMatrix();
    candleFlames.setMatrixAt(i, cDummy.matrix);
  });
  candleBodies.instanceMatrix.needsUpdate = true;
  candleFlames.instanceMatrix.needsUpdate = true;
  candleBodies.computeBoundingSphere();
  candleFlames.computeBoundingSphere();
  highDetailGroup.add(candleBodies, candleFlames);

  const setModelDetail = (detail: Quality3Level) => {
    mediumDetailGroup.visible = detail !== 'Bajo';
    highDetailGroup.visible = detail === 'Alto';
  };
  setModelDetail(initialDetail);

  return {
    group: root,
    wallFlameMeshes,
    highDetailGroup,
    mediumDetailGroup,
    setModelDetail,
  };
}

/**
 * Builds the cracked Royal Sarcophagus on the North Altar Dais from which
 * the Fallen King emerges. Exportable standalone to Blender as Ataud_ReyCaido.
 */
export function buildRoyalSarcophagus(mats: CryptMaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Ataud_ReyCaido';

  const daisY = groundHeightAt(0, -19.2);
  group.position.set(0, daisY, -19.2);

  // Contact shadow under plinth
  group.add(makeShadowDecal(mats, 3.1));

  // Stepped carved plinth
  const plinth = new THREE.Mesh(
    ensureUv2(new THREE.BoxGeometry(3.4, 0.36, 5.2)),
    mats.darkBasalt
  );
  plinth.name = 'Zocalo_Ataud';
  plinth.position.y = 0.18;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Hollow basin composed of 4 thick walls + inner glowing floor
  const wallY = 0.36 + 0.56;
  const sideWallGeo = ensureUv2(new THREE.BoxGeometry(0.32, 1.12, 4.4));
  [-1.08, 1.08].forEach((sx, idx) => {
    const sw = new THREE.Mesh(sideWallGeo, mats.sarcophagusStone);
    sw.name = `Lateral_Ataud_${idx + 1}`;
    sw.position.set(sx, wallY, 0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    group.add(sw);
  });

  const endWallGeo = ensureUv2(new THREE.BoxGeometry(2.48, 1.12, 0.34));
  [-2.03, 2.03].forEach((ez, idx) => {
    const ew = new THREE.Mesh(endWallGeo, mats.sarcophagusStone);
    ew.name = `Cabecera_Ataud_${idx + 1}`;
    ew.position.set(0, wallY, ez);
    ew.castShadow = true;
    ew.receiveShadow = true;
    group.add(ew);
  });

  // Glowing necrotic inner soul bed
  const innerBed = new THREE.Mesh(
    new THREE.BoxGeometry(1.84, 0.16, 3.72),
    mats.necroticEmissive
  );
  innerBed.name = 'Lecho_Necrotico_Ataud';
  innerBed.position.set(0, 0.45, 0);
  group.add(innerBed);

  // Brass royal reliefs & corner plates
  const cornerGeo = new THREE.BoxGeometry(0.42, 1.18, 0.42);
  [
    [-1.12, -2.05],
    [1.12, -2.05],
    [-1.12, 2.05],
    [1.12, 2.05],
  ].forEach(([cx, cz], idx) => {
    const plate = new THREE.Mesh(cornerGeo, mats.tarnishedBrass);
    plate.name = `Esquinera_Bronce_${idx + 1}`;
    plate.position.set(cx, wallY, cz);
    group.add(plate);
  });

  // Side rune plaques
  [-1.26, 1.26].forEach((px, idx) => {
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.5, 2.4),
      mats.tarnishedBrass
    );
    plaque.name = `Relieve_Lateral_${idx + 1}`;
    plaque.position.set(px, wallY + 0.05, 0);
    group.add(plaque);
  });

  // Heavy Stone Lid slid diagonally off-center & cracked in two
  const lidGroup = new THREE.Group();
  lidGroup.name = 'Tapa_Sarcofago_Desplazada';
  lidGroup.position.set(1.38, 0.85, 0.45);
  lidGroup.rotation.set(0.18, -0.34, -0.48);

  const mainLid = new THREE.Mesh(
    ensureUv2(new THREE.BoxGeometry(2.35, 0.28, 3.1)),
    mats.sarcophagusStone
  );
  mainLid.name = 'Losa_Tapa_Mayor';
  mainLid.castShadow = true;
  mainLid.receiveShadow = true;
  lidGroup.add(mainLid);

  const lidRidges = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 2.7),
    mats.tarnishedBrass
  );
  lidRidges.name = 'Relieve_Corona_Tapa';
  lidRidges.position.y = 0.18;
  lidGroup.add(lidRidges);
  group.add(lidGroup);

  // Shattered upper lid fragment resting beside plinth
  const brokenLidShard = new THREE.Mesh(
    ensureUv2(new THREE.BoxGeometry(1.55, 0.24, 1.2)),
    mats.sarcophagusStone
  );
  brokenLidShard.name = 'Fragmento_Tapa_Roto';
  brokenLidShard.position.set(-1.95, 0.22, 1.6);
  brokenLidShard.rotation.set(0.12, 0.55, 0.16);
  brokenLidShard.castShadow = true;
  group.add(brokenLidShard);

  // Broken iron seal chains hanging from sarcophagus
  [-1.4, 1.4].forEach((cz, idx) => {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.045, 6, 12),
      mats.wroughtIron
    );
    chain.name = `Cadena_Rota_${idx + 1}`;
    chain.position.set(-1.32, 0.9, cz);
    chain.rotation.y = Math.PI * 0.5;
    group.add(chain);
  });

  return group;
}

export interface FallenKingHandles {
  group: THREE.Group;
  torso: THREE.Group;
  headCrown: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  cape: THREE.Mesh;
  sword: THREE.Group;
  soulCore: THREE.Mesh;
  eyeGlows: THREE.Mesh[];
}

/**
 * Builds the Fallen King ("El Rey Caído") emerging out of the open sarcophagus.
 * Cleanly rigged hierarchy for Blender export & animation.
 */
export function buildFallenKing(mats: CryptMaterialSet): FallenKingHandles {
  const group = new THREE.Group();
  group.name = 'ReyCaido';

  const daisY = groundHeightAt(0, -19.2);
  // Emerging from the open chest of the sarcophagus toward south (+Z)
  group.position.set(0, daisY + 0.58, -18.85);

  // Lower armored greaves & tassets still rising out of the coffin
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.72, 8),
    mats.kingArmor
  );
  pelvis.name = 'Grebas_Rey';
  pelvis.position.y = 0.36;
  pelvis.castShadow = true;
  group.add(pelvis);

  // Torso pivot
  const torso = new THREE.Group();
  torso.name = 'Torso_Rey';
  torso.position.set(0, 0.72, 0);
  group.add(torso);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.4, 0.92, 8),
    mats.kingArmor
  );
  chest.name = 'Coraza_Rey';
  chest.position.y = 0.46;
  chest.castShadow = true;
  torso.add(chest);

  // Chest necrotic soul core
  const soulCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    mats.necroticEmissive
  );
  soulCore.name = 'Nucleo_Alma_Rey';
  soulCore.position.set(0, 0.54, 0.46);
  torso.add(soulCore);

  // Pauldrons (spiked gothic shoulder armor)
  [-0.66, 0.66].forEach((px, idx) => {
    const pauldron = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      mats.kingArmor
    );
    pauldron.name = `Hombrera_${idx + 1}`;
    pauldron.position.set(px, 0.84, 0);
    pauldron.scale.set(1.15, 0.8, 1.0);
    pauldron.castShadow = true;
    torso.add(pauldron);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.04, 6, 12),
      mats.tarnishedBrass
    );
    brassTrim.position.set(px, 0.78, 0);
    brassTrim.rotation.x = Math.PI * 0.5;
    torso.add(brassTrim);
  });

  // Head & Jagged Crown
  const headCrown = new THREE.Group();
  headCrown.name = 'Cabeza_Corona_Rey';
  headCrown.position.set(0, 1.06, 0.04);
  torso.add(headCrown);

  const skull = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.25, 1),
    mats.skinUndead
  );
  skull.name = 'Craneo_Rey';
  skull.position.y = 0.22;
  skull.scale.set(0.92, 1.15, 1.02);
  skull.castShadow = true;
  headCrown.add(skull);

  const eyeGlows: THREE.Mesh[] = [];
  [-0.085, 0.085].forEach((ex, idx) => {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 8),
      mats.necroticEmissive
    );
    eye.name = `Ojo_Necrotico_${idx + 1}`;
    eye.position.set(ex, 0.24, 0.21);
    headCrown.add(eye);
    eyeGlows.push(eye);
  });

  const crownBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.24, 0.16, 8),
    mats.tarnishedBrass
  );
  crownBand.name = 'Banda_Corona';
  crownBand.position.y = 0.4;
  headCrown.add(crownBand);

  for (let s = 0; s < 5; s++) {
    const ang = (s / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.24, 5),
      mats.tarnishedBrass
    );
    spike.name = `Punta_Corona_${s + 1}`;
    spike.position.set(Math.cos(ang) * 0.22, 0.56, Math.sin(ang) * 0.22);
    headCrown.add(spike);
  }

  // Left Arm (reaching outward / summoning pose)
  const armLeft = new THREE.Group();
  armLeft.name = 'Brazo_Izq_Rey';
  armLeft.position.set(-0.68, 0.78, 0);
  armLeft.rotation.set(-0.65, 0, 0.28);
  const leftLimb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.86, 7),
    mats.kingArmor
  );
  leftLimb.position.y = -0.38;
  leftLimb.castShadow = true;
  armLeft.add(leftLimb);
  const leftGauntlet = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.18),
    mats.tarnishedBrass
  );
  leftGauntlet.position.y = -0.84;
  armLeft.add(leftGauntlet);
  torso.add(armLeft);

  // Right Arm + Runic Greatsword raised as the King awakens
  const armRight = new THREE.Group();
  armRight.name = 'Brazo_Der_Rey';
  armRight.position.set(0.68, 0.78, 0);
  armRight.rotation.set(-0.82, -0.15, -0.22);
  const rightLimb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.86, 7),
    mats.kingArmor
  );
  rightLimb.position.y = -0.38;
  rightLimb.castShadow = true;
  armRight.add(rightLimb);

  const sword = new THREE.Group();
  sword.name = 'Espada_Runica';
  sword.position.set(0, -0.86, 0.08);
  sword.rotation.x = Math.PI * 0.42;

  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6),
    mats.tarnishedBrass
  );
  sword.add(hilt);
  const crossguard = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.08, 0.1),
    mats.tarnishedBrass
  );
  crossguard.position.y = 0.2;
  sword.add(crossguard);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.55, 0.04),
    mats.explorerArmor
  );
  blade.position.y = 1.02;
  blade.castShadow = true;
  sword.add(blade);
  const runeStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 1.25, 0.055),
    mats.necroticEmissive
  );
  runeStrip.position.y = 0.96;
  sword.add(runeStrip);
  armRight.add(sword);
  torso.add(armRight);

  // Tattered Royal Cape draping backward into the sarcophagus
  const cape = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 1.75, 4, 4),
    mats.kingCape
  );
  cape.name = 'Capa_Real_Rey';
  cape.position.set(0, 0.02, -0.45);
  cape.rotation.x = 0.24;
  torso.add(cape);

  return {
    group,
    torso,
    headCrown,
    armLeft,
    armRight,
    cape,
    sword,
    soulCore,
    eyeGlows,
  };
}

export interface HumanoidCharacterHandles {
  group: THREE.Group;
  role: 'raider' | 'explorer';
  torso: THREE.Group;
  head: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  legLeft: THREE.Mesh;
  legRight: THREE.Mesh;
  prop: THREE.Group | null;
  phase: number;
}

function buildHumanoidBase(
  name: string,
  role: 'raider' | 'explorer',
  mats: CryptMaterialSet,
  weaponType: 'axe' | 'pick' | 'lantern' | 'scroll' | 'spear',
  x: number,
  z: number,
  yaw: number,
  phase: number
): HumanoidCharacterHandles {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, groundHeightAt(x, z), z);
  group.rotation.y = yaw;

  group.add(makeShadowDecal(mats, 0.62));

  const legMat = role === 'raider' ? mats.raiderLeather : mats.explorerArmor;
  const bodyMat = role === 'raider' ? mats.raiderLeather : mats.explorerCloth;

  const legGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.78, 7);
  const legLeft = new THREE.Mesh(legGeo, legMat);
  legLeft.name = 'Pierna_Izq';
  legLeft.position.set(-0.15, 0.39, 0);
  legLeft.castShadow = true;

  const legRight = new THREE.Mesh(legGeo, legMat);
  legRight.name = 'Pierna_Der';
  legRight.position.set(0.15, 0.39, 0);
  legRight.castShadow = true;
  group.add(legLeft, legRight);

  const torso = new THREE.Group();
  torso.name = 'Torso';
  torso.position.set(0, 0.78, 0);
  group.add(torso);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.22, 0.68, 8),
    bodyMat
  );
  chest.name = 'Pecho';
  chest.position.y = 0.34;
  chest.castShadow = true;
  torso.add(chest);

  // Leather belt or explorer cuirass trim
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.1, 8),
    role === 'raider' ? mats.tarnishedBrass : mats.raiderLeather
  );
  belt.position.y = 0.08;
  torso.add(belt);

  // Backpack or tattered cloak for distinct silhouette
  if (role === 'explorer') {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.46, 0.22),
      mats.raiderLeather
    );
    pack.name = 'Mochila_Explorador';
    pack.position.set(0, 0.38, -0.24);
    pack.castShadow = true;
    torso.add(pack);
  } else {
    const cloak = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.82),
      mats.raiderCloak
    );
    cloak.name = 'Capa_Saqueador';
    cloak.position.set(0, 0.2, -0.24);
    cloak.rotation.x = 0.12;
    torso.add(cloak);
  }

  const head = new THREE.Group();
  head.name = 'Cabeza';
  head.position.set(0, 0.74, 0);
  torso.add(head);

  const face = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 8),
    mats.skinLiving
  );
  face.position.y = 0.15;
  face.castShadow = true;
  head.add(face);

  if (role === 'raider') {
    const hood = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.36, 7),
      mats.raiderCloak
    );
    hood.name = 'Capucha_Saqueador';
    hood.position.set(0, 0.24, -0.02);
    head.add(hood);
  } else {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mats.explorerArmor
    );
    helm.name = 'Yelmo_Explorador';
    helm.position.y = 0.18;
    head.add(helm);
  }

  const armGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.56, 7);
  const armLeft = new THREE.Group();
  armLeft.name = 'Brazo_Izq';
  armLeft.position.set(-0.33, 0.58, 0);
  const aL = new THREE.Mesh(armGeo, bodyMat);
  aL.position.y = -0.24;
  aL.castShadow = true;
  armLeft.add(aL);
  torso.add(armLeft);

  const armRight = new THREE.Group();
  armRight.name = 'Brazo_Der';
  armRight.position.set(0.33, 0.58, 0);
  const aR = new THREE.Mesh(armGeo, bodyMat);
  aR.position.y = -0.24;
  aR.castShadow = true;
  armRight.add(aR);
  torso.add(armRight);

  let prop: THREE.Group | null = null;
  if (weaponType === 'axe') {
    prop = new THREE.Group();
    prop.name = 'Hacha_Saqueador';
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6),
      mats.wood
    );
    shaft.position.y = 0.25;
    const headAxe = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.05),
      mats.wroughtIron
    );
    headAxe.position.set(0.12, 0.62, 0);
    prop.add(shaft, headAxe);
    prop.position.set(0, -0.46, 0.08);
    prop.rotation.x = Math.PI * 0.38;
    armRight.add(prop);
    armRight.rotation.x = -0.4;
  } else if (weaponType === 'pick') {
    prop = new THREE.Group();
    prop.name = 'Pico_Saqueador';
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.95, 6),
      mats.wood
    );
    shaft.position.y = 0.28;
    const headPick = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.07, 0.06),
      mats.wroughtIron
    );
    headPick.position.set(0, 0.72, 0);
    prop.add(shaft, headPick);
    prop.position.set(0, -0.46, 0.08);
    prop.rotation.x = Math.PI * 0.42;
    armRight.add(prop);
    armRight.rotation.x = -0.35;
  } else if (weaponType === 'spear') {
    prop = new THREE.Group();
    prop.name = 'Lanza_Guardia';
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 1.9, 6),
      mats.wood
    );
    shaft.position.y = 0.45;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.28, 5),
      mats.explorerArmor
    );
    tip.position.y = 1.48;
    prop.add(shaft, tip);
    prop.position.set(0, -0.45, 0.14);
    prop.rotation.x = 0.12;
    armRight.add(prop);
    armRight.rotation.x = -0.55;
  } else if (weaponType === 'lantern') {
    prop = new THREE.Group();
    prop.name = 'Farol_Explorador';
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6),
      mats.wroughtIron
    );
    rod.position.y = -0.1;
    const cage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6),
      mats.lanternGlow
    );
    cage.position.y = -0.26;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.1, 6),
      mats.wroughtIron
    );
    cap.position.y = -0.12;
    prop.add(rod, cage, cap);
    prop.position.set(0, -0.48, 0.14);
    armRight.add(prop);
    armRight.rotation.x = -0.95;
  } else if (weaponType === 'scroll') {
    prop = new THREE.Group();
    prop.name = 'Pergamino_Explorador';
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.02, 0.28),
      mats.parchment
    );
    prop.add(sheet);
    prop.position.set(0, -0.46, 0.24);
    armLeft.rotation.x = -0.75;
    armRight.rotation.x = -0.75;
    armRight.add(prop);
  }

  return {
    group,
    role,
    torso,
    head,
    armLeft,
    armRight,
    legLeft,
    legRight,
    prop,
    phase,
  };
}

export function buildCharactersGroup(mats: CryptMaterialSet): {
  group: THREE.Group;
  characters: HumanoidCharacterHandles[];
} {
  const group = new THREE.Group();
  group.name = 'Personajes_Saqueadores_Exploradores';

  const characters: HumanoidCharacterHandles[] = [
    // Raider 1: crouching/examining the open loot chest at the camp
    buildHumanoidBase(
      'Saqueador_Cofre',
      'raider',
      mats,
      'axe',
      -4.7,
      4.1,
      0.85,
      0.2
    ),
    // Raider 2: warming/guarding near the campfire & supplies
    buildHumanoidBase(
      'Saqueador_Fogata',
      'raider',
      mats,
      'pick',
      -2.2,
      6.4,
      -2.3,
      1.4
    ),
    // Raider 3: patrolling east side eyeing the stairs up toward the sarcophagus
    buildHumanoidBase(
      'Saqueador_Vigilia',
      'raider',
      mats,
      'spear',
      4.4,
      -4.6,
      -2.85,
      2.6
    ),
    // Raider 4: carrying haul near southern entry crates
    buildHumanoidBase(
      'Saqueador_Entrada',
      'raider',
      mats,
      'axe',
      -3.3,
      9.4,
      0.4,
      3.9
    ),
    // Explorer 1: holding lantern near the foot of the royal steps inspecting the awakened King!
    buildHumanoidBase(
      'Explorador_Farol',
      'explorer',
      mats,
      'lantern',
      2.4,
      -11.6,
      3.02,
      0.8
    ),
    // Explorer 2: reading ancient crypt map beside the camp cartography table
    buildHumanoidBase(
      'Explorador_Cartografo',
      'explorer',
      mats,
      'scroll',
      4.6,
      4.9,
      -0.9,
      2.1
    ),
    // Explorer 3: inspecting runic pillar inscription on west aisle
    buildHumanoidBase(
      'Explorador_Erudito',
      'explorer',
      mats,
      'lantern',
      -6.5,
      -8.8,
      -1.2,
      4.5
    ),
  ];

  characters.forEach((ch) => group.add(ch.group));
  return { group, characters };
}

export interface CampVisualHandles {
  group: THREE.Group;
  flamesGroup: THREE.Group;
  cauldron: THREE.Mesh;
}

/**
 * Builds the Raiders' & Explorers' subterranean camp in the southern-central nave:
 * stone-ring campfire, tripod cauldron, crates, barrels, open treasure chest with gold,
 * cartographer's parchment table, bedrolls, and mining tools.
 */
export function buildRaiderCamp(mats: CryptMaterialSet): CampVisualHandles {
  const group = new THREE.Group();
  group.name = 'Campamento_Saqueadores';

  // 1. Stone-ring Campfire + Crossed Logs + Tripod Cauldron at (-3.5, z=5.2)
  const fireX = -3.5;
  const fireZ = 5.2;
  const fireY = groundHeightAt(fireX, fireZ);
  const campfire = new THREE.Group();
  campfire.name = 'Fogata_Campamento';
  campfire.position.set(fireX, fireY, fireZ);

  // Ring stones
  const ringStoneGeo = new THREE.DodecahedronGeometry(0.22, 0);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const st = new THREE.Mesh(ringStoneGeo, mats.darkBasalt);
    st.position.set(Math.cos(ang) * 0.78, 0.11, Math.sin(ang) * 0.78);
    st.scale.set(1.1, 0.7, 1.0);
    campfire.add(st);
  }

  // Glowing coal bed
  const coalBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.62, 0.08, 10),
    mats.emberEmissive
  );
  coalBed.position.y = 0.04;
  campfire.add(coalBed);

  // Crossed wood logs
  const logGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.15, 7);
  [0.2, 1.25, 2.3].forEach((rotY, idx) => {
    const log = new THREE.Mesh(logGeo, mats.darkWood);
    log.position.y = 0.16;
    log.rotation.set(0.25, rotY, Math.PI * 0.44);
    log.name = `Tronco_Fogata_${idx + 1}`;
    campfire.add(log);
  });

  // Animated flame cones
  const flamesGroup = new THREE.Group();
  flamesGroup.name = 'Llamas_Fogata';
  [
    { x: 0, z: 0, r: 0.24, h: 0.78 },
    { x: -0.14, z: 0.1, r: 0.15, h: 0.52 },
    { x: 0.15, z: -0.08, r: 0.16, h: 0.55 },
  ].forEach((f, idx) => {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(f.r, f.h, 7),
      mats.torchFlame
    );
    cone.position.set(f.x, 0.18 + f.h * 0.5, f.z);
    cone.name = `Flama_${idx + 1}`;
    flamesGroup.add(cone);
  });
  campfire.add(flamesGroup);

  // Iron tripod & hanging cauldron
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.035, 1.95, 6),
      mats.wroughtIron
    );
    pole.position.set(Math.cos(ang) * 0.52, 0.9, Math.sin(ang) * 0.52);
    pole.lookAt(0, 1.82, 0);
    pole.rotateX(Math.PI * 0.5);
    campfire.add(pole);
  }
  const cauldron = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 8),
    mats.wroughtIron
  );
  cauldron.name = 'Caldero_Campamento';
  cauldron.position.y = 0.92;
  cauldron.scale.y = 0.85;
  campfire.add(cauldron);
  group.add(campfire);

  // 2. Crates & Barrels Cluster (west side & supply pile)
  const crateSpecs = [
    { x: -5.9, z: 6.2, s: 1.05, ry: 0.2 },
    { x: -6.2, z: 7.4, s: 0.85, ry: -0.3 },
    { x: -5.85, z: 6.25, s: 0.72, ry: 0.5, stackY: 1.05 },
    { x: -4.2, z: 8.6, s: 0.9, ry: 0.15 },
    { x: 5.5, z: 6.5, s: 0.95, ry: -0.25 },
  ];
  crateSpecs.forEach((c, idx) => {
    const crate = new THREE.Group();
    crate.name = `Caja_Suministros_${idx + 1}`;
    const baseY = groundHeightAt(c.x, c.z) + (c.stackY ?? 0);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(c.s, c.s, c.s),
      mats.wood
    );
    body.position.y = c.s * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    crate.add(body);

    const ironBands = new THREE.Mesh(
      new THREE.BoxGeometry(c.s * 1.02, c.s * 0.14, c.s * 1.02),
      mats.wroughtIron
    );
    ironBands.position.y = c.s * 0.5;
    crate.add(ironBands);

    if (!c.stackY) {
      crate.add(makeShadowDecal(mats, c.s * 0.85));
    }
    crate.position.set(c.x, baseY, c.z);
    crate.rotation.y = c.ry;
    group.add(crate);
  });

  // Wooden Barrels
  const barrelPositions: [number, number][] = [
    [-4.9, 7.6],
    [-4.1, 7.5],
    [6.1, 5.4],
  ];
  barrelPositions.forEach(([bx, bz], idx) => {
    const barrel = new THREE.Group();
    barrel.name = `Barril_${idx + 1}`;
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.34, 0.92, 10),
      mats.darkWood
    );
    body.position.y = 0.46;
    body.castShadow = true;
    barrel.add(body);

    [0.2, 0.72].forEach((hy) => {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.025, 6, 12),
        mats.wroughtIron
      );
      hoop.rotation.x = Math.PI * 0.5;
      hoop.position.y = hy;
      barrel.add(hoop);
    });

    barrel.position.set(bx, groundHeightAt(bx, bz), bz);
    group.add(barrel);
  });

  // 3. Open Iron-Bound Treasure Chest with Gold Loot at (-5.4, z=3.4)
  const chestGroup = new THREE.Group();
  chestGroup.name = 'Cofre_Botin';
  const chestX = -5.4;
  const chestZ = 3.4;
  chestGroup.position.set(chestX, groundHeightAt(chestX, chestZ), chestZ);
  chestGroup.rotation.y = 0.52;
  chestGroup.add(makeShadowDecal(mats, 0.9));

  const chestBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.62, 0.76),
    mats.darkWood
  );
  chestBody.position.y = 0.31;
  chestBody.castShadow = true;
  chestGroup.add(chestBody);

  const chestTrim = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.14, 0.8),
    mats.tarnishedBrass
  );
  chestTrim.position.y = 0.56;
  chestGroup.add(chestTrim);

  // Open lid tilted backward
  const chestLid = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.24, 0.76),
    mats.darkWood
  );
  chestLid.position.set(0, 0.78, -0.34);
  chestLid.rotation.x = -0.95;
  chestGroup.add(chestLid);

  // Spilled Gold Coins & Goblets
  const goldPile = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.38, 1),
    mats.goldLoot
  );
  goldPile.position.set(0, 0.58, 0.02);
  goldPile.scale.set(1.4, 0.45, 0.85);
  chestGroup.add(goldPile);

  const goblet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.06, 0.24, 8),
    mats.goldLoot
  );
  goblet.position.set(0.75, 0.12, 0.42);
  chestGroup.add(goblet);
  group.add(chestGroup);

  // 4. Explorers' Cartography Table (East side of camp: x=3.8, z=5.5)
  const tableGroup = new THREE.Group();
  tableGroup.name = 'Mesa_Cartografia';
  const tx = 3.8;
  const tz = 5.5;
  tableGroup.position.set(tx, groundHeightAt(tx, tz), tz);
  tableGroup.rotation.y = -0.32;
  tableGroup.add(makeShadowDecal(mats, 1.2));

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.1, 1.15),
    mats.wood
  );
  tableTop.position.y = 0.86;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  [
    [-0.8, -0.45],
    [0.8, -0.45],
    [-0.8, 0.45],
    [0.8, 0.45],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.84, 0.1),
      mats.darkWood
    );
    leg.position.set(lx, 0.42, lz);
    tableGroup.add(leg);
  });

  // Unrolled Crypt Map Parchment & Brass Lantern on Table
  const mapSheet = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.02, 0.78),
    mats.parchment
  );
  mapSheet.name = 'Mapa_Pergamino';
  mapSheet.position.set(-0.1, 0.92, 0);
  mapSheet.rotation.y = 0.08;
  tableGroup.add(mapSheet);

  const tableLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.1, 0.24, 6),
    mats.lanternGlow
  );
  tableLantern.name = 'Farol_Mesa';
  tableLantern.position.set(0.65, 1.03, -0.25);
  tableGroup.add(tableLantern);
  group.add(tableGroup);

  // 5. Bedrolls & Lantern Stakes
  [
    { x: -1.1, z: 7.4, ry: 0.4 },
    { x: 0.6, z: 7.8, ry: -0.2 },
  ].forEach((br, idx) => {
    const roll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 1.65, 8),
      mats.raiderCloak
    );
    roll.name = `Saco_Dormir_${idx + 1}`;
    roll.position.set(br.x, groundHeightAt(br.x, br.z) + 0.16, br.z);
    roll.rotation.set(Math.PI * 0.5, 0, br.ry);
    roll.scale.set(1.2, 1, 0.65);
    group.add(roll);
  });

  return { group, flamesGroup, cauldron };
}

export interface CryptMagicAltarHandles {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  runicPlane: THREE.Mesh;
  wispsGroup: THREE.Group;
  crystalPillars: THREE.Mesh[];
  applySpellDetail: (spellDetail: Quality3Level) => void;
}

/**
 * Builds the necrotic ritual magic circle & floating soul crystals around
 * the Fallen King's sarcophagus, dynamically scaled by spellDetail.
 */
export function buildNecroticMagicAltar(
  mats: CryptMaterialSet,
  initialSpellDetail: Quality3Level
): CryptMagicAltarHandles {
  const group = new THREE.Group();
  group.name = 'Altar_Magia_Necrotica';

  const daisY = groundHeightAt(0, -19.2);
  group.position.set(0, daisY, -19.2);

  const runicPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(7.8, 7.8),
    mats.runeDecal
  );
  runicPlane.name = 'Circulo_Runico_Suelo';
  runicPlane.rotation.x = -Math.PI / 2;
  runicPlane.position.y = 0.025;
  runicPlane.renderOrder = 2;
  group.add(runicPlane);

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.85, 0.032, 6, 48),
    mats.necroticEmissive
  );
  outerRing.name = 'Anillo_Magico_Exterior';
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.42;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.028, 6, 36),
    mats.necroticEmissive
  );
  innerRing.name = 'Anillo_Magico_Interior';
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 1.48;
  group.add(innerRing);

  const crystalPillars: THREE.Mesh[] = [];
  const crystalPositions: [number, number][] = [
    [-3.1, -2.5],
    [3.1, -2.5],
    [-3.1, 2.5],
    [3.1, 2.5],
  ];
  crystalPositions.forEach(([cx, cz], idx) => {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 0.9, 6),
      mats.darkBasalt
    );
    pedestal.name = `Pedestal_Cristal_${idx + 1}`;
    pedestal.position.set(cx, 0.45, cz);
    pedestal.castShadow = true;
    group.add(pedestal);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      mats.necroticEmissive
    );
    crystal.name = `Cristal_Necrotico_${idx + 1}`;
    crystal.scale.set(0.75, 1.9, 0.75);
    crystal.position.set(cx, 1.48, cz);
    group.add(crystal);
    crystalPillars.push(crystal);
  });

  const wispsGroup = new THREE.Group();
  wispsGroup.name = 'Espirales_Almas';
  const wispGeo = new THREE.SphereGeometry(0.08, 8, 8);
  for (let i = 0; i < 6; i++) {
    const wisp = new THREE.Mesh(wispGeo, mats.necroticEmissive);
    wisp.name = `Alma_Errante_${i + 1}`;
    const ang = (i / 6) * Math.PI * 2;
    wisp.position.set(Math.cos(ang) * 1.9, 1.1 + (i % 3) * 0.4, Math.sin(ang) * 1.9);
    wispsGroup.add(wisp);
  }
  group.add(wispsGroup);

  const applySpellDetail = (spellDetail: Quality3Level) => {
    runicPlane.visible = true;
    outerRing.visible = spellDetail !== 'Bajo';
    innerRing.visible = spellDetail === 'Alto';
    wispsGroup.visible = spellDetail !== 'Bajo';
    crystalPillars.forEach((c) => {
      c.visible = true;
    });
  };
  applySpellDetail(initialSpellDetail);

  return {
    group,
    outerRing,
    innerRing,
    runicPlane,
    wispsGroup,
    crystalPillars,
    applySpellDetail,
  };
}
