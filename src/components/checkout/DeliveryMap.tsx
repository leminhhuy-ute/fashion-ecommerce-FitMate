import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type ExpressionSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { hcmWardShapesUrl, type DeliveryPin } from '../../lib/deliveryAreas';

setWorkerUrl(workerUrl);

// OpenStreetMap data served by OpenFreeMap: free, no API key, commercial use allowed
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/bright';

const LOCALE = {
  'NavigationControl.ZoomIn': 'Phóng to',
  'NavigationControl.ZoomOut': 'Thu nhỏ',
  'CooperativeGesturesHandler.WindowsHelpText': 'Giữ Ctrl và lăn chuột để phóng to bản đồ',
  'CooperativeGesturesHandler.MacHelpText': 'Giữ ⌘ và cuộn để phóng to bản đồ',
  'CooperativeGesturesHandler.MobileHelpText': 'Dùng hai ngón tay để di chuyển bản đồ',
  'Marker.Title': 'Vị trí giao hàng',
};

const isWard = (code: string): ExpressionSpecification => ['==', ['get', 'code'], code];

interface Props {
  center: { lat: number; lng: number; zoom: number };
  marker: DeliveryPin | null;
  wardCode: string;
  onPick: (lat: number, lng: number) => void;
  onUnavailable: () => void;
}

export default function DeliveryMap({ center, marker, wardCode, onPick, onUnavailable }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const latest = useRef({ onPick, onUnavailable, wardCode });
  latest.current = { onPick, onUnavailable, wardCode };

  useEffect(() => {
    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: boxRef.current!,
        style: MAP_STYLE,
        center: [center.lng, center.lat],
        zoom: center.zoom,
        minZoom: 8,
        maxZoom: 19,
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        locale: LOCALE,
      });
    } catch {
      // No WebGL2 on this device
      latest.current.onUnavailable();
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('click', (event) => latest.current.onPick(event.lngLat.lat, event.lngLat.lng));
    // Before the style arrives an error means there is no map at all; later ones are single tiles
    let styled = false;
    map.on('error', () => { if (!styled) latest.current.onUnavailable(); });
    map.on('style.load', () => {
      styled = true;
      // The style prefers English names; "name" is the local one, so streets and districts read in Vietnamese
      for (const layer of map.getStyle().layers) {
        if (layer.type === 'symbol' && JSON.stringify(layer.layout?.['text-field'] ?? '').includes('name')) {
          map.setLayoutProperty(layer.id, 'text-field', ['get', 'name']);
        }
      }
      map.addSource('wards', { type: 'geojson', data: hcmWardShapesUrl });
      const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id;
      map.addLayer({
        id: 'free-area', type: 'fill', source: 'wards', filter: ['==', ['get', 'inner'], true],
        paint: { 'fill-antialias': false, 'fill-color': '#15803D', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.16, 15, 0.05] },
      }, firstLabel);
      map.addLayer({
        id: 'ward-line', type: 'line', source: 'wards', filter: isWard(latest.current.wardCode),
        paint: { 'line-color': '#2F45C5', 'line-width': 2.5, 'line-dasharray': [2, 1.5] },
      }, firstLabel);
    });
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.getLayer('ward-line')) map.setFilter('ward-line', isWard(wardCode));
  }, [wardCode]);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    mapRef.current?.easeTo({ center: [center.lng, center.lat], zoom: center.zoom, duration: reduceMotion ? 0 : 700 });
  }, [center]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markerRef.current?.remove();
    markerRef.current = null;
    if (!marker) return;
    const pin = new Marker({ color: marker.confirmed ? '#D92D20' : '#8A92A6', draggable: true })
      .setLngLat([marker.lng, marker.lat]).addTo(map);
    pin.on('dragend', () => {
      const { lat, lng } = pin.getLngLat();
      latest.current.onPick(lat, lng);
    });
    markerRef.current = pin;
  }, [marker?.lat, marker?.lng, marker?.confirmed]);

  return <div ref={boxRef} role="region" aria-label="Bản đồ chọn vị trí giao hàng" className="h-full w-full" />;
}
