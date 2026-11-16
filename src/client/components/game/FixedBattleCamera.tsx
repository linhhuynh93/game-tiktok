import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";

const CAM_POS = new THREE.Vector3(0, 32, 18);
const LOOK = new THREE.Vector3(0, 0, 0);
const FIT_WIDTH = 24;

export function FixedBattleCamera() {
  const { camera, size } = useThree();

  useLayoutEffect(() => {
    const cam =
      camera instanceof THREE.OrthographicCamera
        ? camera
        : null;
    if (!cam) return;
    const aspect = size.width / size.height;
    const halfH = FIT_WIDTH / (2 * aspect);
    cam.left = -FIT_WIDTH / 2;
    cam.right = FIT_WIDTH / 2;
    cam.top = halfH;
    cam.bottom = -halfH;
    cam.position.copy(CAM_POS);
    cam.lookAt(LOOK);
    cam.near = 0.1;
    cam.far = 200;
    cam.updateProjectionMatrix();
  }, [camera, size.height, size.width]);

  return null;
}