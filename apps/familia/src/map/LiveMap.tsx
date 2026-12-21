import { createElement, useEffect, useRef } from 'react';

import { MAP_HTML, type MapData } from './mapHtml';

type MapWindow = Window & { coraUpdate?: (d: MapData) => void };

/** Mapa real en la vista previa web: la misma página dentro de un iframe. */
export function LiveMap({ data }: { data: MapData }) {
  const ref = useRef<HTMLIFrameElement | null>(null);
  const json = JSON.stringify(data);
  useEffect(() => {
    const w = ref.current?.contentWindow as MapWindow | null | undefined;
    w?.coraUpdate?.(JSON.parse(json) as MapData);
  }, [json]);
  return createElement('iframe', {
    ref,
    srcDoc: MAP_HTML,
    style: { border: 0, flex: 1, width: '100%', height: '100%' },
    onLoad: () => (ref.current?.contentWindow as MapWindow | null)?.coraUpdate?.(data),
    title: 'Mapa',
  });
}
