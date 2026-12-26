// Lines the 3D world up with the page: y = 0 is the top edge of the translator, to the pixel.
import * as THREE from '../vendor/three.js';
import { Cat } from './cat.js';

const DISTANCE = 11, EYE_LEVEL = 2.1;
const ease = t => t * t * (3 - 2 * t);

export class Stage {
    constructor(canvas, panel, still) {
        this.canvas = canvas;
        this.panel = panel;
        this.still = still;
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        this.ratio = Math.min(devicePixelRatio, 2);
        const small = Math.min(innerWidth, innerHeight) < 600;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera();
        this.camera.position.set(0, EYE_LEVEL, DISTANCE);
        this.cat = new Cat(small);
        this.cat.mood.shiver = 0;
        this.scene.add(this.cat.group);

        const sun = new THREE.DirectionalLight('#fff3e0', 3);
        sun.position.set(-4, 7, 7);
        this.scene.add(sun, new THREE.HemisphereLight('#cfe0ff', '#7d5a4a', 1.6));

        // The panel, as something to hide behind
        this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 20), new THREE.MeshBasicMaterial({ colorWrite: false }));
        this.wall.position.set(0, -10, 0);
        this.wall.renderOrder = -1;
        this.scene.add(this.wall);

        // Soft contact shadows on the page
        const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d');
        const blur = g.createRadialGradient(32, 32, 2, 32, 32, 32);
        blur.addColorStop(0, 'rgba(12,22,60,.5)');
        blur.addColorStop(1, 'rgba(12,22,60,0)');
        g.fillStyle = blur;
        g.fillRect(0, 0, 64, 64);
        const shade = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
        this.shadows = [0, 1].map(i => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .66), shade);
            m.position.set(i ? .56 : -.48, -.17, .015);
            this.scene.add(m);
            return m;
        });

        this.makeGlass();
        this.jobs = new Set();
        this.speed = { sum: 0, n: 0 };
        addEventListener('resize', () => this.fit());
        addEventListener('scroll', () => this.fit(), { passive: true });
        new ResizeObserver(() => this.fit()).observe(panel);
        this.fit();
    }

    fit() {
        const w = innerWidth, h = innerHeight, r = this.panel.getBoundingClientRect();
        // Measured without the arrival animation
        const top = this.panel.offsetTop - scrollY;
        this.top = top;
        this.unit = Math.min((this.panel.offsetTop - (w < 760 ? 100 : 8)) / 2.95, w / 3.75);
        const u = this.unit, near = .5, k = near / DISTANCE, cx = w / 2;
        // Off-centre lens: exact at z = 0, while we look slightly down on him
        this.camera.projectionMatrix.makePerspective(-cx / u * k, (w - cx) / u * k, (top / u - EYE_LEVEL) * k, ((top - h) / u - EYE_LEVEL) * k, near, 40);
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
        this.renderer.setPixelRatio(this.ratio);
        this.renderer.setSize(w, h, false);
        const half = r.width / u / 2;
        this.wall.scale.x = half * 2;
        this.glassX = -Math.min(1.85, half - .3);
        this.cat.tailRoom = Math.min(half - .3, 2.15);
        if (this.glass === 'standing') this.glassHome();
    }

    // Where the pointer is, in cat terms
    toCat(x, y) {
        const px = innerWidth / 2, py = this.top - 1.6 * this.unit;
        const dx = (x - px) / this.unit, dy = (py - y) / this.unit;
        const clamp = v => Math.max(-1, Math.min(1, v));
        return { look: [clamp(dx / 3.2), clamp(dy / 2)], onHead: Math.hypot(dx, dy * 1.1) < .98 };
    }

    /* ---------------------------------------------------------- the glass */

    makeGlass() {
        const wall = new THREE.MeshStandardMaterial({ color: '#eaf3ff', transparent: true, opacity: .34, roughness: .05, side: THREE.DoubleSide, depthWrite: false });
        const milk = new THREE.MeshStandardMaterial({ color: '#fffdf5', roughness: .35 });
        this.cup = new THREE.Group();
        const pour = new THREE.Mesh(new THREE.CylinderGeometry(.165, .14, .36, 40), milk);
        pour.position.y = .21;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(.2, .16, .58, 40, 1, true), wall);
        body.position.y = .29;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(.2, .009, 10, 48), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .1 }));
        rim.rotation.x = Math.PI / 2;
        rim.position.y = .58;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(.16, .155, .03, 40), new THREE.MeshStandardMaterial({ color: '#cfe0f7', roughness: .1 }));
        foot.position.y = .015;
        this.cup.add(pour, foot, body, rim);
        this.scene.add(this.cup);
        this.glass = 'standing';
    }

    glassHome() {
        this.cup.position.set(this.glassX, 0, -.3);
        this.cup.rotation.set(0, 0, 0);
    }

    restoreGlass() {
        this.cup.visible = true;
        this.glassHome();
        this.glass = 'standing';
        return this.run(.35, t => { this.cup.position.y = (1 - ease(t)) * .8; });
    }

    run(seconds, step) {
        return new Promise(done => this.jobs.add({ t: 0, seconds, step, done }));
    }

    // Paw out, tap, tap, look you in the eye, tap
    async pushGlass(sound) {
        this.glass = 'moving';
        const arm = this.cat.arms[0], home = arm.userData.home, turn = arm.rotation.y;
        const reach = new THREE.Vector3(this.glassX + .34, .3, -.62);
        await this.run(.7, t => {
            const k = ease(t);
            arm.position.lerpVectors(home, reach, k);
            arm.position.y += Math.sin(t * Math.PI) * .3;
            arm.rotation.y = turn + k * -.45;
            arm.rotation.x = -.25 * k;
        });
        for (let i = 0; i < 3; i++) {
            const z = this.cup.position.z, z0 = arm.position.z;
            await this.run(.09, t => {
                arm.position.z = z0 + .17 * t;
                this.cup.position.z = z + .16 * t;
            });
            sound();
            await this.run(i === 1 ? .95 : .4, t => { arm.position.z = z0 + .17 - .02 * ease(t); });
        }
        const from = this.cup.position.clone(), a0 = arm.position.clone(), y0 = arm.rotation.y;
        const floor = (innerHeight - this.top) / this.unit + 1;
        const fall = this.run(this.still ? .05 : Math.sqrt(floor / 7), t => {
            const s = t * Math.sqrt(floor / 7);
            this.cup.position.set(from.x, from.y - 7 * s * s, from.z + .3 + s * .5);
            this.cup.rotation.set(s * 5.5, 0, s * 1.6);
        });
        this.run(.9, t => {
            const k = ease(t);
            arm.position.lerpVectors(a0, home, k);
            arm.position.y += Math.sin(t * Math.PI) * .25;
            arm.rotation.y = y0 + (turn - y0) * k;
            arm.rotation.x = -.25 * (1 - k);
        });
        await fall;
        this.cup.visible = false;
        this.glass = 'gone';
    }

    // One quick warning
    swat() {
        const arm = this.cat.arms[1], home = arm.userData.home;
        return this.run(.5, t => {
            const k = Math.sin(t * Math.PI);
            arm.position.set(home.x - k * .1, home.y + k * 1.15, home.z + k * .8);
            arm.rotation.x = -k * 1.1;
            arm.rotation.z = Math.sin(t * Math.PI * 3) * .5 * k;
        });
    }

    start() {
        let last = 0;
        this.renderer.setAnimationLoop(now => {
            const dt = Math.min(.1, (now - last) / 1000 || .016);
            last = now;
            for (const j of [...this.jobs]) {
                j.t = Math.min(1, j.t + dt / j.seconds);
                j.step(j.t);
                if (j.t === 1) { this.jobs.delete(j); j.done(); }
            }
            this.cat.update(dt, now / 1000);
            this.shadows.forEach((m, i) => {
                const a = this.cat.arms[i];
                m.visible = a.position.distanceTo(a.userData.home) < .12;
            });
            this.renderer.render(this.scene, this.camera);
            this.speed.sum += dt;
            if (++this.speed.n === 45) {
                if (this.speed.sum / 45 > .027 && this.ratio > .8) {
                    this.ratio = Math.max(.75, this.ratio * .8);
                    this.fit();
                }
                this.speed = { sum: 0, n: 0 };
            }
        });
    }
}
