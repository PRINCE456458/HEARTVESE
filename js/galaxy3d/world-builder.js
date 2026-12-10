/**
 * HEARTVERSE: The Lost Galaxy — 3D World Builder
 * Builds lighting, fog, galaxy skybox, planets, islands, waterfalls, stars, puzzles, obstacles, treasures, and portals.
 */

export function buildLevelWorld(THREE, scene, level, quality = 'high') {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  scene.background = new THREE.Color(level.skyBottom);
  scene.fog = new THREE.FogExp2(level.fogColor, level.fogDensity);

  // Lighting
  const hemi = new THREE.HemisphereLight(level.ambientSky, level.ambientGround, 0.95);
  worldGroup.add(hemi);

  const sun = new THREE.DirectionalLight(level.sunColor, 1.25);
  sun.position.set(22, 38, 18);
  if (quality === 'high') {
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 120;
    const d = 46;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
  }
  worldGroup.add(sun);

  // Background Starfield + Distant Galaxy Disk
  const starCount = quality === 'high' ? 1400 : 650;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 90 + Math.random() * 140;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.9,
    transparent: true,
    opacity: 0.85,
  });
  const skyStars = new THREE.Points(starGeo, starMat);
  worldGroup.add(skyStars);

  // Sky Planets
  const skyPlanetMeshes = [];
  level.skyPlanets.forEach((p) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(p.x, p.y, p.z);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(p.r, 24, 20),
      new THREE.MeshStandardMaterial({
        color: p.color,
        emissive: p.color,
        emissiveIntensity: 0.25,
        roughness: 0.65,
      })
    );
    pGroup.add(sphere);
    if (p.hasRing) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(p.r * 1.35, p.r * 2.05, 42),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.35,
        })
      );
      ring.rotation.x = Math.PI * 0.38;
      ring.rotation.y = 0.25;
      pGroup.add(ring);
    }
    worldGroup.add(pGroup);
    skyPlanetMeshes.push(pGroup);
  });

  // Platforms (with collision boxes)
  const colliders = [];
  const topMat = new THREE.MeshStandardMaterial({
    color: level.islandTopColor,
    roughness: 0.72,
    metalness: 0.08,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: level.islandSideColor,
    roughness: 0.85,
  });
  const secretMat = new THREE.MeshStandardMaterial({
    color: 0x5c2b7a,
    emissive: level.accentColor,
    emissiveIntensity: 0.15,
    roughness: 0.5,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: level.accentColor,
    emissive: level.accentColor,
    emissiveIntensity: 0.35,
  });

  level.platforms.forEach((plat) => {
    const group = new THREE.Group();
    group.position.set(plat.x, plat.y, plat.z);

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(plat.w, plat.h, plat.d),
      plat.type === 'secret' ? secretMat : topMat
    );
    mesh.receiveShadow = quality === 'high';
    mesh.castShadow = quality === 'high';
    group.add(mesh);

    // Underside floating rocky spire
    const under = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(plat.w, plat.d) * 0.48, Math.max(3, plat.w * 0.32), 6),
      sideMat
    );
    under.rotation.x = Math.PI;
    under.position.y = -plat.h * 0.5 - Math.max(1.5, plat.w * 0.16);
    group.add(under);

    // Rim accent edge
    const rim = new THREE.Mesh(new THREE.BoxGeometry(plat.w + 0.14, 0.16, plat.d + 0.14), trimMat);
    rim.position.y = plat.h * 0.5 - 0.07;
    group.add(rim);

    // Scenic crystals/pillars on corners of main/sanctum platforms
    if (plat.type === 'main' || plat.type === 'sanctum' || plat.type === 'crystal') {
      const crystalMat = new THREE.MeshStandardMaterial({
        color: level.accentColor,
        emissive: level.accentColor,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const corners = [
        [-plat.w * 0.42, -plat.d * 0.42],
        [plat.w * 0.42, -plat.d * 0.42],
      ];
      corners.forEach(([cx, cz]) => {
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 5), crystalMat);
        spire.position.set(cx, plat.h * 0.5 + 1.0, cz);
        spire.castShadow = quality === 'high';
        group.add(spire);
      });
    }

    worldGroup.add(group);
    colliders.push({
      minX: plat.x - plat.w * 0.5,
      maxX: plat.x + plat.w * 0.5,
      minZ: plat.z - plat.d * 0.5,
      maxZ: plat.z + plat.d * 0.5,
      topY: plat.y + plat.h * 0.5,
      bottomY: plat.y - plat.h * 0.5,
    });
  });

  // Animated Waterfall
  let waterfallObj = null;
  if (level.waterfall) {
    const wf = level.waterfall;
    const wfGroup = new THREE.Group();
    wfGroup.position.set(wf.x, wf.y, wf.z);

    const stream = new THREE.Mesh(
      new THREE.PlaneGeometry(wf.width, wf.height),
      new THREE.MeshBasicMaterial({
        color: wf.color,
        transparent: true,
        opacity: 0.58,
        side: THREE.DoubleSide,
      })
    );
    stream.position.y = -wf.height * 0.5 + 0.5;
    wfGroup.add(stream);

    const pCount = quality === 'high' ? 90 : 40;
    const pArr = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pArr[i * 3] = (Math.random() - 0.5) * wf.width;
      pArr[i * 3 + 1] = -Math.random() * wf.height;
      pArr[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.85 });
    const wfPoints = new THREE.Points(pGeo, pMat);
    wfGroup.add(wfPoints);

    worldGroup.add(wfGroup);
    waterfallObj = { wfPoints, height: wf.height, stream };
  }

  // Collectible Magical Stars (10 per level)
  const starGeoMesh = new THREE.OctahedronGeometry(0.55, 0);
  const starMatGlow = new THREE.MeshStandardMaterial({
    color: 0xf7d08a,
    emissive: 0xffc857,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.4,
  });
  const starEntities = level.stars.map((s, idx) => {
    const g = new THREE.Group();
    g.position.set(s.x, s.y, s.z);
    const mesh = new THREE.Mesh(starGeoMesh, starMatGlow);
    mesh.castShadow = quality === 'high';
    g.add(mesh);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.55 })
    );
    g.add(ring);
    worldGroup.add(g);
    return { index: idx, basePos: { ...s }, group: g, mesh, ring, collected: false };
  });

  // Environmental Puzzle Pedestals
  const puzzleEntities = level.puzzles.map((pz) => {
    const g = new THREE.Group();
    g.position.set(pz.x, pz.y, pz.z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.95, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x2c1b4d, roughness: 0.6 })
    );
    g.add(base);

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x5c4d7d,
      emissive: 0x3a2c5e,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    });
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), orbMat);
    orb.position.y = 1.05;
    g.add(orb);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 8, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: level.accentColor,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = 4.3;
    g.add(beam);

    worldGroup.add(g);
    return { ...pz, group: g, orb, orbMat, beam, activated: false };
  });

  // Moving Obstacles
  const obstacleEntities = level.obstacles.map((ob) => {
    const g = new THREE.Group();
    g.position.set(ob.x, ob.y, ob.z);
    const sphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(ob.radius, 0),
      new THREE.MeshStandardMaterial({
        color: ob.color,
        emissive: ob.color,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    g.add(sphere);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(ob.radius * 1.25, 0.05, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })
    );
    halo.rotation.x = Math.PI * 0.5;
    g.add(halo);
    worldGroup.add(g);
    return { ...ob, group: g, sphere, phase: Math.random() * Math.PI * 2 };
  });

  // Hidden Treasure Chest
  let treasureEntity = null;
  if (level.treasure) {
    const tr = level.treasure;
    const g = new THREE.Group();
    g.position.set(tr.x, tr.y, tr.z);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.75, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x61326e, metalness: 0.4, roughness: 0.4 })
    );
    box.position.y = 0.38;
    g.add(box);

    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.24, 0.96),
      new THREE.MeshStandardMaterial({
        color: 0xf7d08a,
        emissive: 0xf7d08a,
        emissiveIntensity: 0.35,
      })
    );
    lid.position.y = 0.85;
    g.add(lid);

    const glow = new THREE.PointLight(0xf7d08a, 1.0, 8);
    glow.position.y = 1.4;
    g.add(glow);

    worldGroup.add(g);
    treasureEntity = { ...tr, group: g, lid, opened: false };
  }

  // Exit Portal
  const p = level.portal;
  const portalGroup = new THREE.Group();
  portalGroup.position.set(p.x, p.y, p.z);

  const ringOuterMat = new THREE.MeshStandardMaterial({
    color: level.portalColor,
    emissive: level.portalColor,
    emissiveIntensity: 0.3,
    roughness: 0.2,
  });
  const portalRingOuter = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.2, 12, 42), ringOuterMat);
  portalRingOuter.position.y = 2.4;
  portalGroup.add(portalRingOuter);

  const portalRingInner = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.1, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })
  );
  portalRingInner.position.y = 2.4;
  portalGroup.add(portalRingInner);

  const portalCoreMat = new THREE.MeshBasicMaterial({
    color: level.portalColor,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
  });
  const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), portalCoreMat);
  portalCore.position.y = 2.4;
  portalGroup.add(portalCore);

  const portalLight = new THREE.PointLight(level.portalColor, 0.6, 16);
  portalLight.position.y = 2.5;
  portalGroup.add(portalLight);
  worldGroup.add(portalGroup);

  return {
    worldGroup,
    colliders,
    starEntities,
    puzzleEntities,
    obstacleEntities,
    treasureEntity,
    portal: {
      pos: p,
      group: portalGroup,
      ringOuter: portalRingOuter,
      ringInner: portalRingInner,
      core: portalCore,
      coreMat,
      ringOuterMat,
      light: portalLight,
      unlocked: false,
    },
    update(dt, time) {
      skyStars.rotation.y += dt * 0.008;
      skyPlanetMeshes.forEach((pm, i) => {
        pm.rotation.y += dt * (0.04 + i * 0.02);
      });

      if (waterfallObj) {
        const pos = waterfallObj.wfPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let py = pos.getY(i) - dt * 11;
          if (py < -waterfallObj.height) py = 0;
          pos.setY(i, py);
        }
        pos.needsUpdate = true;
      }

      starEntities.forEach((s) => {
        if (s.collected) return;
        s.group.position.y = s.basePos.y + Math.sin(time * 2.5 + s.index) * 0.22;
        s.mesh.rotation.y += dt * 2.0;
        s.ring.rotation.x += dt * 1.4;
        s.ring.rotation.y += dt * 1.1;
      });

      puzzleEntities.forEach((pz) => {
        pz.orb.rotation.y += dt * (pz.activated ? 3.2 : 0.9);
        pz.orb.position.y = 1.05 + Math.sin(time * 2.2) * 0.08;
      });

      obstacleEntities.forEach((ob) => {
        const offset = Math.sin(time * ob.speed + ob.phase) * ob.range;
        ob.group.position[ob.axis] = ob[ob.axis] + offset;
        ob.sphere.rotation.x += dt * 2.2;
        ob.sphere.rotation.y += dt * 2.6;
      });

      portalRingOuter.rotation.z += dt * (this.portal.unlocked ? 1.5 : 0.25);
      portalRingInner.rotation.z -= dt * (this.portal.unlocked ? 2.1 : 0.4);
    },
    dispose() {
      scene.remove(worldGroup);
      worldGroup.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
