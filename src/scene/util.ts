import * as THREE from 'three';

export function castShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

export function finish(root: THREE.Object3D): void {
  castShadows(root);
}

export function instances(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  positions: THREE.Vector3Tuple[],
  rotationY = 0,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, positions.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotationY);
  const one = new THREE.Vector3(1, 1, 1);
  positions.forEach((p, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...p), q, one)));
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
