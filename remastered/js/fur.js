// Shell fur: the same shape drawn many times, each a hair further out and full of holes.
import * as THREE from '../vendor/three.js';

const vertex = /* glsl */`
    attribute float aLayer, aLen;
    uniform vec3 uComb;
    uniform float uTime, uFluff;
    #ifdef TAIL
    uniform vec3 uP[4];
    #endif
    varying vec3 vRest, vNormalW, vView;
    varying float vL;
    void main() {
        vL = aLayer;
        vRest = position;
        vec3 p = position, n = normal;
        #ifdef TAIL
        // A straight tube along y in 0..1, bent over a cubic curve
        float t = clamp(position.y, 0., 1.), k = 1. - t;
        vec3 c = k*k*k*uP[0] + 3.*k*k*t*uP[1] + 3.*k*t*t*uP[2] + t*t*t*uP[3];
        vec3 d = normalize(3.*k*k*(uP[1]-uP[0]) + 6.*k*t*(uP[2]-uP[1]) + 3.*t*t*(uP[3]-uP[2]));
        vec3 side = normalize(cross(d, vec3(0., .2, 1.))), up = cross(side, d);
        p = c + side * position.x + up * position.z + d * (position.y - t);
        n = normalize(side * normal.x + up * normal.z + d * normal.y);
        #endif
        float len = aLen * uFluff;
        vec3 lean = uComb + vec3(sin(uTime * 1.3 + p.y * 4.) * .06, -.35, 0.);
        p += n * len * aLayer + (lean - n * dot(lean, n) * .5) * len * aLayer * aLayer * .75;
        vNormalW = normalize(mat3(modelMatrix) * normalize(n + lean * aLayer * .35));
        vec4 w = modelMatrix * vec4(p, 1.);
        vView = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
    }`;

const fragment = /* glsl */`
    uniform float uDensity, uDark;
    varying vec3 vRest, vNormalW, vView;
    varying float vL;

    vec3 hash3(vec3 p) {
        p = fract(p * vec3(.1031, .1030, .0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.xxy + p.yxx) * p.zyx);
    }
    float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(mix(hash3(i).x, hash3(i + vec3(1,0,0)).x, f.x), mix(hash3(i + vec3(0,1,0)).x, hash3(i + vec3(1,1,0)).x, f.x), f.y),
                   mix(mix(hash3(i + vec3(0,0,1)).x, hash3(i + vec3(1,0,1)).x, f.x), mix(hash3(i + vec3(0,1,1)).x, hash3(i + vec3(1,1,1)).x, f.x), f.y), f.z);
    }
    float band(float v, float width) { return smoothstep(width, width * .45, abs(v)); }

    const vec3 GINGER = vec3(.93, .41, .09), STRIPE = vec3(.62, .19, .025), PALE = vec3(1., .68, .34), WHITE = vec3(1., .95, .88), PINK = vec3(.95, .5, .46);

    vec3 coat(vec3 p) {
        float n = noise(p * 5.) - .5;
        vec3 c = mix(GINGER, PALE, smoothstep(.2, .8, noise(p * 2.3)) * .3);
        #if PART == 0
            // Head: the tabby M, cheek stripes, white muzzle
            float up = smoothstep(.22, .42, p.y) * smoothstep(-.35, .15, p.z);
            float x = abs(p.x) + n * .05;
            float m = max(band(x - .1 - (p.y - .4) * .04, .062), band(x - .31 - (p.y - .45) * .24, .07));
            m = max(m, band(x - .56 - (p.y - .5) * .1, .06));
            c = mix(c, STRIPE, m * up * .85);
            float cheek = smoothstep(.55, .72, abs(p.x)) * smoothstep(.45, .1, p.y);
            c = mix(c, STRIPE, cheek * smoothstep(.1, .55, sin(p.y * 17. + abs(p.x) * 7. + n * 2.)) * .75);
            float muzzle = length((p - vec3(0., -.42, .86)) * vec3(1.05, 1., .8)) + n * .1;
            c = mix(WHITE, c, smoothstep(.36, .46, muzzle));
            float blaze = band(p.x + n * .04, .085) * smoothstep(.34, .1, p.y) * step(.4, p.z);
            c = mix(c, WHITE, blaze * .85);
            float eye = min(length(p - vec3(.37, .06, .74)), length(p - vec3(-.37, .06, .74)));
            c = mix(PALE, c, smoothstep(.27, .4, eye));
        #elif PART == 1
            // Ears: pink inside
            c = mix(c, STRIPE, smoothstep(.45, .75, p.y) * .5);
            float inner = smoothstep(.02, .12, p.z) * smoothstep(.27, .16, abs(p.x) + p.y * .32);
            c = mix(c, PINK, inner);
        #elif PART == 2
            // Body: hoops, white chest
            c = mix(c, STRIPE, smoothstep(.15, .6, sin(p.x * 9. + n * 3. + p.y * 1.5)) * .7 * smoothstep(.3, .75, abs(p.x)));
            c = mix(WHITE, c, smoothstep(.5, .72, length(vec2(p.x * 1.1, p.y + .35)) + n * .2));
        #elif PART == 3
            // Front legs: hoops, white socks
            c = mix(c, STRIPE, smoothstep(.2, .6, sin(p.z * 17. + n * 2.)) * .65);
            c = mix(c, WHITE, smoothstep(.02, .14, p.z + n * .1));
        #elif PART == 4
            c = WHITE;
        #else
            c = mix(c, STRIPE, smoothstep(0., .5, sin(p.y * 52. + n * 2.)) * .75);
            c = mix(c, WHITE, smoothstep(.86, .93, p.y + n * .06));
        #endif
        return c;
    }

    void main() {
        // Turned, so the hairs never line up with the view
        vec3 q = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * vRest * uDensity;
        #ifdef TAIL
        q = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * (vRest * vec3(1., 2.6, 1.)) * uDensity;
        #endif
        vec3 id = floor(q), f = fract(q) - .5, h = hash3(id + 7.);
        float d = length(f - (h - .5) * .45), tip = .55 + .45 * h.x;
        if (vL > .001 && (vL > tip || d > .72 * (1. - vL / tip) + .06)) discard;

        vec3 base = coat(vRest);
        base *= base; // painted by eye, lit in linear
        vec3 n = normalize(vNormalW), v = normalize(vView);
        vec3 key = normalize(vec3(-.45, .8, .75));
        float wrap = clamp((dot(n, key) + .45) / 1.45, 0., 1.);
        float rim = pow(1. - max(dot(n, v), 0.), 2.5) * smoothstep(-.2, .7, n.y + .3);
        float depth = mix(.34, 1.12, pow(vL, .75)) * (.86 + h.y * .28);
        vec3 light = vec3(1.5, 1.42, 1.3) * wrap + mix(vec3(.24, .2, .34), vec3(.34, .46, .8), n.y * .5 + .5) * .75;
        vec3 col = base * light * depth + vec3(.8, .85, 1.) * rim * .22 * vL;
        gl_FragColor = vec4(col * uDark, 1.);
        #include <colorspace_fragment>
    }`;

