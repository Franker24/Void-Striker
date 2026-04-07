import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { saveHighScore } from './storage.js';

const initialHud = {
  score: 0,
  wave: 1,
  kills: 0,
  combo: 1,
  health: 100,
  shields: 3,
  missiles: 5,
  boost: 100
};

const ASSETS = {
  environment: {
    url: '/need_some_space.glb',
    scale: 34,
    position: new THREE.Vector3(0, -12, -150),
    rotation: new THREE.Euler(0, Math.PI, 0)
  },
  player: {
    url: '/helicopter_space_ship.glb',
    scale: 0.8,
    position: new THREE.Vector3(0, -0.15, 0.2),
    rotation: new THREE.Euler(0, Math.PI, 0)
  },
  meteor: {
    url: '/meteor_explosion.glb',
    fitSize: 2.6,
    position: new THREE.Vector3(0, 0, 0),
    rotation: new THREE.Euler(Math.PI / 2, 0, 0)
  },
  meteorAlt: {
    url: '/met02_meteor.glb',
    fitSize: 1.45,
    position: new THREE.Vector3(0, 0, 0),
    rotation: new THREE.Euler(0, 0, 0)
  },
  trash: {
    url: '/sci-fi_trashcan.glb',
    fitSize: 1.05,
    position: new THREE.Vector3(0, 0, 0),
    rotation: new THREE.Euler(0, Math.PI / 2, 0)
  }
};

function normalizeModel(model) {
  model.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    object.frustumCulled = false;
  });
  return model;
}

function buildEnemyShip(type = 0) {
  const group = new THREE.Group();
  const colors = [
    [0xff007a, 0x550022],
    [0xbf00ff, 0x3a0055],
    [0xff6600, 0x552200]
  ];
  const [emissiveColor, baseColor] = colors[type % colors.length];

  if (type === 0) {
    group.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.2, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.9, roughness: 0.2, emissive: baseColor, emissiveIntensity: 0.3 })
      )
    );
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: emissiveColor, emissive: emissiveColor, emissiveIntensity: 1, transparent: true, opacity: 0.7 })
    );
    dome.position.y = 0.12;
    group.add(dome);
  } else if (type === 1) {
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 2.4, 5),
      new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.85, roughness: 0.25, emissive: baseColor, emissiveIntensity: 0.2 })
    );
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const wings = new THREE.Mesh(
      new THREE.BoxGeometry(3, 0.1, 1),
      new THREE.MeshStandardMaterial({ color: emissiveColor, metalness: 0.9, emissive: emissiveColor, emissiveIntensity: 0.8 })
    );
    wings.position.z = 0.3;
    group.add(wings);
  } else {
    group.add(
      new THREE.Mesh(
        new THREE.OctahedronGeometry(0.9),
        new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.8, roughness: 0.3, emissive: baseColor, emissiveIntensity: 0.25 })
      )
    );
    [-0.7, 0.7].forEach(x => {
      const thruster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 1.6, 8),
        new THREE.MeshStandardMaterial({ color: emissiveColor, emissive: emissiveColor, emissiveIntensity: 1 })
      );
      thruster.rotation.z = Math.PI / 2;
      thruster.position.set(x, 0.2, 0);
      group.add(thruster);
    });
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(type === 0 ? 1.25 : 0.7, 0.06, 8, 32),
    new THREE.MeshStandardMaterial({ color: emissiveColor, emissive: emissiveColor, emissiveIntensity: 3 })
  );
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return group;
}

function buildLaser(color = 0x00f5ff) {
  const group = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6),
    new THREE.MeshBasicMaterial({ color })
  );
  beam.rotation.x = Math.PI / 2;
  group.add(beam);
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 1.8, 6),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25 })
  );
  glow.rotation.x = Math.PI / 2;
  group.add(glow);
  return group;
}

