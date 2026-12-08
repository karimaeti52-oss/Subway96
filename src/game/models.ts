import * as THREE from 'three';
import {
  BARRIER_HIGH_BOTTOM,
  BARRIER_HIGH_TOP,
  BARRIER_LOW_HEIGHT,
  BoardSkin,
  LANE_POSITIONS,
  LANE_WIDTH,
  PowerupKind,
  RAMP_LENGTH,
  RunnerSkin,
  TRAIN_HEIGHT,
  TRAIN_LENGTH,
  TRAIN_WIDTH,
} from './types';
import { ProceduralTextureSet } from './textures';

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  backpack: THREE.Group;
  jetpackGroup: THREE.Group;
  hoverboardGroup: THREE.Group;
  bootsGlowLeft: THREE.Mesh;
  bootsGlowRight: THREE.Mesh;
  jacketMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  boardDeckMat: THREE.MeshStandardMaterial;
  boardGlowMat: THREE.MeshBasicMaterial;
}

export function createRunnerModel(
  skin: RunnerSkin,
  board: BoardSkin,
): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: skin.jacketColor,
    roughness: 0.55,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    roughness: 0.35,
    metalness: 0.2,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: skin.capColor,
    roughness: 0.5,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: skin.pantsColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c27d,
    roughness: 0.6,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.85,
  });

  // Torso (Hooded Jacket)
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.64, 0.32),
    jacketMat,
  );
  torso.position.y = 1.05;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Chest stripe accent
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.12, 0.34),
    accentMat,
  );
  stripe.position.y = 1.1;
  bodyPivot.add(stripe);

  // Backpack
  const backpack = new THREE.Group();
  backpack.position.set(0, 1.08, 0.22);
  const packBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.46, 0.2),
    pantsMat,
  );
  packBody.castShadow = true;
  backpack.add(packBody);
  const packTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.08, 0.22),
    accentMat,
  );
  packTrim.position.y = 0.1;
  backpack.add(packTrim);
  bodyPivot.add(backpack);

  // Jetpack thrusters (attached to backpack, toggled when active)
  const jetpackGroup = new THREE.Group();
  jetpackGroup.visible = false;
  const jetMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.75,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  [-0.14, 0.14].forEach((tx) => {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.095, 0.52, 12),
      jetMat,
    );
    tank.position.set(tx, 0, 0.14);
    jetpackGroup.add(tank);
    const nozzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.28, 12),
      flameMat,
    );
    nozzle.rotation.x = Math.PI;
    nozzle.position.set(tx, -0.34, 0.14);
    jetpackGroup.add(nozzle);
  });
  backpack.add(jetpackGroup);

  // Head + Sunglasses + Cap
  const head = new THREE.Group();
  head.position.set(0, 1.56, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 16), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.14),
    visorMat,
  );
  shades.position.set(0, 0.02, -0.15);
  head.add(shades);

  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat,
  );
  capCrown.position.y = 0.03;
  head.add(capCrown);

  // Backwards cap brim
  const capBrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.035, 0.18),
    accentMat,
  );
  capBrim.position.set(0, 0.06, 0.22);
  capBrim.rotation.x = 0.15;
  head.add(capBrim);
  bodyPivot.add(head);

  // Articulated Arms
  const makeArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.36, 1.3, 0);
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.075, 0.48, 10),
      jacketMat,
    );
    sleeve.position.y = -0.22;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
    hand.position.y = -0.48;
    armGroup.add(hand);
    return armGroup;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Articulated Legs + Sneakers
  const makeLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.15, 0.72, 0);
    const pant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.09, 0.56, 10),
      pantsMat,
    );
    pant.position.y = -0.28;
    pant.castShadow = true;
    legGroup.add(pant);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.14, 0.32),
      shoeMat,
    );
    shoe.position.set(0, -0.62, -0.05);
    shoe.castShadow = true;
    legGroup.add(shoe);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.05, 0.34),
      accentMat,
    );
    sole.position.set(0, -0.68, -0.05);
    legGroup.add(sole);

    const bootsGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.09, 0.38),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    bootsGlow.position.set(0, -0.67, -0.05);
    bootsGlow.visible = false;
    legGroup.add(bootsGlow);

    return { legGroup, bootsGlow };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);
  const leftLeg = leftL.legGroup;
  const rightLeg = rightL.legGroup;
  bodyPivot.add(leftLeg, rightLeg);

  // Hoverboard under feet
  const hoverboardGroup = new THREE.Group();
  hoverboardGroup.visible = false;
  const boardDeckMat = new THREE.MeshStandardMaterial({
    color: board.deckColor,
    roughness: 0.25,
    metalness: 0.45,
  });
  const boardGlowMat = new THREE.MeshBasicMaterial({ color: board.glowColor });

  const boardShape = new THREE.Shape();
  boardShape.moveTo(-0.3, -0.82);
  boardShape.quadraticCurveTo(0, -1.08, 0.3, -0.82);
  boardShape.lineTo(0.32, 0.82);
  boardShape.quadraticCurveTo(0, 1.05, -0.32, 0.82);
  boardShape.closePath();

  const boardGeo = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  boardGeo.rotateX(Math.PI / 2);
  const boardDeck = new THREE.Mesh(boardGeo, boardDeckMat);
  boardDeck.position.y = 0.16;
  boardDeck.castShadow = true;
  hoverboardGroup.add(boardDeck);

  const underGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.04, 1.55),
    boardGlowMat,
  );
  underGlow.position.y = 0.06;
  hoverboardGroup.add(underGlow);
  root.add(hoverboardGroup);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    backpack,
    jetpackGroup,
    hoverboardGroup,
    bootsGlowLeft: leftL.bootsGlow,
    bootsGlowRight: rightL.bootsGlow,
    jacketMat,
    accentMat,
    capMat,
    pantsMat,
    boardDeckMat,
    boardGlowMat,
  };
}

