import { LEAFLET_CSS, LEAFLET_JS } from './leaflet.generated';

/**
 * Página del mapa: Leaflet incluido en la app (sin CDN) y teselas de OpenStreetMap, sin clave de
 * API (CARTO empezó a exigirla). Se carga en un WebView y recibe los datos con
 * `window.coraUpdate(datos)`. Avisa a la app con postMessage: 'ready', 'error:…' o 'tiles-error'.
 */
export type MapPerson = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  accuracy: number | null;
  /** Texto corto: «hace 3 min», «hace 2 h». */
  ago: string;
  stale: boolean;
  sos: boolean;
};

export type MapData = {
  people: MapPerson[];
  /** Recorrido reciente de la persona seleccionada: [lat, lon][] del más antiguo al más nuevo. */
  trail: [number, number][];
  focus: string | null;
  /** Zonas seguras (0.7.0): círculo con nombre. */
  zones?: { name: string; lat: number; lon: number; radius: number }[];
  /** Mapa pequeño (tarjeta de Protegido): sin hueco para la tarjeta inferior. */
  compact?: boolean;
};

export const MAP_HTML = `<!doctype html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<style>${LEAFLET_CSS}</style>
<script>
  window.onerror = function (m) { post('error:' + m); };
  function post(m) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(m); }
</script>
<script>${LEAFLET_JS}</script>
<style>
  html,body,#m{height:100%;margin:0;background:#F5F2EA;font-family:sans-serif}
  .pin{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:22px;
       background:#2A9D8F;color:#fff;font-weight:800;font-size:18px;border:3px solid #fff;
       box-shadow:0 2px 8px rgba(0,0,0,.3)}
  .pin.stale{background:#8A8F98}
  .pin.sos{background:#D64545;animation:p 1.2s infinite}
  #mode{position:absolute;top:44px;right:12px;z-index:1000;display:flex;
        background:#fff;border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,.25);overflow:hidden}
  #mode button{border:0;background:none;padding:10px 16px;font:700 14px sans-serif;color:#142B3A;min-height:44px}
  #mode button.on{background:#142B3A;color:#fff}
  .zone-label{background:rgba(255,255,255,.85);border:0;box-shadow:none;font:700 12px sans-serif;color:#1F6FB2}
  @keyframes p{0%{box-shadow:0 0 0 0 rgba(214,69,69,.6)}100%{box-shadow:0 0 0 18px rgba(214,69,69,0)}}
</style></head>
<body><div id="m"></div>
<div id="mode"><button id="b-street" onclick="setMode('street')">Mapa</button><button id="b-sat" onclick="setMode('satellite')">Satélite</button></div>
<script>
  var map = L.map('m', { zoomControl: false, attributionControl: true }).setView([40.4168, -3.7038], 5);
  var tileErrors = 0;
  function onTileError() { if (++tileErrors === 3) post('tiles-error'); }
  var street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap'
  }).on('tileerror', onTileError);
  // Satélite: Esri World Imagery + nombres de calles y lugares encima (sin clave de API).
  var satellite = L.layerGroup([
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      // 0.8.2: en pantallas de alta densidad pide la imagen del nivel siguiente (más nítida). Los
      // nombres van en otra capa sin esto, para que no salgan diminutos.
      maxZoom: 19, maxNativeZoom: 17, detectRetina: true, // con el +1 de alta densidad pide hasta el 18
      attribution: 'Imágenes &copy; Esri, Maxar, Earthstar Geographics'
    }).on('tileerror', onTileError),
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, maxNativeZoom: 18
    })
  ]);
  var mode = 'street';
  try { mode = localStorage.getItem('cora.mapMode') || 'street'; } catch (e) {}
  function setMode(m) {
    mode = m;
    if (m === 'satellite') { map.removeLayer(street); satellite.addTo(map); }
    else { map.removeLayer(satellite); street.addTo(map); }
    document.getElementById('b-street').className = m === 'street' ? 'on' : '';
    document.getElementById('b-sat').className = m === 'satellite' ? 'on' : '';
    try { localStorage.setItem('cora.mapMode', m); } catch (e) {}
  }
  setMode(mode);
  var layer = L.layerGroup().addTo(map);
  var fitted = false, lastFocus = null;
  window.coraUpdate = function (d) {
    layer.clearLayers();
    if (d.trail && d.trail.length > 1) {
      L.polyline(d.trail, { color: '#2A9D8F', weight: 4, opacity: .6 }).addTo(layer);
    }
    (d.zones || []).forEach(function (z) {
      L.circle([z.lat, z.lon], { radius: z.radius, color: '#1F6FB2', weight: 2, dashArray: '6 6', fillOpacity: .08 })
        .bindTooltip(z.name, { permanent: true, direction: 'center', className: 'zone-label' }).addTo(layer);
    });
    var pts = [];
    d.people.forEach(function (p) {
      if (p.accuracy && p.accuracy > 30) {
        L.circle([p.lat, p.lon], { radius: p.accuracy, color: '#2A9D8F', weight: 1, fillOpacity: .1 }).addTo(layer);
      }
      var cls = 'pin' + (p.sos ? ' sos' : p.stale ? ' stale' : '');
      var icon = L.divIcon({ className: '', html: '<div class="' + cls + '">' + (p.name[0] || '?') + '</div>', iconSize: [44, 44], iconAnchor: [22, 22] });
      L.marker([p.lat, p.lon], { icon: icon }).bindTooltip(p.name + ' · ' + p.ago, { direction: 'top', offset: [0, -22] }).addTo(layer);
      pts.push([p.lat, p.lon]);
    });
    // Encuadre: la persona seleccionada y su recorrido, dejando sitio a la tarjeta inferior.
    if ((d.focus !== lastFocus || !fitted) && pts.length) {
      var f = d.people.find(function (p) { return p.id === d.focus; });
      var box = (d.trail || []).concat(f ? [[f.lat, f.lon]] : pts);
      map.fitBounds(box, d.compact ? { padding: [30, 30], maxZoom: 16 } : { paddingTopLeft: [40, 60], paddingBottomRight: [40, 260], maxZoom: 16 });
      fitted = true;
    }
    lastFocus = d.focus;
  };
  post('ready');
</script></body></html>`;
