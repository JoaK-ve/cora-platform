/**
 * Página del mapa (Leaflet + teselas de CARTO/OpenStreetMap, sin clave de API). Se carga en un
 * WebView y recibe los datos con `window.coraUpdate(datos)`.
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
};

export const MAP_HTML = `<!doctype html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#m{height:100%;margin:0;background:#F5F2EA;font-family:sans-serif}
  .pin{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:22px;
       background:#2A9D8F;color:#fff;font-weight:800;font-size:18px;border:3px solid #fff;
       box-shadow:0 2px 8px rgba(0,0,0,.3)}
  .pin.stale{background:#8A8F98}
  .pin.sos{background:#D64545;animation:p 1.2s infinite}
  @keyframes p{0%{box-shadow:0 0 0 0 rgba(214,69,69,.6)}100%{box-shadow:0 0 0 18px rgba(214,69,69,0)}}
</style></head>
<body><div id="m"></div>
<script>
  var map = L.map('m', { zoomControl: false, attributionControl: true }).setView([40.4168, -3.7038], 5);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', {
    maxZoom: 19, subdomains: 'abcd',
    attribution: '&copy; OpenStreetMap &copy; CARTO'
  }).addTo(map);
  var layer = L.layerGroup().addTo(map);
  var fitted = false, lastFocus = null;
  window.coraUpdate = function (d) {
    layer.clearLayers();
    if (d.trail && d.trail.length > 1) {
      L.polyline(d.trail, { color: '#2A9D8F', weight: 4, opacity: .6 }).addTo(layer);
    }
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
      map.fitBounds(box, { paddingTopLeft: [40, 60], paddingBottomRight: [40, 260], maxZoom: 16 });
      fitted = true;
    }
    lastFocus = d.focus;
  };
  window.ReactNativeWebView && window.ReactNativeWebView.postMessage('ready');
</script></body></html>`;
