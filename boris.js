// Boris pulls the 2024 page down and lets you into the new one.
(() => {
    const boris = document.getElementById('boris');
    const next = 'remastered/';
    let busy = false;

    boris.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        sessionStorage.setItem('by-cat', '1');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return location.assign(next);
        import('./remastered/js/sound.js').then(s => s.meow({ seconds: .7, bend: -4 })).catch(() => {});

        // The whole page is the sheet he gets his claws into, so he has to stand outside it
        const sheet = document.body, root = document.documentElement;
        root.style.cssText = 'background:#3f7df0;overflow:hidden';
        sheet.style.boxShadow = '0 25vh 0 #fff'; // the body stops at 80vh
        sheet.style.background = '#fff';
        boris.style.animation = 'none';
        root.append(boris);
        boris.querySelector('span').remove();

        const middle = boris.getBoundingClientRect(), wide = middle.width;
        const paws = [-1, 1].map(s => {
            const paw = Object.assign(new Image(), { src: 'images/paw.webp', alt: '', className: 'paw' });
            root.append(paw);
            paw.style.left = `${middle.left + wide / 2 + s * wide * (innerWidth > 760 ? .62 : .4) - (innerWidth > 760 ? 52 : 38)}px`;
            if (s > 0) paw.style.scale = '-1 1';
            return paw;
        });
        const move = (el, from, to, duration, easing, delay = 0) =>
            el.animate([{ transform: from }, { transform: to }], { duration, easing, delay, fill: 'both' }).finished;

        await Promise.all(paws.map(p => p.decode().catch(() => {})));
        await Promise.all(paws.map((p, i) => move(p, 'translateY(130%)', 'none', 260, 'cubic-bezier(.3,1.5,.5,1)', i * 150)));
        await new Promise(r => setTimeout(r, 220));
        const all = [sheet, boris, ...paws], far = innerHeight * 1.15;
        let y = 0;
        for (const [to, time, tilt] of [[innerHeight * .1, 170, 1.2], [innerHeight * .24, 190, -1.5], [far, 420, 2]]) {
            await Promise.all(all.map(el => move(el,
                `translateY(${y}px)`, `translateY(${to}px) rotate(${el === sheet ? tilt : 0}deg)`, time, to === far ? 'ease-in' : 'cubic-bezier(.2,1.3,.4,1)')));
            y = to;
            if (to !== far) await new Promise(r => setTimeout(r, 130));
        }
        location.assign(next);
    });

    // Back button: put the page back up
    addEventListener('pageshow', e => { if (e.persisted && busy) location.reload(); });
})();
