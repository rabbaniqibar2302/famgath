import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let activeLenis: Lenis | null = null;

export function getLenis(): Lenis | null {
  return activeLenis;
}

export function initMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Reveal elements immediately if user prefers reduced motion
  if (reduced) {
    document.querySelectorAll<HTMLElement>('[data-gsap]').forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    return;
  }

  // Smooth scrolling via Lenis synced cleanly with GSAP ticker
  const lenis = new Lenis({
    duration: 1.05,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    touchMultiplier: 1.4,
    prevent: (node) => Boolean(node.closest('[data-lenis-prevent]')),
  });
  activeLenis = lenis;

  lenis.on('scroll', ScrollTrigger.update);

  const onTick = (time: number) => {
    lenis.raf(time * 1000);
  };
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  // Active navbar pill sync (click + ScrollTrigger spy)
  type NavKey = 'beranda' | 'pohon' | 'linimasa';
  const isHomePage = window.location.pathname === '/' || window.location.pathname === '';
  let navSpyLockedUntil = 0;

  function setActiveNav(key: NavKey) {
    document.querySelectorAll<HTMLElement>('[data-nav-pill]').forEach((el) => {
      const active = el.dataset.navPill === key;
      el.classList.toggle('bg-[var(--surface)]', active);
      el.classList.toggle('text-[var(--text-primary)]', active);
      el.classList.toggle('shadow-sm', active);
      el.classList.toggle('text-[var(--text-secondary)]', !active);
    });
    document.querySelectorAll<HTMLElement>('[data-mobile-nav-pill]').forEach((el) => {
      const active = el.dataset.mobileNavPill === key;
      el.classList.toggle('bg-[var(--surface)]', active);
      el.classList.toggle('text-[var(--text-primary)]', active);
      el.classList.toggle('shadow-sm', active);
      el.classList.toggle('text-[var(--text-secondary)]', !active);
    });
  }

  function hashToNavKey(hash: string): NavKey | null {
    if (hash === '#pohon') return 'pohon';
    if (hash === '#cerita') return 'linimasa';
    if (hash === '#top' || hash === '#generasi') return 'beranda';
    return null;
  }

  // Smooth anchor scrolling inside page (supports both "#id" and "/#id" on home)
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"], a[href^="/#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const rawHref = anchor.getAttribute('href') || '';
      if (rawHref.startsWith('/#') && !isHomePage) return;

      const hash = rawHref.startsWith('/#') ? rawHref.slice(1) : rawHref;
      if (!hash || hash === '#') return;
      const key = hashToNavKey(hash);
      if (key && isHomePage) {
        setActiveNav(key);
        navSpyLockedUntil = Date.now() + 1450;
      }

      if (hash === '#top') {
        e.preventDefault();
        lenis.scrollTo(0, { duration: 1.25 });
        history.pushState(null, '', '#top');
        return;
      }

      const target = document.querySelector(hash);
      if (target) {
        e.preventDefault();
        lenis.scrollTo(target as HTMLElement, {
          offset: -84,
          duration: 1.35,
          easing: (t) => 1 - Math.pow(1 - t, 4),
        });
        history.pushState(null, '', hash);
      }
    });
  });

  // Scroll spy via GSAP ScrollTrigger on homepage
  if (isHomePage) {
    const sections: Array<{ id: string; key: NavKey }> = [
      { id: '#top', key: 'beranda' },
      { id: '#pohon', key: 'pohon' },
      { id: '#cerita', key: 'linimasa' },
    ];
    sections.forEach(({ id, key }) => {
      const el = document.querySelector(id);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 42%',
        end: 'bottom 42%',
        onEnter: () => {
          if (Date.now() > navSpyLockedUntil) setActiveNav(key);
        },
        onEnterBack: () => {
          if (Date.now() > navSpyLockedUntil) setActiveNav(key);
        },
      });
    });
  }

  // Smooth scroll if arriving on page with a hash (e.g. /#cerita or /#pohon)
  if (window.location.hash && window.location.hash.length > 1) {
    const initialKey = hashToNavKey(window.location.hash);
    if (initialKey && isHomePage) {
      setActiveNav(initialKey);
      navSpyLockedUntil = Date.now() + 1300;
    }
    const initialTarget = document.querySelector(window.location.hash);
    if (initialTarget) {
      requestAnimationFrame(() => {
        setTimeout(() => {
          lenis.scrollTo(initialTarget as HTMLElement, {
            offset: -84,
            duration: 1.15,
            easing: (t) => 1 - Math.pow(1 - t, 4),
          });
        }, 80);
      });
    }
  }

  // Hero / initial entry reveals (runs immediately on load)
  const heroItems = gsap.utils.toArray<HTMLElement>('[data-gsap="hero"]');
  if (heroItems.length > 0) {
    gsap.fromTo(
      heroItems,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform',
      },
    );
  }

  // Scroll-triggered single reveals
  gsap.utils.toArray<HTMLElement>('[data-gsap="fade-up"]').forEach((el) => {
    gsap.fromTo(
      el,
      { opacity: 0, y: 26 },
      {
        opacity: 1,
        y: 0,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true,
        },
      },
    );
  });

  // Staggered bento / card / member rows
  gsap.utils.toArray<HTMLElement>('[data-gsap="stagger"]').forEach((container) => {
    const items = Array.from(container.children) as HTMLElement[];
    if (items.length === 0) return;
    gsap.fromTo(
      items,
      { opacity: 0, y: 18, scale: 0.985 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.6,
        stagger: 0.055,
        ease: 'power2.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: container,
          start: 'top 90%',
          once: true,
        },
      },
    );
  });

  // Admin bento immediate stagger (above the fold)
  const bentoCards = gsap.utils.toArray<HTMLElement>('[data-gsap="bento"]');
  if (bentoCards.length > 0) {
    gsap.fromTo(
      bentoCards,
      { opacity: 0, y: 18, scale: 0.98 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.58,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform',
      },
    );
  }

  // Animate admin horizontal timeline bars smoothly
  gsap.utils.toArray<HTMLElement>('[data-gsap="bar"]').forEach((bar) => {
    gsap.fromTo(
      bar,
      { scaleX: 0, transformOrigin: 'left center' },
      {
        scaleX: 1,
        duration: 0.85,
        ease: 'power3.out',
        delay: 0.18,
      },
    );
  });
}
