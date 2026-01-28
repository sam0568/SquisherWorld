import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

let scene, camera, renderer, controls, pet, bodyMat, apple;
let isRave = false, isAngry = false, peer, conn, pendingMessage = "", currentGiftMesh = null;
let originalColor = 0xffcad4;

const music = document.getElementById('bgMusic');
const bubble = document.getElementById('speech-bubble');
const statusText = document.getElementById('conn-status');
let guestPet = null;

// --- LÓGICA DE SENSORES (SACUDÓN) ---
let lastShake = 0;
function handleMotion(event) {
    const acc = event.accelerationIncludingGravity;
    if (!acc) return;

    // Calculamos la fuerza total del movimiento
    const totalForce = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);

    // Umbral de sacudón (25-30 es un valor estándar para "fuerte")
    if (totalForce > 30 && !isAngry && !isRave) {
        getAngry();
    }
}

function getAngry() {
    isAngry = true;
    bodyMat.color.set('#ff0000'); // Rojo de enojo
    speak("¡AY! ¡NO ME SACUDAS! 😡");
    
    // Vibración en Android
    if (navigator.vibrate) navigator.vibrate(300);

    setTimeout(() => {
        isAngry = false;
        bodyMat.color.set(originalColor);
        speak("Ya... me mareé... 😵‍💫");
    }, 3000);
}

// --- LÓGICA DE CONEXIÓN ---
window.connectViaRoom = () => {
    const room = document.getElementById('room-name').value.toLowerCase().trim();
    if(!room) return alert("Escribe un nombre de sala");
    
    statusText.innerText = "CONECTANDO...";
    document.getElementById('start-btn-container').style.display = 'block'; 
    
    // BUSCÁ ESTA PARTE EN TU CÓDIGO Y REEMPLAZALA:
    peer = new Peer('mascota-room-' + room, {
        config: {
            'iceServers': [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                { urls: 'stun:stun2.l.google.com:19302' }
            ]
        }
    });
    
    peer.on('open', () => {
        statusText.innerText = "SALA LISTA - ESPERANDO AMIGA...";
    });

    peer.on('error', (err) => {
        if(err.type === 'unavailable-id') {
            peer = new Peer();
            peer.on('open', () => {
                conn = peer.connect('mascota-room-' + room);
                setupReceiver();
            });
        } else {
            console.error("PeerJS error:", err);
            statusText.innerText = "ERROR DE CONEXIÓN. Intenta de nuevo.";
        }
    });

    peer.on('connection', c => { 
        conn = c; 
        setupReceiver(); 
    });
};

function setupReceiver() {
    conn.on('open', () => {
        statusText.innerText = "¡VÍNCULO ESTABLECIDO! ❤️";
        statusText.style.color = "var(--pink)"; 
    });
    
    conn.on('data', data => {

        if (data.type === 'teleport_arrival') {
        spawnGuest(data.color); 
        }
        console.log("Recibido:", data); // Para debug en consola

        // 1. Lógica de Abrazos
        if (data === 'hug') receiveHug();

        // 2. Lógica de Regalos
        if (data.type === 'gift') {
            pendingMessage = data.text;
            setTimeout(() => spawnGift(false), 500);
        }

        // 3. Lógica de TELETRANSPORTE (La que faltaba conectar bien)
        if (data.type === 'teleport_arrival') {
            receiveTeleport(data.color);
        }
    });
    
    conn.on('close', () => {
        statusText.innerText = "CONEXIÓN PERDIDA. Vuelve a vincularte.";
        statusText.style.color = "var(--dark)";
    });
}

function receiveHug() { 
    bodyMat.color.set('#ff0000'); 
    window.jump(); 
    speak("¡ABRAZO RECIBIDO! ❤️"); 
    setTimeout(() => bodyMat.color.set(originalColor), 1000);
}

window.sendGift = () => {
    if(!conn || !conn.open) return speak("¡Primero vincúlense para mandar regalos! 😢");
    const msg = prompt("Escribe el mensaje del regalo:");
    if(msg) { 
        spawnGift(true); 
        conn.send({ type: 'gift', text: msg }); 
        speak("¡Regalo lanzado! 🚀");
    }
};

