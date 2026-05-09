import gsap from 'gsap';

/**
 * Button click animation - quick scale feedback
 */
export function animateButtonClick(element) {
  if (!element) return;
  gsap.to(element, {
    scale: 0.95,
    duration: 0.1,
    yoyo: true,
    repeat: 1,
    ease: 'power2.inOut',
  });
}

/**
 * Modal entrance - scale and fade in
 */
export function animateModalIn(element, duration = 0.4) {
  if (!element) return gsap.to({}, { duration });
  gsap.set(element, { scale: 0.8, opacity: 0 });
  return gsap.to(element, {
    scale: 1,
    opacity: 1,
    duration,
    ease: 'back.out',
  });
}

/**
 * Modal exit - scale and fade out
 */
export function animateModalOut(element, duration = 0.3) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    scale: 0.8,
    opacity: 0,
    duration,
    ease: 'back.in',
  });
}

/**
 * Success toast - slide in from top, bounce
 */
export function animateSuccessToast(element, duration = 0.6) {
  if (!element) return gsap.to({}, { duration });
  gsap.set(element, { y: -50, opacity: 0 });
  return gsap.to(element, {
    y: 0,
    opacity: 1,
    duration,
    ease: 'bounce.out',
  });
}

/**
 * Error shake animation
 */
export function animateError(element, duration = 0.4) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    x: -5,
    duration: duration * 0.1,
    repeat: 4,
    yoyo: true,
    ease: 'power2.inOut',
  });
}

/**
 * Gradient text animation (cycling through colors)
 */
export function animateGradientText(element, duration = 3) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    backgroundPosition: '200% center',
    duration,
    repeat: -1,
    ease: 'none',
  });
}

/**
 * Loading spinner rotation
 */
export function animateSpinner(element, duration = 2) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    rotation: 360,
    duration,
    repeat: -1,
    ease: 'none',
  });
}

/**
 * Counter animation - count from start to end
 */
export function animateCounter(element, start = 0, end = 100, duration = 2) {
  if (!element) return gsap.to({}, { duration });
  const obj = { value: start };
  return gsap.to(obj, {
    value: end,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      element.textContent = Math.round(obj.value);
    },
  });
}

/**
 * Progress bar animation
 */
export function animateProgressBar(element, targetWidth = 100, duration = 1.5) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    width: `${targetWidth}%`,
    duration,
    ease: 'power2.inOut',
  });
}

/**
 * Tooltip entrance - fade in with slight move
 */
export function animateTooltipIn(element, duration = 0.3) {
  if (!element) return gsap.to({}, { duration });
  gsap.set(element, { opacity: 0, y: -8 });
  return gsap.to(element, {
    opacity: 1,
    y: 0,
    duration,
    ease: 'power2.out',
  });
}

/**
 * Tab/navigation transition - fade in new tab
 */
export function animateTabTransition(element, duration = 0.4) {
  if (!element) return gsap.to({}, { duration });
  gsap.set(element, { opacity: 0 });
  return gsap.to(element, {
    opacity: 1,
    duration,
    ease: 'power2.out',
  });
}

/**
 * Create staggered list animation (cards, items)
 */
export function animateListItems(elements, duration = 0.5, stagger = 0.1) {
  if (!elements || !elements.length) return gsap.to({}, { duration });
  gsap.set(elements, { opacity: 0, y: 30 });
  return gsap.to(elements, {
    opacity: 1,
    y: 0,
    duration,
    stagger,
    ease: 'power2.out',
  });
}

/**
 * Page transition - fade out current, fade in next
 */
export function animatePageTransition(outElement, inElement, duration = 0.3) {
  const tl = gsap.timeline();
  if (outElement) {
    tl.to(outElement, {
      opacity: 0,
      duration,
      ease: 'power2.in',
    }, 0);
  }
  if (inElement) {
    gsap.set(inElement, { opacity: 0 });
    tl.to(inElement, {
      opacity: 1,
      duration,
      ease: 'power2.out',
    }, 0);
  }
  return tl;
}

/**
 * Scroll reveal animation
 */
export function animateOnScroll(element, options = {}) {
  const {
    threshold = 0.5,
    duration = 0.6,
  } = options;

  if (!element || typeof IntersectionObserver === 'undefined') return;

  gsap.set(element, { opacity: 0, y: 50 });

  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      gsap.to(element, {
        opacity: 1,
        y: 0,
        duration,
        ease: 'power2.out',
      });
      observer.unobserve(element);
    }
  }, { threshold });

  observer.observe(element);
  return observer;
}

/**
 * Text reveal animation - character by character or line by line
 */
export function animateTextReveal(element, duration = 1.5) {
  if (!element) return gsap.to({}, { duration });
  const text = element.textContent;
  element.textContent = '';
  let index = 0;

  return gsap.to({ progress: 0 }, {
    progress: 1,
    duration,
    ease: 'none',
    onUpdate(self) {
      const newIndex = Math.floor(text.length * self.progress);
      if (newIndex > index) {
        element.textContent += text[index];
        index = newIndex;
      }
    },
  });
}
