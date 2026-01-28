// --- SCRIPT DE EXPANSIÓN: TELETRANSPORTE Y GOLPES ---
// (Este script asume que 'pet', 'scene', 'conn', etc., ya existen)

let isPunched = false;
let isHere = true; // Control dimensional

// 1. FUNCIÓN DE TELETRANSPORTE (SALIDA)
window.teleport = () => {
    if (!conn || !conn.open) return speak("¡Sin vínculo no hay portales! 🌌");
    if (!isHere) return speak("¡Pero si ya me fui! 😂");

    speak("¡PORTAL ABIERTO, ALLÁ VOY! 🌀✨");

    let start = Date.now();
    const duration = 1000;

    const outAnim = () => {
        let p = (Date.now() - start) / duration;
        if (p < 1) {
            // Se succiona hacia arriba y gira
            pet.scale.set(1 - p, 1 - p, 1 - p);
            pet.rotation.y += p * 0.5;
            pet.position.y += 0.2;
            requestAnimationFrame(outAnim);
        } else {
            isHere = false;
            scene.remove(pet); // Desaparece de este mundo
            conn.send({ type: 'teleport_arrival', color: originalColor });
            statusText.innerText = "TU MASCOTA ESTÁ DE VISITA ✈️";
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
    pet.position.set(0, 15, 0); // Viene de muy arriba
    scene.add(pet);

    speak("¡HOLA! ¡LLEGUÉ POR EL PORTAL! 🚪✨");
    statusText.innerText = "¡TENÉS UNA VISITA! ❤️";

    let start = Date.now();
    const inAnim = () => {
        let p = (Date.now() - start) / 1200;
        if (p < 1) {
            pet.scale.set(p, p, p);
            pet.position.y = 15 - (p * 15); // Cae a tierra
            requestAnimationFrame(inAnim);
        } else {
            pet.scale.set(1, 1, 1);
            pet.position.y = 0;
            window.jump(); // Salto de alegría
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
            let innerP = p * 2;
            pet.scale.y = 1 - (innerP * 0.6); // Se aplasta
            pet.scale.x = 1 + (innerP * 0.5);
        } else if (p < 1) {
            let innerP = (p - 0.5) * 2;
            pet.scale.y = 0.4 + (innerP * 0.6); // Rebota
            pet.scale.x = 1.5 - (innerP * 0.5);
        }

        if (p < 1) {
            requestAnimationFrame(punchAnim);
        } else {
            pet.scale.set(1, 1, 1);
            isPunched = false;
        }
    };
    
    punchAnim();
    speak("¡AUCH! ¡No me pegues! 🤕");
    if (navigator.vibrate) navigator.vibrate(100);
};

// 4. PARCHE PARA EL RECEPTOR
// Agregamos esto para que tu setupReceiver actual reconozca el portal
const originalSetup = setupReceiver;
setupReceiver = () => {
    originalSetup(); // Ejecuta lo que ya tenías (hug, gift)
    conn.on('data', data => {
        if (data.type === 'teleport_arrival') {
            receiveTeleport(data.color);
        }
    });
};

// 5. PARCHE PARA DOBLE TAP (GOLPE)
// Se activa al hacer doble click en la pantalla
window.addEventListener('dblclick', window.punchSquisher);