import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const MODEL_FILES = [
  "char_f1.glb",
  "char_f2.glb",
  "char_f3.glb",
  "char_f4.glb",
  "char_f5.glb",
  "char_m1.glb",
  "char_m2.glb",
  "char_m3.glb",
  "char_m4.glb",
  "char_m5.glb"
];

class SmartAssetLoader {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map(); // filename -> Promise<gltf | null>
  }

  async tryLoadGLB(chibiType) {
    const filename = MODEL_FILES[chibiType % MODEL_FILES.length];
    const url = `./assets/models/${filename}`;

    if (this.cache.has(url)) {
      return this.cache.get(url);
    }

    const promise = (async () => {
      try {
        const res = await fetch(url, { method: "HEAD" });
        if (!res.ok) return null;
        return await new Promise((resolve) => {
          this.loader.load(
            url,
            (gltf) => resolve(gltf),
            undefined,
            () => resolve(null)
          );
        });
      } catch {
        return null;
      }
    })();

    this.cache.set(url, promise);
    return promise;
  }

  /**
   * Attaches a cloned GLB model + AnimationMixer if available in ./assets/models/
   */
  async attachIfAvailable(chibiType, targetRoot, onAttach) {
    const gltf = await this.tryLoadGLB(chibiType);
    if (!gltf) return null;

    const model = gltf.scene.clone(true);
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    // Normalize scale to ~1.5m height
    const box = new THREE.Box3().setFromObject(model);
    const height = Math.max(0.1, box.max.y - box.min.y);
    const scale = 1.55 / height;
    model.scale.setScalar(scale);

    let mixer = null;
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      const action = mixer.clipAction(gltf.animations[0]);
      action.play();
    }

    onAttach?.(model, mixer);
    return { model, mixer };
  }
}

export const assetLoader = new SmartAssetLoader();
