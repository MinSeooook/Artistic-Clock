/**
 * Artistic Clock Controller
 */

class ArtisticClock {


    constructor() {
        this.container = document.getElementById('clock-container');
        this.mode = 'number'; // 'number' or 'text'
        this.activeElements = [];
        this.elementStates = []; // Store physics state for each element
        this.hands = {};

        // Configuration
        this.switchInterval = 10000;

        // Data
        this.hoursNumber = ["12", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"];
        this.hoursText = ["TWELVE", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN"];

        // Mouse State
        this.mouse = { x: -1000, y: -1000 };
        window.addEventListener('mousemove', (e) => {
            this.mouse.x = e.clientX - window.innerWidth / 2;
            this.mouse.y = e.clientY - window.innerHeight / 2;
        });

        this.init();
    }

    init() {
        // Create Hands
        this.createHand('hour');
        this.createHand('minute');
        this.createHand('second');

        // Create Markers
        this.createMarkers();

        this.updateTime();
        // this.initNoise(); // Removed noise request

        // Manual Toggle Setup (Keep button just in case, but user wants auto 3s)
        const btn = document.getElementById('toggle-mode');
        if (btn) btn.addEventListener('click', () => this.cycleMode());

        // Auto-Switching Removed
        // setInterval(() => this.cycleMode(), 3000); 

        // Animation Loop for physics (continuous)
        this.animatePhysics();
    }

    animatePhysics() {
        const time = Date.now() * 0.001;

        this.elementStates.forEach(state => {
            const { baseX, baseY, element, index } = state;

            // --- Forces Calculation ---

            // 1. Floating Force (Ambient)
            // INCREASED RANGE as requested
            // Amplitude changed from 10 to 30 for wider movement
            const floatX = Math.sin(time * 0.5 + index) * 30;
            const floatY = Math.cos(time * 0.4 + index) * 30;
            const homeX = baseX + floatX;
            const homeY = baseY + floatY;

            // 2. Spring Force (Pull towards Home)
            // F = -k * displacement
            const k = 0.08; // Stiffness
            const dxHome = homeX - state.currentX;
            const dyHome = homeY - state.currentY;
            const axSpring = dxHome * k;
            const aySpring = dyHome * k;

            // 3. Repulsion Force (Push away from Mouse)
            const dxMouse = state.currentX - this.mouse.x;
            const dyMouse = state.currentY - this.mouse.y;
            const distSq = dxMouse * dxMouse + dyMouse * dyMouse;
            const dist = Math.sqrt(distSq);

            let axRepel = 0;
            let ayRepel = 0;

            const radius = 250; // Interaction Radius
            if (dist < radius && dist > 0) {
                // Force magnitude = (1 - dist/radius) * Power
                const power = 2000; // Push strength
                const factor = (1 - dist / radius);
                const force = factor * factor * power;

                axRepel = (dxMouse / dist) * force;
                ayRepel = (dyMouse / dist) * force;
            }

            // --- Integration (Euler semi-implicit) ---
            const ax = axSpring + (axRepel * 0.05);
            const ay = aySpring + (ayRepel * 0.05);

            // Update Velocity
            state.vx = (state.vx || 0) + ax;
            state.vy = (state.vy || 0) + ay;

            // Apply Damping (Inertia/Friction)
            const friction = 0.85;
            state.vx *= friction;
            state.vy *= friction;

            // Update Position
            state.currentX += state.vx;
            state.currentY += state.vy;

            // --- Constraints (Screen Walls) ---
            const padding = 60;
            const limitX = window.innerWidth / 2 - padding;
            const limitY = window.innerHeight / 2 - padding;

            if (state.currentX > limitX) {
                state.currentX = limitX;
                state.vx *= -0.5;
            } else if (state.currentX < -limitX) {
                state.currentX = -limitX;
                state.vx *= -0.5;
            }

            if (state.currentY > limitY) {
                state.currentY = limitY;
                state.vy *= -0.5;
            } else if (state.currentY < -limitY) {
                state.currentY = -limitY;
                state.vy *= -0.5;
            }

            // Apply Transform
            element.style.transform = `translate(${state.currentX}px, ${state.currentY}px)`;
        });

        requestAnimationFrame(() => this.animatePhysics());
    }

    createHand(type) {
        const hand = document.createElement('div');
        hand.classList.add('hand', `${type}-hand`);
        // Inner visual part of hand
        const line = document.createElement('div');
        line.classList.add('hand-line');
        hand.appendChild(line);

        this.container.appendChild(hand);
        this.hands[type] = hand;
    }

    createMarkers() {
        // Clear previous
        this.activeElements.forEach(el => el.remove());
        this.activeElements = [];
        this.elementStates = [];

        for (let i = 0; i < 12; i++) {
            const el = document.createElement('div');
            el.classList.add('time-marker');
            el.dataset.index = i;
            if (this.mode === 'number') {
                el.textContent = this.hoursNumber[i];
            } else {
                el.classList.add('text-mode-marker');
                el.textContent = this.hoursText[i];
            }
            this.container.appendChild(el);
            this.activeElements.push(el);

            // Calculate Base Position
            const radius = Math.min(window.innerWidth, window.innerHeight) * 0.35;
            const angleDeg = i * 30 - 90;
            const angleRad = angleDeg * (Math.PI / 180);
            const bx = Math.cos(angleRad) * radius;
            const by = Math.sin(angleRad) * radius;

            this.elementStates.push({
                element: el,
                index: i,
                baseX: bx,
                baseY: by,
                currentX: bx, // Start at correct pos
                currentY: by,
                isRepelled: false,
                repelTargetX: 0,
                repelTargetY: 0
            });
        }

        // Initial Theme Sync
        this.syncTheme();
    }

    updateMarkers() {
        // Just update content, positions handled by physics loop
        this.activeElements.forEach((el, i) => {
            if (this.mode === 'number') {
                el.textContent = this.hoursNumber[i];
                el.classList.remove('text-mode-marker');
            } else {
                el.textContent = this.hoursText[i];
                el.classList.add('text-mode-marker');
            }
        });
    }

    initNoise() {
        const canvas = document.getElementById('canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        const resize = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            drawNoise();
            // Recalculate radius in createMarkers/update logic if needed, 
            // but for now we just let them stay or full refresh
            this.createMarkers();
        };

        const drawNoise = () => {
            const w = canvas.width;
            const h = canvas.height;
            const idata = ctx.createImageData(w, h);
            const buffer32 = new Uint32Array(idata.data.buffer);
            const len = buffer32.length;

            for (let i = 0; i < len; i++) {
                if (Math.random() < 0.1) {
                    buffer32[i] = 0xffffffff;
                }
            }
            ctx.putImageData(idata, 0, 0);
        };

        window.addEventListener('resize', resize);
        resize();
    }

    cycleMode() {
        this.mode = this.mode === 'number' ? 'text' : 'number';
        document.body.classList.toggle('mode-text', this.mode === 'text');
        this.updateMarkers();
        this.syncTheme();
    }

    syncTheme() {
        // Theme Rule: White=Number, Black=Text
        const theme = this.mode === 'number' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', theme);
    }

    updateTime() {
        const now = new Date();
        const s = now.getSeconds();
        const sMs = now.getMilliseconds();
        const m = now.getMinutes();
        const h = now.getHours();

        // Smooth continuous rotation
        const sDeg = ((s + sMs / 1000) / 60) * 360;
        const mDeg = ((m + s / 60) / 60) * 360;
        const hDeg = ((h % 12 + m / 60) / 12) * 360;

        if (this.hands.second) this.hands.second.style.transform = `rotate(${sDeg}deg)`;
        if (this.hands.minute) this.hands.minute.style.transform = `rotate(${mDeg}deg)`;
        if (this.hands.hour) this.hands.hour.style.transform = `rotate(${hDeg}deg)`;

        requestAnimationFrame(() => this.updateTime());
    }


}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    new ArtisticClock();
});
