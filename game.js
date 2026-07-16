// Lógica Principal de Jogo - Neon Void Racer (Atualizado com Combate e Bloom)

// Variáveis Globais de Estado do Jogo
const STATE_MENU = 'MENU';
const STATE_PLAYING = 'PLAYING';
const STATE_GAMEOVER = 'GAMEOVER';
let gameState = STATE_MENU;

// Configurações do Jogo
const CONFIG = {
    laneWidth: 4,          // Largura de cada faixa
    baseSpeed: 48,         // Velocidade inicial
    turboSpeedMultiplier: 2.0, 
    speedIncrease: 0.9,    
    shipHoverHeight: 0.5,  
    trackLength: 300,      
    obstacleSpawnInterval: 900, 
    collectibleSpawnInterval: 1200,
    enemySpawnInterval: 3500,  // Tempo entre spawn de inimigos
    playerShootCooldown: 220,  // Cooldown de tiro em ms
    enemyShootInterval: 1600,   // Frequência de tiros dos inimigos em ms
    laserSpeed: 180,           // Velocidade do tiro do jogador
    enemyLaserSpeed: 85        // Velocidade do tiro do inimigo
};

// Variáveis de Execução
let scene, camera, renderer, composer;
let playerShip, starfield, gridSegments = [];
let obstacles = [], collectibles = [], particleSystems = [];
let playerLasers = [], enemies = [], enemyLasers = [];
let keys = { a: false, d: false, ArrowLeft: false, ArrowRight: false, space: false, shift: false };
let playerX = 0;           
let playerXCurrent = 0;    
let gameSpeed = CONFIG.baseSpeed;
let distanceTraveled = 0;
let highScore = parseInt(localStorage.getItem('neon_racer_highscore') || '0');
let turboCoreCharge = 0;   
let isTurboActive = false;
let turboDuration = 0;
let lastSpawnTime = { obstacle: 0, collectible: 0, enemy: 0 };
let lastPlayerShootTime = 0;
let cameraShake = 0;
let targetFov = 65;
let animationFrameId = null;
let spawnZ = -230;         

// Inicialização
window.addEventListener('DOMContentLoaded', () => {
    initThree();
    setupUI();
    setupInput();
    animate(0);
});

// 1. Configuração do Three.js com Canal de Pós-Processamento (Bloom)
function initThree() {
    const canvas = document.getElementById('game-canvas');
    
    // Cena
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020205);
    scene.fog = new THREE.FogExp2(0x020205, 0.0075); 

    // Câmera
    camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 4, 8);
    camera.lookAt(0, 1.2, -15);

    // Renderizador
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    // Tentar inicializar o Pós-processamento de Bloom
    try {
        if (typeof THREE.EffectComposer !== 'undefined' && typeof THREE.UnrealBloomPass !== 'undefined') {
            const renderScene = new THREE.RenderPass(scene, camera);
            
            // Configurações do brilho Neon (Bloom)
            const bloomPass = new THREE.UnrealBloomPass(
                new THREE.Vector2(window.innerWidth, window.innerHeight),
                1.6,  // Intensidade
                0.4,  // Raio
                0.35  // Limiar (Threshold)
            );
            
            composer = new THREE.EffectComposer(renderer);
            composer.addPass(renderScene);
            composer.addPass(bloomPass);
            console.log("Efeito Bloom Neon ativado com sucesso!");
        }
    } catch (e) {
        console.warn("Pós-processamento não suportado. Usando renderização comum.", e);
        composer = null;
    }

    // Iluminação
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.15);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x00f2fe, 0.9);
    dirLight.position.set(0, 15, 5);
    scene.add(dirLight);

    // Luz de neon principal seguindo o cenário
    const pointLight = new THREE.PointLight(0xff007f, 2, 20);
    pointLight.position.set(0, 3, -4);
    scene.add(pointLight);

    window.addEventListener('resize', onWindowResize);

    // Inicialização de Objetos
    createStarfield();
    createGridTracks();
    createPlayerShip();
}

// 2. Criação de Geometrias e Materiais