export function useGameEngine({ onGameOver } = {}) {
  const canvasRef = useRef(null);
  const starCanvasRef = useRef(null);
  const runtimeRef = useRef(null);
  const apiRef = useRef({
    startGame: () => {},
    restartGame: () => {},
    goMenu: () => {},
    resumeGame: () => {}
  });
  const onGameOverRef = useRef(onGameOver);

  const [screen, setScreen] = useState('menu');
  const [hud, setHud] = useState(initialHud);
  const [playerName, setPlayerName] = useState('PILOT');
  const [waveBanner, setWaveBanner] = useState('');
  const [comboFlash, setComboFlash] = useState('');
  const [assetStatus, setAssetStatus] = useState('');
  const [gameOver, setGameOver] = useState({ score: 0, kills: 0, wave: 1 });

  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    if (!canvasRef.current || !starCanvasRef.current) return;

    const canvas = canvasRef.current;
    const starCanvas = starCanvasRef.current;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.shadowMap.enabled = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000510, 0.018);

    const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 800);
    camera.position.set(0, 4, 14);
    camera.lookAt(0, 0, 0);

    const ambient = new THREE.AmbientLight(0x112233, 1.2);
    const dirLight = new THREE.DirectionalLight(0x00f5ff, 2);
    dirLight.position.set(5, 10, 5);
    const pinkLight = new THREE.PointLight(0xff007a, 1.5, 60);
    pinkLight.position.set(-8, 4, 0);
    const cyanLight = new THREE.PointLight(0x00f5ff, 1.2, 60);
    cyanLight.position.set(8, 4, 0);
    scene.add(ambient, dirLight, pinkLight, cyanLight);

    for (let index = 0; index < 6; index += 1) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(20 + Math.random() * 30, 8, 8),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color().setHSL(Math.random(), 0.8, 0.08),
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
          side: THREE.BackSide
        })
      );
      mesh.position.set((Math.random() - 0.5) * 120, (Math.random() - 0.5) * 60, -80 - Math.random() * 80);
      scene.add(mesh);
    }

    const starContext = starCanvas.getContext('2d');
    const stars = Array.from({ length: 250 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.5 + 0.3,
      sp: Math.random() * 0.4 + 0.1
    }));

    const loader = new GLTFLoader();
    const templates = {};

    const state = {
      scene,
      camera,
      renderer,
      pinkLight,
      cyanLight,
      clock: new THREE.Clock(),
      gameActive: false,
      paused: false,
      score: 0,
      wave: 1,
      kills: 0,
      combo: 1,
      comboTimer: 0,
      health: 100,
      shields: 3,
      missiles: 5,
      boost: 100,
      playerName: 'PILOT',
      playerShip: null,
      playerPos: new THREE.Vector3(0, 0, 0),
      enemies: [],
      meteors: [],
      lasers: [],
      enemyLasers: [],
      explosions: [],
      keys: {},
      mouseDown: false,
      shootCooldown: 0,
      waveTimer: 60,
      waveActive: false,
      gameTime: 0,
      shakeAmount: 0,
      environmentBackdrop: null,
      frameId: 0,
      bannerTimer: 0,
      comboTimerId: 0,
      assetTimer: 0
    };

    runtimeRef.current = state;

    const setBanner = text => {
      setWaveBanner(text);
      window.clearTimeout(state.bannerTimer);
      if (text) state.bannerTimer = window.setTimeout(() => setWaveBanner(''), 1800);
    };

    const setCombo = text => {
      setComboFlash(text);
      window.clearTimeout(state.comboTimerId);
      if (text) state.comboTimerId = window.setTimeout(() => setComboFlash(''), 650);
    };

    const showAssetMessage = (text, persistent = false) => {
      setAssetStatus(text);
      window.clearTimeout(state.assetTimer);
      if (text && !persistent) state.assetTimer = window.setTimeout(() => setAssetStatus(''), 5000);
    };

    const syncHud = () => {
      setHud({
        score: state.score,
        wave: state.wave,
        kills: state.kills,
        combo: state.combo,
        health: state.health,
        shields: state.shields,
        missiles: state.missiles,
        boost: Math.round(state.boost)
      });
    };

    const cloneAsset = key => {
      const template = templates[key];
      return template ? template.clone(true) : null;
    };

    const wrapAssetVisual = key => {
      const config = ASSETS[key];
      const visual = cloneAsset(key);
      if (!visual) return null;

      if (config.fitSize) {
        const bounds = new THREE.Box3().setFromObject(visual);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        bounds.getSize(size);
        bounds.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const fitScale = config.fitSize / maxDim;
        visual.scale.setScalar(fitScale);
        visual.position.sub(center.multiplyScalar(fitScale));
      }

      const pivot = new THREE.Group();
      if (config.scale) visual.scale.multiplyScalar(config.scale);
      visual.position.add(config.position);
      visual.rotation.copy(config.rotation);
      pivot.add(visual);

      const finalBounds = new THREE.Box3().setFromObject(pivot);
      const finalSize = new THREE.Vector3();
      finalBounds.getSize(finalSize);
      pivot.userData.visualRadius = Math.max(finalSize.x, finalSize.y, finalSize.z) * 0.5;

      return pivot;
    };

    const loadAsset = key =>
      new Promise(resolve => {
        loader.load(
          ASSETS[key].url,
          gltf => {
            templates[key] = normalizeModel(gltf.scene);
            resolve(templates[key]);
          },
          undefined,
          () => {
            showAssetMessage(`No se pudo cargar ${key}. El juego sigue usando una version de respaldo.`);
            resolve(null);
          }
        );
      });

    const refreshEnvironment = () => {
      if (state.environmentBackdrop) {
        scene.remove(state.environmentBackdrop);
        state.environmentBackdrop = null;
      }
      const environment = wrapAssetVisual('environment');
      if (!environment) return;
      environment.traverse(object => {
        if (!object.isMesh || !object.material) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          if ('transparent' in material) material.transparent = true;
          if ('opacity' in material) material.opacity = Math.min(material.opacity ?? 1, 0.38);
          if ('depthWrite' in material) material.depthWrite = false;
        });
      });
      state.environmentBackdrop = environment;
      scene.add(environment);
    };

    const buildPlayerShip = () => {
      const assetShip = wrapAssetVisual('player');
      if (assetShip) return assetShip;

      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.ConeGeometry(0.6, 3, 6),
        new THREE.MeshStandardMaterial({ color: 0x0a2040, metalness: 0.9, roughness: 0.2, emissive: 0x001530, emissiveIntensity: 0.3 })
      );
      body.rotation.x = Math.PI / 2;
      group.add(body);

      const wing = new THREE.Mesh(
        new THREE.BoxGeometry(4.5, 0.12, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x0d3060, metalness: 0.95, roughness: 0.15, emissive: 0x002050 })
      );
      wing.position.z = 0.5;
      group.add(wing);

      [-2.1, 2.1].forEach(x => {
        const tip = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 0.15, 0.8),
          new THREE.MeshStandardMaterial({ color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 2, metalness: 0.5 })
        );
        tip.position.set(x, 0, 0.5);
        group.add(tip);
      });

      const cockpit = new THREE.Mesh(
        new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.5, emissive: 0x00f5ff, emissiveIntensity: 0.8 })
      );
      cockpit.position.set(0, 0.3, -0.3);
      group.add(cockpit);

      const thruster = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.4, 0.5, 12),
        new THREE.MeshStandardMaterial({ color: 0xff6600, emissive: 0xff4400, emissiveIntensity: 3 })
      );
      thruster.rotation.x = Math.PI / 2;
      thruster.position.set(0, 0, 1.6);
      thruster.name = 'fallback-thruster';
      group.add(thruster);

      group.rotation.y = Math.PI;
      return group;
    };

    const buildObstacle = (assetKey = 'meteor') => {
      const assetObstacle = wrapAssetVisual(assetKey);
      if (assetObstacle) return assetObstacle;

      const group = new THREE.Group();
      const geometry = new THREE.IcosahedronGeometry(1 + Math.random() * 0.8, 1);
      const positions = geometry.attributes.position;
      for (let index = 0; index < positions.count; index += 1) {
        positions.setXYZ(
          index,
          positions.getX(index) * (0.7 + Math.random() * 0.6),
          positions.getY(index) * (0.7 + Math.random() * 0.6),
          positions.getZ(index) * (0.7 + Math.random() * 0.6)
        );
      }
      geometry.computeVertexNormals();
      group.add(
        new THREE.Mesh(
          geometry,
          new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.95, emissive: 0x1a0a00, emissiveIntensity: 0.1 })
        )
      );
      for (let index = 0; index < 3; index += 1) {
        const crack = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.05, 1.2 + Math.random()),
          new THREE.MeshBasicMaterial({ color: 0xff4400 })
        );
        crack.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        group.add(crack);
      }
      return group;
    };

    const createExplosion = (position, color = 0xff6600, count = 28) => {
      const particles = [];
      for (let index = 0; index < count; index += 1) {
        const particle = new THREE.Mesh(
          new THREE.SphereGeometry(0.05 + Math.random() * 0.14, 4, 4),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
        );
        particle.position.copy(position);
        const speed = 0.12 + Math.random() * 0.32;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        particle.userData.vel = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          Math.cos(phi) * speed
        );
        particle.userData.life = 1;
        particle.userData.decay = 0.025 + Math.random() * 0.04;
        scene.add(particle);
        particles.push(particle);
      }
      state.explosions.push(particles);
    };

    const initPlayer = () => {
      if (state.playerShip) scene.remove(state.playerShip);
      state.playerShip = buildPlayerShip();
      state.playerPos.set(0, 0, 0);
      state.playerShip.position.set(0, 0, 0);
      scene.add(state.playerShip);
    };

    const clearCollections = () => {
      [...state.enemies, ...state.meteors, ...state.lasers, ...state.enemyLasers].forEach(item => scene.remove(item));
      state.explosions.flat().forEach(item => scene.remove(item));
      state.enemies = [];
      state.meteors = [];
      state.lasers = [];
      state.enemyLasers = [];
      state.explosions = [];
    };

    const spawnEnemy = () => {
      const type = Math.floor(Math.random() * 3);
      const enemy = buildEnemyShip(type);
      enemy.position.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 8, -60 - Math.random() * 30);
      const speed = (0.08 + state.wave * 0.015) * (type === 2 ? 0.6 : 1);
      enemy.userData = {
        health: type === 2 ? 3 : 1,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.02, speed),
        shootTimer: Math.random() * 120,
        wobble: Math.random() * Math.PI * 2,
        score: type === 2 ? 300 : type === 1 ? 200 : 100
      };
      scene.add(enemy);
      state.enemies.push(enemy);
    };

    const spawnMeteor = () => {
      const obstacleTypes = ['meteor', 'meteorAlt', 'trash'];
      const assetKey = obstacleTypes[Math.floor(Math.random() * obstacleTypes.length)];
      const meteor = buildObstacle(assetKey);
      const visualRadius = meteor?.userData?.visualRadius || (assetKey === 'trash' ? 0.35 : assetKey === 'meteorAlt' ? 0.48 : 1.25);
      const hitRadius = assetKey === 'trash' ? visualRadius * 0.95 : assetKey === 'meteorAlt' ? visualRadius * 0.95 : Math.max(1.05, visualRadius * 0.8);
      const laserHitRadius = assetKey === 'trash' ? visualRadius * 1.9 : assetKey === 'meteorAlt' ? visualRadius * 1.8 : Math.max(1.2, visualRadius * 1.1);
      const score = assetKey === 'trash' ? 85 : assetKey === 'meteorAlt' ? 70 : 50;
      const speedBoost = assetKey === 'trash' ? 1.15 : assetKey === 'meteorAlt' ? 0.92 : 1;
      const spinBoost = assetKey === 'trash' ? 1.5 : 1;
      if (!meteor) return;
      meteor.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 8, -95 - Math.random() * 55);
      meteor.userData = {
        assetKey,
        score,
        hitRadius,
        laserHitRadius,
        collisionDamage: assetKey === 'trash' ? 18 : assetKey === 'meteorAlt' ? 24 : 30,
        speed: (0.06 + Math.random() * 0.08) * speedBoost,
        rotX: (Math.random() - 0.5) * 0.04 * spinBoost,
        rotY: (Math.random() - 0.5) * 0.04 * spinBoost,
        rotZ: (Math.random() - 0.5) * 0.04 * spinBoost
      };
      scene.add(meteor);
      state.meteors.push(meteor);
    };

    const endGame = () => {
      state.gameActive = false;
      saveHighScore(state.playerName, state.score);
      setGameOver({ score: state.score, kills: state.kills, wave: state.wave });
      setScreen('gameover');
      onGameOverRef.current?.();
    };

    const hitPlayer = (damage = 25) => {
      state.health -= damage;
      state.combo = 1;
      state.comboTimer = 0;
      state.shakeAmount = 0.3;
      if (state.health <= 0) {
        state.shields -= 1;
        state.health = state.shields > 0 ? 100 : 0;
        if (state.shields <= 0) {
          endGame();
          return;
        }
      }
      syncHud();
    };

    const addScore = points => {
      const earned = points * state.combo;
      state.score += earned;
      state.kills += 1;
      state.combo += 1;
      state.comboTimer = 90;
      if (state.combo >= 3) setCombo(`x${state.combo} COMBO! +${earned}`);
      syncHud();
    };

    const fireLaser = () => {
      if (!state.playerShip || state.shootCooldown > 0) return;
      const laser = buildLaser(0x00f5ff);
      laser.position.copy(state.playerShip.position);
      laser.position.z -= 1.5;
      laser.userData = { speed: 0.85 };
      scene.add(laser);
      state.lasers.push(laser);
      state.shootCooldown = 6;
      cyanLight.intensity = 8;
      window.setTimeout(() => { cyanLight.intensity = 1.2; }, 80);
    };

    const fireMissile = () => {
      if (!state.playerShip || state.missiles <= 0) return;
      state.missiles -= 1;
      syncHud();

      let target = null;
      let minDistance = Number.POSITIVE_INFINITY;
      state.enemies.forEach(enemy => {
        const distance = state.playerShip.position.distanceTo(enemy.position);
        if (distance < minDistance) {
          minDistance = distance;
          target = enemy;
        }
      });

      const missile = buildLaser(0xff6600);
      missile.position.copy(state.playerShip.position);
      missile.position.z -= 1;
      missile.userData = { speed: 0.6, homing: true, target };
      scene.add(missile);
      state.lasers.push(missile);
      pinkLight.intensity = 6;
      window.setTimeout(() => { pinkLight.intensity = 1.5; }, 100);
    };

    const fireEnemyLaser = enemy => {
      if (!state.playerShip) return;
      const laser = buildLaser(0xff007a);
      laser.position.copy(enemy.position);
      laser.userData.vel = new THREE.Vector3()
        .subVectors(state.playerShip.position, enemy.position)
        .normalize()
        .multiplyScalar(0.45);
      scene.add(laser);
      state.enemyLasers.push(laser);
    };

    const nextWave = () => {
      state.wave += 1;
      state.waveTimer = 200;
      if (state.wave % 2 === 0) state.missiles = Math.min(state.missiles + 3, 10);
      setBanner(`WAVE ${state.wave}`);
      syncHud();
    };

    const startGameInternal = name => {
      state.playerName = (name || 'PILOT').toUpperCase();
      setPlayerName(state.playerName);
      state.score = 0;
      state.wave = 1;
      state.kills = 0;
      state.combo = 1;
      state.comboTimer = 0;
      state.health = 100;
      state.shields = 3;
      state.missiles = 5;
      state.boost = 100;
      state.waveTimer = 60;
      state.waveActive = false;
      state.shootCooldown = 0;
      state.mouseDown = false;
      state.paused = false;
      state.keys = {};
      clearCollections();
      initPlayer();
      state.gameActive = true;
      syncHud();
      setScreen('playing');
      setBanner('WAVE 1 - BEGIN!');
      for (let index = 0; index < 3; index += 1) {
        window.setTimeout(spawnEnemy, 300 + index * 400);
      }
    };

    const goMenuInternal = () => {
      state.gameActive = false;
      state.paused = false;
      state.mouseDown = false;
      setScreen('menu');
    };

    const pauseGameInternal = () => {
      if (!state.gameActive || state.paused) return;
      state.paused = true;
      state.mouseDown = false;
      setScreen('paused');
    };

    const resumeGameInternal = () => {
      if (!state.gameActive || !state.paused) return;
      state.paused = false;
      setScreen('playing');
    };

    const togglePauseInternal = () => {
      if (!state.gameActive) return;
      if (state.paused) resumeGameInternal();
      else pauseGameInternal();
    };

    apiRef.current = {
      startGame: startGameInternal,
      restartGame: () => startGameInternal(state.playerName),
      goMenu: goMenuInternal,
      resumeGame: resumeGameInternal
    };

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      starCanvas.width = width;
      starCanvas.height = height;
    };

    const animate = () => {
      state.frameId = window.requestAnimationFrame(animate);
      const delta = state.clock.getDelta();
      state.gameTime += delta;

      starContext.clearRect(0, 0, starCanvas.width, starCanvas.height);
      stars.forEach(star => {
        star.y += star.sp;
        if (star.y > starCanvas.height) {
          star.y = 0;
          star.x = Math.random() * starCanvas.width;
        }
        starContext.beginPath();
        starContext.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        starContext.fillStyle = `rgba(255,255,255,${0.4 + star.r * 0.3})`;
        starContext.fill();
      });

      if (!state.gameActive || state.paused) {
        renderer.render(scene, camera);
        return;
      }

      if (state.shakeAmount > 0) {
        camera.position.x = Math.sin(state.gameTime * 40) * state.shakeAmount;
        camera.position.y = 4 + Math.sin(state.gameTime * 37) * state.shakeAmount;
        state.shakeAmount *= 0.88;
        if (state.shakeAmount < 0.005) state.shakeAmount = 0;
      } else {
        camera.position.x += (0 - camera.position.x) * 0.05;
        camera.position.y += (4 - camera.position.y) * 0.05;
      }

      pinkLight.position.x = Math.sin(state.gameTime * 0.7) * 15;
      cyanLight.position.x = Math.cos(state.gameTime * 0.5) * 15;

      const isBoosting = state.keys.ShiftLeft || state.keys.ShiftRight;
      const speed = isBoosting && state.boost > 0 ? 0.2 : 0.12;
      if (isBoosting && state.boost > 0) state.boost = Math.max(0, state.boost - 1.2);
      else if (!isBoosting && state.boost < 100) state.boost = Math.min(100, state.boost + 0.4);

      if (state.keys.KeyW || state.keys.ArrowUp) state.playerPos.y += speed;
      if (state.keys.KeyS || state.keys.ArrowDown) state.playerPos.y -= speed;
      if (state.keys.KeyA || state.keys.ArrowLeft) state.playerPos.x -= speed;
      if (state.keys.KeyD || state.keys.ArrowRight) state.playerPos.x += speed;

      state.playerPos.clamp(new THREE.Vector3(-11, -6, 0), new THREE.Vector3(11, 6, 0));
      state.playerShip.position.lerp(new THREE.Vector3(state.playerPos.x, state.playerPos.y, 0), 0.15);

      const targetRollX = state.keys.KeyW || state.keys.ArrowUp ? -0.3 : state.keys.KeyS || state.keys.ArrowDown ? 0.3 : 0;
      const targetRollZ = state.keys.KeyA || state.keys.ArrowLeft ? 0.35 : state.keys.KeyD || state.keys.ArrowRight ? -0.35 : 0;
      state.playerShip.rotation.x += (targetRollX - state.playerShip.rotation.x) * 0.1;
      state.playerShip.rotation.z += (targetRollZ - state.playerShip.rotation.z) * 0.1;

      state.shootCooldown -= 1;
      if (state.mouseDown || state.keys.Space) fireLaser();

      if (Math.random() < 0.015 && state.enemies.length < 3 + state.wave * 2) spawnEnemy();
      if (Math.random() < 0.008 && state.meteors.length < 5 + state.wave) spawnMeteor();

      for (let index = state.enemies.length - 1; index >= 0; index -= 1) {
        const enemy = state.enemies[index];
        enemy.userData.wobble += 0.02;
        enemy.position.z += enemy.userData.vel.z;
        enemy.position.x += Math.sin(enemy.userData.wobble) * 0.05;
        enemy.position.y += Math.sin(enemy.userData.wobble * 0.7) * 0.03;
        enemy.rotation.y += 0.02;
        enemy.userData.shootTimer -= 1;
        if (enemy.userData.shootTimer <= 0) {
          fireEnemyLaser(enemy);
          enemy.userData.shootTimer = 80 - state.wave * 5 + Math.random() * 60;
        }
        if (enemy.position.z > 8) {
          hitPlayer(15);
          scene.remove(enemy);
          state.enemies.splice(index, 1);
        }
      }

      for (let index = state.meteors.length - 1; index >= 0; index -= 1) {
        const meteor = state.meteors[index];
        meteor.position.z += meteor.userData.speed;
        meteor.rotation.x += meteor.userData.rotX;
        meteor.rotation.y += meteor.userData.rotY;
        meteor.rotation.z += meteor.userData.rotZ;
        if (meteor.position.z > 8) {
          scene.remove(meteor);
          state.meteors.splice(index, 1);
          continue;
        }
        if (meteor.position.distanceTo(state.playerShip.position) < (meteor.userData.hitRadius || 1.8)) {
          hitPlayer(meteor.userData.collisionDamage || 30);
          createExplosion(meteor.position.clone(), 0xff4400);
          scene.remove(meteor);
          state.meteors.splice(index, 1);
        }
      }

      for (let index = state.lasers.length - 1; index >= 0; index -= 1) {
        const laser = state.lasers[index];
        if (laser.userData.homing && laser.userData.target && state.enemies.includes(laser.userData.target)) {
          const direction = new THREE.Vector3().subVectors(laser.userData.target.position, laser.position).normalize().multiplyScalar(0.55);
          laser.position.add(direction);
        } else {
          laser.position.z -= laser.userData.speed || 0.85;
        }

        if (laser.position.z < -70) {
          scene.remove(laser);
          state.lasers.splice(index, 1);
          continue;
        }

        let consumed = false;
        for (let enemyIndex = state.enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
          const enemy = state.enemies[enemyIndex];
          if (laser.position.distanceTo(enemy.position) < 1.4) {
            enemy.userData.health -= 1;
            if (enemy.userData.health <= 0) {
              addScore(enemy.userData.score);
              createExplosion(enemy.position.clone(), 0xff007a, 30);
              scene.remove(enemy);
              state.enemies.splice(enemyIndex, 1);
            }
            scene.remove(laser);
            state.lasers.splice(index, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        for (let meteorIndex = state.meteors.length - 1; meteorIndex >= 0; meteorIndex -= 1) {
          const meteor = state.meteors[meteorIndex];
          if (laser.position.distanceTo(meteor.position) < (meteor.userData.laserHitRadius || meteor.userData.hitRadius || 1.6)) {
            addScore(meteor.userData.score || 50);
            createExplosion(meteor.position.clone(), 0xff4400, 20);
            scene.remove(meteor);
            state.meteors.splice(meteorIndex, 1);
            scene.remove(laser);
            state.lasers.splice(index, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;
      }

      for (let index = state.enemyLasers.length - 1; index >= 0; index -= 1) {
        const laser = state.enemyLasers[index];
        laser.position.add(laser.userData.vel || new THREE.Vector3(0, 0, 0.45));
        if (laser.position.z > 10 || laser.position.z < -80) {
          scene.remove(laser);
          state.enemyLasers.splice(index, 1);
          continue;
        }
        if (laser.position.distanceTo(state.playerShip.position) < 0.9) {
          hitPlayer(20);
          scene.remove(laser);
          state.enemyLasers.splice(index, 1);
        }
      }

      for (let explosionIndex = state.explosions.length - 1; explosionIndex >= 0; explosionIndex -= 1) {
        const particles = state.explosions[explosionIndex];
        let alive = false;
        for (let particleIndex = particles.length - 1; particleIndex >= 0; particleIndex -= 1) {
          const particle = particles[particleIndex];
          particle.position.add(particle.userData.vel);
          particle.userData.vel.multiplyScalar(0.93);
          particle.userData.life -= particle.userData.decay;
          if (particle.userData.life <= 0) {
            scene.remove(particle);
            particles.splice(particleIndex, 1);
          } else {
            particle.material.opacity = particle.userData.life;
            alive = true;
          }
        }
        if (!alive) state.explosions.splice(explosionIndex, 1);
      }

      if (state.comboTimer > 0) {
        state.comboTimer -= 1;
        if (state.comboTimer === 0) {
          state.combo = 1;
          syncHud();
        }
      }

      if (state.waveTimer > 0) state.waveTimer -= 1;
      else if (state.enemies.length === 0 && state.meteors.length === 0 && !state.waveActive) {
        state.waveActive = true;
        window.setTimeout(() => {
          nextWave();
          state.waveActive = false;
        }, 1400);
      }

      const thruster = state.playerShip.getObjectByName('fallback-thruster');
      if (thruster?.material) {
        thruster.material.emissiveIntensity = 2 + Math.sin(state.gameTime * 20) * 1.5 + (isBoosting ? 2 : 0);
      }

      syncHud();
      renderer.render(scene, camera);
    };

    const onKeyDown = event => {
      state.keys[event.code] = true;
      if (event.code === 'Space') event.preventDefault();
      if (event.code === 'KeyF' && state.gameActive) fireMissile();
      if (event.code === 'Escape' && state.gameActive) togglePauseInternal();
    };
    const onKeyUp = event => {
      state.keys[event.code] = false;
    };
    const onMouseDown = event => {
      if (!state.gameActive) return;
      if (event.button === 0) state.mouseDown = true;
      if (event.button === 2) fireMissile();
    };
    const onMouseUp = event => {
      if (event.button === 0) state.mouseDown = false;
    };
    const onContextMenu = event => event.preventDefault();

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);

    Promise.all([
      loadAsset('environment'),
      loadAsset('player'),
      loadAsset('meteor'),
      loadAsset('meteorAlt'),
      loadAsset('trash')
    ]).then(() => {
      refreshEnvironment();
      if (state.playerShip) initPlayer();
      showAssetMessage('');
    });

    animate();

    return () => {
      window.cancelAnimationFrame(state.frameId);
      window.clearTimeout(state.bannerTimer);
      window.clearTimeout(state.comboTimerId);
      window.clearTimeout(state.assetTimer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      renderer.dispose();
    };
  }, []);

  const startGame = useCallback(name => apiRef.current.startGame(name), []);
  const restartGame = useCallback(() => apiRef.current.restartGame(), []);
  const goMenu = useCallback(() => apiRef.current.goMenu(), []);
  const resumeGame = useCallback(() => apiRef.current.resumeGame(), []);

  return {
    canvasRef,
    starCanvasRef,
    screen,
    hud,
    playerName,
    waveBanner,
    comboFlash,
    assetStatus,
    gameOver,
    startGame,
    restartGame,
    goMenu,
    resumeGame
  };
}