export function applyRunnerSkin(rig: RunnerRig, skin: RunnerSkin): void {
  rig.jacketMat.color.setHex(skin.jacketColor);
  rig.accentMat.color.setHex(skin.accentColor);
  rig.capMat.color.setHex(skin.capColor);
  rig.pantsMat.color.setHex(skin.pantsColor);
}

export function applyBoardSkin(rig: RunnerRig, board: BoardSkin): void {
  rig.boardDeckMat.color.setHex(board.deckColor);
  rig.boardGlowMat.color.setHex(board.glowColor);
}

export interface GuardRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export function createGuardModel(): GuardRig {
  const root = new THREE.Group();
  const navyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.6,
    metalness: 0.1,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.65,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xe6b89c,
    roughness: 0.65,
  });

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.72, 0.4),
    navyMat,
  );
  torso.position.y = 1.08;
  torso.castShadow = true;
  root.add(torso);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.04), goldMat);
  badge.position.set(0.16, 1.2, -0.21);
  root.add(badge);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), skinMat);
  head.position.y = 1.62;
  root.add(head);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.22, 0.14, 14),
    navyMat,
  );
  cap.position.y = 1.78;
  root.add(cap);

  const capBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.225, 0.04, 14),
    goldMat,
  );
  capBand.position.y = 1.72;
  root.add(capBand);

  const makeLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
    m.position.y = -h * 0.5;
    m.castShadow = true;
    g.add(m);
    return g;
  };

  const leftArm = makeLimb(-0.44, 1.35, 0.16, 0.54, shirtMat);
  const rightArm = makeLimb(0.44, 1.35, 0.16, 0.54, shirtMat);
  const leftLeg = makeLimb(-0.18, 0.72, 0.2, 0.68, navyMat);
  const rightLeg = makeLimb(0.18, 0.72, 0.2, 0.68, navyMat);

  // Flashlight in right hand
  const torch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.04, 0.26, 8),
    goldMat,
  );
  torch.rotation.x = Math.PI / 2;
  torch.position.set(0, -0.52, -0.14);
  rightArm.add(torch);

  root.add(leftArm, rightArm, leftLeg, rightLeg);
  return { root, leftArm, rightArm, leftLeg, rightLeg };
}