function createStarfield() {
    const starsCount = 1800;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(starsCount * 3);
    const colors = new Float32Array(starsCount * 3);

    for (let i = 0; i < starsCount * 3; i += 3) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 55 + Math.random() * 95;
        positions[i] = Math.cos(angle) * radius;
        positions[i + 1] = Math.sin(angle) * radius + 15;
        positions[i + 2] = (Math.random() - 0.5) * 600; 

        // Estrelas piscando com cores ciano e rosa neon
        const isCyan = Math.random() > 0.4;
        colors[i] = isCyan ? 0.0 : 1.0;     
        colors[i + 1] = isCyan ? 0.95 : 0.0; 
        colors[i + 2] = 1.0;                 
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 1.4,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        fog: true
    });

    starfield = new THREE.Points(geometry, material);
    scene.add(starfield);
}

function createGridTracks() {
    const trackWidth = 14;
    const segmentLength = 50;
    const numSegments = 8; 

    for (let i = 0; i < numSegments; i++) {
        const group = new THREE.Group();
        
        // Pista Principal (Grade neon turquesa)
        const gridHelper = new THREE.GridHelper(segmentLength, 12, 0x00f2fe, 0x101b35);
        gridHelper.position.set(0, 0, -segmentLength/2);
        group.add(gridHelper);

        // Bordas fluorescentes
        const edgeGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-trackWidth/2, 0.02, 0),
            new THREE.Vector3(-trackWidth/2, 0.02, -segmentLength),
            new THREE.Vector3(trackWidth/2, 0.02, 0),
            new THREE.Vector3(trackWidth/2, 0.02, -segmentLength)
        ]);

        const edgeMat = new THREE.LineBasicMaterial({ color: 0xff007f });
        const edges = new THREE.LineSegments(edgeGeo, edgeMat);
        group.add(edges);

        const zPos = 50 - (i * segmentLength);
        group.position.set(0, 0, zPos);
        
        scene.add(group);
        gridSegments.push({ mesh: group, zPos: zPos, length: segmentLength });
    }
}

// Nave do jogador equipada com dois canhões laterais de laser
function createPlayerShip() {
    playerShip = new THREE.Group();

    // Fuselagem
    const bodyGeo = new THREE.ConeGeometry(0.55, 2.6, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x070b19,
        roughness: 0.05,
        metalness: 0.95,
        emissive: 0x050914
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    playerShip.add(body);

    // Cabine
    const cockpitGeo = new THREE.SphereGeometry(0.32, 16, 16);
    cockpitGeo.scale(1, 0.8, 1.8);
    const cockpitMat = new THREE.MeshStandardMaterial({
        color: 0x00f2fe,
        emissive: 0x00f2fe,
        emissiveIntensity: 3.0, // Alta emissão para o Bloom brilhar
        transparent: true,
        opacity: 0.85
    });
    const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
    cockpit.position.set(0, 0.22, -0.2);
    playerShip.add(cockpit);

    // Asas
    const wingMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.1,
        metalness: 0.9
    });

    const wingLGeo = new THREE.BoxGeometry(1.3, 0.08, 1.1);
    wingLGeo.translate(-0.85, -0.1, 0.3);
    const wingL = new THREE.Mesh(wingLGeo, wingMat);
    playerShip.add(wingL);

    const wingRGeo = new THREE.BoxGeometry(1.3, 0.08, 1.1);
    wingRGeo.translate(0.85, -0.1, 0.3);
    const wingR = new THREE.Mesh(wingRGeo, wingMat);
    playerShip.add(wingR);

    // Canhões de Laser instalados nas asas
    const gunGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.6, 8);
    gunGeo.rotateX(Math.PI / 2);
    const gunMat = new THREE.MeshStandardMaterial({
        color: 0x00f2fe,
        emissive: 0x00f2fe,
        emissiveIntensity: 2.0
    });

    const gunL = new THREE.Mesh(gunGeo, gunMat);
    gunL.position.set(-1.3, -0.05, -0.2);
    playerShip.add(gunL);

    const gunR = new THREE.Mesh(gunGeo, gunMat);
    gunR.position.set(1.3, -0.05, -0.2);
    playerShip.add(gunR);

    // Motores / Propulsores
    const thrusterGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8);
    thrusterGeo.rotateX(Math.PI / 2);
    const thrusterMat = new THREE.MeshStandardMaterial({
        color: 0xff007f,
        emissive: 0xff007f,
        emissiveIntensity: 4.0
    });

    const thrusterL = new THREE.Mesh(thrusterGeo, thrusterMat);
    thrusterL.position.set(-0.35, -0.1, 1.25);
    playerShip.add(thrusterL);

    const thrusterR = new THREE.Mesh(thrusterGeo, thrusterMat);
    thrusterR.position.set(0.35, -0.1, 1.25);
    playerShip.add(thrusterR);

    playerShip.position.set(0, CONFIG.shipHoverHeight, -10);
    scene.add(playerShip);
}

