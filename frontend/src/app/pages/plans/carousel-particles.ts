export const CAROUSEL_PARTICLES = Array.from({ length: 30 }, (_, index) => ({
  x: 3 + (index * 37) % 94,
  y: 6 + (index * 29) % 87,
  size: index % 5 === 0 ? 14 : 3 + (index % 6),
  shape: index % 5 === 0 ? 'spark' : index % 3 === 0 ? 'diamond' : 'dot',
  delay: -(index * 1.31 % 9),
  duration: 6 + index % 5,
}));
