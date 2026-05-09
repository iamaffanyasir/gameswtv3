import gsap from 'gsap';

// Fade in animation
export function fadeIn(element, duration = 0.4, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    opacity: 1,
    duration,
    delay,
    ease: 'power2.out',
  });
}

// Fade out animation
export function fadeOut(element, duration = 0.4, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    opacity: 0,
    duration,
    delay,
    ease: 'power2.out',
  });
}

// Slide up animation
export function slideUp(element, duration = 0.5, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    y: 0,
    opacity: 1,
    duration,
    delay,
    ease: 'power3.out',
  });
}

// Slide down animation
export function slideDown(element, duration = 0.5, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    y: 20,
    opacity: 0,
    duration,
    delay,
    ease: 'power3.in',
  });
}

// Scale in animation
export function scaleIn(element, duration = 0.4, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  gsap.set(element, { scale: 0.8, opacity: 0 });
  return gsap.to(element, {
    scale: 1,
    opacity: 1,
    duration,
    delay,
    ease: 'back.out',
  });
}

// Bounce animation (for tiles, buttons)
export function bounce(element, duration = 0.6, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    y: -8,
    duration: duration * 0.5,
    delay,
    ease: 'power2.out',
    yoyo: true,
    repeat: 1,
  });
}

// Pulse animation
export function pulse(element, duration = 0.6, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    scale: 1.1,
    duration: duration * 0.5,
    delay,
    ease: 'power2.out',
    yoyo: true,
    repeat: 1,
  });
}

// Highlight animation (glow/shine effect)
export function highlight(element, duration = 0.8, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    boxShadow: '0 0 15px rgba(255, 215, 0, 0.8)',
    duration,
    delay,
    yoyo: true,
    repeat: 1,
  });
}

// Rotate animation (spin)
export function spin(element, duration = 1, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    rotation: 360,
    duration,
    delay,
    ease: 'none',
  });
}

// Shake animation (for errors)
export function shake(element, duration = 0.4, delay = 0) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    x: -4,
    duration: duration * 0.1,
    delay,
    repeat: 4,
    yoyo: true,
    ease: 'power2.inOut',
  });
}

// Stagger animation for list/grid items
export function staggerIn(elements, duration = 0.4, staggerDelay = 0.1) {
  if (!elements || !elements.length) return gsap.to({}, { duration });
  gsap.set(elements, { opacity: 0, y: 20 });
  return gsap.to(elements, {
    opacity: 1,
    y: 0,
    duration,
    stagger: staggerDelay,
    ease: 'power2.out',
  });
}

// Flip animation (for cards)
export function flipCard(element, duration = 0.6) {
  if (!element) return gsap.to({}, { duration });
  return gsap.to(element, {
    rotationY: 180,
    duration,
    ease: 'back.inOut',
  });
}

// Timeline for sequenced animations
export function createTimeline() {
  return gsap.timeline();
}

// Kill all animations on element
export function killAnimations(element) {
  if (element) {
    gsap.killTweensOf(element);
  }
}