// 3. Spawns e Geração de Inimigos

function spawnObstacle() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const xPos = lane * CONFIG.laneWidth;

    const type = Math.random() > 0.4 ? 'barrier' : 'spire';
    let geometry, material, mesh;

    if (type === 'barrier') {
        geometry = new THREE.BoxGeometry(3.6, 0.9, 0.7);
        material = new THREE.MeshStandardMaterial({
            color: 0xff0055,
            emissive: 0xff0033,
            emissiveIntensity: 3.0,
            transparent: true,
            opacity: 0.9
        });
        mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(xPos, 0.8, spawnZ);
    } else {
        geometry = new THREE.ConeGeometry(0.8, 3.8, 5);
        material = new THREE.MeshStandardMaterial({
            color: 0xff4400,
            emissive: 0xff1100,
            emissiveIntensity: 2.5,
            roughness: 0.05
        });
        mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(xPos, 1.9, spawnZ);
    }

    const box = new THREE.Box3().setFromObject(mesh);

    scene.add(mesh);
    obstacles.push({ mesh: mesh, box: box, type: type });
}

function spawnCollectible() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const xPos = lane * CONFIG.laneWidth;

    const geometry = new THREE.OctahedronGeometry(0.48, 0);
    const material = new THREE.MeshStandardMaterial({
        color: 0xfff000,
        emissive: 0xffcc00,
        emissiveIntensity: 3.5,
        roughness: 0.0,
        metalness: 1.0
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(xPos, CONFIG.shipHoverHeight + 0.35, spawnZ);

    const box = new THREE.Box3().setFromObject(mesh);

    scene.add(mesh);
    collectibles.push({ mesh: mesh, box: box, rotSpeed: 2 });
}

// Spawna uma nave inimiga agressiva que atira e desvia lateralmente
function spawnEnemy() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const xPos = lane * CONFIG.laneWidth;

    const enemyGroup = new THREE.Group();

    // Fuselagem pontiaguda vermelha
    const bodyGeo = new THREE.ConeGeometry(0.5, 2.2, 4);
    bodyGeo.rotateX(-Math.PI / 2); // Apontando para o jogador
    const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x27020d,
        emissive: 0xff0044,
        emissiveIntensity: 1.2,
        roughness: 0.1,
        metalness: 0.9
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    enemyGroup.add(body);

    // Cabine do Inimigo (Vermelho incandescente)
    const glassGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const glassMat = new THREE.MeshStandardMaterial({
        color: 0xff0055,
        emissive: 0xff0033,
        emissiveIntensity: 4.0
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0, 0.18, 0.1);
    enemyGroup.add(glass);

    // Asas
    const wingGeo = new THREE.BoxGeometry(1.6, 0.06, 0.8);
    const wing = new THREE.Mesh(wingGeo, bodyMat);
    wing.position.set(0, -0.05, 0.2);
    enemyGroup.add(wing);

    // Posiciona na parte superior e bem à frente
    enemyGroup.position.set(xPos, CONFIG.shipHoverHeight + 0.1, spawnZ + 20);
    scene.add(enemyGroup);

    const box = new THREE.Box3().setFromObject(enemyGroup);

    enemies.push({
        mesh: enemyGroup,
        box: box,
        lane: lane,
        targetX: xPos,
        lastShootTime: performance.now() + Math.random() * 1000, // Descompasso de tiro
        health: 2, // Precisa de 2 tiros para ser destruído
        driftDir: Math.random() > 0.5 ? 1 : -1,
        nextDriftTime: performance.now() + 1500
    });
}

// 4. Mecânicas de Tiro (Player e Inimigo)

function firePlayerLasers() {
    const now = performance.now();
    if (now - lastPlayerShootTime < CONFIG.playerShootCooldown) return;
    lastPlayerShootTime = now;

    // Disparar efeito sonoro
    gameAudio.playPlayerLaser();

    // Criar tiros dos dois canhões laterais
    const offsets = [-1.3, 1.3];
    
    offsets.forEach(offsetX => {
        const geometry = new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6);
        geometry.rotateX(Math.PI / 2);
        
        const material = new THREE.MeshBasicMaterial({
            color: 0x00f2fe
        });
        
        const laserMesh = new THREE.Mesh(geometry, material);
        
        // Posição inicial coincide com o bico dos canhões da nave
        laserMesh.position.set(
            playerShip.position.x + offsetX, 
            playerShip.position.y - 0.05, 
            playerShip.position.z - 0.5
        );
        
        scene.add(laserMesh);
        
        const box = new THREE.Box3().setFromObject(laserMesh);
        playerLasers.push({ mesh: laserMesh, box: box });
    });

    // Pequeno recuo na câmera
    cameraShake = Math.max(cameraShake, 0.12);
}

