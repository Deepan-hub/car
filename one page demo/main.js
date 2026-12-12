(() => {
  /**
   * Central VANTA Studio Contact & Channel Configuration
   * Replace empty strings with live studio details prior to launch.
   */
  const STUDIO_CONFIG = {
    whatsappNumber: '', // Country code + digits only, e.g. '447700900123'
    whatsappDefaultMessage:
      'Hello VANTA, I would like to enquire about detailing for my vehicle.',
    instagramUrl: '', // Full https:// URL, e.g. 'https://instagram.com/yourhandle'
    bookingUrl: '', // Optional external booking URL; leave empty to use the on-page form
  };

  const getStudioConfig = () => ({
    ...STUDIO_CONFIG,
    ...(window.VANTA_CONFIG && typeof window.VANTA_CONFIG === 'object'
      ? window.VANTA_CONFIG
      : {}),
  });

  const isSafeExternalUrl = (value) => {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return /^https?:\/\/[^\s]+$/i.test(trimmed);
  };

  const scrollToBookingForm = () => {
    const form = document.getElementById('contact-booking-form');
    const nameInput = document.getElementById('booking-name');
    if (!form) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    form.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'center',
    });

    if (nameInput) {
      window.setTimeout(
        () => nameInput.focus({ preventScroll: true }),
        reduceMotion ? 0 : 420
      );
    }
  };

  const header = document.getElementById('site-header');
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const drawerLinks = mobileDrawer
    ? mobileDrawer.querySelectorAll('.mobile-nav-link')
    : [];
  const bookingTriggers = document.querySelectorAll('[data-booking-trigger]');
  const heroCta = document.getElementById('hero-cta');
  const desktopMq = window.matchMedia('(min-width: 1024px)');

  // 2. Mobile cockpit overlay navigation with smooth open/close, focus trap and Escape
  let lastFocusedElement = null;
  let drawerCloseTimer = 0;

  const trapDrawerFocus = (event) => {
    if (event.key !== 'Tab' || !mobileDrawer || mobileDrawer.hidden) return;
    const focusables = [
      menuToggle,
      ...Array.from(mobileDrawer.querySelectorAll('a[href], button:not([disabled])')),
    ].filter(Boolean);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const setDrawerState = (open) => {
    if (!menuToggle || !mobileDrawer) return;

    if (drawerCloseTimer) {
      clearTimeout(drawerCloseTimer);
      drawerCloseTimer = 0;
    }

    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute(
      'aria-label',
      open ? 'Close navigation menu' : 'Open navigation menu'
    );
    document.documentElement.classList.toggle('drawer-open', open);
    document.body.classList.toggle('drawer-open', open);

    if (open) {
      lastFocusedElement = document.activeElement;
      mobileDrawer.hidden = false;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          mobileDrawer.classList.add('is-open');
          const firstLink = mobileDrawer.querySelector('.mobile-nav-link');
          if (firstLink) firstLink.focus({ preventScroll: true });
        });
      });
    } else {
      mobileDrawer.classList.remove('is-open');
      if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
      }
      lastFocusedElement = null;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduceMotion) {
        mobileDrawer.hidden = true;
      } else {
        drawerCloseTimer = setTimeout(() => {
          mobileDrawer.hidden = true;
          drawerCloseTimer = 0;
        }, 280);
      }
    }
  };

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setDrawerState(!isOpen);
    });

    drawerLinks.forEach((link) => {
      link.addEventListener('click', () => setDrawerState(false));
    });

    document.addEventListener('keydown', (event) => {
      if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
      if (event.key === 'Escape') {
        setDrawerState(false);
        return;
      }
      trapDrawerFocus(event);
    });

    desktopMq.addEventListener('change', (event) => {
      if (event.matches && menuToggle.getAttribute('aria-expanded') === 'true') {
        setDrawerState(false);
      }
    });
  }

  // 3. Booking CTA link handling (closes mobile drawer and scrolls to form or opens bookingUrl)
  bookingTriggers.forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      const cfg = getStudioConfig();
      const hasExternalBooking = isSafeExternalUrl(cfg.bookingUrl);

      if (mobileDrawer && !mobileDrawer.hidden) {
        setDrawerState(false);
      }

      if (hasExternalBooking) {
        event.preventDefault();
        window.open(cfg.bookingUrl.trim(), '_blank', 'noopener,noreferrer');
        return;
      }

      if (document.getElementById('contact-booking-form')) {
        event.preventDefault();
        scrollToBookingForm();
      } else if (heroCta && mobileDrawer && !mobileDrawer.hidden) {
        requestAnimationFrame(() => heroCta.focus());
      }
    });
  });

  // 4. Sync SVG headlight mask with rendered object-fit: cover crop
  const heroMedia = document.querySelector('.hero-media');
  const heroImg = heroMedia ? heroMedia.querySelector('img') : null;
  const headlightLayer = document.getElementById('hero-headlight-layer');
  const headlightSvg = document.getElementById('hero-headlight-svg');

  if (heroMedia && heroImg && headlightLayer && headlightSvg) {
    let syncRaf = 0;

    const parsePositionValue = (token, containerSize, renderSize) => {
      if (!token) return 0.5;
      if (token.endsWith('%')) return parseFloat(token) / 100;
      if (token.endsWith('px')) {
        const excess = containerSize - renderSize;
        return excess !== 0 ? parseFloat(token) / excess : 0.5;
      }
      return 0.5;
    };

    const syncHeadlightOverlay = () => {
      syncRaf = 0;
      const w = heroMedia.clientWidth;
      const h = heroMedia.clientHeight;
      if (!w || !h) return;

      const imgRatio =
        heroImg.naturalWidth && heroImg.naturalHeight
          ? heroImg.naturalWidth / heroImg.naturalHeight
          : 2000 / 3000;
      const containerRatio = w / h;

      let renderW;
      let renderH;
      if (containerRatio > imgRatio) {
        renderW = w;
        renderH = w / imgRatio;
      } else {
        renderH = h;
        renderW = h * imgRatio;
      }

      const [posXToken, posYToken] = getComputedStyle(heroImg)
        .objectPosition.trim()
        .split(/\s+/);
      const posX = parsePositionValue(posXToken, w, renderW);
      const posY = parsePositionValue(posYToken || posXToken, h, renderH);

      const offsetX = (w - renderW) * posX;
      const offsetY = (h - renderH) * posY;

      headlightSvg.style.width = `${renderW}px`;
      headlightSvg.style.height = `${renderH}px`;
      headlightSvg.style.left = `${offsetX}px`;
      headlightSvg.style.top = `${offsetY}px`;
      headlightLayer.dataset.ready = 'true';
    };

    const scheduleSync = () => {
      if (syncRaf) return;
      syncRaf = requestAnimationFrame(syncHeadlightOverlay);
    };

    syncHeadlightOverlay();

    if (!heroImg.complete) {
      heroImg.addEventListener('load', scheduleSync, { once: true });
    }

    if ('ResizeObserver' in window) {
      const mediaObserver = new ResizeObserver(scheduleSync);
      mediaObserver.observe(heroMedia);
    }

    const shortDesktopMq = window.matchMedia(
      '(min-width: 768px) and (max-height: 820px)'
    );
    const tabletMq = window.matchMedia('(min-width: 768px)');
    shortDesktopMq.addEventListener('change', scheduleSync);
    tabletMq.addEventListener('change', scheduleSync);
  }

  // 5. Pinned scroll-driven Process experience (desktop) & reveal (mobile/tablet)
  const processSection = document.getElementById('process');
  const processTrack = document.getElementById('process-track');
  const processSticky = document.getElementById('process-sticky');
  const processStages = processSection
    ? Array.from(processSection.querySelectorAll('.process-stage'))
    : [];
  const processNavItems = processSection
    ? Array.from(processSection.querySelectorAll('.process-nav-item'))
    : [];
  const processProgressFill = document.getElementById('process-progress-fill');

  if (
    processSection &&
    processTrack &&
    processSticky &&
    processStages.length > 0 &&
    processNavItems.length === processStages.length
  ) {
    const reducedMotionMq = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );
    const stageScrollStops = [0, 0.34, 0.62, 0.92];
    const stageThresholds = [0.25, 0.5, 0.75];

    let activeStageIndex = 0;
    let prevStageIndex = -1;
    let navTargetStage = -1;
    let navTargetScrollY = 0;
    let navUnlockTimer = 0;
    let processRaf = 0;
    let revealRaf = 0;
    let isPinnedActive = false;
    let revealObserver = null;
    let preloadObserver = null;
    let trackResizeObserver = null;
    let imagesDecoded = false;

    const decodeAllProcessImages = () => {
      if (imagesDecoded) return;
      imagesDecoded = true;
      processStages.forEach((stage) => {
        const img = stage.querySelector('img');
        if (!img) return;
        if (img.loading === 'lazy') img.loading = 'eager';
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      });
    };

    const setupPreloadTrigger = () => {
      if (!('IntersectionObserver' in window)) {
        decodeAllProcessImages();
        return;
      }
      preloadObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            decodeAllProcessImages();
            if (preloadObserver) {
              preloadObserver.disconnect();
              preloadObserver = null;
            }
          }
        },
        { rootMargin: '900px 0px' }
      );
      preloadObserver.observe(processSection);
    };

    const setActiveStage = (nextIndex) => {
      if (nextIndex === activeStageIndex) return;
      prevStageIndex = activeStageIndex;
      activeStageIndex = nextIndex;

      processStages.forEach((stage, index) => {
        stage.classList.toggle('is-active', index === activeStageIndex);
        stage.classList.toggle('is-prev', index === prevStageIndex);
      });

      processNavItems.forEach((btn, index) => {
        const isCurrent = index === activeStageIndex;
        btn.classList.toggle('is-active', isCurrent);
        if (isCurrent) {
          btn.setAttribute('aria-current', 'step');
        } else {
          btn.removeAttribute('aria-current');
        }
      });
    };

    const clearNavLock = () => {
      navTargetStage = -1;
      if (navUnlockTimer) {
        clearTimeout(navUnlockTimer);
        navUnlockTimer = 0;
      }
    };

    const updatePinnedProgress = () => {
      processRaf = 0;
      if (!isPinnedActive) return;

      const trackRect = processTrack.getBoundingClientRect();
      const stickyHeight = processSticky.offsetHeight;
      const maxTravel = Math.max(1, trackRect.height - stickyHeight);
      const rawProgress = (0 - trackRect.top) / maxTravel;
      const progress = Math.min(1, Math.max(0, rawProgress));

      if (processProgressFill) {
        processProgressFill.style.setProperty(
          '--process-progress',
          String(Math.max(0.04, progress))
        );
      }

      if (navTargetStage !== -1) {
        if (Math.abs(window.scrollY - navTargetScrollY) < 4) {
          clearNavLock();
        } else {
          setActiveStage(navTargetStage);
          return;
        }
      }

      let targetStage = 0;
      if (progress >= stageThresholds[2]) {
        targetStage = 3;
      } else if (progress >= stageThresholds[1]) {
        targetStage = 2;
      } else if (progress >= stageThresholds[0]) {
        targetStage = 1;
      }

      setActiveStage(targetStage);
    };

    const schedulePinnedUpdate = () => {
      if (processRaf || !isPinnedActive) return;
      processRaf = requestAnimationFrame(updatePinnedProgress);
    };

    const cleanupPinned = () => {
      isPinnedActive = false;
      clearNavLock();
      window.removeEventListener('scroll', schedulePinnedUpdate);
      window.removeEventListener('resize', schedulePinnedUpdate);
      window.removeEventListener('orientationchange', schedulePinnedUpdate);
      window.removeEventListener('wheel', clearNavLock);
      window.removeEventListener('touchstart', clearNavLock);
      if (trackResizeObserver) {
        trackResizeObserver.disconnect();
        trackResizeObserver = null;
      }
      if (processRaf) {
        cancelAnimationFrame(processRaf);
        processRaf = 0;
      }
    };

    const revealVisibleStages = () => {
      revealRaf = 0;
      const revealLimit = window.innerHeight * 0.96;
      let allDone = true;
      processStages.forEach((stage) => {
        if (!stage.classList.contains('is-revealed')) {
          if (stage.getBoundingClientRect().top < revealLimit) {
            stage.classList.add('is-revealed');
            if (revealObserver) revealObserver.unobserve(stage);
          } else {
            allDone = false;
          }
        }
      });
      if (allDone) {
        window.removeEventListener('scroll', scheduleMobileReveal);
        window.removeEventListener('hashchange', scheduleMobileReveal);
      }
    };

    const scheduleMobileReveal = () => {
      if (revealRaf) return;
      revealRaf = requestAnimationFrame(revealVisibleStages);
    };

    const cleanupMobileReveal = () => {
      processSection.classList.remove('process--mobile-anim');
      window.removeEventListener('scroll', scheduleMobileReveal);
      window.removeEventListener('hashchange', scheduleMobileReveal);
      if (revealRaf) {
        cancelAnimationFrame(revealRaf);
        revealRaf = 0;
      }
      if (revealObserver) {
        revealObserver.disconnect();
        revealObserver = null;
      }
    };

    const initMobileReveal = () => {
      cleanupMobileReveal();
      if (reducedMotionMq.matches || !('IntersectionObserver' in window)) {
        processStages.forEach((stage) => stage.classList.add('is-revealed'));
        return;
      }

      processSection.classList.add('process--mobile-anim');
      revealVisibleStages();

      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              if (revealObserver) revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
      );

      let hasUnrevealed = false;
      processStages.forEach((stage) => {
        if (!stage.classList.contains('is-revealed')) {
          revealObserver.observe(stage);
          hasUnrevealed = true;
        }
      });

      if (hasUnrevealed) {
        window.addEventListener('scroll', scheduleMobileReveal, {
          passive: true,
        });
        window.addEventListener('hashchange', scheduleMobileReveal, {
          passive: true,
        });
      }
    };

    const syncProcessMode = () => {
      const shouldPin = desktopMq.matches && !reducedMotionMq.matches;

      if (shouldPin) {
        cleanupMobileReveal();
        if (!isPinnedActive) {
          isPinnedActive = true;
          decodeAllProcessImages();
          window.addEventListener('scroll', schedulePinnedUpdate, {
            passive: true,
          });
          window.addEventListener('resize', schedulePinnedUpdate, {
            passive: true,
          });
          window.addEventListener('orientationchange', schedulePinnedUpdate, {
            passive: true,
          });
          window.addEventListener('wheel', clearNavLock, { passive: true });
          window.addEventListener('touchstart', clearNavLock, {
            passive: true,
          });
          if ('ResizeObserver' in window) {
            trackResizeObserver = new ResizeObserver(schedulePinnedUpdate);
            trackResizeObserver.observe(processTrack);
            trackResizeObserver.observe(processSticky);
          }
        }
        updatePinnedProgress();
      } else {
        cleanupPinned();
        prevStageIndex = -1;
        activeStageIndex = 0;
        processStages.forEach((stage, index) => {
          stage.classList.toggle('is-active', index === 0);
          stage.classList.remove('is-prev');
        });
        processNavItems.forEach((btn, index) => {
          btn.classList.toggle('is-active', index === 0);
          if (index === 0) btn.setAttribute('aria-current', 'step');
          else btn.removeAttribute('aria-current');
        });
        initMobileReveal();
      }
    };

    processNavItems.forEach((button) => {
      button.addEventListener('click', () => {
        if (!isPinnedActive) return;
        const idx = Number(button.dataset.stageTarget);
        if (Number.isNaN(idx) || idx < 0 || idx >= stageScrollStops.length) {
          return;
        }
        const trackRect = processTrack.getBoundingClientRect();
        const stickyHeight = processSticky.offsetHeight;
        const maxTravel = Math.max(1, trackRect.height - stickyHeight);
        const trackTopInDoc = trackRect.top + window.scrollY;
        const targetY = Math.max(
          0,
          trackTopInDoc + stageScrollStops[idx] * maxTravel
        );

        clearNavLock();
        navTargetStage = idx;
        navTargetScrollY = targetY;
        setActiveStage(idx);
        navUnlockTimer = setTimeout(clearNavLock, 1100);

        window.scrollTo({
          top: targetY,
          behavior: 'smooth',
        });
      });
    });

    setupPreloadTrigger();
    syncProcessMode();
    desktopMq.addEventListener('change', syncProcessMode);
    reducedMotionMq.addEventListener('change', syncProcessMode);
  }

  // 6. Shared section scroll reveal & image decode helper (#gallery & #standard)
  const initSectionReveal = ({
    sectionId,
    itemSelector,
    animClass,
    itemClass = '',
    revealRatio = 0.94,
  }) => {
    const section = document.getElementById(sectionId);
    const items = section
      ? Array.from(section.querySelectorAll(itemSelector))
      : [];

    if (!section || items.length === 0) return;

    const reducedMotionMq = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );
    let revealObserver = null;
    let preloadObserver = null;
    let revealRaf = 0;
    let decoded = false;

    const decodeImages = () => {
      if (decoded) return;
      decoded = true;
      const imgs = Array.from(section.querySelectorAll('img'));
      imgs.forEach((img) => {
        if (img.loading === 'lazy') img.loading = 'eager';
        if (typeof img.decode === 'function') {
          img.decode().catch(() => {});
        }
      });
    };

    const revealVisible = () => {
      revealRaf = 0;
      const revealLimit = window.innerHeight * revealRatio;
      let allDone = true;

      items.forEach((item) => {
        if (!item.classList.contains('is-revealed')) {
          if (item.getBoundingClientRect().top < revealLimit) {
            item.classList.add('is-revealed');
            if (revealObserver) revealObserver.unobserve(item);
          } else {
            allDone = false;
          }
        }
      });

      if (allDone) {
        window.removeEventListener('scroll', scheduleReveal);
        window.removeEventListener('resize', scheduleReveal);
        window.removeEventListener('hashchange', scheduleReveal);
      }
    };

    const scheduleReveal = () => {
      if (revealRaf) return;
      revealRaf = requestAnimationFrame(revealVisible);
    };

    const cleanupMotion = () => {
      section.classList.remove(animClass);
      window.removeEventListener('scroll', scheduleReveal);
      window.removeEventListener('resize', scheduleReveal);
      window.removeEventListener('hashchange', scheduleReveal);
      if (revealRaf) {
        cancelAnimationFrame(revealRaf);
        revealRaf = 0;
      }
      if (revealObserver) {
        revealObserver.disconnect();
        revealObserver = null;
      }
    };

    const syncMotion = () => {
      cleanupMotion();
      if (reducedMotionMq.matches || !('IntersectionObserver' in window)) {
        items.forEach((item) => {
          if (itemClass) item.classList.add(itemClass);
          item.classList.add('is-revealed');
        });
        return;
      }

      if (itemClass) {
        items.forEach((item) => item.classList.add(itemClass));
      }
      section.classList.add(animClass);
      revealVisible();

      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              if (revealObserver) {
                revealObserver.unobserve(entry.target);
              }
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
      );

      let hasUnrevealed = false;
      items.forEach((item) => {
        if (!item.classList.contains('is-revealed')) {
          hasUnrevealed = true;
          revealObserver.observe(item);
        }
      });

      if (hasUnrevealed) {
        window.addEventListener('scroll', scheduleReveal, { passive: true });
        window.addEventListener('resize', scheduleReveal, { passive: true });
        window.addEventListener('hashchange', scheduleReveal);
      }
    };

    if ('IntersectionObserver' in window) {
      preloadObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            decodeImages();
            if (preloadObserver) {
              preloadObserver.disconnect();
              preloadObserver = null;
            }
          }
        },
        { rootMargin: '900px 0px' }
      );
      preloadObserver.observe(section);
    } else {
      decodeImages();
    }

    syncMotion();
    reducedMotionMq.addEventListener('change', syncMotion);
  };

  initSectionReveal({
    sectionId: 'results-work',
    itemSelector: '.work-plate',
    animClass: 'work--anim',
  });

  initSectionReveal({
    sectionId: 'home-services',
    itemSelector: '.reveal-block',
    animClass: 'reveal--anim',
  });

  initSectionReveal({
    sectionId: 'home-work',
    itemSelector: '.work-plate',
    animClass: 'work--anim',
  });

  // 6b. Filterable Results Showcase Gallery (results.html)
  const galleryFiltersWrap = document.getElementById('gallery-filters');
  const resultsWorkSection = document.getElementById('results-work');
  if (galleryFiltersWrap && resultsWorkSection) {
    const filterButtons = Array.from(
      galleryFiltersWrap.querySelectorAll('.gallery-filter-btn')
    );
    const workPlates = Array.from(
      resultsWorkSection.querySelectorAll('.work-plate[data-work-category]')
    );

    const workComposition = resultsWorkSection.querySelector('.work-composition');

    const applyGalleryFilter = (category) => {
      filterButtons.forEach((btn) => {
        const isCurrent = btn.dataset.filter === category;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-pressed', String(isCurrent));
      });

      if (workComposition) {
        workComposition.classList.toggle('is-filtered', category !== 'all');
      }

      workPlates.forEach((plate) => {
        const plateCategories = (plate.dataset.workCategory || '').split(/\s+/);
        const matches = category === 'all' || plateCategories.includes(category);
        plate.hidden = !matches;
        if (matches) {
          plate.classList.add('is-revealed');
        }
      });
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyGalleryFilter(btn.dataset.filter || 'all');
      });
    });
  }

  // 7. Interactive Before / After Paint Correction Comparison
  const compareSection = document.getElementById('results-compare');
  const compareStage = document.getElementById('compare-stage');
  const compareFrame = document.getElementById('compare-frame');
  const compareHandle = document.getElementById('compare-handle');
  const compareBeforeImg = document.getElementById('compare-img-before');
  const compareAfterImg = document.getElementById('compare-img-after');
  const compareNote = document.getElementById('compare-case-note');
  const compareTabs = compareSection
    ? Array.from(compareSection.querySelectorAll('.compare-tab'))
    : [];

  if (
    compareSection &&
    compareStage &&
    compareFrame &&
    compareHandle &&
    compareBeforeImg &&
    compareAfterImg
  ) {
    const compareCases = [
      {
        beforeSrc: 'assets/compare-01-before.jpg',
        afterSrc: 'assets/results-paint-correction.jpg',
        beforeAlt:
          'Before paint correction: oxidized haze and circular swirl marks catching overhead inspection light on black paint',
        afterAlt:
          'After paint correction: jet-black sculpted hood and carbon louver reflecting crisp studio light without swirls',
        note: 'CASE 01 — MULTI-STAGE SWIRL REMOVAL & OPTICAL MIRROR CLARITY',
      },
      {
        beforeSrc: 'assets/compare-02-before.jpg',
        afterSrc: 'assets/compare-02-after.jpg',
        beforeAlt:
          'Before refinement: hazy clearcoat and dense wash marring along the black coupe quarter panel reflection',
        afterAlt:
          'After refinement: mirror-gloss jet-black coupe quarter panel and intake crease under clean twin light bars',
        note: 'CASE 02 — ROTARY HOLOGRAM ELIMINATION & QUARTER GLOSS DEPTH',
      },
    ];

    let comparePercent = 52;
    let isDraggingCompare = false;
    let activeCaseIndex = 0;

    const setComparePercent = (nextPct) => {
      comparePercent = Math.min(96, Math.max(4, nextPct));
      compareStage.style.setProperty(
        '--compare-pos',
        `${comparePercent.toFixed(2)}%`
      );
      compareHandle.setAttribute(
        'aria-valuenow',
        String(Math.round(comparePercent))
      );
      compareFrame.classList.toggle('is-edge-left', comparePercent < 16);
      compareFrame.classList.toggle('is-edge-right', comparePercent > 84);
    };

    const updateFromClientX = (clientX) => {
      const rect = compareFrame.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setComparePercent(pct);
    };

    compareFrame.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      isDraggingCompare = true;
      compareFrame.classList.add('is-dragging');
      if (typeof compareFrame.setPointerCapture === 'function') {
        compareFrame.setPointerCapture(event.pointerId);
      }
      updateFromClientX(event.clientX);
    });

    compareFrame.addEventListener('pointermove', (event) => {
      if (!isDraggingCompare) return;
      updateFromClientX(event.clientX);
    });

    const stopCompareDrag = (event) => {
      if (!isDraggingCompare) return;
      isDraggingCompare = false;
      compareFrame.classList.remove('is-dragging');
      if (
        typeof compareFrame.releasePointerCapture === 'function' &&
        compareFrame.hasPointerCapture &&
        compareFrame.hasPointerCapture(event.pointerId)
      ) {
        compareFrame.releasePointerCapture(event.pointerId);
      }
    };

    compareFrame.addEventListener('pointerup', stopCompareDrag);
    compareFrame.addEventListener('pointercancel', stopCompareDrag);

    compareHandle.addEventListener('keydown', (event) => {
      const step = event.shiftKey ? 10 : 4;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setComparePercent(comparePercent - step);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setComparePercent(comparePercent + step);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setComparePercent(4);
      } else if (event.key === 'End') {
        event.preventDefault();
        setComparePercent(96);
      }
    });

    // Switch Case 01 / Case 02 cleanly with pre-decode to avoid flicker
    let switchRequestId = 0;
    compareTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const nextIdx = Number(tab.dataset.compareCase);
        if (!Number.isFinite(nextIdx) || nextIdx === activeCaseIndex || !compareCases[nextIdx]) {
          return;
        }
        activeCaseIndex = nextIdx;
        const data = compareCases[nextIdx];
        const reqId = ++switchRequestId;

        compareTabs.forEach((btn, idx) => {
          const isCurrent = idx === activeCaseIndex;
          btn.classList.toggle('is-active', isCurrent);
          btn.setAttribute('aria-selected', String(isCurrent));
        });

        compareFrame.classList.add('is-switching');

        const preloadPair = [data.beforeSrc, data.afterSrc].map((src) => {
          const pre = new Image();
          pre.src = src;
          return typeof pre.decode === 'function'
            ? pre.decode().catch(() => {})
            : Promise.resolve();
        });

        Promise.all(preloadPair).then(() => {
          if (reqId !== switchRequestId) return;
          compareBeforeImg.src = data.beforeSrc;
          compareBeforeImg.alt = data.beforeAlt;
          compareAfterImg.src = data.afterSrc;
          compareAfterImg.alt = data.afterAlt;
          if (compareNote) compareNote.textContent = data.note;
          requestAnimationFrame(() => {
            compareFrame.classList.remove('is-switching');
          });
        });
      });
    });

    // Warm alternate case assets cleanly before visitor reaches #results-compare
    if ('IntersectionObserver' in window) {
      let compareWarmed = false;
      const warmObserver = new IntersectionObserver(
        (entries) => {
          if (!compareWarmed && entries.some((entry) => entry.isIntersecting)) {
            compareWarmed = true;
            compareCases.forEach((c) => {
              [c.beforeSrc, c.afterSrc].forEach((src) => {
                const img = new Image();
                img.src = src;
              });
            });
            warmObserver.disconnect();
          }
        },
        { rootMargin: '900px 0px' }
      );
      warmObserver.observe(compareSection);
    }

    setComparePercent(52);
  }

  // 8. Google-Inspired Sample Demo Reviews Carousel
  const reviewsSection = document.getElementById('results-reviews');
  const reviewsViewport = document.getElementById('reviews-viewport');
  const reviewsTrack = document.getElementById('reviews-track');
  const reviewsPrev = document.getElementById('reviews-prev');
  const reviewsNext = document.getElementById('reviews-next');
  const reviewsCounter = document.getElementById('reviews-counter');
  const reviewsProgressFill = document.getElementById('reviews-progress-fill');

  if (
    reviewsSection &&
    reviewsViewport &&
    reviewsTrack &&
    reviewsPrev &&
    reviewsNext
  ) {
    const cards = Array.from(reviewsTrack.querySelectorAll('.review-card'));
    const desktopReviewsMq = window.matchMedia('(min-width: 768px)');
    const reducedReviewsMq = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );
    let currentCardIndex = 0;
    let swipeRaf = 0;
    let resizeTimer = 0;

    const padTwo = (n) => String(n).padStart(2, '0');

    const getStepStops = () => {
      const maxOffset = Math.max(
        0,
        reviewsTrack.scrollWidth - reviewsViewport.clientWidth
      );
      if (maxOffset <= 4 || cards.length === 0) return [0];
      const baseLeft = cards[0].offsetLeft;
      const stops = [];
      for (let i = 0; i < cards.length; i += 1) {
        const left = Math.max(0, cards[i].offsetLeft - baseLeft);
        const clamped = Math.min(left, maxOffset);
        if (stops.length === 0 || clamped - stops[stops.length - 1] > 8) {
          stops.push(clamped);
        }
        if (clamped >= maxOffset) break;
      }
      if (stops.length === 0) stops.push(0);
      return stops;
    };

    const syncCarouselUI = (stops) => {
      const totalStops = stops.length;
      currentCardIndex = Math.max(0, Math.min(totalStops - 1, currentCardIndex));
      if (reviewsCounter) {
        reviewsCounter.textContent = `${padTwo(currentCardIndex + 1)} / ${padTwo(totalStops)}`;
      }
      reviewsPrev.disabled = currentCardIndex <= 0;
      reviewsNext.disabled = currentCardIndex >= totalStops - 1;
      if (reviewsProgressFill) {
        const pct = totalStops <= 1 ? 1 : (currentCardIndex + 1) / totalStops;
        reviewsProgressFill.style.setProperty('--reviews-progress', String(pct));
      }
    };

    const goToStep = (nextIdx, animate = true) => {
      const stops = getStepStops();
      const clampedIdx = Math.max(0, Math.min(stops.length - 1, nextIdx));
      currentCardIndex = clampedIdx;
      const offset = stops[clampedIdx] || 0;

      if (desktopReviewsMq.matches) {
        reviewsTrack.style.transform = `translate3d(-${offset}px, 0, 0)`;
      } else {
        reviewsTrack.style.transform = '';
        reviewsViewport.scrollTo({
          left: offset,
          behavior: !animate || reducedReviewsMq.matches ? 'auto' : 'smooth',
        });
      }

      syncCarouselUI(stops);
    };

    reviewsPrev.addEventListener('click', () => goToStep(currentCardIndex - 1));
    reviewsNext.addEventListener('click', () => goToStep(currentCardIndex + 1));

    const handleMobileSwipeSync = () => {
      swipeRaf = 0;
      if (desktopReviewsMq.matches) return;
      const stops = getStepStops();
      const sx = reviewsViewport.scrollLeft;
      let nearest = 0;
      let bestDist = Infinity;
      stops.forEach((pos, idx) => {
        const d = Math.abs(pos - sx);
        if (d < bestDist) {
          bestDist = d;
          nearest = idx;
        }
      });
      if (nearest !== currentCardIndex) {
        currentCardIndex = nearest;
        syncCarouselUI(stops);
      }
    };

    reviewsViewport.addEventListener(
      'scroll',
      () => {
        if (!swipeRaf && !desktopReviewsMq.matches) {
          swipeRaf = requestAnimationFrame(handleMobileSwipeSync);
        }
      },
      { passive: true }
    );

    const handleReviewsResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!desktopReviewsMq.matches) {
          reviewsTrack.style.transform = '';
        }
        goToStep(currentCardIndex, false);
      }, 80);
    };

    desktopReviewsMq.addEventListener('change', () => goToStep(0, false));
    window.addEventListener('resize', handleReviewsResize, { passive: true });
    goToStep(0, false);
  }

  // 8b. Homepage Continuous Owner Reviews Train (Seamless Marquee + Touch/Focus)
  const homeReviewsSection = document.getElementById('home-reviews');
  const homeReviewsViewport = document.getElementById('home-reviews-viewport');
  const homeReviewsTrack = document.getElementById('home-reviews-track');
  const homeReviewsGroupA = document.getElementById('home-reviews-group-a');

  if (
    homeReviewsSection &&
    homeReviewsViewport &&
    homeReviewsTrack &&
    homeReviewsGroupA
  ) {
    const reducedHomeReviewsMq = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );
    const SPEED_PX_PER_SEC = 34;

    const groupClone = homeReviewsGroupA.cloneNode(true);
    groupClone.removeAttribute('id');
    groupClone.classList.add('home-reviews-group--clone');
    groupClone.setAttribute('aria-hidden', 'true');
    if ('inert' in groupClone) {
      groupClone.inert = true;
    } else {
      groupClone.setAttribute('inert', '');
    }
    homeReviewsTrack.appendChild(groupClone);

    let loopWidth = 0;
    let offsetPx = 0;
    let rafId = 0;
    let lastTs = 0;
    let isHovered = false;
    let isFocused = false;
    let isPointerDown = false;
    let isHoldPaused = false;
    let isInView = true;
    let resumeTimer = 0;

    let activePointerId = -1;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartOffset = 0;
    let dragAxis = '';

    const measureLoopWidth = () => {
      const rect = homeReviewsGroupA.getBoundingClientRect();
      if (rect.width > 0) {
        loopWidth = rect.width;
        if (offsetPx >= loopWidth) {
          offsetPx %= loopWidth;
        }
      }
    };

    const normalizeOffset = (val) => {
      if (!loopWidth || loopWidth <= 0) return 0;
      const mod = val % loopWidth;
      return mod < 0 ? mod + loopWidth : mod;
    };

    const applyTransform = () => {
      homeReviewsTrack.style.transform = `translate3d(-${offsetPx.toFixed(3)}px, 0, 0)`;
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
    };

    const tick = (now) => {
      rafId = 0;
      if (reducedHomeReviewsMq.matches || !isInView || document.hidden) {
        lastTs = 0;
        return;
      }

      if (!loopWidth) measureLoopWidth();

      if (
        lastTs > 0 &&
        loopWidth > 0 &&
        !isHovered &&
        !isFocused &&
        !isPointerDown &&
        !isHoldPaused
      ) {
        const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        offsetPx = normalizeOffset(offsetPx + SPEED_PX_PER_SEC * dt);
        applyTransform();
      }

      lastTs = now;
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || reducedHomeReviewsMq.matches || !isInView || document.hidden) {
        return;
      }
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    };

    const syncMotionMode = () => {
      if (reducedHomeReviewsMq.matches) {
        stopLoop();
        homeReviewsSection.classList.add('home-reviews--reduced');
        homeReviewsTrack.style.transform = '';
      } else {
        homeReviewsSection.classList.remove('home-reviews--reduced');
        measureLoopWidth();
        offsetPx = normalizeOffset(offsetPx);
        applyTransform();
        startLoop();
      }
    };

    let hadKeyboardNav = false;
    window.addEventListener(
      'keydown',
      () => {
        hadKeyboardNav = true;
      },
      { passive: true, capture: true }
    );
    window.addEventListener(
      'pointerdown',
      () => {
        hadKeyboardNav = false;
      },
      { passive: true, capture: true }
    );

    homeReviewsViewport.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') {
        isHovered = true;
      }
    });

    homeReviewsViewport.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse') {
        isHovered = false;
      }
    });

    homeReviewsViewport.addEventListener('focusin', () => {
      if (hadKeyboardNav || homeReviewsViewport.matches(':focus-visible')) {
        isFocused = true;
      }
    });

    homeReviewsViewport.addEventListener('focusout', (event) => {
      if (!homeReviewsViewport.contains(event.relatedTarget)) {
        isFocused = false;
      }
    });

    homeReviewsViewport.addEventListener('keydown', (event) => {
      if (reducedHomeReviewsMq.matches) return;
      if (!loopWidth) measureLoopWidth();
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        offsetPx = normalizeOffset(offsetPx + 220);
        applyTransform();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        offsetPx = normalizeOffset(offsetPx - 220);
        applyTransform();
      }
    });

    homeReviewsViewport.addEventListener('pointerdown', (event) => {
      if (reducedHomeReviewsMq.matches) return;
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      if (resumeTimer) {
        clearTimeout(resumeTimer);
        resumeTimer = 0;
      }
      isHoldPaused = false;
      isPointerDown = true;
      activePointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragStartOffset = offsetPx;
      dragAxis = '';
      if (!loopWidth) measureLoopWidth();
    });

    homeReviewsViewport.addEventListener('pointermove', (event) => {
      if (!isPointerDown || event.pointerId !== activePointerId) return;
      const dx = event.clientX - dragStartX;
      const dy = event.clientY - dragStartY;

      if (!dragAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          dragAxis = 'y';
          isPointerDown = false;
          activePointerId = -1;
          return;
        }
        dragAxis = 'x';
        homeReviewsViewport.classList.add('is-dragging');
        if (typeof homeReviewsViewport.setPointerCapture === 'function') {
          try {
            homeReviewsViewport.setPointerCapture(event.pointerId);
          } catch {}
        }
      }

      if (dragAxis === 'x') {
        offsetPx = normalizeOffset(dragStartOffset - dx);
        applyTransform();
      }
    });

    const endHomeReviewDrag = (event) => {
      if (!isPointerDown || event.pointerId !== activePointerId) return;
      isPointerDown = false;
      activePointerId = -1;
      homeReviewsViewport.classList.remove('is-dragging');
      if (
        typeof homeReviewsViewport.releasePointerCapture === 'function' &&
        homeReviewsViewport.hasPointerCapture &&
        homeReviewsViewport.hasPointerCapture(event.pointerId)
      ) {
        homeReviewsViewport.releasePointerCapture(event.pointerId);
      }
      isHoldPaused = true;
      resumeTimer = setTimeout(() => {
        isHoldPaused = false;
        lastTs = 0;
        resumeTimer = 0;
      }, 360);
    };

    homeReviewsViewport.addEventListener('pointerup', endHomeReviewDrag);
    homeReviewsViewport.addEventListener('pointercancel', endHomeReviewDrag);

    if ('ResizeObserver' in window) {
      const reviewResizeObserver = new ResizeObserver(() => {
        measureLoopWidth();
        if (!reducedHomeReviewsMq.matches) {
          offsetPx = normalizeOffset(offsetPx);
          applyTransform();
        }
      });
      reviewResizeObserver.observe(homeReviewsGroupA);
    }

    if ('IntersectionObserver' in window) {
      const reviewVisibilityObserver = new IntersectionObserver(
        (entries) => {
          isInView = entries.some((entry) => entry.isIntersecting);
          if (isInView) {
            measureLoopWidth();
            startLoop();
          } else {
            stopLoop();
          }
        },
        { rootMargin: '400px 0px' }
      );
      reviewVisibilityObserver.observe(homeReviewsSection);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measureLoopWidth();
      });
    }

    reducedHomeReviewsMq.addEventListener('change', syncMotionMode);
    syncMotionMode();
  }

  // 9. The Art of Perfection interlude reveal
  initSectionReveal({
    sectionId: 'perfection',
    itemSelector: '.interlude-stage',
    animClass: 'interlude--anim',
    revealRatio: 0.88,
  });

  // 10. Contact & Booking reveal, 6-field form validation, and configurable channel wiring
  initSectionReveal({
    sectionId: 'contact',
    itemSelector: '.closing-stage',
    animClass: 'closing--anim',
    revealRatio: 0.92,
  });

  // 11. Cinematic Footer reveal
  initSectionReveal({
    sectionId: 'footer',
    itemSelector: '.footer-stage',
    animClass: 'footer--anim',
    revealRatio: 0.92,
  });

  const bookingForm = document.getElementById('contact-booking-form');
  const bookingFeedback = document.getElementById('closing-feedback');
  const channelNotice = document.getElementById('channel-setup-notice');

  const getConfiguredWhatsAppDigits = () => {
    const cfg = getStudioConfig();
    const attrVal = bookingForm ? bookingForm.dataset.whatsappNumber || '' : '';
    const configVal = cfg.whatsappNumber ? String(cfg.whatsappNumber) : '';
    const raw = (attrVal || configVal).trim();
    const digits = raw.replace(/\D+/g, '');
    return digits.length >= 7 ? digits : '';
  };

  const renderChannelNotice = (titleText, bodyText, { scrollIntoView = false } = {}) => {
    if (!channelNotice) return;
    channelNotice.textContent = '';

    const title = document.createElement('p');
    title.className = 'channel-notice-title';
    title.textContent = titleText;

    const body = document.createElement('p');
    body.className = 'channel-notice-body';
    body.textContent = bodyText;

    channelNotice.appendChild(title);
    channelNotice.appendChild(body);
    channelNotice.hidden = false;

    if (scrollIntoView) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      channelNotice.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  };

  const hideChannelNotice = () => {
    if (!channelNotice) return;
    channelNotice.hidden = true;
    channelNotice.textContent = '';
  };

  const syncChannelElements = () => {
    const cfg = getStudioConfig();
    const waDigits = getConfiguredWhatsAppDigits();
    const hasInstagram = isSafeExternalUrl(cfg.instagramUrl);
    const hasExternalBooking = isSafeExternalUrl(cfg.bookingUrl);

    const waLinks = document.querySelectorAll('[data-channel-action="whatsapp"]');
    const igLinks = document.querySelectorAll('[data-channel-action="instagram"]');
    const bookingChannelLinks = document.querySelectorAll('[data-channel-action="booking"]');

    const waMeta = document.getElementById('whatsapp-status-meta');
    const igMeta = document.getElementById('instagram-status-meta');
    const bookingMeta = document.getElementById('booking-status-meta');

    waLinks.forEach((link) => {
      if (waDigits) {
        const msg =
          (cfg.whatsappDefaultMessage || '').trim() ||
          'Hello VANTA, I would like to enquire about detailing for my vehicle.';
        link.href = `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      } else {
        link.href = channelNotice ? '#contact-whatsapp' : 'contact.html?notice=whatsapp#channel-setup-notice';
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    });

    if (waMeta) {
      waMeta.textContent = waDigits
        ? 'WhatsApp Business chat active'
        : 'WhatsApp number not yet linked';
      waMeta.classList.toggle('is-configured', Boolean(waDigits));
    }

    igLinks.forEach((link) => {
      if (hasInstagram) {
        link.href = cfg.instagramUrl.trim();
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      } else {
        link.href = channelNotice ? '#contact-instagram' : 'contact.html?notice=instagram#channel-setup-notice';
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    });

    if (igMeta) {
      igMeta.textContent = hasInstagram
        ? 'Verified studio Instagram linked'
        : 'Instagram profile not yet linked';
      igMeta.classList.toggle('is-configured', hasInstagram);
    }

    bookingChannelLinks.forEach((link) => {
      if (hasExternalBooking) {
        link.href = cfg.bookingUrl.trim();
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      } else {
        link.href = bookingForm ? '#contact-booking-form' : 'contact.html#contact-booking-form';
        link.removeAttribute('target');
        link.removeAttribute('rel');
      }
    });

    if (bookingMeta) {
      bookingMeta.textContent = hasExternalBooking
        ? 'External booking schedule linked'
        : 'Direct on-page studio enquiry';
      bookingMeta.classList.toggle('is-configured', hasExternalBooking);
    }

    return { cfg, waDigits, hasInstagram, hasExternalBooking };
  };

  syncChannelElements();

  document.querySelectorAll('[data-channel-action]').forEach((actionEl) => {
    actionEl.addEventListener('click', (event) => {
      const action = actionEl.getAttribute('data-channel-action');
      const state = syncChannelElements();
      const fromFooter = Boolean(actionEl.closest('footer'));

      if (action === 'scroll-form') {
        if (bookingForm) {
          event.preventDefault();
          scrollToBookingForm();
        }
        return;
      }

      if (action === 'booking') {
        if (!state.hasExternalBooking && bookingForm) {
          event.preventDefault();
          hideChannelNotice();
          scrollToBookingForm();
        }
        return;
      }

      if (action === 'whatsapp') {
        if (!state.waDigits && channelNotice) {
          event.preventDefault();
          renderChannelNotice(
            'WhatsApp Studio Number Not Configured',
            'Set STUDIO_CONFIG.whatsappNumber in main.js before launch to open a pre-filled WhatsApp Business chat directly. Meanwhile, the enquiry form prepares a full vehicle brief you can copy.',
            { scrollIntoView: fromFooter }
          );
        } else if (state.waDigits) {
          hideChannelNotice();
        }
        return;
      }

      if (action === 'instagram') {
        if (!state.hasInstagram && channelNotice) {
          event.preventDefault();
          renderChannelNotice(
            'Instagram Profile Not Configured',
            'Set STUDIO_CONFIG.instagramUrl in main.js (full https:// URL) to connect the Instagram studio gallery.',
            { scrollIntoView: fromFooter }
          );
        } else if (state.hasInstagram) {
          hideChannelNotice();
        }
      }
    });
  });

  if (bookingForm && bookingFeedback) {
    const fieldEls = {
      name: document.getElementById('booking-name'),
      phone: document.getElementById('booking-phone'),
      vehicle: document.getElementById('booking-vehicle'),
      service: document.getElementById('booking-service'),
      date: document.getElementById('booking-date'),
      message: document.getElementById('booking-message'),
    };

    const urlParams = new URLSearchParams(window.location.search);
    const requestedService = (urlParams.get('service') || '').trim();
    if (requestedService && fieldEls.service) {
      const matchOption = Array.from(fieldEls.service.options).find(
        (opt) => opt.value.toLowerCase() === requestedService.toLowerCase()
      );
      if (matchOption) {
        fieldEls.service.value = matchOption.value;
      }
    }

    const noticeParam = (urlParams.get('notice') || '').trim().toLowerCase();
    const currentConfig = syncChannelElements();
    if (noticeParam === 'whatsapp' && !currentConfig.waDigits && channelNotice) {
      renderChannelNotice(
        'WhatsApp Studio Number Not Configured',
        'Set STUDIO_CONFIG.whatsappNumber in main.js before launch to open a pre-filled WhatsApp Business chat directly. Meanwhile, the enquiry form prepares a full vehicle brief you can copy.',
        { scrollIntoView: false }
      );
    } else if (noticeParam === 'instagram' && !currentConfig.hasInstagram && channelNotice) {
      renderChannelNotice(
        'Instagram Profile Not Configured',
        'Set STUDIO_CONFIG.instagramUrl in main.js (full https:// URL) to connect the Instagram studio gallery.',
        { scrollIntoView: false }
      );
    }

    const setFieldValidity = (el, isValid) => {
      if (!el) return;
      el.setAttribute('aria-invalid', String(!isValid));
      const wrapper = el.closest('.closing-field');
      if (wrapper) {
        wrapper.classList.toggle('is-invalid', !isValid);
      }
    };

    Object.values(fieldEls).forEach((el) => {
      if (!el) return;
      const clearErr = () => setFieldValidity(el, true);
      el.addEventListener('input', clearErr);
      el.addEventListener('change', clearErr);
    });

    const renderFeedbackMessage = ({
      isError = false,
      summaryText = '',
      noteText = '',
      briefText = '',
      whatsappUrl = '',
    }) => {
      bookingFeedback.textContent = '';
      bookingFeedback.classList.toggle('is-error', isError);

      if (summaryText) {
        const summary = document.createElement('p');
        summary.className = 'closing-feedback-summary';
        summary.textContent = summaryText;
        bookingFeedback.appendChild(summary);
      }

      if (noteText) {
        const note = document.createElement('p');
        note.className = 'closing-feedback-note';
        note.textContent = noteText;
        bookingFeedback.appendChild(note);
      }

      if (briefText) {
        const actions = document.createElement('div');
        actions.className = 'closing-feedback-actions';

        if (whatsappUrl) {
          const waLink = document.createElement('a');
          waLink.className = 'closing-feedback-action';
          waLink.href = whatsappUrl;
          waLink.target = '_blank';
          waLink.rel = 'noopener noreferrer';
          waLink.textContent = 'Open WhatsApp Enquiry';
          actions.appendChild(waLink);
        }

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'closing-feedback-action';
        copyBtn.textContent = 'Copy Enquiry Brief';
        copyBtn.addEventListener('click', async () => {
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(briefText);
              copyBtn.textContent = 'Brief Copied';
            } else {
              copyBtn.textContent = 'Copy Unavailable';
            }
          } catch {
            copyBtn.textContent = 'Copy Unavailable';
          }
        });
        actions.appendChild(copyBtn);

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'closing-feedback-action';
        resetBtn.textContent = 'New Enquiry';
        resetBtn.addEventListener('click', () => {
          bookingForm.reset();
          bookingFeedback.hidden = true;
          bookingFeedback.textContent = '';
          if (fieldEls.name) fieldEls.name.focus();
        });
        actions.appendChild(resetBtn);

        bookingFeedback.appendChild(actions);
      }

      bookingFeedback.hidden = false;
    };

    bookingForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const values = {
        name: fieldEls.name ? fieldEls.name.value.trim() : '',
        phone: fieldEls.phone ? fieldEls.phone.value.trim() : '',
        vehicle: fieldEls.vehicle ? fieldEls.vehicle.value.trim() : '',
        service: fieldEls.service ? fieldEls.service.value.trim() : '',
        date: fieldEls.date ? fieldEls.date.value.trim() : '',
        message: fieldEls.message ? fieldEls.message.value.trim() : '',
      };

      const phoneDigits = values.phone.replace(/\D+/g, '');
      const checks = [
        { el: fieldEls.name, ok: values.name.length >= 2, label: 'your full name' },
        {
          el: fieldEls.phone,
          ok: phoneDigits.length >= 7,
          label: 'a valid phone number',
        },
        {
          el: fieldEls.vehicle,
          ok: values.vehicle.length >= 2,
          label: 'your vehicle make & model',
        },
        {
          el: fieldEls.service,
          ok: values.service.length > 0,
          label: 'desired detailing service',
        },
        {
          el: fieldEls.date,
          ok: values.date.length > 0,
          label: 'a preferred date',
        },
      ];

      let firstInvalid = null;
      const missingLabels = [];

      checks.forEach((item) => {
        setFieldValidity(item.el, item.ok);
        if (!item.ok) {
          if (!firstInvalid) firstInvalid = item.el;
          missingLabels.push(item.label);
        }
      });

      if (firstInvalid) {
        renderFeedbackMessage({
          isError: true,
          summaryText: `Please complete ${missingLabels.join(', ')} to prepare your booking enquiry.`,
        });
        firstInvalid.focus();
        return;
      }

      const briefLines = [
        'VANTA Detailing Enquiry',
        `Name: ${values.name}`,
        `Phone: ${values.phone}`,
        `Vehicle: ${values.vehicle}`,
        `Service: ${values.service}`,
        `Preferred Date: ${values.date}`,
      ];

      if (values.message) {
        briefLines.push(`Notes: ${values.message}`);
      }

      const briefText = briefLines.join('\n');
      const waDigits = getConfiguredWhatsAppDigits();

      if (waDigits) {
        const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(briefText)}`;
        window.open(waUrl, '_blank', 'noopener,noreferrer');
        renderFeedbackMessage({
          summaryText: `Enquiry prepared for ${values.name} — ${values.vehicle} (${values.service}, preferred ${values.date}).`,
          noteText:
            'WhatsApp should open automatically with your prefilled vehicle brief. Note: enquiries are reviewed directly by the studio and are never automatically confirmed.',
          briefText,
          whatsappUrl: waUrl,
        });
      } else {
        renderFeedbackMessage({
          summaryText: `Enquiry ready for ${values.name} — ${values.vehicle} (${values.service}, preferred ${values.date}).`,
          noteText:
            'Studio setup required: no WhatsApp destination number is configured in STUDIO_CONFIG.whatsappNumber (main.js), and no booking backend is connected yet. Copy your prepared enquiry brief below.',
          briefText,
        });
      }
    });
  }
})();
