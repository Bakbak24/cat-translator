import { Stage } from './stage.js';
import { LANGS, NOT_CAT, readCat, toCat, translate } from './language.js';
import { listen, meow, wake, hiss, purr, smash, tap } from './sound.js';

const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = ms => new Promise(r => setTimeout(r, ms));

const input = $('input'), output = $('output'), because = $('because'), aside = $('aside'), mic = $('mic'), speak = $('speak'), panel = $('translator');
const state = { from: 'cat', lang: 'en', line: null, voice: null, turn: 0, ear: null };

let stage = null;
try {
    stage = new Stage($('stage'), panel, still);
} catch {
    say('Boris needs WebGL, which is switched off in this browser. The translator still works.');
}
const cat = stage?.cat;
const mood = cat ? cat.mood : {};

/* ------------------------------------------------------------- what he says */

function say(text, label, run) {
    aside.textContent = text;
    if (!label) return;
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    b.addEventListener('click', run);
    aside.append(b);
}

// Words appear as his mouth moves
async function speakOut(text, why = '') {
    const turn = ++state.turn;
    because.textContent = '';
    output.classList.remove('long');
    const words = text.split(' ').map(w => Object.assign(document.createElement('span'), { textContent: w }));
    output.replaceChildren(...words.flatMap(w => [w, ' ']));
    output.classList.toggle('long', output.scrollHeight > output.clientHeight + 1);
    for (const w of words) {
        if (turn !== state.turn) return;
        w.classList.add('said');
        mood.mouth = still ? 0 : .25 + Math.random() * .4;
        await pause(still ? 0 : 60 + w.textContent.length * 17);
        if (turn !== state.turn) return;
        mood.mouth = .05;
        await pause(still ? 0 : 35 + (/[.,?!]$/.test(w.textContent) ? 190 : 0));
    }
    if (turn !== state.turn) return;
    mood.mouth = 0;
    because.textContent = why;
}

const FACES = {
    demand: { pupil: .75, lids: 0, ears: .6, tail: 1 },
    order: { pupil: .1, lids: .3, ears: .2, tail: 1.6 },
    complaint: { pupil: .3, lids: .42, ears: -.25, tail: .6 },
    question: { pupil: .65, lids: 0, ears: .9, alert: 1, tail: .8 },
    threat: { pupil: .02, lids: .36, ears: -1, tail: 2.6 },
    affection: { pupil: .55, lids: .55, ears: .1, tail: .3 },
    none: { pupil: .2, lids: .5, ears: -.3, tail: 1.2 },
    calm: { pupil: .3, lids: .06, ears: 0, alert: 0, tail: .7 },
};
let faceTimer;
function face(name, seconds = 0) {
    clearTimeout(faceTimer);
    Object.assign(mood, { alert: 0, away: 0 }, FACES[name]);
    if (seconds) faceTimer = setTimeout(() => face('calm'), seconds * 1000);
}

/* ----------------------------------------------------------- cat to human */

function answer(features) {
    awake();
    if (!features) {
        state.line = NOT_CAT;
        state.voice = null;
        speak.hidden = true;
        face('none', 4);
        mood.away = 1;                     // he would rather look at the wall
        speakOut(NOT_CAT[state.lang]);
        return;
    }
    const { intent, line, because: why } = translate(features);
    state.line = line;
    state.why = why;
    state.voice = features;
    speak.hidden = false;
    face(intent, 6);
    if (intent === 'threat') hiss();
    if (intent === 'affection') cat?.slowBlink();
    speakOut(line[state.lang], why);
}

function voiceOf(f) {
    return { seconds: Math.min(1.8, Math.max(.3, f.seconds / f.count)), bend: f.bend, contour: f.contour, level: .3 + f.loud * .4, pitch: f.growl ? .5 : 1 };
}

