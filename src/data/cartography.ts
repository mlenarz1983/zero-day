import type { TrailId } from '../types/game';

export type LatLon = [number, number]; // [lat, lon]

export interface MapRegionLabel {
  lat: number;
  lon: number;
  text: string;
  kind: 'ocean' | 'range' | 'city' | 'state';
}

export interface TrailCartography {
  /** Filled landmass polygons in real WGS84 [lat, lon] */
  landPolygons: LatLon[][];
  /** Internal state / province / country / border lines */
  borderLines: LatLon[][];
  /** Major mountain ridge lines drawn with cartographic peak ticks */
  ridgeLines: LatLon[][];
  /** Geographic labels: oceans, mountain ranges, states, off-trail cities */
  labels: MapRegionLabel[];
  /** Bounding box padding in degrees for full-trail Atlas view */
  bounds: { minLat: number; maxLat: number; minLon: number; maxLon: number };
}

export const TRAIL_CARTOGRAPHY: Record<TrailId, TrailCartography> = {
  at: {
    bounds: { minLat: 33.2, maxLat: 47.0, minLon: -86.5, maxLon: -66.8 },
    landPolygons: [
      [
        [32.0, -88.0],
        [32.0, -80.9],
        [33.8, -78.5],
        [35.2, -75.5],
        [36.9, -76.0],
        [38.5, -75.0],
        [40.4, -74.0],
        [41.2, -71.5],
        [42.0, -70.0],
        [43.1, -70.7],
        [44.3, -68.2],
        [45.0, -67.0],
        [47.5, -67.8],
        [47.5, -71.0],
        [45.0, -75.0],
        [43.2, -79.5],
        [41.5, -83.0],
        [38.5, -86.8],
        [34.5, -88.0],
      ],
    ],
    borderLines: [
      // GA / NC-TN rough latitude
      [[35.0, -85.6], [35.0, -83.1]],
      // NC / VA
      [[36.55, -83.7], [36.55, -75.9]],
      // VA / MD-PA
      [[39.72, -80.5], [39.72, -75.6]],
      // PA / NY
      [[42.0, -79.8], [42.0, -74.7]],
      // NY / New England
      [[41.0, -73.6], [45.0, -73.3]],
      // NH / ME
      [[43.1, -70.8], [45.3, -71.0]],
    ],
    ridgeLines: [
      [[34.6, -84.2], [35.6, -83.5], [36.6, -81.7], [37.9, -79.5], [39.3, -77.7]],
      [[40.7, -75.8], [42.6, -73.2], [44.2, -71.3], [45.9, -68.9]],
    ],
    labels: [
      { lat: 36.2, lon: -72.2, text: 'ATLANTIC OCEAN', kind: 'ocean' },
      { lat: 35.4, lon: -83.8, text: 'GREAT SMOKIES', kind: 'range' },
      { lat: 38.0, lon: -79.8, text: 'BLUE RIDGE', kind: 'range' },
      { lat: 44.3, lon: -71.7, text: 'WHITE MTNS', kind: 'range' },
      { lat: 33.75, lon: -84.39, text: 'Atlanta', kind: 'city' },
      { lat: 38.9, lon: -77.04, text: 'D.C.', kind: 'city' },
      { lat: 40.71, lon: -74.0, text: 'NYC', kind: 'city' },
      { lat: 42.36, lon: -71.06, text: 'Boston', kind: 'city' },
      { lat: 35.6, lon: -80.8, text: 'NC', kind: 'state' },
      { lat: 37.5, lon: -78.5, text: 'VA', kind: 'state' },
      { lat: 40.8, lon: -77.8, text: 'PA', kind: 'state' },
      { lat: 45.2, lon: -69.5, text: 'ME', kind: 'state' },
    ],
  },

  pct: {
    bounds: { minLat: 31.8, maxLat: 49.8, minLon: -126.2, maxLon: -114.2 },
    landPolygons: [
      [
        [31.5, -117.1],
        [32.5, -117.1],
        [33.8, -118.4],
        [34.4, -120.5],
        [36.6, -121.9],
        [37.8, -122.5],
        [40.4, -124.4],
        [42.0, -124.3],
        [44.6, -124.1],
        [46.2, -124.0],
        [48.4, -124.7],
        [49.0, -122.8],
        [50.2, -122.0],
        [50.2, -113.5],
        [31.5, -113.5],
      ],
    ],
    borderLines: [
      // US / Mexico
      [[32.53, -117.12], [32.72, -114.7]],
      // CA / OR
      [[42.0, -124.2], [42.0, -117.0]],
      // OR / WA
      [[46.25, -124.0], [45.6, -121.2], [46.0, -117.0]],
      // US / Canada
      [[49.0, -123.0], [49.0, -114.0]],
      // CA / NV diagonal
      [[42.0, -120.0], [39.0, -120.0], [35.0, -114.6]],
    ],
    ridgeLines: [
      [[35.8, -118.3], [36.6, -118.3], [37.7, -119.3], [39.2, -120.2]],
      [[41.4, -122.2], [43.9, -121.8], [45.4, -121.7], [46.85, -121.76], [48.8, -121.1]],
    ],
    labels: [
      { lat: 39.5, lon: -125.0, text: 'PACIFIC OCEAN', kind: 'ocean' },
      { lat: 34.9, lon: -116.5, text: 'MOJAVE DESERT', kind: 'range' },
      { lat: 37.2, lon: -118.6, text: 'HIGH SIERRA', kind: 'range' },
      { lat: 44.3, lon: -121.6, text: 'CASCADE RANGE', kind: 'range' },
      { lat: 34.05, lon: -118.24, text: 'L.A.', kind: 'city' },
      { lat: 37.77, lon: -122.42, text: 'S.F.', kind: 'city' },
      { lat: 45.52, lon: -122.68, text: 'Portland', kind: 'city' },
      { lat: 47.61, lon: -122.33, text: 'Seattle', kind: 'city' },
      { lat: 36.2, lon: -120.3, text: 'CA', kind: 'state' },
      { lat: 43.8, lon: -119.8, text: 'OR', kind: 'state' },
      { lat: 47.4, lon: -119.6, text: 'WA', kind: 'state' },
    ],
  },

  cdt: {
    bounds: { minLat: 30.8, maxLat: 49.6, minLon: -116.5, maxLon: -103.0 },
    landPolygons: [
      [
        [30.5, -117.0],
        [50.0, -117.0],
        [50.0, -102.5],
        [30.5, -102.5],
      ],
    ],
    borderLines: [
      // US / Mexico
      [[31.33, -108.2], [31.78, -108.2], [31.78, -106.5]],
      // NM / CO
      [[37.0, -109.05], [37.0, -103.0]],
      // CO / WY
      [[41.0, -109.05], [41.0, -104.05]],
      // WY / MT
      [[45.0, -111.05], [45.0, -104.05]],
      // ID / MT spine rough
      [[44.5, -111.05], [45.7, -114.0], [47.5, -115.6], [49.0, -116.0]],
      // US / Canada
      [[49.0, -116.5], [49.0, -103.0]],
    ],
    ridgeLines: [
      [[33.5, -108.2], [37.8, -107.6], [39.6, -105.9], [42.8, -109.2], [45.2, -113.0], [48.7, -113.8]],
    ],
    labels: [
      { lat: 37.8, lon: -107.7, text: 'SAN JUAN MTNS', kind: 'range' },
      { lat: 43.1, lon: -109.6, text: 'WIND RIVER RANGE', kind: 'range' },
      { lat: 48.6, lon: -113.8, text: 'GLACIER', kind: 'range' },
      { lat: 35.69, lon: -105.94, text: 'Santa Fe', kind: 'city' },
      { lat: 39.74, lon: -104.99, text: 'Denver', kind: 'city' },
      { lat: 45.68, lon: -111.04, text: 'Bozeman', kind: 'city' },
      { lat: 34.4, lon: -105.5, text: 'NM', kind: 'state' },
      { lat: 38.8, lon: -105.0, text: 'CO', kind: 'state' },
      { lat: 42.9, lon: -107.0, text: 'WY', kind: 'state' },
      { lat: 46.9, lon: -109.5, text: 'MT', kind: 'state' },
    ],
  },

  'te-araroa': {
    bounds: { minLat: -47.2, maxLat: -34.0, minLon: 165.8, maxLon: 179.0 },
    landPolygons: [
      // North Island silhouette
      [
        [-34.4, 172.7],
        [-35.2, 174.1],
        [-36.8, 175.8],
        [-37.7, 178.5],
        [-39.5, 177.0],
        [-41.4, 175.4],
        [-41.3, 174.7],
        [-39.3, 173.8],
        [-37.8, 174.8],
        [-36.8, 174.4],
        [-35.6, 173.4],
      ],
      // South Island silhouette
      [
        [-40.6, 172.7],
        [-41.3, 174.2],
        [-43.5, 172.9],
        [-45.8, 170.7],
        [-46.6, 168.4],
        [-46.2, 166.6],
        [-44.6, 167.8],
        [-42.7, 170.9],
        [-41.7, 171.6],
      ],
    ],
    borderLines: [],
    ridgeLines: [
      [[-39.2, 175.6], [-40.6, 175.5]],
      [[-41.8, 172.6], [-43.6, 170.2], [-44.8, 168.2]],
    ],
    labels: [
      { lat: -39.2, lon: 169.5, text: 'TASMAN SEA', kind: 'ocean' },
      { lat: -43.0, lon: 175.5, text: 'PACIFIC OCEAN', kind: 'ocean' },
      { lat: -43.6, lon: 170.2, text: 'SOUTHERN ALPS', kind: 'range' },
      { lat: -36.85, lon: 174.76, text: 'Auckland', kind: 'city' },
      { lat: -41.29, lon: 174.78, text: 'Wellington', kind: 'city' },
      { lat: -45.03, lon: 168.66, text: 'Queenstown', kind: 'city' },
    ],
  },

  ght: {
    bounds: { minLat: 26.2, maxLat: 30.8, minLon: 80.0, maxLon: 88.6 },
    landPolygons: [
      // Nepal silhouette
      [
        [30.2, 81.0],
        [29.8, 82.8],
        [29.3, 84.0],
        [28.4, 85.4],
        [28.0, 86.9],
        [27.8, 88.1],
        [26.4, 88.1],
        [26.5, 86.0],
        [27.2, 84.5],
        [27.5, 82.5],
        [28.7, 80.2],
        [29.8, 80.3],
      ],
    ],
    borderLines: [
      // Approximate Himalayan Crest / Tibet frontier
      [[30.2, 81.0], [29.5, 83.2], [28.4, 85.4], [28.0, 86.9], [27.8, 88.1]],
    ],
    ridgeLines: [
      [[29.4, 81.6], [28.6, 83.9], [28.0, 86.92], [27.7, 88.15]],
    ],
    labels: [
      { lat: 29.8, lon: 85.8, text: 'TIBETAN PLATEAU', kind: 'range' },
      { lat: 28.6, lon: 83.9, text: 'ANNAPURNA', kind: 'range' },
      { lat: 27.99, lon: 86.93, text: 'EVEREST 29,032ft', kind: 'range' },
      { lat: 27.71, lon: 85.32, text: 'Kathmandu', kind: 'city' },
      { lat: 28.21, lon: 83.99, text: 'Pokhara', kind: 'city' },
      { lat: 27.69, lon: 86.73, text: 'Lukla', kind: 'city' },
    ],
  },

  shikoku: {
    bounds: { minLat: 32.5, maxLat: 34.65, minLon: 131.9, maxLon: 135.0 },
    landPolygons: [
      // Shikoku Island silhouette
      [
        [34.2, 134.65],
        [33.85, 134.6],
        [33.25, 134.18],
        [33.5, 133.55],
        [32.73, 133.01],
        [33.0, 132.55],
        [33.35, 132.1],
        [33.85, 132.7],
        [34.1, 133.0],
        [34.35, 133.85],
        [34.35, 134.45],
      ],
    ],
    borderLines: [
      // 4 prefectures rough divides
      [[34.18, 133.65], [33.55, 133.75], [33.25, 134.18]],
      [[33.95, 133.5], [33.15, 132.75]],
    ],
    ridgeLines: [
      [[33.77, 133.12], [33.85, 134.1]],
    ],
    labels: [
      { lat: 34.45, lon: 133.4, text: 'SETO INLAND SEA', kind: 'ocean' },
      { lat: 32.85, lon: 134.15, text: 'PACIFIC OCEAN', kind: 'ocean' },
      { lat: 33.77, lon: 133.12, text: 'MT. ISHIZUCHI', kind: 'range' },
      { lat: 34.34, lon: 134.04, text: 'Takamatsu', kind: 'city' },
      { lat: 33.56, lon: 133.53, text: 'Kochi', kind: 'city' },
      { lat: 33.84, lon: 132.77, text: 'Matsuyama', kind: 'city' },
      { lat: 34.07, lon: 134.55, text: 'Tokushima', kind: 'city' },
    ],
  },

  kungsleden: {
    bounds: { minLat: 65.4, maxLat: 68.7, minLon: 14.2, maxLon: 20.8 },
    landPolygons: [
      // Northern Scandinavia / Swedish Lapland corridor
      [
        [65.2, 13.5],
        [66.2, 14.2],
        [67.2, 15.6],
        [68.4, 17.5],
        [69.0, 19.0],
        [69.0, 21.5],
        [65.2, 21.5],
      ],
    ],
    borderLines: [
      // Sweden / Norway mountain border
      [[65.5, 14.3], [66.3, 15.2], [67.1, 16.3], [67.8, 16.9], [68.4, 18.1]],
      // Arctic Circle (66.56° N)
      [[66.56, 14.2], [66.56, 20.8]],
    ],
    ridgeLines: [
      [[65.8, 15.1], [67.2, 17.5], [67.9, 18.52], [68.35, 18.8]],
    ],
    labels: [
      { lat: 66.65, lon: 19.6, text: 'ARCTIC CIRCLE 66°33′N', kind: 'state' },
      { lat: 67.9, lon: 18.52, text: 'KEBNEKAISE', kind: 'range' },
      { lat: 67.3, lon: 17.7, text: 'SAREK MASSIF', kind: 'range' },
      { lat: 67.85, lon: 20.22, text: 'Kiruna', kind: 'city' },
      { lat: 68.35, lon: 18.83, text: 'Abisko', kind: 'city' },
      { lat: 65.82, lon: 15.09, text: 'Hemavan', kind: 'city' },
    ],
  },
};
