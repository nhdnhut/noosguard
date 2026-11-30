// The CSP build of MapLibre (worker loaded from our own URL, no blob: workers).
declare module 'maplibre-gl/dist/maplibre-gl-csp.js' {
  import maplibregl from 'maplibre-gl';
  export default maplibregl;
}