async function sing(notes) {
    const turn = ++state.turn;
    wake();
    for (const n of notes) {
        if (turn !== state.turn) return;
        const length = meow(n) * 1000;
        const t0 = performance.now();
        while (performance.now() - t0 < length) {
            const t = (performance.now() - t0) / length;
            mood.mouth = Math.sin(Math.min(1, t * 1.05) * Math.PI) ** .7 * .95;
            await pause(16);
        }
        mood.mouth = 0;
        await pause(70);
    }
}

/* ----------------------------------------------------------- human to cat */

function command() {
    const r = toCat(input.value);
    if (!r) return clear();
    state.voice = r;
    state.line = null;
    speak.hidden = !r.notes.length;
    if (!r.notes.length) { face('none', 5); mood.away = 1; } else face('question', 3);
    speakOut(r.cat, r.because);
}

function clear() {
    state.turn++;
    state.line = state.voice = null;
    output.textContent = because.textContent = '';
    speak.hidden = true;
    mood.mouth = 0;
    face('calm');
}

/* ---------------------------------------------------------------- controls */

let typing;
input.addEventListener('input', () => {
    awake();
    clearTimeout(typing);
    cat?.twitch(Math.random() < .5 ? 0 : 1);
    if (!input.value.trim()) return clear();
    typing = setTimeout(run, 650);
});
input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    clearTimeout(typing);
    run();
});

function run() {
    if (!input.value.trim()) return;
    state.from === 'cat' ? answer(readCat(input.value)) : command();
}

$('langs').append(...Object.entries(LANGS).map(([id, name]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: name });
    b.dataset.lang = id;
    b.setAttribute('aria-pressed', id === state.lang);
    b.addEventListener('click', () => {
        state.lang = id;
        document.querySelectorAll('#langs button').forEach(x => x.setAttribute('aria-pressed', x === b));
        output.lang = id;
        if (state.line) speakOut(state.line[id], state.voice ? state.why : '');
    });
    return b;
}));

$('swap').addEventListener('click', () => {
    awake();
    state.from = state.from === 'cat' ? 'human' : 'cat';
    const human = state.from === 'human';
    panel.dataset.from = state.from;
    $('from-label').textContent = human ? 'Human' : 'Cat';
    for (const b of $('langs').children) b.hidden = human;
    if (human) $('langs').append(Object.assign(document.createElement('h2'), { textContent: 'Cat' }));
    else $('langs').querySelector('h2').remove();
    input.placeholder = human ? 'Tell him something' : 'Type a meow, or say one';
    input.value = '';
    clear();
    input.focus();
});

speak.addEventListener('click', () => {
    awake();
    sing(state.from === 'human' ? state.voice.notes : Array.from({ length: Math.min(4, state.voice.count) }, () => voiceOf(state.voice)));
});

/* ----------------------------------------------------------------- the mic */

const trace = $('trace').getContext('2d');
let points = [];
function draw(level, pitch) {
    points.push({ level, pitch });
    const { width: w, height: h } = trace.canvas;
    trace.clearRect(0, 0, w, h);
    trace.lineCap = 'round';
    const shown = points.slice(-66), y = p => h - 10 - Math.min(1, Math.max(0, Math.log2(p / 90) / 3.3)) * (h - 20);
    shown.forEach((p, i) => {
        const x = 8 + i * 6;
        trace.fillStyle = p.pitch ? '#3f7df0' : '#b9c4dc';
        const r = 2 + Math.min(9, p.level * 60);
        trace.beginPath();
        trace.arc(x, p.pitch ? y(p.pitch) : h - 10, p.pitch ? r : 2, 0, 7);
        trace.fill();
    });
}

