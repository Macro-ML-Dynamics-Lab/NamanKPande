document.addEventListener("DOMContentLoaded", () => {
  /* ---------------- Carousel Logic ---------------- */
  const track = document.querySelector('.carousel-track');
  const items = track ? Array.from(track.children) : [];
  const images = items.map(item => item.querySelector('img'));
  const prevButton = document.querySelector('.prev');
  const nextButton = document.querySelector('.next');
  const carouselContainer = document.querySelector('.carousel-container');
  const mobile = matchMedia('(max-width: 600px)');
  const tablet = matchMedia('(max-width: 800px)');
  const count = () => Math.min(items.length, mobile.matches ? 1 : tablet.matches ? 2 : 3);
  const lastIndex = () => items.length - count();
  let currentIndex = 0;

  function updateCarousel() {
    currentIndex = Math.min(currentIndex, lastIndex());
    const n = count();
    document.querySelector('#range').textContent = (n === 1 ? currentIndex + 1 : (currentIndex + 1) + '–' + (currentIndex + n)) + ' of ' + items.length;
    items.forEach((item,i) => item.inert = i < currentIndex || i >= currentIndex + n);
    const width = track.getBoundingClientRect().width;
    const ratios = images.map(img => img.naturalHeight ? img.naturalWidth / img.naturalHeight : 2);
    const sum = ratios.slice(currentIndex, currentIndex + n).reduce((a, b) => a + b, 0);
    const gutter = 10;
    const available = Math.max(1, width - n * gutter);
    // Reserve the tallest thumbnail's space so the text below stays still.
    const row = Math.min(280, available / (n * Math.min(...ratios)));
    const height = Math.min(row, available / sum);
    const extra = (available - height * sum) / n;
    track.style.setProperty('--row-height', row + 'px');
    track.style.setProperty('--image-height', height + 'px');
    let offset = 0;
    items.forEach((item, i) => {
      item.classList.toggle('outside-slide', i < currentIndex || i >= currentIndex + n);
      const slideWidth = ratios[i] * height + gutter + extra;
      item.style.setProperty('--slide-width', slideWidth + 'px');
      if (i < currentIndex) offset += slideWidth;
    });
    track.style.transform = `translateX(-${offset}px)`;
  }

  if (nextButton && prevButton && items.length) {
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
            items.slice(currentIndex, currentIndex + count()).forEach((item, i) => {
                item.animate([
                    { opacity: 0, transform: 'translateY(10px) scale(.94)' },
                    { opacity: 1, transform: 'none' }
                ], { id: 'carousel-return', duration: 460, delay: 65 * i,
                     easing: 'cubic-bezier(.22,.7,.25,1)', fill: 'backwards' });
            });
        }
    }
    nextButton.addEventListener('click', () => move(1));
    prevButton.addEventListener('click', () => move(-1));
    images.forEach(img => img.addEventListener('load', updateCarousel));
    let previousWidth = track.clientWidth;
    new ResizeObserver(() => {
      if (track.clientWidth === previousWidth) return;
      previousWidth = track.clientWidth;
      requestAnimationFrame(() => {
        track.classList.remove("sliding");
        updateCarousel();
      });
    }).observe(track);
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
      if (playing && !document.hidden && !carouselContainer.matches(':hover, :has(:focus-visible)') && !fullscreenOverlay?.offsetWidth) move(1);
    }, 3000);
  }

  /* ---------------- Image Overlay Logic ---------------- */
  const overlayBtns = document.querySelectorAll('.overlay');
  const fullscreenOverlay = document.querySelector('.fullscreen-overlay');
  const fullscreenImg = fullscreenOverlay?.querySelector('img');

    let closing = false;
    function openPreview(thumbnail) {
        const bounds = thumbnail.getBoundingClientRect();
        fullscreenOverlay.style.setProperty('--return-x', (bounds.left + bounds.width / 2 - innerWidth / 2) + 'px');
        fullscreenOverlay.style.setProperty('--return-y', (bounds.top + bounds.height / 2 - innerHeight / 2) + 'px');
        fullscreenOverlay.style.display = 'flex';
        // Commit the starting position before transitioning to the full preview.
        fullscreenImg.getBoundingClientRect();
        fullscreenOverlay.classList.add('preview-open');
    }

    async function closePreview() {
        if (closing || !fullscreenOverlay.classList.contains('preview-open')) return;
        closing = true;
        fullscreenOverlay.classList.remove('preview-open');
        fullscreenImg.getBoundingClientRect();
        await Promise.allSettled(fullscreenImg.getAnimations().map(animation => animation.finished));
        fullscreenOverlay.style.display = 'none';
        closing = false;
    }

  overlayBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const thumbnail = btn.previousElementSibling;
      if (!fullscreenImg || !fullscreenOverlay) return;
      fullscreenImg.alt = thumbnail.alt;
      fullscreenImg.src = thumbnail.currentSrc || thumbnail.src;
      openPreview(thumbnail);
      if (thumbnail.dataset.full) {
        const highRes = new Image();
        highRes.onload = () => {
          if (fullscreenOverlay.classList.contains('preview-open') &&
              fullscreenImg.src === (thumbnail.currentSrc || thumbnail.src)) {
            fullscreenImg.src = highRes.src;
          }
        };
        highRes.src = thumbnail.dataset.full;
      }
    });
  });
  fullscreenOverlay?.addEventListener('click', event => {
    if (event.target === fullscreenOverlay) closePreview();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && fullscreenOverlay) closePreview();
  });

  /* ---------------- Mobile Menu & Navigation ---------------- */
  const hamburger = document.querySelector(".hamburger");
  const navLinks = document.querySelector(".nav-links");

  if (hamburger && navLinks) {
    hamburger.addEventListener("click", () => {
      navLinks.classList.toggle("open");
      hamburger.classList.toggle("active");
    });

    navLinks.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        if (window.innerWidth <= 1080) {
          navLinks.classList.remove("open");
          hamburger.classList.remove("active");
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
