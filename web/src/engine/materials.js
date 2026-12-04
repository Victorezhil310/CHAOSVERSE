import * as THREE from 'three';

/**
 * Shared PBR material library explicitly covering Metal, Skin, Water, Glass, and biome surfaces.
 */
export function createMaterialLibrary(textures) {
  return {
    metalGold: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.88,
      roughness: 0.2
    }),
    metalChrome: new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.92,
      roughness: 0.16
    }),
    metalDark: new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.8,
      roughness: 0.3
    }),
    skinTone: new THREE.MeshStandardMaterial({
      color: '#f4c7a1',
      metalness: 0.04,
      roughness: 0.68
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: '#0ea5e9',
      map: textures.waterRipple,
      roughness: 0.08,
      metalness: 0.1,
      transmission: 0.55,
      transparent: true,
      opacity: 0.82
    }),
    glassWindshield: new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.06,
      metalness: 0.12,
      transmission: 0.72,
      transparent: true,
      opacity: 0.58
    }),
    glassNeon: new THREE.MeshPhysicalMaterial({
      color: '#22d3ee',
      emissive: '#0891b2',
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.15,
      transparent: true,
      opacity: 0.62
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.38,
      metalness: 0.2
    }),
    crate: new THREE.MeshStandardMaterial({
      map: textures.crateWood,
      roughness: 0.65,
      metalness: 0.08
    }),
    cityBuilding: new THREE.MeshStandardMaterial({
      map: textures.cityWindows,
      roughness: 0.45,
      metalness: 0.25
    }),
    cyberBuilding: new THREE.MeshStandardMaterial({
      map: textures.cyberFacade,
      roughness: 0.25,
      metalness: 0.75
    }),
    coin: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      map: textures.coinFace,
      metalness: 0.86,
      roughness: 0.18
    }),
    roadByBiome(biome, fallbackColor) {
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
        roughness: biome === 'mountains' ? 0.32 : 0.72,
        metalness: biome === 'aicity' ? 0.35 : 0.08
      });
    }
  };
}