function fireEnemyLaser(enemy) {
    gameAudio.playEnemyLaser();

    // Projétil esférico de plasma vermelho/laranja
    const geometry = new THREE.SphereGeometry(0.28, 8, 8);
    const material = new THREE.MeshBasicMaterial({
        color: 0xff3300
    });

    const projectile = new THREE.Mesh(geometry, material);
    projectile.position.set(
        enemy.mesh.position.x,
        enemy.mesh.position.y,
        enemy.mesh.position.z + 1.2
    );

    // Ponto de luz no projétil
    const light = new THREE.PointLight(0xff3300, 2, 6);
    projectile.add(light);

    scene.add(projectile);

    const box = new THREE.Box3().setFromObject(projectile);
    enemyLasers.push({ mesh: projectile, box: box });
}

// Explosões
function createExplosion(pos, colorHex) {
    const particleCount = 50;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
        positions[i * 3] = pos.x;
        positions[i * 3 + 1] = pos.y;
        positions[i * 3 + 2] = pos.z;

        const speed = 3 + Math.random() * 10;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        
        velocities.push(new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.sin(phi) * Math.sin(theta) * speed,
            Math.cos(phi) * speed
        ));
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
        size: 1.0,
        color: colorHex,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    particleSystems.push({
        mesh: particles,
        velocities: velocities,
        age: 0,
        maxAge: 0.7
    });
}

// Rastro da nave
function createTrailParticle(pos, colorHex) {
    const geometry = new THREE.BufferGeometry();
    const offsetSide = Math.random() > 0.5 ? -0.35 : 0.35;
    const positions = new Float32Array([
        pos.x + offsetSide, 
        pos.y - 0.1, 
        pos.z + 1.25
    ]);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
        size: 0.5,
        color: colorHex,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending
    });

    const particle = new THREE.Points(geometry, material);
    scene.add(particle);

    particleSystems.push({
        mesh: particle,
        velocities: [new THREE.Vector3(0, 0, gameSpeed * 0.4 + Math.random() * 8)],
        age: 0,
        maxAge: 0.25
    });
}

// 5. Atualizações e Detecção de Colisão de Combate

function updatePlayer(delta) {
    if (keys.a || keys.ArrowLeft) {
        playerX = -CONFIG.laneWidth;
    } else if (keys.d || keys.ArrowRight) {
        playerX = CONFIG.laneWidth;
    } else {
        playerX = 0;
    }

    playerXCurrent = THREE.MathUtils.lerp(playerXCurrent, playerX, 10 * delta);
    playerShip.position.x = playerXCurrent;

    const targetRoll = (playerXCurrent - playerShip.position.x) * -0.55;
    playerShip.rotation.z = THREE.MathUtils.lerp(playerShip.rotation.z, targetRoll, 9 * delta);
    playerShip.rotation.y = THREE.MathUtils.lerp(playerShip.rotation.y, targetRoll * 0.6, 9 * delta);

    const hoverOffset = Math.sin(Date.now() * 0.0055) * 0.07;
    playerShip.position.y = CONFIG.shipHoverHeight + hoverOffset;

    if (Math.random() > 0.25) {
        const colorTrail = isTurboActive ? 0x00f2fe : 0xff007f;
        createTrailParticle(playerShip.position, colorTrail);
    }

    // Auto atirar se segurar espaço
    if (keys.space) {
        firePlayerLasers();
    }
}