export function createTrainModel(
  textures: ProceduralTextureSet,
  variant: number,
  isMoving: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const sideTex = textures.trainSide[variant % textures.trainSide.length];

  const roofColor = [0xdbeafe, 0xfee2e2, 0xd1fae5][variant % 3];
  const noseColor = [0x1e40af, 0xb91c1c, 0x047857][variant % 3];

  const sideMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sideTex,
    roughness: 0.35,
    metalness: 0.35,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.5,
    metalness: 0.25,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: noseColor,
    roughness: 0.3,
    metalness: 0.45,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.75,
    metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.85,
  });

  // 1. Undercarriage chassis
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.9, 0.38, TRAIN_LENGTH * 0.96),
    chassisMat,
  );
  chassis.position.y = 0.25;
  group.add(chassis);

  // 2. Main passenger car body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH, TRAIN_HEIGHT - 0.58, TRAIN_LENGTH - 0.6),
    [sideMat, sideMat, roofMat, chassisMat, noseMat, noseMat],
  );
  body.position.y = 0.44 + (TRAIN_HEIGHT - 0.58) * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Rounded/ribbed roof crown
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.88, 0.22, TRAIN_LENGTH - 0.8),
    roofMat,
  );
  roof.position.y = TRAIN_HEIGHT - 0.08;
  roof.receiveShadow = true;
  group.add(roof);

  // 4. Roof HVAC units
  for (const zOff of [-3.6, 0, 3.6]) {
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.22, 1.8),
      chassisMat,
    );
    hvac.position.set(0, TRAIN_HEIGHT + 0.08, zOff);
    group.add(hvac);
  }

  // 5. Front cab windshield & destination header (+Z faces the player)
  const frontZ = (TRAIN_LENGTH - 0.6) * 0.5;
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.76, 0.82, 0.12),
    glassMat,
  );
  windshield.position.set(0, TRAIN_HEIGHT * 0.68, frontZ + 0.04);
  group.add(windshield);

  // 6. Twin headlights (brighter emissive if moving express train)
  const lightMat = new THREE.MeshBasicMaterial({
    color: isMoving ? 0xfef08a : 0xfde047,
  });
  [-0.68, 0.68].forEach((lx) => {
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12),
      lightMat,
    );
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 0.95, frontZ + 0.05);
    group.add(lamp);
  });

  // 7. Express warning bar on moving trains
  if (isMoving) {
    const expressBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.16, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xf97316 }),
    );
    expressBeacon.position.set(0, TRAIN_HEIGHT - 0.3, frontZ + 0.06);
    group.add(expressBeacon);
  }

  // 8. Front cowcatcher bumper
  const bumper = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.94, 0.24, 0.35),
    chassisMat,
  );
  bumper.position.set(0, 0.42, frontZ + 0.16);
  group.add(bumper);

  return group;
}

export function createRampModel(textures: ProceduralTextureSet): THREE.Group {
  const group = new THREE.Group();
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.6,
    metalness: 0.45,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.45,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.3,
  });

  // Extruded wedge slope rising from +Z (y=0) to -Z (y=TRAIN_HEIGHT)
  const shape = new THREE.Shape();
  shape.moveTo(-RAMP_LENGTH * 0.5, 0);
  shape.lineTo(RAMP_LENGTH * 0.5, 0);
  shape.lineTo(RAMP_LENGTH * 0.5, TRAIN_HEIGHT);
  shape.closePath();

  const wedgeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: TRAIN_WIDTH,
    bevelEnabled: false,
  });
  wedgeGeo.translate(0, 0, -TRAIN_WIDTH * 0.5);
  // Rotate so +X becomes -Z (rising toward -Z)
  wedgeGeo.rotateY(Math.PI / 2);
  const wedge = new THREE.Mesh(wedgeGeo, rampMat);
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  group.add(wedge);

  // Side hazard rails
  const slopeAngle = Math.atan2(TRAIN_HEIGHT, RAMP_LENGTH);
  const slopeLen = Math.hypot(RAMP_LENGTH, TRAIN_HEIGHT);
  [-TRAIN_WIDTH * 0.47, TRAIN_WIDTH * 0.47].forEach((rx) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.16, slopeLen),
      railMat,
    );
    rail.position.set(rx, TRAIN_HEIGHT * 0.5 + 0.08, 0);
    rail.rotation.x = slopeAngle;
    group.add(rail);
  });

  // Entry warning strip at bottom +Z edge
  const entryStrip = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH * 0.96, 0.06, 0.45),
    stripeMat,
  );
  entryStrip.position.set(0, 0.04, RAMP_LENGTH * 0.45);
  group.add(entryStrip);

  return group;
}

