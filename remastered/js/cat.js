// Boris. World units: his head is about 2 wide, y = 0 is the top edge of the translator,
// z = 0 is its front. Everything in front of z = 0 hangs over the page.
import * as THREE from '../vendor/three.js';
import { field, fur, sculpt, shared } from './fur.js';

const EYE = { x: .37, y: .06, z: .66, r: .245 };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export class Cat {
    constructor(small) {
        const shells = small ? 18 : 28, detail = small ? 20 : 28;
        this.group = new THREE.Group();
        this.mood = { look: new THREE.Vector2(), pupil: .3, lids: 0, mouth: 0, ears: 0, alert: 0, purr: 0, tail: 1, away: 0 };
        this.now = { yaw: 0, pitch: 0, roll: 0, eyeX: 0, eyeY: 0, pupil: .3, lids: 0, mouth: 0, ears: 0, tail: 0, away: 0 };
        this.blink = { at: 2, t: 1 };
        this.flick = [0, 0];

        /* body, sitting like a loaf */
        const body = fur(sculpt([
            [0, -.1, .25, .98, 1.02, .8], [0, -.2, -.7, 1.32, 1.05, 1.2], [.9, -.5, -.5, .6, .65, .9], [-.9, -.5, -.5, .6, .65, .9],
        ], { detail, melt: .5, length: () => .2, centre: [0, -.1, -.3] }), 2, { shells, density: 26, comb: [0, -.5, 0] });
        body.position.set(0, .72, -1.55);
        this.body = body;

        /* head */
        this.head = new THREE.Group();
        this.head.position.set(0, 1.42, -.72);
        const skull = [
            [0, .08, 0, 1, .84, .82], [.46, -.26, .3, .52, .42, .48], [-.46, -.26, .3, .52, .42, .48],
            [0, -.02, .6, .26, .32, .3], [.155, -.33, .74, .23, .185, .22], [-.155, -.33, .74, .23, .185, .22],
            [EYE.x, EYE.y, .9, -.2, .2, .2], [-EYE.x, EYE.y, .9, -.2, .2, .2],
        ];
        const face = (x, y, z) => {
            const eye = Math.hypot(Math.abs(x) - EYE.x, y - EYE.y, z - .8);
            const front = smooth(.45, .85, z);
            return Math.max(.012, (.2 - .13 * front) * smooth(.2, .46, eye) * (y < -.2 && z > .7 ? .55 : 1) + .012);
        };
        this.head.add(fur(sculpt(skull, { detail: detail + 6, melt: .26, length: face }), 0, { shells, density: 38, comb: [0, -.15, -.5] }));

        // Where the face is, seen from the front, so features sit on it and not in it
        const solid = field(skull, .26);
        const front = (x, y, out = 0) => {
            let z = 1.6;
            for (let i = 0, d; i < 60 && (d = solid(x, y, z)) > .001; i++) z -= d * .7;
            return z + out;
        };
        this.lipZ = front(0, -.42);

        /* jaw and mouth */
        this.jaw = new THREE.Group();
        const chin = fur(sculpt([[0, 0, 0, .2, .13, .2]], { detail: 12, length: () => .05, reach: 1 }), 4, { shells: 14, density: 44 });
        this.jaw.add(chin);
        this.throat = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: '#43101a' }));
        this.tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: '#f0727c', roughness: .4 }));
        this.head.add(this.jaw, this.throat, this.tongue);
        this.fangs = [-1, 1].map(s => {
            const f = new THREE.Mesh(new THREE.ConeGeometry(.02, .085, 12), new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: .3 }));
            f.rotation.x = Math.PI;
            f.position.set(s * .1, -.5, front(.1, -.44, -.03));
            this.head.add(f);
            return f;
        });

        /* nose */
        const nose = new THREE.Shape();
        nose.moveTo(0, -.062);
        nose.bezierCurveTo(-.03, -.045, -.1, -.01, -.088, .034);
        nose.bezierCurveTo(-.075, .06, .075, .06, .088, .034);
        nose.bezierCurveTo(.1, -.01, .03, -.045, 0, -.062);
        const noseMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(nose, { depth: .02, bevelSize: .016, bevelThickness: .03, bevelSegments: 6, curveSegments: 16 }), new THREE.MeshStandardMaterial({ color: '#e8707a', roughness: .38 }));
        noseMesh.position.set(0, -.17, front(0, -.17, .012));
        noseMesh.rotation.x = -.22;
        this.head.add(noseMesh);
        const line = new THREE.MeshBasicMaterial({ color: '#6b2a20' });
        const lip = pts => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 20, .0095, 8), line);
        this.head.add(lip([-.225, -.28, -.33].map(y => [0, y, front(0, y, .045)])));
        for (const s of [-1, 1]) this.head.add(lip([[0, -.33], [.06, -.39], [.14, -.415], [.225, -.385]].map(([x, y]) => [s * x, y, front(x, y, .045)])));

        /* eyes */
        this.eyes = [-1, 1].map(s => this.makeEye(s));

        /* ears */
        this.ears = [-1, 1].map(s => {
            const pivot = new THREE.Group();
            pivot.position.set(s * .56, .62, -.04);
            const ear = fur(sculpt([[0, 0, 0, .36, .2, .18], [0, .2, 0, .285, .2, .125], [0, .38, 0, .2, .2, .09], [0, .55, 0, .105, .18, .06], [0, .3, .21, -.17, .32, .15]],
                { detail: 16, melt: .16, centre: [0, .16, -.05], reach: 1.2, length: (x, y, z) => (z > .02 ? .05 : .075) }), 1, { shells: 16, density: 46, comb: [0, .5, 0] });
            pivot.add(ear);
            this.head.add(pivot);
            return pivot;
        });

        /* whiskers */
        const hair = new THREE.MeshBasicMaterial({ color: '#fffdf6' });
        this.whiskers = [];
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
            const y = .07 - i * .055, reach = .92 - Math.abs(i - 1.3) * .08;
            const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(s * reach * .55, y * 1.6 + .07, .1), new THREE.Vector3(s * reach, y * 3.4 - .06, -.12)), 18, .0055, 5);
            const w = new THREE.Mesh(g, hair);
            w.position.set(s * .24, -.3 + y * .45, front(.24, -.3 + y * .45, .01));
            w.userData = { s, i };
            this.whiskers.push(w);
            this.head.add(w);
        }

        /* front legs, over the edge */
        this.arms = [-1, 1].map(s => {
            const arm = new THREE.Group();
            const toes = [-.15, -.05, .05, .15].map((x, i) => [x, -.13, .36 + (i % 3 ? .035 : 0), .085, .1, .1]);
            arm.add(fur(sculpt([[0, .04, -.55, .22, .23, .4], [0, .05, -.1, .215, .215, .42], [0, -.03, .2, .235, .2, .2], ...toes],
                { detail: 20, melt: .13, centre: [0, 0, -.05], reach: 1.4, length: (x, y, z) => (z > .28 ? .045 : .085) }), 3, { shells: small ? 14 : 20, density: 42, comb: [0, -.2, .5] }));
            arm.userData.home = new THREE.Vector3(s * .52, .14, .05);
            arm.position.copy(arm.userData.home);
            arm.rotation.y = s * .07;
            return arm;
        });

        /* tail, hanging down over the page */
        const tube = new THREE.CapsuleGeometry(.125, 1, 14, 30, 60);
        tube.translate(0, .5, 0);
        const len = new Float32Array(tube.attributes.position.count);
        for (let i = 0; i < len.length; i++) len[i] = .13;
        tube.setAttribute('aLen', new THREE.BufferAttribute(len, 1));
        this.tail = [0, 1, 2, 3].map(() => new THREE.Vector3());
        this.group.add(body, this.head, ...this.arms, fur(tube, 5, { shells: small ? 16 : 22, density: 30, tail: this.tail }));
        this.tailRoom = 1.7;
    }

    makeEye(s) {
        const eye = new THREE.Group();
        eye.position.set(s * EYE.x, EYE.y, EYE.z);
        const uniforms = { uPupil: { value: .3 }, uLook: { value: new THREE.Vector2() } };
        const ball = new THREE.Mesh(new THREE.SphereGeometry(EYE.r, 48, 36), new THREE.ShaderMaterial({
            uniforms,
            vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: /* glsl */`
                varying vec3 vP, vN, vV;
                uniform float uPupil; uniform vec2 uLook;
                void main() {
                    vec3 p = normalize(vP);
                    vec2 c = p.xy - uLook * .34;
                    float r = length(c), a = atan(c.y, c.x);
                    float fibre = .5 + .5 * sin(a * 46. + sin(a * 17.) * 2.) * smoothstep(.1, .5, r);
                    vec3 iris = mix(vec3(.86, .74, .1), vec3(.3, .62, .13), smoothstep(.2, .72, r + fibre * .08));
                    iris *= .78 + fibre * .3;
                    iris *= mix(1.15, .55, smoothstep(.0, .75, c.y + .25));     // shade from the brow
                    iris *= smoothstep(.93, .72, r);
                    // Slit to saucer
                    vec2 e = c / vec2(mix(.07, .56, uPupil), mix(.62, .6, uPupil));
                    float slit = mix(pow(abs(e.x), 1.15) + pow(abs(e.y), 1.7), dot(e, e), uPupil);
                    vec3 col = mix(vec3(.012, .01, .016), iris * iris * 1.5, smoothstep(.9, 1.06, slit));
                    vec3 v = normalize(vV), n = normalize(vN), h = reflect(-v, n);
                    col += smoothstep(.955, .97, dot(h, normalize(vec3(-.42, .62, .75)))) * 1.1;
                    col += smoothstep(.985, .992, dot(h, normalize(vec3(.4, -.15, .85)))) * .3;
                    col += vec3(.35, .5, .9) * pow(1. - max(dot(n, v), 0.), 3.) * .5;
                    gl_FragColor = vec4(col, 1.);
                    #include <colorspace_fragment>
                }`,
        }));
        const lidMat = new THREE.MeshStandardMaterial({ color: '#d87428', roughness: .95, side: THREE.DoubleSide });
        const rim = new THREE.MeshBasicMaterial({ color: '#4a1a10' });
        const lid = up => {
            const g = new THREE.Group();
            const cap = new THREE.Mesh(new THREE.SphereGeometry(EYE.r * 1.055, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
            const edge = new THREE.Mesh(new THREE.TorusGeometry(EYE.r * 1.055, .011, 10, 60), rim);
            edge.rotation.x = Math.PI / 2;
            g.add(cap, edge);
            if (!up) cap.rotation.x = Math.PI;
            eye.add(g);
            return g;
        };
        eye.add(ball);
        eye.rotation.y = s * .16;
        this.head.add(eye);
        return { uniforms, top: lid(true), bottom: lid(false), tilt: s };
    }

    // Slow blink: cat for "I trust you"
    slowBlink() { this.blink = { at: 0, t: 0, slow: true }; }
    twitch(ear) { this.flick[ear] = 1; }

    update(dt, time) {
        const m = this.mood, n = this.now;
        shared.uTime.value = time;
        n.away = damp(n.away, m.away, 4, dt);
        n.yaw = damp(n.yaw, m.look.x * .42 + n.away * 1.05, 5, dt);
        n.pitch = damp(n.pitch, -m.look.y * .24 - n.away * .12, 5, dt);
        n.roll = damp(n.roll, m.look.x * -.05 + m.alert * .16 + m.purr * Math.sin(time * 1.1) * .07, 4, dt);
        n.eyeX = damp(n.eyeX, m.look.x, 13, dt);
        n.eyeY = damp(n.eyeY, m.look.y, 13, dt);
        n.pupil = damp(n.pupil, m.pupil, 7, dt);
        n.lids = damp(n.lids, m.lids, 7, dt);
        n.mouth = damp(n.mouth, m.mouth, 22, dt);
        n.ears = damp(n.ears, m.ears, 8, dt);

        const breath = Math.sin(time * 1.7);
        this.body.scale.set(1 + breath * .008, 1 + breath * .014, 1);
        const buzz = m.purr * Math.sin(time * 150) * .004;
        this.head.position.set(buzz, 1.42 + breath * .014 - m.purr * .05, -.72);
        this.head.rotation.set(n.pitch, n.yaw, n.roll);

        /* lids */
        if ((this.blink.at -= dt) < 0) {
            this.blink.t += dt / (this.blink.slow ? 1.7 : .2);
            if (this.blink.t >= 1) this.blink = { at: 2.5 + Math.random() * 4, t: 0 };
        }
        const blink = this.blink.at < 0 ? Math.sin(Math.min(1, this.blink.t) * Math.PI) ** .7 : 0;
        const shut = Math.max(n.lids, blink);
        for (const e of this.eyes) {
            e.uniforms.uPupil.value = n.pupil;
            e.uniforms.uLook.value.set(n.eyeX, n.eyeY);
            e.top.rotation.set(-.98 + shut * 1.1, 0, e.tilt * .2);
            e.bottom.rotation.set(1.05 - shut * .93, 0, e.tilt * .2);
        }

        /* ears */
        this.ears.forEach((ear, i) => {
            const s = i ? 1 : -1;
            this.flick[i] = Math.max(0, this.flick[i] - dt * 2.6);
            const f = Math.sin(this.flick[i] * 19) * this.flick[i] * .35;
            const flat = Math.max(0, -n.ears);
            ear.rotation.set(-.1 - flat * .5, s * (.32 + flat * .7 - Math.max(0, n.ears) * .28) + f, s * (-.3 - flat * .5) + f * .6);
        });

        /* mouth */
        const o = n.mouth;
        this.jaw.position.set(0, -.5 - o * .22, this.lipZ - .2 - o * .05);
        this.jaw.rotation.x = o * .3;
        this.throat.position.set(0, -.44 - o * .1, this.lipZ - .1);
        this.throat.scale.set(.05 + .115 * Math.min(1, o * 1.6), .012 + o * .165, .15);
        this.throat.visible = this.tongue.visible = o > .04;
        this.tongue.position.set(0, -.5 - o * .16, this.lipZ - .02);
        this.tongue.scale.set(.085, .035 + o * .02, .1);
        for (const f of this.fangs) f.scale.y = Math.min(1, o * 3) || .001;

        /* whiskers feel every sound */
        for (const w of this.whiskers) {
            const { s, i } = w.userData;
            w.rotation.z = Math.sin(time * 1.4 + i) * .02 + s * (m.alert * .12) + Math.sin(time * (60 + i * 9) + i * 2) * m.shiver * .12;
            w.rotation.y = -s * m.alert * .3;
        }

        /* tail */
        const swing = Math.sin(time * (1.1 + m.tail * 1.3)) * (.12 + m.tail * .14), curl = Math.sin(time * (1.1 + m.tail * 1.3) - 1.2) * (.2 + m.tail * .22);
        const x = this.tailRoom;
        this.tail[0].set(1.0, .32, -1.1);
        // Along the edge, with only the tip over it, so he never covers what he said
        this.tail[1].set(x - .1, .5, -.7);
        this.tail[2].set(x + .35, .2 + Math.abs(swing) * .4, .1);
        this.tail[3].set(x - .1 + swing * .5, -.04 + Math.max(0, curl) * 1.3, .3);
    }
}
Object.defineProperty(Cat.prototype, 'headTop', { value: 2.86 });