function updateEnvironment(delta) {
    gridSegments.forEach(segment => {
        segment.mesh.position.z += gameSpeed * delta;
        if (segment.mesh.position.z > 50) {
            segment.mesh.position.z -= CONFIG.trackLength;
        }
    });

    const pos = starfield.geometry.attributes.position.array;
    for (let i = 2; i < pos.length; i += 3) {
        pos[i] += gameSpeed * delta;
        if (isTurboActive) {
            pos[i] += gameSpeed * 1.6 * delta;
        }
        if (pos[i] > 100) {
            pos[i] = -400 - Math.random() * 200;
        }
    }
    starfield.geometry.attributes.position.needsUpdate = true;
}

function updateCombatAndEntities(delta, timestamp) {
    const movementZ = gameSpeed * delta;

    // 1. Spawning
    if (timestamp - lastSpawnTime.obstacle > CONFIG.obstacleSpawnInterval / (gameSpeed / CONFIG.baseSpeed)) {
        spawnObstacle();
        lastSpawnTime.obstacle = timestamp;
    }
    
    if (timestamp - lastSpawnTime.collectible > CONFIG.collectibleSpawnInterval) {
        spawnCollectible();
        lastSpawnTime.collectible = timestamp;
    }

    if (timestamp - lastSpawnTime.enemy > CONFIG.enemySpawnInterval) {
        spawnEnemy();
        lastSpawnTime.enemy = timestamp;
    }

    const playerBox = new THREE.Box3().setFromObject(playerShip);

    // 2. Atualizar Tiros do Jogador
    for (let i = playerLasers.length - 1; i >= 0; i--) {
        const laser = playerLasers[i];
        laser.mesh.position.z -= CONFIG.laserSpeed * delta; // Viaja para frente
        laser.box.setFromObject(laser.mesh);

        // Remover tiro se foi muito longe
        if (laser.mesh.position.z < -250) {
            scene.remove(laser.mesh);
            playerLasers.splice(i, 1);
            continue;
        }

        // Colisão com Obstáculos
        let hit = false;
        for (let j = obstacles.length - 1; j >= 0; j--) {
            const obs = obstacles[j];
            if (laser.box.intersectsBox(obs.box)) {
                // Explodir obstáculo
                createExplosion(obs.mesh.position, 0xff0055);
                scene.remove(obs.mesh);
                obstacles.splice(j, 1);

                scene.remove(laser.mesh);
                playerLasers.splice(i, 1);
                gameAudio.playExplosion();
                hit = true;
                break;
            }
        }
        if (hit) continue;

        // Colisão com Inimigos
        for (let j = enemies.length - 1; j >= 0; j--) {
            const enemy = enemies[j];
            if (laser.box.intersectsBox(enemy.box)) {
                enemy.health--;
                createExplosion(laser.mesh.position, 0xff0033);
                scene.remove(laser.mesh);
                playerLasers.splice(i, 1);

                if (enemy.health <= 0) {
                    createExplosion(enemy.mesh.position, 0xff0055);
                    scene.remove(enemy.mesh);
                    enemies.splice(j, 1);
                    gameAudio.playExplosion();
                    distanceTraveled += 75; // Bônus de pontuação por derrubar inimigo
                } else {
                    gameAudio.playCollect(); // Som metálico de hit
                }
                hit = true;
                break;
            }
        }
    }

    // 3. Atualizar Inimigos
    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        
        // Inimigos se movem em direção ao jogador no eixo Z mas devagar para ficarem na frente
        enemy.mesh.position.z += (gameSpeed - 20) * delta;
        
        // Movimentação lateral inteligente (Drifting)
        if (timestamp > enemy.nextDriftTime) {
            enemy.lane += enemy.driftDir;
            if (enemy.lane > 1) {
                enemy.lane = 0;
                enemy.driftDir = -1;
            } else if (enemy.lane < -1) {
                enemy.lane = 0;
                enemy.driftDir = 1;
            }
            enemy.targetX = enemy.lane * CONFIG.laneWidth;
            enemy.nextDriftTime = timestamp + 1200 + Math.random() * 1000;
        }

        enemy.mesh.position.x = THREE.MathUtils.lerp(enemy.mesh.position.x, enemy.targetX, 4 * delta);
        enemy.box.setFromObject(enemy.mesh);

        // Atirar periodicamente
        if (timestamp - enemy.lastShootTime > CONFIG.enemyShootInterval) {
            fireEnemyLaser(enemy);
            enemy.lastShootTime = timestamp;
        }

        // Colisão direta Nave do Player vs Nave Inimiga
        if (playerBox.intersectsBox(enemy.box)) {
            handleCollision();
            return;
        }

        // Remover se ultrapassar o jogador
        if (enemy.mesh.position.z > 15) {
            scene.remove(enemy.mesh);
            enemies.splice(i, 1);
        }
    }

    // 4. Atualizar Tiros do Inimigo
    for (let i = enemyLasers.length - 1; i >= 0; i--) {
        const eLaser = enemyLasers[i];
        
        // Se movem em direção ao player
        eLaser.mesh.position.z += (CONFIG.enemyLaserSpeed + gameSpeed * 0.5) * delta;
        eLaser.box.setFromObject(eLaser.mesh);

        // Colisão Tiro Inimigo vs Player
        if (eLaser.box.intersectsBox(playerBox)) {
            scene.remove(eLaser.mesh);
            enemyLasers.splice(i, 1);
            handleCollision();
            return;
        }

        // Remover tiro que passou
        if (eLaser.mesh.position.z > 15) {
            scene.remove(eLaser.mesh);
            enemyLasers.splice(i, 1);
        }
    }

    // 5. Atualizar Obstáculos comuns
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.mesh.position.z += movementZ;
        obs.box.setFromObject(obs.mesh);

        if (playerBox.intersectsBox(obs.box)) {
            handleCollision();
            return;
        }

        if (obs.mesh.position.z > 15) {
            scene.remove(obs.mesh);
            obstacles.splice(i, 1);
        }
    }

    // 6. Atualizar Coletáveis
    for (let i = collectibles.length - 1; i >= 0; i--) {
        const col = collectibles[i];
        col.mesh.position.z += movementZ;
        
        col.mesh.rotation.y += col.rotSpeed * delta;
        col.mesh.rotation.x += col.rotSpeed * 0.5 * delta;
        col.box.setFromObject(col.mesh);

        if (playerBox.intersectsBox(col.box)) {
            handleCollect(col, i);
            continue;
        }

        if (col.mesh.position.z > 15) {
            scene.remove(col.mesh);
            collectibles.splice(i, 1);
        }
    }

    // 7. Atualizar Partículas
    for (let i = particleSystems.length - 1; i >= 0; i--) {
        const pSystem = particleSystems[i];
        pSystem.age += delta;

        if (pSystem.age >= pSystem.maxAge) {
            scene.remove(pSystem.mesh);
            pSystem.mesh.geometry.dispose();
            pSystem.mesh.material.dispose();
            particleSystems.splice(i, 1);
            continue;
        }

        const pos = pSystem.mesh.geometry.attributes.position.array;
        
        if (pos.length === 3) {
            pos[0] += pSystem.velocities[0].x * delta;
            pos[1] += pSystem.velocities[0].y * delta;
            pos[2] += pSystem.velocities[0].z * delta;
        } else {
            for (let j = 0; j < pSystem.velocities.length; j++) {
                pos[j * 3] += pSystem.velocities[j].x * delta;
                pos[j * 3 + 1] += pSystem.velocities[j].y * delta;
                pos[j * 3 + 2] += pSystem.velocities[j].z * delta;
            }
        }
        pSystem.mesh.geometry.attributes.position.needsUpdate = true;
        pSystem.mesh.material.opacity = 1 - (pSystem.age / pSystem.maxAge);
    }
}