export function createBarrierModel(
  textures: ProceduralTextureSet,
  kind: 'barrier_low' | 'barrier_high',
): THREE.Group {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.4,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.45,
    metalness: 0.1,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  if (kind === 'barrier_low') {
    [-0.95, 0.95].forEach((px) => {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.18, 0.48),
        postMat,
      );
      base.position.set(px, 0.09, 0);
      group.add(base);

      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.075, BARRIER_LOW_HEIGHT, 10),
        postMat,
      );
      post.position.set(px, BARRIER_LOW_HEIGHT * 0.5, 0);
      post.castShadow = true;
      group.add(post);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 10),
        beaconMat,
      );
      beacon.position.set(px, BARRIER_LOW_HEIGHT + 0.06, 0);
      group.add(beacon);
    });

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.48, 0.14),
      stripeMat,
    );
    board.position.y = BARRIER_LOW_HEIGHT - 0.24;
    board.castShadow = true;
    group.add(board);
  } else {
    // High overhead barrier (roll under!)
    [-1.02, 1.02].forEach((px) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.09, BARRIER_HIGH_TOP, 10),
        postMat,
      );
      post.position.set(px, BARRIER_HIGH_TOP * 0.5, 0);
      post.castShadow = true;
      group.add(post);
    });

    const overheadPanel = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, BARRIER_HIGH_TOP - BARRIER_HIGH_BOTTOM, 0.18),
      stripeMat,
    );
    overheadPanel.position.y =
      (BARRIER_HIGH_TOP + BARRIER_HIGH_BOTTOM) * 0.5;
    overheadPanel.castShadow = true;
    group.add(overheadPanel);

    const lowerLip = new THREE.Mesh(
      new THREE.BoxGeometry(2.24, 0.12, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    lowerLip.position.y = BARRIER_HIGH_BOTTOM + 0.06;
    group.add(lowerLip);
  }

  return group;
}

export function createCoinMesh(): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.88,
    emissive: 0x78350f,
    emissiveIntensity: 0.22,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    roughness: 0.18,
    metalness: 0.92,
  });

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.09, 16),
    goldMat,
  );
  disc.rotation.x = Math.PI / 2;
  group.add(disc);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.035, 8, 18),
    rimMat,
  );
  group.add(innerRing);

  return group;
}

export function createPowerupModel(kind: PowerupKind): THREE.Group {
  const group = new THREE.Group();
  const glowRingMat = new THREE.MeshBasicMaterial({
    color:
      kind === 'magnet'
        ? 0xef4444
        : kind === 'jetpack'
          ? 0xf97316
          : kind === 'multiplier'
            ? 0x38bdf8
            : kind === 'boots'
              ? 0x22c55e
              : 0xa855f7,
    transparent: true,
    opacity: 0.45,
  });
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.04, 8, 24),
    glowRingMat,
  );
  group.add(halo);

  if (kind === 'magnet') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.3,
      metalness: 0.4,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.85,
    });
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.09, 10, 18, Math.PI),
      redMat,
    );
    arc.position.y = 0.08;
    group.add(arc);
    [-0.26, 0.26].forEach((tx) => {
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.22, 0.16),
        tipMat,
      );
      tip.position.set(tx, -0.02, 0);
      group.add(tip);
    });
  } else if (kind === 'jetpack') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.3,
      metalness: 0.6,
    });
    [-0.14, 0.14].forEach((tx) => {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.12, 0.48, 12),
        bodyMat,
      );
      cyl.position.x = tx;
      group.add(cyl);
    });
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.18, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6 }),
    );
    group.add(bridge);
  } else if (kind === 'multiplier') {
    const starMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.2,
      metalness: 0.7,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
    });
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), starMat);
    group.add(oct);
  } else if (kind === 'boots') {
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.35,
      metalness: 0.25,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.3,
    });
    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.36, 0.44),
      bootMat,
    );
    group.add(boot);
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.1, 0.48),
      soleMat,
    );
    sole.position.y = -0.2;
    group.add(sole);
  } else {
    // Hoverboard pickup
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      roughness: 0.25,
      metalness: 0.55,
    });
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.08, 0.75),
      deckMat,
    );
    deck.rotation.set(0.35, 0.3, 0.2);
    group.add(deck);
  }

  return group;
}

