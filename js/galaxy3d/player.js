/**
 * HEARTVERSE: The Lost Galaxy — Third-Person 3D Player Character & Animation Rig
 */

export function createPlayerCharacter(THREE, accentHex = '#f4a7c1') {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x2b194d,
    roughness: 0.45,
    metalness: 0.2,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf8e8ff,
    roughness: 0.5,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    color: 0x6b3fa0,
    emissive: 0x2a104a,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.6,
  });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.72, 12), suitMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  rig.add(torso);

  // Glowing Heart Core on chest
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), trimMat);
  core.position.set(0, 1.08, 0.29);
  rig.add(core);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Visor / Starlight Eyes
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.12), trimMat);
  visor.position.set(0, 0.02, 0.22);
  headGroup.add(visor);

  // Little crown/antenna
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), trimMat);
  crown.position.set(0, 0.32, 0);
  headGroup.add(crown);
  rig.add(headGroup);

  // Cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.34, -0.24);
  const capeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.88, 1, 2), capeMat);
  capeMesh.position.set(0, -0.44, -0.05);
  capeMesh.rotation.x = 0.18;
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);
  rig.add(capePivot);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.56, 8);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.4, 1.3, 0);
  const leftArm = new THREE.Mesh(armGeo, suitMat);
  leftArm.position.y = -0.24;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  rig.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.4, 1.3, 0);
  const rightArm = new THREE.Mesh(armGeo, suitMat);
  rightArm.position.y = -0.24;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);
  rig.add(rightArmPivot);

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.1, 0.08, 0.62, 8);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.15, 0.66, 0);
  const leftLeg = new THREE.Mesh(legGeo, suitMat);
  leftLeg.position.y = -0.31;
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  rig.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.15, 0.66, 0);
  const rightLeg = new THREE.Mesh(legGeo, suitMat);
  rightLeg.position.y = -0.31;
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  rig.add(rightLegPivot);

  // Subtle personal aura light
  const playerLight = new THREE.PointLight(new THREE.Color(accentHex), 0.7, 6);
  playerLight.position.set(0, 1.4, 0.3);
  rig.add(playerLight);

  let animTime = 0;
  let interactTimer = 0;

  return {
    root,
    triggerInteract() {
      interactTimer = 0.55;
    },
    setAccent(hex) {
      trimMat.color.set(hex);
      trimMat.emissive.set(hex);
      playerLight.color.set(hex);
    },
    update(dt, state) {
      animTime += dt;
      if (interactTimer > 0) interactTimer = Math.max(0, interactTimer - dt);

      const { speed, grounded, running } = state;
      const lerp = Math.min(1, dt * 12);

      core.rotation.y += dt * 2.2;

      if (interactTimer > 0) {
        // Interact reach animation
        rightArmPivot.rotation.x += (-1.9 - rightArmPivot.rotation.x) * lerp;
        leftArmPivot.rotation.x += (-0.4 - leftArmPivot.rotation.x) * lerp;
        rig.position.y += (Math.sin(interactTimer * 10) * 0.06 - rig.position.y) * lerp;
      } else if (!grounded) {
        // Jump pose
        leftArmPivot.rotation.x += (-1.3 - leftArmPivot.rotation.x) * lerp;
        rightArmPivot.rotation.x += (-1.3 - rightArmPivot.rotation.x) * lerp;
        leftLegPivot.rotation.x += (0.45 - leftLegPivot.rotation.x) * lerp;
        rightLegPivot.rotation.x += (-0.35 - rightLegPivot.rotation.x) * lerp;
        capePivot.rotation.x += (0.75 - capePivot.rotation.x) * lerp;
        rig.rotation.x += (0.08 - rig.rotation.x) * lerp;
      } else if (speed > 0.35) {
        // Walk or Run cycle
        const freq = running ? 13.5 : 8.5;
        const amp = running ? 0.95 : 0.6;
        const swing = Math.sin(animTime * freq) * amp;
        leftLegPivot.rotation.x += (swing - leftLegPivot.rotation.x) * lerp;
        rightLegPivot.rotation.x += (-swing - rightLegPivot.rotation.x) * lerp;
        leftArmPivot.rotation.x += (-swing * 0.85 - leftArmPivot.rotation.x) * lerp;
        rightArmPivot.rotation.x += (swing * 0.85 - rightArmPivot.rotation.x) * lerp;
        rig.position.y += (Math.abs(Math.cos(animTime * freq)) * (running ? 0.12 : 0.06) - rig.position.y) * lerp;
        rig.rotation.x += ((running ? 0.16 : 0.06) - rig.rotation.x) * lerp;
        capePivot.rotation.x += ((running ? 0.68 : 0.36) + Math.sin(animTime * freq) * 0.14 - capePivot.rotation.x) * lerp;
      } else {
        // Idle breathing
        const breathe = Math.sin(animTime * 2.4);
        leftLegPivot.rotation.x += (0 - leftLegPivot.rotation.x) * lerp;
        rightLegPivot.rotation.x += (0 - rightLegPivot.rotation.x) * lerp;
        leftArmPivot.rotation.x += (breathe * 0.06 - leftArmPivot.rotation.x) * lerp;
        rightArmPivot.rotation.x += (-breathe * 0.06 - rightArmPivot.rotation.x) * lerp;
        rig.position.y += (breathe * 0.035 - rig.position.y) * lerp;
        rig.rotation.x += (0 - rig.rotation.x) * lerp;
        capePivot.rotation.x += (0.16 + breathe * 0.06 - capePivot.rotation.x) * lerp;
      }
    },
  };
}