// Colisão com Dano / Morte
function handleCollision() {
    if (isTurboActive) {
        return; // Imunidade durante turbo
    }

    gameState = STATE_GAMEOVER;
    gameAudio.playExplosion();
    gameAudio.stopMusic();

    createExplosion(playerShip.position, 0x00f2fe);
    createExplosion(playerShip.position, 0xff0055);
    playerShip.visible = false;
    
    cameraShake = 1.6;
    
    setTimeout(() => {
        document.getElementById('ui-hud').classList.add('hidden');
        document.getElementById('ui-gameover').classList.remove('hidden');
        document.getElementById('final-score').innerText = `${Math.floor(distanceTraveled)}m`;
        
        if (distanceTraveled > highScore) {
            highScore = Math.floor(distanceTraveled);
            localStorage.setItem('neon_racer_highscore', highScore.toString());
        }
        document.getElementById('high-score').innerText = `${highScore}m`;
    }, 1000);
}

// Coleta de Energia
function handleCollect(collectible, index) {
    gameAudio.playCollect();
    createExplosion(collectible.mesh.position, 0xfff000);

    scene.remove(collectible.mesh);
    collectibles.splice(index, 1);

    if (!isTurboActive) {
        turboCoreCharge = Math.min(100, turboCoreCharge + 15);
        updateTurboUI();
    }

    distanceTraveled += 20;
}