export const TRACK_CHUNK_LENGTH = 36;

export function createTrackChunk(
  textures: ProceduralTextureSet,
  chunkIndex: number,
): THREE.Group {
  const group = new THREE.Group();

  // 1. Gravel ballast bed spanning all 3 lanes
  const bedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.trackBed,
    roughness: 0.9,
    metalness: 0.05,
  });
  const bed = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_WIDTH * 3 + 1.4, TRACK_CHUNK_LENGTH),
    bedMat,
  );
  bed.rotation.x = -Math.PI / 2;
  bed.receiveShadow = true;
  group.add(bed);

  // 2. Six steel rails (2 per lane)
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.85,
  });
  const railGeo = new THREE.BoxGeometry(0.08, 0.07, TRACK_CHUNK_LENGTH);
  ([-1, 0, 1] as const).forEach((lane) => {
    const cx = LANE_POSITIONS[lane];
    [-0.68, 0.68].forEach((offset) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(cx + offset, 0.035, 0);
      group.add(rail);
    });
  });

  // 3. Left & Right concrete station platforms (offset Y >= 0.02 above bed)
  const platMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.platform,
    roughness: 0.8,
    metalness: 0.08,
  });
  const platWidth = 3.8;
  const platX = LANE_WIDTH * 1.5 + 0.7 + platWidth * 0.5;
  [-platX, platX].forEach((px) => {
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(platWidth, 0.55, TRACK_CHUNK_LENGTH),
      platMat,
    );
    plat.position.set(px, 0.275, 0);
    plat.receiveShadow = true;
    group.add(plat);
  });

  // 4. Overhead steel gantry arch + lamps
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.5,
    metalness: 0.65,
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const pillarX = LANE_WIDTH * 1.5 + 1.05;
  [-pillarX, pillarX].forEach((px) => {
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 6.6, 0.28),
      archMat,
    );
    pillar.position.set(px, 3.3, 0);
    pillar.castShadow = true;
    group.add(pillar);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.45), lampMat);
    lamp.position.set(px - Math.sign(px) * 0.35, 6.2, 0);
    group.add(lamp);
  });
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(pillarX * 2 + 0.4, 0.28, 0.28),
    archMat,
  );
  beam.position.set(0, 6.55, 0);
  group.add(beam);

  // 5. Flanking urban skyscrapers/warehouses (natural city corridor, no empty void)
  const buildingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.buildingFacade,
    roughness: 0.75,
    metalness: 0.15,
  });
  const warmFacade = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    map: textures.buildingFacade,
    roughness: 0.8,
  });
  const coolFacade = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: textures.buildingFacade,
    roughness: 0.75,
  });
  const facades = [buildingMat, warmFacade, coolFacade];

  for (let side of [-1, 1]) {
    for (let slot = 0; slot < 2; slot++) {
      const seed = (chunkIndex * 7 + slot * 3 + (side > 0 ? 5 : 1)) % 7;
      const h = 11 + seed * 2.8;
      const w = 7 + (seed % 3) * 1.8;
      const d = TRACK_CHUNK_LENGTH * 0.46;
      const bld = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        facades[seed % facades.length],
      );
      bld.position.set(
        side * (platX + platWidth * 0.5 + w * 0.5 + 0.6),
        h * 0.5,
        (slot - 0.5) * (TRACK_CHUNK_LENGTH * 0.5),
      );
      group.add(bld);
    }
  }

  return group;
}