function spawnGift(isSending) {
    const gift = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6,0.6,0.6), new THREE.MeshStandardMaterial({
        color: isSending?0xff71ce:0xfffb96, 
        roughness: 0.2
    }));
    box.castShadow = true; 
    gift.add(box);

    const ribbon1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.11), new THREE.MeshStandardMaterial({color: 0xffffff}));
    gift.add(ribbon1);
    const ribbon2 = ribbon1.clone();
    ribbon2.rotation.y = Math.PI / 2;
    gift.add(ribbon2);

    gift.position.set(0, isSending ? 2 : 10, 0); 
    scene.add(gift);

    let start = Date.now();
    const anim = () => {
        let p = (Date.now()-start)/1000;
        if(p<1.5) { 
            if(isSending) { 
                gift.position.y += 0.1; 
                gift.scale.multiplyScalar(0.98); 
            } else { 
                gift.position.y -= 0.1; 
                if(gift.position.y < 1.2) gift.position.y = 1.2; 
            }
            gift.rotation.y += 0.1;
            requestAnimationFrame(anim);
        } else {
            if(isSending) {
                scene.remove(gift); 
            } else { 
                document.getElementById('open-gift-btn').style.display = 'block'; 
                currentGiftMesh = gift; 
                speak("¡REGALO! Abrilo 🎁");
                window.jump(); 
            }
        }
    };
    anim();
}

window.openGift = () => {
    document.getElementById('gift-text-content').innerText = pendingMessage;
    document.getElementById('gift-modal').style.display = 'flex';
    document.getElementById('open-gift-btn').style.display = 'none';
    if(currentGiftMesh) { scene.remove(currentGiftMesh); currentGiftMesh = null; }
    speak("¡Qué lindo mensaje! 😍");
};

window.closeGift = () => { 
    document.getElementById('gift-modal').style.display = 'none'; 
};

window.getWikiData = async () => {
    try {
        const res = await fetch('https://es.wikipedia.org/api/rest_v1/page/random/summary');
        const data = await res.json();
        const frase = data.extract ? data.extract.split('.')[0] : data.title;
        speak(`¿Sabías que ${frase}.`);
        window.jump();
    } catch (e) {
        speak("Se cortó el internet del bosque 😅");
    }
};

window.askOracle = async () => {
    try {
        const res = await fetch('https://yesno.wtf/api');
        const data = await res.json();
        speak(data.answer === 'yes' ? "¡SÍ! ✅" : "¡NO! ❌");
        window.jump();
    } catch (e) {
        speak("El oráculo está durmiendo 😴");
    }
};

window.feed = () => {
    if(apple) scene.remove(apple); 
    apple = new THREE.Mesh(new THREE.SphereGeometry(0.3,16,16), new THREE.MeshStandardMaterial({color:0xff0000}));
    apple.position.set(0,0.5,2.5); scene.add(apple); 
    let start = Date.now();
    const anim = () => {
        let p = (Date.now()-start)/600;
        if(p<1) { 
            apple.position.lerp(new THREE.Vector3(0,1.3,0.8), p); 
            requestAnimationFrame(anim); 
        } else { 
            scene.remove(apple); apple = null; 
            speak("¡Yummm! 😋"); 
            window.jump();
        }
    };
    anim();
};

window.changeColor = () => { 
    const newColor = new THREE.Color().setHSL(Math.random(), 0.8, 0.6);
    originalColor = newColor.getHex();
    bodyMat.color.set(newColor); 
    speak("¡Nuevo look! 🎨");
    window.jump();
};

window.jump = () => {
    let start = Date.now();
    const anim = () => {
        let n = (Date.now()-start)/100; 
        if(n<Math.PI) { 
            pet.position.y = Math.sin(n)*2; 
            requestAnimationFrame(anim); 
        } else { 
            pet.position.y = 0; 
        }
    };
    anim();
};