mic.addEventListener('click', async () => {
    if (state.ear) return state.ear.abort();
    awake();
    clearTimeout(typing);
    state.turn++;
    const label = mic.querySelector('span');
    state.ear = new AbortController();
    try {
        points = [];
        input.value = '';
        label.textContent = 'Listening';
        mic.classList.add('on');
        face('question');
        mood.look?.set(0, -.5);
        const features = await listen({
            signal: state.ear.signal,
            onFrame(level, pitch) {
                draw(level, pitch);
                mood.shiver = Math.min(1, level * 9);
                mood.pupil = .55 + Math.min(.45, level * 3);
            },
        });
        if (features) input.value = spell(features);
        if (!features && !points.some(p => p.level > .02)) {
            face('calm');
            state.line = null;
            speakOut('I heard nothing.', 'Meow a little closer to the microphone.');
        } else answer(features || false);
    } catch (e) {
        face('calm');
        because.textContent = e.name === 'NotAllowedError'
            ? 'The microphone is blocked. Allow it in your browser, or type your meow.'
            : 'No microphone found. Type your meow instead.';
    } finally {
        state.ear = null;
        mood.shiver = 0;
        mic.classList.remove('on');
        label.textContent = 'Meow now';
    }
});

// Write down what was heard, so you can see your own accent
function spell({ seconds, count, bend, loud, growl }) {
    if (growl) return 'Hsssss';
    const one = `m${'e'.repeat(Math.min(9, Math.max(1, Math.round(seconds / count * 5))))}ow`;
    const text = Array(Math.min(count, 5)).fill(one).join(' ');
    const mark = count < 2 && bend > 1.5 ? '?' : loud > .5 ? '!' : '';
    return text[0].toUpperCase() + text.slice(1) + mark;
}

/* ------------------------------------------------------ petting and pushing */

let petting = 0, lastTouch = 0, sulking = false, idle = performance.now(), last = null;

function awake() {
    idle = performance.now();
}

addEventListener('pointermove', e => {
    if (!stage) return;
    const here = stage.toCat(e.clientX, e.clientY);
    if (!state.ear) mood.look.set(...here.look);
    const moved = last ? Math.hypot(e.clientX - last[0], e.clientY - last[1]) : 0;
    last = [e.clientX, e.clientY];
    const free = !e.target.closest('#translator, header, #aside');
    document.body.style.cursor = here.onHead && free ? 'grab' : '';
    if (here.onHead && free && moved > 1) {
        petting += Math.min(moved, 40);
        lastTouch = performance.now();
        awake();
    }
});
addEventListener('pointerdown', e => {
    if (e.target.closest('#translator, #aside')) wake();
    else if (stage?.toCat(e.clientX, e.clientY).onHead) { wake(); lastTouch = performance.now(); petting += 150; }
});

function care() {
    const now = performance.now();
    if (!sulking && petting > 500 && now - lastTouch < 500) {
        if (!mood.purr) { face('affection'); purr(true); say('Acceptable.'); }
        mood.purr = 1;
        mood.lids = .93;
        // Every cat has a number. This is his.
        if (petting > 9000) {
            sulking = true;
            petting = 0;
            mood.purr = 0;
            purr(false);
            hiss();
            face('threat');
            stage.swat();
            say('Enough.');
            setTimeout(() => { sulking = false; say(''); face('calm'); }, 4200);
        }
    } else if (mood.purr && now - lastTouch > 900) {
        mood.purr = 0;
        petting = 0;
        purr(false);
        face('calm');
        say('');
    } else if (now - lastTouch > 1500) petting = 0;

    if (stage && !state.ear && !mood.purr && !sulking && now - idle > 11000 && stage.glass === 'standing') {
        awake();
        pushGlass();
    }
}

async function pushGlass() {
    face('order');
    mood.look.set(0, 0);
    mood.lids = .2;
    await stage.pushGlass(tap);
    smash();
    face('affection', 5);
    say('It was like that when I got here.', 'Put it back', () => { say(''); stage.restoreGlass(); awake(); input.focus(); });
}

if (sessionStorage.getItem('by-cat')) {
    sessionStorage.removeItem('by-cat');
    document.documentElement.classList.add('arriving');
}
face('calm');
if (stage) {
    setInterval(care, 200);
    stage.start();
}
