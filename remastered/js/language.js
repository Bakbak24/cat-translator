// The part that understands cat. Sound or spelling both end up as the same handful of
// features (how long, how high, how loud, which way it bends), and those decide the meaning.

export const LANGS = { en: 'English', nl: 'Dutch', fr: 'French' };

// First eight are the lines from 2024.
export const LINES = {
    demand: [
        { en: 'I demand treats, puny servant!', nl: 'Ik eis snoepjes, nietige dienaar!', fr: "J'exige des friandises, misérable serviteur !" },
        { en: 'Bring forth the sacred tuna, peasant!', nl: 'Breng de heilige tonijn, boer!', fr: 'Apporte le thon sacré, manant !' },
        { en: 'Human, fetch me a snack.', nl: 'Mens, haal een snack.', fr: 'Humain, va me chercher un en-cas.' },
        { en: 'I can see the bottom of my bowl. I am starving to death.', nl: 'Ik zie de bodem van mijn bakje. Ik sterf van de honger.', fr: 'Je vois le fond de ma gamelle. Je meurs de faim.' },
    ],
    order: [
        { en: 'I command you to pet me, inferior being!', nl: 'Ik beveel je mij te aaien, minderwaardig wezen!', fr: "Je t'ordonne de me caresser, être inférieur !" },
        { en: 'Prepare my royal cushion at once, human!', nl: 'Maak onmiddellijk mijn koninklijke kussen klaar, mens!', fr: 'Prépare mon coussin royal immédiatement, humain !' },
        { en: 'Bow before me, for I am the ruler of this household!', nl: 'Buig voor mij, want ik ben de heerser van dit huis!', fr: 'Incline-toi, car je règne sur cette maison !' },
        { en: 'Attention, hooman! Attend to my feline needs!', nl: 'Attentie, mens! Zorg voor mijn katachtige behoeften!', fr: "Votre attention, humain ! Occupe-toi de mes besoins félins !" },
    ],
    complaint: [
        { en: 'I plan to conquer the world today, but first... a nap.', nl: 'Ik ga vandaag de wereld veroveren, maar eerst... een dutje.', fr: "Aujourd'hui je conquiers le monde, mais d'abord... une sieste." },
        { en: 'You were gone for four minutes. I had already moved on.', nl: 'Je was vier minuten weg. Ik was al over je heen.', fr: "Tu es parti quatre minutes. J'avais déjà tourné la page." },
        { en: 'It is raining. Fix it.', nl: 'Het regent. Los het op.', fr: 'Il pleut. Règle ça.' },
    ],
    question: [
        { en: "Is that your chair? It isn't anymore.", nl: 'Is dat jouw stoel? Nu niet meer.', fr: "C'est ta chaise ? Plus maintenant." },
        { en: 'Why is this door closed? I do not want to go through it. I want it open.', nl: 'Waarom is deze deur dicht? Ik wil er niet door. Ik wil hem open.', fr: "Pourquoi cette porte est fermée ? Je ne veux pas passer. Je la veux ouverte." },
        { en: 'Were you going to finish that chicken?', nl: 'Ging je die kip nog opeten?', fr: 'Tu comptais finir ce poulet ?' },
    ],
    threat: [
        { en: 'Touch the belly. See what happens.', nl: 'Raak de buik aan. Kijk wat er gebeurt.', fr: 'Touche le ventre. Tu verras bien.' },
        { en: 'Either the vacuum cleaner goes, or you do.', nl: 'Of de stofzuiger gaat weg, of jij.', fr: "C'est l'aspirateur ou toi." },
        { en: 'I know where you sleep. I sleep on it.', nl: 'Ik weet waar je slaapt. Ik lig er bovenop.', fr: "Je sais où tu dors. Je dors dessus." },
    ],
    affection: [
        { en: 'You are warm. That is your best quality.', nl: 'Je bent warm. Dat is je beste eigenschap.', fr: 'Tu es chaud. C\'est ta plus belle qualité.' },
        { en: 'I like you. Tell anyone and I will deny it.', nl: 'Ik vind je lief. Vertel het door en ik ontken alles.', fr: "Je t'aime bien. Si tu le répètes, je nierai." },
        { en: 'I left you a mouse. In your shoe. You are welcome.', nl: 'Ik heb een muis voor je achtergelaten. In je schoen. Graag gedaan.', fr: "Je t'ai laissé une souris. Dans ta chaussure. De rien." },
    ],
};

const NAMES = {
    demand: 'a demand for food', order: 'an order', complaint: 'a complaint',
    question: 'a question', threat: 'a threat', affection: 'affection, sort of',
};

const last = {};
export function translate(features) {
    const intent = meaning(features);
    const options = LINES[intent];
    let i = Math.floor(Math.random() * options.length);
    if (i === last[intent]) i = (i + 1) % options.length;
    last[intent] = i;
    return { intent, line: options[i], because: explain(features, intent) };
}