window.toggleRave = () => { 
    isRave = !isRave; 
    document.getElementById('raveBtn').innerText = isRave ? "STOP 🛑" : "RAVE 🔥"; 
    speak(isRave ? "¡FIESTA! 🥳" : "¡Calma! 😌");
};

function speak(text) {
    bubble.innerText = text; 
    bubble.classList.add('active');
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = 'es-ES'; msg.pitch = 1.8; 
    window.speechSynthesis.speak(msg);
    setTimeout(() => bubble.classList.remove('active'), 5000); 
}

window.startApp = () => {
    // Pedir permiso para sensores en iOS
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission()
            .then(response => {
                if (response == 'granted') {
                    window.addEventListener('devicemotion', handleMotion);
                }
            })
            .catch(console.error);
    } else {
        window.addEventListener('devicemotion', handleMotion);
    }

    document.getElementById('start-screen').style.opacity = '0';
    setTimeout(() => document.getElementById('start-screen').style.display = 'none', 500);
    document.getElementById('ui').style.display = 'flex';
    if(music) music.play().catch(e => console.error("Error al reproducir música:", e));
};

// --- THREE.JS: INICIALIZACIÓN ---
function init() {
    scene = new THREE.Scene(); 
    scene.background = null; 
    scene.fog = new THREE.Fog(new THREE.Color(0xa3e4f7), 5, 25); 
    
    camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 1000);
    camera.position.set(0, 2, 8); 

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); 
    renderer.shadowMap.enabled = true; 
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
    document.body.appendChild(renderer.domElement);
    
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.2; 
    controls.minDistance = 3;
    controls.maxDistance = 15;

    scene.add(new THREE.AmbientLight(0xffffff, 0.8)); 
    const sun = new THREE.DirectionalLight(0xffffff, 2); 
    sun.position.set(5, 10, 5); 
    sun.castShadow = true; 
    scene.add(sun);

    const groundMat = new THREE.MeshStandardMaterial({ color: 0x91cf50 });
    const ground = new THREE.Mesh(new THREE.CircleGeometry(25, 64), groundMat); 
    ground.rotation.x = -Math.PI / 2; 
    ground.receiveShadow = true; 
    scene.add(ground);

    pet = new THREE.Group();
    bodyMat = new THREE.MeshStandardMaterial({color: originalColor, roughness:0.4});
    
    const body = new THREE.Mesh(new THREE.SphereGeometry(1,32,32), bodyMat);
    body.position.y = 1; 
    body.castShadow = true; 
    pet.add(body);
    
    const earGeo = new THREE.SphereGeometry(0.3, 16, 16);
    const earL = new THREE.Mesh(earGeo, bodyMat);
    earL.position.set(-0.6, 1.8, 0.1); earL.castShadow = true; pet.add(earL);
    const earR = new THREE.Mesh(earGeo, bodyMat);
    earR.position.set(0.6, 1.8, 0.1); earR.castShadow = true; pet.add(earR);
    
    const eyeGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const eyeMat = new THREE.MeshBasicMaterial({color: 0x111});
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.35, 1.3, 0.88); pet.add(eyeL);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.35; pet.add(eyeR);
    
    scene.add(pet);
    createForest();
}

function createForest() {
    const treeGroup = new THREE.Group();
    const numTrees = 12; 
    for (let i = 0; i < numTrees; i++) {
        const angle = (i / numTrees) * Math.PI * 2;
        const dist = 7 + Math.random() * 5; 
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.3, 1), 
            new THREE.MeshStandardMaterial({color: 0x8B4513})
        );
        trunk.position.y = 0.5;
        trunk.castShadow = true;
        tree.add(trunk);
        const foliage = new THREE.Mesh(
            new THREE.SphereGeometry(0.8, 12, 12), 
            new THREE.MeshStandardMaterial({color: 0x7cfc00})
        );
        foliage.position.y = 1.6;
        foliage.castShadow = true;
        tree.add(foliage);
        tree.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
        treeGroup.add(tree);
    }
    scene.add(treeGroup);
}

