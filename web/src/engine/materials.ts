import * as THREE from 'three';
import type { TextureLibrary } from './textures';

export interface MaterialLibrary {
  metalGold: THREE.MeshStandardMaterial;
  metalChrome: THREE.MeshStandardMaterial;
  metalDark: THREE.MeshStandardMaterial;
  skinTone: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  glassWindshield: THREE.MeshPhysicalMaterial;
  glassNeon: THREE.MeshPhysicalMaterial;
  hazard: THREE.MeshStandardMaterial;
  crate: THREE.MeshStandardMaterial;
  cityBuilding: THREE.MeshStandardMaterial;
  cyberBuilding: THREE.MeshStandardMaterial;
  billboard: THREE.MeshBasicMaterial;
  coin: THREE.MeshStandardMaterial;
  diamond: THREE.MeshPhysicalMaterial;
  trainBody: THREE.MeshStandardMaterial;
  roadByBiome: (biome: string, fallbackColor: string) => THREE.MeshStandardMaterial;
}

export function createMaterialLibrary(textures: TextureLibrary): MaterialLibrary {
  return {
    metalGold: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.9,
      roughness: 0.16,
      envMapIntensity: 1.4
    }),
    metalChrome: new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.94,
      roughness: 0.14,
      envMapIntensity: 1.5
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.85,
      roughness: 0.28,
      normalMap: textures.panelNormal
    }),
    skinTone: new THREE.MeshStandardMaterial({
      color: '#f4c7a1',
      metalness: 0.04,
      roughness: 0.64
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: '#0ea5e9',
      map: textures.waterRipple,
      normalMap: textures.waterNormal,
      roughness: 0.07,
      metalness: 0.12,
      transmission: 0.58,
      transparent: true,
      opacity: 0.84
    }),
    glassWindshield: new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.05,
      metalness: 0.1,
      transmission: 0.78,
      transparent: true,
      opacity: 0.55,
      ior: 1.5
    }),
    glassNeon: new THREE.MeshPhysicalMaterial({
      color: '#22d3ee',
      emissive: '#0891b2',
      emissiveIntensity: 0.75,
      roughness: 0.1,
      metalness: 0.15,
      transparent: true,
      opacity: 0.68
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      normalMap: textures.panelNormal,
      roughness: 0.35,
      metalness: 0.25
    }),
    crate: new THREE.MeshStandardMaterial({
      map: textures.crateWood,
      normalMap: textures.panelNormal,
      roughness: 0.65,
      metalness: 0.08
    }),
    cityBuilding: new THREE.MeshStandardMaterial({
      map: textures.cityWindows,
      normalMap: textures.panelNormal,
      roughness: 0.42,
      metalness: 0.35
    }),
    cyberBuilding: new THREE.MeshStandardMaterial({
      map: textures.cyberFacade,
      normalMap: textures.panelNormal,
      emissive: '#082f49',
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.82
    }),
    billboard: new THREE.MeshBasicMaterial({
      map: textures.billboardTex
    }),
    coin: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      map: textures.coinFace,
      emissive: '#b45309',
      emissiveIntensity: 0.25,
      metalness: 0.88,
      roughness: 0.16
    }),
    diamond: new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.65,
      roughness: 0.05,
      metalness: 0.2,
      transmission: 0.68,
      transparent: true,
      opacity: 0.92
    }),
    trainBody: new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      normalMap: textures.panelNormal,
      metalness: 0.78,
      roughness: 0.22
    }),
    roadByBiome(biome: string, fallbackColor: string) {
      const map =
        biome === 'aicity'
          ? textures.roadCyber
          : biome === 'city'
            ? textures.roadCity
            : biome === 'mountains'
              ? textures.roadIce
              : textures.roadForest;
      return new THREE.MeshStandardMaterial({
        color: fallbackColor,
        map,
        normalMap: textures.roadNormal,
        roughness: biome === 'mountains' ? 0.28 : 0.68,
        metalness: biome === 'aicity' ? 0.38 : 0.1
      });
    }
  };
}
