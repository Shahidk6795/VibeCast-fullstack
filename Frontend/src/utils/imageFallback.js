export const FALLBACK_COVER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
      <rect width="300" height="300" fill="#18181b"/>
      <circle cx="150" cy="150" r="56" fill="none" stroke="#3f3f46" stroke-width="10"/>
      <circle cx="150" cy="150" r="14" fill="#52525b"/>
    </svg>`
  );

export const handleImageError = (e) => {
  if (e.currentTarget.src !== FALLBACK_COVER) {
    e.currentTarget.src = FALLBACK_COVER;
  }
};