function animate() {
    requestAnimationFrame(animate);
    const t = Date.now();
    
    if (isAngry) {
        // Tiembla de enojo
        pet.position.x = (Math.random() - 0.5) * 0.3;
        pet.rotation.z = (Math.random() - 0.5) * 0.2;
    } else if (isRave) {
        pet.position.y = Math.abs(Math.sin(t*0.015))*1.5;
        pet.position.x = 0;
        pet.rotation.y += 0.2;
    } else {
        pet.position.x = 0;
        pet.scale.y = 1 + Math.sin(t*0.003)*0.05;
        pet.rotation.z = 0;
    }
    
    controls.update();
    renderer.render(scene, camera);
}

// --- EXTENSIÓN: TELETRANSPORTE Y GOLPES (PEGAR AL FINAL DEL SCRIPT) ---

let isPunched = false;
let isHere = true; 

// 1. FUNCIÓN DE TELETRANSPORTE (SALIDA)
window.teleport = () => {
    if (!conn || !conn.open) {
        speak("¡Primero vinculate con alguien! 🌌");
        return;
    }
    if (!isHere) return speak("¡Ya me fui! 😂");

    speak("¡ABRÍ EL PORTAL QUE VOY! 🌀✨");

    let start = Date.now();
    const outAnim = () => {
        let p = (Date.now() - start) / 1000;
        if (p < 1) {
            pet.scale.set(1 - p, 1 - p, 1 - p);
            pet.rotation.y += p * 0.5;
            pet.position.y += 0.2;
            requestAnimationFrame(outAnim);
        } else {
            isHere = false;
            scene.remove(pet); 
            conn.send({ type: 'teleport_arrival', color: originalColor });
            statusText.innerText = "TU MASCOTA SE FUE DE VISITA ✈️";
        }
    };
    outAnim();
};

// 2. FUNCIÓN DE LLEGADA (ENTRADA)
function receiveTeleport(friendColor) {
    if (isHere) return;
    isHere = true;
    originalColor = friendColor; 
    bodyMat.color.set(originalColor);
    
    pet.scale.set(0, 0, 0);
    pet.position.set(0, 15, 0); 
    scene.add(pet);

    speak("¡LLEGUÉ POR EL PORTAL! 🚪✨");
    statusText.innerText = "¡TENÉS UNA VISITA! ❤️";

    let start = Date.now();
    const inAnim = () => {
        let p = (Date.now() - start) / 1200;
        if (p < 1) {
            pet.scale.set(p, p, p);
            pet.position.y = 15 - (p * 15);
            requestAnimationFrame(inAnim);
        } else {
            pet.scale.set(1, 1, 1);
            pet.position.y = 0;
            window.jump();
        }
    };
    inAnim();
}

// 3. FUNCIÓN DE GOLPE (SQUISH)
window.punchSquisher = () => {
    if (isAngry || isPunched || !isHere) return;
    isPunched = true;
    let start = Date.now();
    const punchAnim = () => {
        let p = (Date.now() - start) / 300;
        if (p < 0.5) {
            let iP = p * 2;
            pet.scale.y = 1 - (iP * 0.6);
            pet.scale.x = 1 + (iP * 0.5);
        } else if (p < 1) {
            let iP = (p - 0.5) * 2;
            pet.scale.y = 0.4 + (iP * 0.6);
            pet.scale.x = 1.5 - (iP * 0.5);
        }
        if (p < 1) requestAnimationFrame(punchAnim);
        else { pet.scale.set(1, 1, 1); isPunched = false; }
    };
    punchAnim();
    speak("¡AUCH! 🤕");
    if (navigator.vibrate) navigator.vibrate(100);
};

// 4. PARCHE PARA EL RECEPTOR EXISTENTE
// Buscá tu función setupReceiver() original y agregale la línea del teleport_arrival
// O simplemente reemplazá tu setupReceiver() por esta:
const oldSetupReceiver = setupReceiver; 
setupReceiver = () => {
    oldSetupReceiver(); // Ejecuta abrazos y regalos
    conn.on('data', data => {
        if (data.type === 'teleport_arrival') {
            receiveTeleport(data.color);
        }
    });
};