function updateTurboUI() {
    const bar = document.getElementById('turbo-bar');
    const status = document.getElementById('turbo-status');
    
    bar.style.width = `${turboCoreCharge}%`;

    if (turboCoreCharge >= 100) {
        status.innerText = "SHIFT PARA TURBO";
        status.style.color = "#00f2fe";
        status.classList.add('pulse-text');
    } else {
        status.innerText = isTurboActive ? "TURBO ATIVO" : "SHIFT PARA ATIVAR";
        status.style.color = "#94a3b8";
        status.classList.remove('pulse-text');
    }
}

function activateTurbo() {
    if (turboCoreCharge < 100 || isTurboActive) return;
    
    isTurboActive = true;
    turboDuration = 4.0;
    gameAudio.playBoost();

    targetFov = 92;
    
    const light = new THREE.PointLight(0x00f2fe, 4, 30);
    light.position.set(0, 1, -2);
    playerShip.add(light);
    
    const burnRate = 100 / turboDuration;
    
    const interval = setInterval(() => {
        if (gameState !== STATE_PLAYING) {
            clearInterval(interval);
            return;
        }

        turboCoreCharge = Math.max(0, turboCoreCharge - (burnRate * 0.1));
        updateTurboUI();

        if (turboCoreCharge <= 0) {
            clearInterval(interval);
            isTurboActive = false;
            targetFov = 65;
            playerShip.remove(light);
        }
    }, 100);
}

// 6. Loop de Renderização e Animação

let lastTime = 0;
function animate(timestamp) {
    animationFrameId = requestAnimationFrame(animate);

    if (!lastTime) lastTime = timestamp;
    let delta = (timestamp - lastTime) / 1000;
    if (delta > 0.1) delta = 0.1;
    lastTime = timestamp;

    if (gameState === STATE_PLAYING) {
        const currentBaseSpeed = CONFIG.baseSpeed + (distanceTraveled * 0.025);
        const targetSpeed = isTurboActive ? currentBaseSpeed * CONFIG.turboSpeedMultiplier : currentBaseSpeed;
        gameSpeed = THREE.MathUtils.lerp(gameSpeed, targetSpeed, 3 * delta);

        distanceTraveled += gameSpeed * delta * 0.5;

        updatePlayer(delta);
        updateEnvironment(delta);
        updateCombatAndEntities(delta, timestamp);

        document.getElementById('hud-score').innerText = `${String(Math.floor(distanceTraveled)).padStart(4, '0')}m`;
        document.getElementById('hud-speed').innerText = `${Math.floor(gameSpeed * 10)} km/h`;

        if (keys.shift && turboCoreCharge >= 100) {
            activateTurbo();
        }
    }

    if (camera.fov !== targetFov) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 4 * delta);
        camera.updateProjectionMatrix();
    }

    if (cameraShake > 0.01) {
        cameraShake = THREE.MathUtils.lerp(cameraShake, 0, 5 * delta);
        camera.position.x = (Math.random() - 0.5) * cameraShake;
        camera.position.y = 4 + (Math.random() - 0.5) * cameraShake;
    } else {
        camera.position.x = 0;
        camera.position.y = 4;
    }

    // Renderizar via Composer se estiver ativo para o Bloom, caso contrário renderização normal
    if (composer) {
        composer.render();
    } else {
        renderer.render(scene, camera);
    }
}

