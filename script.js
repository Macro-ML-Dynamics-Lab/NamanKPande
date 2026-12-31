document.addEventListener('DOMContentLoaded', () => {

    /* ---------------- Carousel Logic ---------------- */
    const track = document.querySelector('.carousel-track');
    const items = Array.from(track.children);
    const prevButton = document.querySelector('.prev');
    const nextButton = document.querySelector('.next');

    const viewer = document.getElementById('photo-viewer');
    const expanded = viewer.querySelector('img');
    let closing = false;
    function openPreview(thumbnail) {
        const bounds = thumbnail.getBoundingClientRect();
        viewer.style.setProperty('--return-x', (bounds.left + bounds.width / 2 - innerWidth / 2) + 'px');
        viewer.style.setProperty('--return-y', (bounds.top + bounds.height / 2 - innerHeight / 2) + 'px');
        viewer.showModal();
        // Commit the starting position before transitioning to the full preview.
        expanded.getBoundingClientRect();
        viewer.classList.add('preview-open');
    }

    async function closePreview() {
        if (closing || !viewer.classList.contains('preview-open')) return;
        closing = true;
        viewer.classList.remove('preview-open');
        expanded.getBoundingClientRect();
        await Promise.allSettled(expanded.getAnimations().map(animation => animation.finished));
        viewer.close();
        closing = false;
    }

    viewer.addEventListener('cancel', event => {
        event.preventDefault();
        closePreview();
    });
    items.forEach((item, index) => {
        const frame = item.querySelector('.carousel-frame');
        const photo = frame.querySelector('img');
        if (photo.alt) frame.setAttribute('aria-label', 'Expand ' + photo.alt);
        frame.addEventListener('click', () => {
            expanded.src = photo.currentSrc || photo.src;
            expanded.alt = photo.alt || 'Gallery photo ' + (index + 1);
            openPreview(photo);
        });
    });
    viewer.addEventListener('click', event => {
        if (event.target !== expanded) closePreview();
    });

    const carouselContainer = track.closest('.carousel-container');
    let currentIndex = 0;
    const mobile = window.matchMedia('(max-width: 600px)');
    const tablet = window.matchMedia('(max-width: 800px)');
    const visibleCount = () => mobile.matches ? 1 : tablet.matches ? 2 : 3;

    function lastIndex() {
        return Math.max(0, items.length - visibleCount());
    }

    function updateCarousel() {
        currentIndex = Math.min(currentIndex, lastIndex());
        items.forEach((item, index) => {
            item.inert = index < currentIndex || index >= currentIndex + visibleCount();
            item.classList.toggle('before-slide', index < currentIndex);
            item.classList.toggle('after-slide', index >= currentIndex + visibleCount());
        });
        const end = currentIndex + visibleCount();
        document.querySelector('#range').textContent =
            (visibleCount() === 1 ? end : (currentIndex + 1) + '–' + end) + ' of ' + items.length;
        const step = 100 / visibleCount();
        track.style.transform = `translateX(-${currentIndex * step}%)`;
    }

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    function move(direction) {
        const next = currentIndex + direction;
        const wrap = next < 0 || next > lastIndex();
        currentIndex = wrap ? (direction > 0 ? 0 : lastIndex()) : next;
        // Reset directly at the boundary so the whole strip never races backwards.
        track.classList.toggle('sliding', !wrap && !reducedMotion.matches);
        track.getAnimations({ subtree: true }).forEach(animation => {
            if (animation.id === 'carousel-return') animation.cancel();
        });
        updateCarousel();
        if (wrap && !reducedMotion.matches) {
            items.slice(currentIndex, currentIndex + visibleCount()).forEach((item, i) => {
                item.animate([
                    { opacity: 0, transform: 'perspective(800px) rotateY(' + direction * 15 + 'deg) scale(.92)' },
                    { opacity: 1, transform: 'none' }
                ], { id: 'carousel-return', duration: 460, delay: 65 * i,
                     easing: 'cubic-bezier(.22,.7,.25,1)', fill: 'backwards' });
            });
        }
    }
    nextButton.addEventListener('click', () => move(1));
    prevButton.addEventListener('click', () => move(-1));
    mobile.addEventListener('change', updateCarousel);
    tablet.addEventListener('change', updateCarousel);
    updateCarousel();
    const playback = document.querySelector('#playback');
    let playing = !reducedMotion.matches;
    function showPlayback() {
        playback.textContent = playing ? 'Pause' : 'Play';
        playback.setAttribute('aria-label', playback.textContent + ' slideshow');
    }
    showPlayback();
    playback.addEventListener('click', () => {
        playing = !playing;
        showPlayback();
    });
    reducedMotion.addEventListener('change', () => {
        playing = !reducedMotion.matches;
        showPlayback();
    });
    carouselContainer.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        const frameFocused = track.contains(document.activeElement);
        move(event.key === 'ArrowRight' ? 1 : -1);
        if (frameFocused) items[currentIndex].querySelector('button').focus({preventScroll:true});
    });
    setInterval(() => {
        if (playing && !document.hidden && !viewer.open && !carouselContainer.matches(':hover, :has(:focus-visible)')) move(1);
    }, 3000);

    /* ---------------- Mobile Menu Toggle (Hamburger Logic) ---------------- */
    const hamburger = document.querySelector('.hamburger');
    const navLinks = document.querySelector('.nav-links');

    if (hamburger && navLinks) {
        // Toggle the 'open' class when the hamburger button is clicked
        hamburger.addEventListener('click', () => {
            navLinks.classList.toggle('open');
        });
        
        // OPTIONAL: Close the menu when a link is clicked (UX improvement)
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                // Only close the menu if we are in mobile size (<= 600px)
                if (window.innerWidth <= 600) {
                    navLinks.classList.remove('open');
                }
            });
        });
    }
});

// Drive the banner from scroll position so scrolling back reverses the transition.
(() => {
    const banner = document.querySelector('header .banner');
    if (!banner) return;
    let full, compact, pending = false, previous = -1;
    const smooth = t => t * t * (3 - 2 * t);
    function paint() {
        pending = false;
        const distance = full - compact;
        const offset = Math.min(distance, Math.max(0, window.scrollY));
        if (offset === previous) return;
        previous = offset;
        const progress = offset / distance;
        banner.style.setProperty('--banner-height', (full - offset) + 'px');
        banner.style.setProperty('--progress', smooth(progress));
        banner.style.setProperty('--fade', smooth(Math.min(1, progress / .6)));
    }
    function measure() {
        const styles = getComputedStyle(document.documentElement);
        full = parseFloat(styles.getPropertyValue('--full-banner')) || 300;
        compact = parseFloat(styles.getPropertyValue('--small-banner')) || 64;
        previous = -1;
        paint();
    }
    window.addEventListener('scroll', () => {
        if (!pending) {
            pending = true;
            requestAnimationFrame(paint);
        }
    }, {passive: true});
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', measure);
    measure();
})();

