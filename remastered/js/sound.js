// Listens to you, and gives the cat a voice. Nothing is recorded or sent anywhere.
let ctx, out, purrGain, noise;

export function wake() {
    if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        out = ctx.createDynamicsCompressor();
        out.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
}

/* ---------------------------------------------------------------- the ear */

// Autocorrelation pitch, on a frame of raw samples. Returns 0 when it hears no clear tone.
export function pitchOf(frame, rate) {
    const lo = Math.floor(rate / 1100), hi = Math.floor(rate / 75), n = frame.length - hi;
    let energy = 0;
    for (let i = 0; i < n; i++) energy += frame[i] * frame[i];
    if (energy / n < 1e-6) return 0;
    const score = new Float32Array(hi + 1);
    let best = 0;
    for (let lag = lo; lag <= hi; lag++) {
        let sum = 0, other = 0;
        for (let i = 0; i < n; i++) {
            sum += frame[i] * frame[i + lag];
            other += frame[i + lag] * frame[i + lag];
        }
        score[lag] = sum / Math.sqrt(energy * other + 1e-12);
        if (score[lag] > best) best = score[lag];
    }
    if (best < .72) return 0;
    // First strong peak, so we don't land an octave too low
    for (let lag = lo + 1; lag < hi; lag++) {
        if (score[lag] > best * .9 && score[lag] >= score[lag - 1] && score[lag] >= score[lag + 1]) return rate / lag;
    }
    return 0;
}

const FRAME = 1 / 40;

// Resolves with features when you fall silent, or null if there was nothing to hear
export async function listen({ onFrame, signal }) {
    const audio = wake();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    const source = audio.createMediaStreamSource(stream);
    const ear = audio.createAnalyser();
    ear.fftSize = 2048;
    source.connect(ear);
    const buffer = new Float32Array(ear.fftSize);
    const track = [];
    let quiet = 0, heard = false, floor = .008;
    try {
        await new Promise(done => {
            const started = performance.now();
            const timer = setInterval(() => {
                ear.getFloatTimeDomainData(buffer);
                const level = Math.sqrt(buffer.reduce((s, v) => s + v * v, 0) / buffer.length);
                const t = (performance.now() - started) / 1000;
                if (t < .2) floor = Math.max(floor, Math.min(level * 2, .03));
                const on = level > floor * 1.6;
                const pitch = on ? pitchOf(buffer, audio.sampleRate) : 0;
                track.push({ t, level: on ? level : 0, pitch });
                onFrame(level, pitch);
                heard ||= on && t > .2;
                quiet = on ? 0 : quiet + FRAME;
                if ((heard && quiet > .75) || t > 6 || signal.aborted) {
                    clearInterval(timer);
                    done();
                }
            }, FRAME * 1000);
        });
    } finally {
        stream.getTracks().forEach(t => t.stop());
        source.disconnect();
    }
    return analyse(track);
}

export function analyse(track) {
    // Split into separate meows on gaps longer than 0.12 s
    const calls = [];
    let silence = 9;
    for (const f of track) {
        if (f.level > 0) {
            if (silence > .12) calls.push([]);
            calls.at(-1).push(f);
            silence = 0;
        } else silence += FRAME;
    }
    const real = calls.filter(c => c.length >= 4);
    if (!real.length) return null;
    const all = real.flat(), voiced = all.filter(f => f.pitch);
    if (voiced.length < all.length * .25) {
        // Air without a tone: a hiss, if it went on for a while
        return all.length * FRAME > .4 ? { measured: true, seconds: all.length * FRAME, count: 1, bend: 0, loud: .5, growl: true, purr: false, contour: [] } : null;
    }
    const main = real.reduce((a, b) => (b.length > a.length ? b : a)).filter(f => f.pitch);
    const median = list => list.map(f => f.pitch).sort((a, b) => a - b)[list.length >> 1] || 0;
    const third = Math.max(1, Math.floor(main.length / 3));
    const middle = median(main.slice(third, -third).length ? main.slice(third, -third) : main), end = median(main.slice(-third));
    const pitch = median(voiced);
    return {
        measured: true,
        seconds: all.length * FRAME,
        count: real.length,
        bend: 12 * Math.log2(end / middle) || 0,
        loud: Math.min(1, Math.max(...all.map(f => f.level)) * 3.2),
        growl: pitch < 105 && all.length * FRAME > .6,
        purr: false,
        contour: main.map(f => f.pitch / pitch),
    };
}

/* -------------------------------------------------------------- the voice */

// One meow: a buzzy source through two formants that travel m-e-o-w
export function meow({ seconds = .6, pitch = 1, bend = -3, delay = 0, contour, level = .5 } = {}) {
    wake();
    const t = ctx.currentTime + delay, end = t + seconds, base = 560 * pitch;
    const voice = ctx.createOscillator(), rasp = ctx.createOscillator(), env = ctx.createGain();
    voice.type = 'sawtooth';
    rasp.type = 'triangle';
    const curve = contour?.length > 3
        ? contour.map(c => base * Math.min(1.7, Math.max(.6, c)))
        : [.78, 1.02, 1.14, 1.1, 1, 2 ** (bend / 12)].map(c => base * c);
    for (const [o, k] of [[voice, 1], [rasp, 2.01]]) {
        o.frequency.setValueCurveAtTime(Float32Array.from(curve, f => f * k), t, seconds);
    }
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level * .5, t + seconds * .14);
    env.gain.linearRampToValueAtTime(level, t + seconds * .4);
    env.gain.linearRampToValueAtTime(level * .7, t + seconds * .72);
    env.gain.linearRampToValueAtTime(0, end);
    for (const [path, q, gain] of [[[320, 950, 820, 380], 5, 1], [[1100, 2300, 1300, 800], 8, .7], [[2600, 3300, 2900, 2400], 9, .22]]) {
        const f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass';
        f.Q.value = q;
        f.frequency.setValueCurveAtTime(Float32Array.from(path), t, seconds);
        g.gain.value = gain;
        voice.connect(f);
        rasp.connect(f);
        f.connect(g).connect(env);
    }
    env.connect(out);
    voice.start(t); rasp.start(t);
    voice.stop(end); rasp.stop(end);
    return seconds;
}

function burst(freq, to, q, level, length, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + length);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + length);
}

export const hiss = () => burst(3800, 5200, .8, .5, .55);
export const tap = () => burst(1900, 1200, 6, .35, .06);
export function smash() {
    for (let i = 0; i < 9; i++) burst(2200 + Math.random() * 4500, 1800, 14, .8, .1 + Math.random() * .25, i * .022 + Math.random() * .03);
    burst(260, 90, 1, .9, .14);
}

export function purr(on) {
    if (!ctx) return;
    if (!purrGain) {
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), am = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
        s.buffer = noise;
        s.loop = true;
        f.type = 'lowpass';
        f.frequency.value = 210;
        lfo.type = 'sawtooth';
        lfo.frequency.value = 25;
        depth.gain.value = .5;
        am.gain.value = .5;
        purrGain = ctx.createGain();
        purrGain.gain.value = 0;
        lfo.connect(depth).connect(am.gain);
        s.connect(f).connect(am).connect(purrGain).connect(out);
        s.start();
        lfo.start();
    }
    purrGain.gain.setTargetAtTime(on ? 1.6 : 0, ctx.currentTime, .25);
}