// 5. ACTIVAR EL DOBLE CLICK PARA EL GOLPE
window.addEventListener('dblclick', window.punchSquisher);


// invitado: 


function spawnGuest(friendColor) {
    // Si ya hay un invitado, lo sacamos para que no se llene de bichos
    if (guestPet) scene.remove(guestPet);

    guestPet = pet.clone(); // Clonamos la estructura de tu mascota
    
    // Le aplicamos el color de tu amigo a todas las partes del cuerpo
    guestPet.traverse((child) => {
        if (child.isMesh && child.material.color) {
            // Si es el cuerpo u orejas (que usan el mismo material)
            if (child.material === bodyMat) {
                child.material = bodyMat.clone();
                child.material.color.set(friendColor);
            }
        }
    });

    guestPet.position.set(2, 10, 0); // Aparece un poco a la derecha y arriba
    scene.add(guestPet);

    speak("¡MIRÁ! ¡VINO UN AMIGO A VISITARNOS! 🐾✨");

    // Animación de caída para el invitado
    let start = Date.now();
    const fall = () => {
        let p = (Date.now() - start) / 1000;
        if (p < 1) {
            guestPet.position.y = 10 - (p * 9);
            guestPet.rotation.y += 0.1;
            requestAnimationFrame(fall);
        } else {
            guestPet.position.y = 1;
        }
    };
    fall();
}

// -- autodestrucción

window.totalAnnihilation = () => {
    speak("autodestrucción⚠️");
    
    // 1. Efecto visual previo: El cielo se pone negro/rojo
    scene.background = new THREE.Color(0x220000);
    if(scene.fog) scene.fog.color.set(0x000000);

    let objectsToBlast = [];
    
    // Buscamos todo lo que hay en la escena: árboles, suelo, mascota
    scene.traverse((child) => {
        if (child.isMesh) {
            objectsToBlast.push(child);
            // Les damos una velocidad inicial aleatoria para la explosión
            child.userData.velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 0.8,
                Math.random() * 1.2,
                (Math.random() - 0.5) * 0.8
            );
            child.userData.rotVel = Math.random() * 0.2;
        }
    });

    let start = Date.now();
    const duration = 4000; // 4 segundos de vuelo

    const blastAnim = () => {
        let p = (Date.now() - start) / duration;

        if (p < 1) {
            objectsToBlast.forEach((obj) => {
                // El suelo se parte y cae, los árboles y el bicho vuelan
                obj.position.add(obj.userData.velocity);
                obj.rotation.x += obj.userData.rotVel;
                obj.rotation.z += obj.userData.rotVel;
                
                // Gravedad para que eventualmente "caigan" al vacío
                obj.userData.velocity.y -= 0.01;
                
                // Se van achicando (desintegrando)
                let s = 1 - p;
                obj.scale.set(s, s, s);
            });

            // Sacudida de cámara violenta
            camera.position.x += (Math.random() - 0.5) * 0.2;
            camera.position.y += (Math.random() - 0.5) * 0.2;

            requestAnimationFrame(blastAnim);
        } else {
            // El mundo ya no existe
            cleanScene();
            setTimeout(rebuildWorld, 2000);
        }
    };

    if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 1000]);
    blastAnim();
};

function cleanScene() {
    // Limpiamos todo menos la luz y la cámara
    const toRemove = [];
    scene.traverse(child => {
        if(child.isMesh) toRemove.push(child);
    });
    toRemove.forEach(obj => scene.remove(obj));
    speak("Silencio absoluto...");
}

function rebuildWorld() {
    speak("Reiniciando simulación... 🛠️");
    
    // Restaurar colores originales
    scene.background = new THREE.Color(0xa3e4f7);
    if(scene.fog) scene.fog.color.set(0xa3e4f7);
    camera.position.set(0, 2, 8);

    // Llamamos a tus funciones originales de creación
    // Asegurate de que estos nombres coincidan con tus funciones de inicio
    init(); 
    // Si init() crea la escena de cero, perfecto. 
    // Si no, podés llamar a:
    // createPet(); 
    // createForest();
    // Y resetear el suelo manualmente.
}

init(); 
animate();