export const shared = { uTime: { value: 0 }, uFluff: { value: 1 } };

export function fur(geometry, part, { shells, density = 34, comb = [0, 0, 0], tail } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geometry.index;
    for (const k of ['position', 'normal', 'aLen']) g.setAttribute(k, geometry.attributes[k]);
    const count = shells;
    g.instanceCount = count;
    g.setAttribute('aLayer', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i / (count - 1)), 1));
    const material = new THREE.ShaderMaterial({
        vertexShader: vertex, fragmentShader: fragment,
        defines: { PART: part, ...(tail && { TAIL: 1 }) },
        uniforms: {
            ...shared, uComb: { value: new THREE.Vector3(...comb) }, uDensity: { value: density }, uDark: { value: 1 },
            ...(tail && { uP: { value: tail } }),
        },
    });
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    return mesh;
}

/* ------------------------------------------------- shapes from soft blobs */

// Ellipsoids melted together. [x, y, z, rx, ry, rz] each; a negative rx carves instead.
export function field(blobs, k) {
    return (x, y, z) => {
        let d = 9;
        for (const [bx, by, bz, rx, ry, rz] of blobs) {
            const r = Math.abs(rx), a = (x - bx) / r, b = (y - by) / ry, c = (z - bz) / rz;
            const e = (Math.hypot(a, b, c) - 1) * Math.min(r, ry, rz);
            if (rx < 0) {
                const h = Math.max(0, k * .5 - Math.abs(d + e)) / (k * .5);
                d = Math.max(d, -e) + h * h * k * .125;
            } else {
                const h = Math.max(0, k - Math.abs(d - e)) / k;
                d = Math.min(d, e) - h * h * k * .25;
            }
        }
        return d;
    };
}

// Shrink-wraps a sphere onto the field, seen from `centre`
export function sculpt(blobs, { centre = [0, 0, 0], detail = 26, melt = .3, length = () => .12, reach = 3.2 }) {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal;
    const f = field(blobs, melt), len = new Float32Array(p.count), [cx, cy, cz] = centre, e = .004;
    for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i);
        let t = reach;
        for (let s = 0; s < 70; s++) {
            const d = f(cx + dx * t, cy + dy * t, cz + dz * t);
            if (d < .0008) break;
            t -= d * .75;
            if (t < .02) { t = .02; break; }
        }
        const x = cx + dx * t, y = cy + dy * t, z = cz + dz * t;
        p.setXYZ(i, x, y, z);
        const nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), m = Math.hypot(nx, ny, nz) || 1;
        n.setXYZ(i, nx / m, ny / m, nz / m);
        len[i] = length(x, y, z);
    }
    g.setAttribute('aLen', new THREE.BufferAttribute(len, 1));
    return g;
}
