(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const buttons = [...document.querySelectorAll('[aria-controls="topic-detail"]')];
    const details = [...document.querySelectorAll('#topic-detail > div')];
    buttons.forEach((button, index) => button.addEventListener('click', () => {
        buttons.forEach((tab,i) => {
            tab.setAttribute('aria-pressed', String(i === index));
            details[i].hidden = i !== index;
        });
        if (!reduced.matches) details[index].animate([
            { opacity:0, transform:'translateY(5px)' },
            { opacity:1, transform:'translateY(0)' }
        ], { duration:230, easing:'ease-out' });
    }));

    const banner = document.querySelector('.banner');
    const lines = banner.querySelector('.flow-lines');
    const curves = Array.from({length:19}, (_,i) => {
        const path = document.createElementNS(lines.namespaceURI, 'path');
        path.setAttribute('fill','none');
        path.setAttribute('stroke', '#9aeaff');
        path.setAttribute('stroke-width', i % 6 === 0 ? '1.6' : '1');
        path.setAttribute('opacity', .18 + .1 * Math.sin(i/4));
        lines.append(path);
        return path;
    });
    function draw(x,y) {
        curves.forEach((path,i) => {
            const a = i * 7;
            path.setAttribute('d', `M-5 ${65+a} C${240+x} ${375-a+y} 370 ${280+a} 720 ${258+a/2} S${1190+x} ${-85+a+y} 1445 ${160+a}`);
        });
    }
    draw(0,0);
    let frame, dx=0, dy=0;
    function steer(x,y) {
        cancelAnimationFrame(frame);
        function step() {
            dx += (x-dx)*.12;
            dy += (y-dy)*.12;
            draw(dx,dy);
            if (Math.abs(x-dx)+Math.abs(y-dy)>.3) frame=requestAnimationFrame(step);
        }
        step();
    }
    banner.addEventListener('pointermove', e => {
        if (reduced.matches || e.pointerType==='touch') return;
        const box=banner.getBoundingClientRect();
        steer((e.clientX/box.width-.5)*180,((e.clientY-box.top)/box.height-.5)*130);
    });
    banner.addEventListener('pointerleave', () => steer(0,0));

    const email = document.querySelector('#email');
    const status = document.querySelector('#copy-status');
    let timer;
    document.querySelector('#copy-email')?.addEventListener('click',async () => {
        clearTimeout(timer);
        try {
            await navigator.clipboard.writeText(email.textContent);
            status.textContent='Email copied';
        } catch {
            const range=document.createRange();
            range.selectNodeContents(email);
            const selection=window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            status.textContent='Email selected. Use Copy to save it.';
        }
        timer=setTimeout(() => status.textContent='',4000);
    });
    const back=document.querySelector('.to-top');
    function updateTop() { back.hidden = scrollY < 420; }
    addEventListener('scroll',updateTop,{passive:true});
    updateTop();
})();

document.querySelectorAll('.filters').forEach(group => {
    const lists = [...document.querySelectorAll('ol[data-filter-list]')];
    const choices = [...group.querySelectorAll('button')];
    const status = group.querySelector('[role=status]');
    function filter(value) {
        let total = 0;
        choices.forEach(choice => choice.setAttribute('aria-pressed',String(value === choice.value)));
        lists.forEach(list => {
            let visible = 0;
            for (const item of list.children) {
                item.hidden = value !== 'all' && !item.dataset.tags.split(' ').includes(value);
                if (!item.hidden) visible++;
            }
            list.hidden = !visible;
            if (list.previousElementSibling.matches('h4')) list.previousElementSibling.hidden = !visible;
            total += visible;
        });
        status.textContent = total + (total === 1 ? ' result' : ' results');
    }
    choices.forEach(choice => choice.addEventListener('click', () => filter(choice.value)));
    filter('all');
});

// Two ribbons follow the pointer, then settle without a continuous animation loop.
(() => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('class','page-waves');
    svg.setAttribute('viewBox','0 0 1440 900');
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');
    document.body.prepend(svg);
    const paths = Array.from({length:32}, (_,i) => {
        const path = document.createElementNS(ns,'path');
        path.setAttribute('vector-effect','non-scaling-stroke');
        path.setAttribute('stroke-width', i%5===0 ? 1.3 : .95);
        path.setAttribute('opacity', .09 + .085*Math.sin(Math.PI*(i%16)/15));
        svg.append(path);
        return path;
    });
    function draw(x,y) {
        paths.forEach((line,i) => {
            const a = (i%16)*10;
            line.setAttribute('d',i<16
                ? `M-20 ${190+a} C${260+x} ${650-a*.6+y} 520 ${180+a*.6} 820 ${295+a*.35} S${1200+x} ${580+a+y} 1460 ${245+a*1.4}`
                : `M-20 ${605+a*1.45} C${315-x} ${392+a-y} 500 ${925-a*.6} 820 ${735+a*.4} S${1250-x} ${465+a-y} 1460 ${630+a*1.6}`);
        });
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let x=0,y=0,tx=0,ty=0,frame=0;
    function render() {
        x += (tx-x)*.1;
        y += (ty-y)*.1;
        draw(x,y);
        frame = Math.abs(tx-x)+Math.abs(ty-y) > .25 ? requestAnimationFrame(render) : 0;
    }
    function target(a,b) {
        if (motion.matches) return;
        tx=a; ty=b;
        if (!frame) frame=requestAnimationFrame(render);
    }
    draw(0,0);
    window.addEventListener('pointermove', e => {
        target((e.clientX/innerWidth-.5)*240,(e.clientY/innerHeight-.5)*175);
    }, {passive:true});
    document.documentElement.addEventListener('pointerleave',()=>target(0,0));
    window.addEventListener('pointercancel',()=>target(0,0));
    motion.addEventListener('change',()=>{
        cancelAnimationFrame(frame);
        x=y=tx=ty=frame=0;
        draw(0,0);
    });
})();