// features: { seconds, count, bend (semitones, + is rising), loud 0..1, growl, purr }
function meaning({ seconds, count, bend, loud, growl, purr }) {
    if (growl) return 'threat';
    if (purr || loud < .18) return 'affection';
    if (count >= 2) return 'demand';
    if (bend > 1.5) return 'question';
    if (seconds > 1.15) return 'complaint';
    return loud > .5 || bend < -4 ? 'order' : 'demand';
}

function explain({ seconds, count, bend, loud, growl, purr, measured }, intent) {
    const parts = [];
    if (growl) parts.push('low and rough');
    else if (purr) parts.push('mostly purr');
    else {
        if (count >= 2) parts.push(`${count} meows in a row`);
        else parts.push(seconds > 1.15 ? 'long' : 'short');
        if (loud < .18) parts.push('very quiet');
        else if (loud > .5) parts.push('loud');
        if (count < 2 && bend > 1.5) parts.push('going up at the end');
        else if (count < 2 && bend < -4) parts.push('dropping at the end');
    }
    if (measured) parts.push(`${seconds.toFixed(1)} seconds`);
    const text = parts.join(', ');
    return `${text[0].toUpperCase()}${text.slice(1)}: that is ${NAMES[intent]}.`;
}

/* ------------------------------------------------------ cat, as you type it */

const WORDS = [
    /^m+[aeiour]*(w+|u+|a+o+)$/i,          // meow, miauw, miaou, mrow, mew
    /^m+r+[pt]?$/i, /^b?r+[uo]*p+$/i,      // mrrp, brrup
    /^p+u*r+[rt]*$/i,                      // purr, prrt
    /^h+[ai]*s+[sh]*$/i, /^g?r{2,}[aow]*$/i, // hiss, grrr
    /^nya+[no]*$/i, /^y?ow+$/i,
];

export function readCat(text) {
    const words = text.trim().split(/[\s,.!?~…-]+/).filter(Boolean);
    if (!words.length) return null;
    const known = words.filter(w => w.length > 2 && WORDS.some(r => r.test(w)));
    if (known.length < words.length) return false;
    const longest = Math.max(...words.map(w => w.length));
    const capitals = text.replace(/[^A-Z]/g, '').length / text.replace(/[^a-z]/gi, '').length;
    return {
        seconds: .35 + Math.max(0, longest - 3) * .12,
        count: words.length,
        bend: /\?\s*$/.test(text) ? 4 : /!/.test(text) ? -5 : 0,
        loud: Math.min(1, .35 + (capitals > .6 ? .4 : 0) + (/!/.test(text) ? .3 : 0)),
        growl: words.some(w => /^(h|g|r)/i.test(w) && /(s|rr)/i.test(w)),
        purr: words.every(w => /^p+u*r/i.test(w)),
    };
}

/* ------------------------------------------------------------ human to cat */

const TABOO = /\b(vet|bath|shower|diet|no|cage|carrier|vacuum|dog|dierenarts|bad|douche|dieet|nee|kooi|stofzuiger|hond|vétérinaire|bain|régime|non|aspirateur|chien)\b/i;
const pickBy = (word, list) => list[[...word].reduce((n, c) => n + c.charCodeAt(0), 0) % list.length];

export function toCat(text) {
    const taboo = text.match(TABOO);
    if (taboo) return { cat: '...', notes: [], because: `There is no word for "${taboo[0].toLowerCase()}" in cat. He has stopped listening.` };
    const words = text.trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).slice(0, 14);
    if (!words.length) return null;
    const notes = words.map(w => {
        const n = w.replace(/[^\p{L}\p{N}]/gu, '').length;
        const spelled = n < 3 ? pickBy(w, ['mew', 'mrp', 'prrt']) : n < 6 ? pickBy(w, ['meow', 'mrow', 'miauw']) : `m${'e'.repeat(Math.min(6, n - 3))}ow`;
        return { spelled, seconds: .16 + Math.min(n, 11) * .05, pitch: 1 + (w.charCodeAt(0) % 7 - 3) * .045, bend: /\?/.test(w) ? 5 : /!/.test(w) ? -6 : -2 };
    });
    const end = /[?!]\s*$/.exec(text)?.[0].trim() || '.';
    const cat = notes.map(n => n.spelled).join(' ');
    return { cat: cat[0].toUpperCase() + cat.slice(1) + end, notes, because: pickBy(text, ['He can say it. He will not mean it.', 'Pronounced with contempt, as usual.', 'Roughly. Cat has no word for "please".']) };
}

export const NOT_CAT = {
    en: "Sorry, only fluent in 'cat' here!",
    nl: "Sorry, ik spreek hier alleen 'kat'!",
    fr: "Désolé, ici on ne parle que « chat » !",
};