// 7. Inputs

function setupInput() {
    window.addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'a' || e.key === 'ArrowLeft') keys.a = true;
        if (k === 'd' || e.key === 'ArrowRight') keys.d = true;
        if (e.key === ' ') {
            keys.space = true;
            e.preventDefault();
        }
        if (e.key === 'Shift') {
            keys.shift = true;
            e.preventDefault();
        }
    });

    window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'a' || e.key === 'ArrowLeft') keys.a = false;
        if (k === 'd' || e.key === 'ArrowRight') keys.d = false;
        if (e.key === ' ') keys.space = false;
        if (e.key === 'Shift') keys.shift = false;
    });

    // Suporte mobile/mouse para mover e atirar automaticamente
    const canvas = document.getElementById('game-canvas');
    let isPointerDown = false;

    const handlePointerMove = (clientX) => {
        if (gameState !== STATE_PLAYING) return;
        const normalizedX = (clientX / window.innerWidth) * 2 - 1;
        
        if (normalizedX < -0.3) {
            keys.a = true;
            keys.d = false;
        } else if (normalizedX > 0.3) {
            keys.d = true;
            keys.a = false;
        } else {
            keys.a = false;
            keys.d = false;
        }
    };

    window.addEventListener('pointerdown', (e) => {
        isPointerDown = true;
        handlePointerMove(e.clientX);
        
        // Clique atira em mobile/mouse
        if (gameState === STATE_PLAYING) {
            keys.space = true;
        }
    });

    window.addEventListener('pointermove', (e) => {
        if (isPointerDown) handlePointerMove(e.clientX);
    });

    window.addEventListener('pointerup', () => {
        isPointerDown = false;
        keys.a = false;
        keys.d = false;
        keys.space = false;
    });
}

// 8. Telas (UI)

function setupUI() {
    const btnStart = document.getElementById('btn-start');
    const btnRestart = document.getElementById('btn-restart');

    btnStart.addEventListener('click', startGame);
    btnRestart.addEventListener('click', startGame);
}

function startGame() {
    gameAudio.init();
    gameAudio.startMusic();

    gameState = STATE_PLAYING;
    gameSpeed = CONFIG.baseSpeed;
    distanceTraveled = 0;
    turboCoreCharge = 0;
    isTurboActive = false;
    playerX = 0;
    playerXCurrent = 0;
    
    // Limpar
    obstacles.forEach(o => scene.remove(o.mesh));
    collectibles.forEach(c => scene.remove(c.mesh));
    particleSystems.forEach(p => scene.remove(p.mesh));
    playerLasers.forEach(l => scene.remove(l.mesh));
    enemies.forEach(e => scene.remove(e.mesh));
    enemyLasers.forEach(el => scene.remove(el.mesh));
    
    obstacles = [];
    collectibles = [];
    particleSystems = [];
    playerLasers = [];
    enemies = [];
    enemyLasers = [];

    // Reset Player
    playerShip.position.set(0, CONFIG.shipHoverHeight, -10);
    playerShip.rotation.set(0, 0, 0);
    playerShip.visible = true;

    const now = performance.now();
    lastSpawnTime.obstacle = now;
    lastSpawnTime.collectible = now;
    lastSpawnTime.enemy = now + 1500; // Começa inimigos após 1.5s

    document.getElementById('ui-menu').classList.add('hidden');
    document.getElementById('ui-gameover').classList.add('hidden');
    document.getElementById('ui-hud').classList.remove('hidden');
    
    updateTurboUI();
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) {
        composer.setSize(window.innerWidth, window.innerHeight);
    }
}
