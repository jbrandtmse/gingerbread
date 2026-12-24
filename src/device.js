// Picks a detail level. Phones and tablets close pages that use too much memory, so they get lighter textures, shadows and geometry.
const Q = new URLSearchParams(location.search);
export const touch = matchMedia('(hover:none) and (pointer:coarse)').matches || (navigator.maxTouchPoints > 1 && /iP(hone|ad|od)|Macintosh|Android/.test(navigator.userAgent));
const KEY = 'gingerbread-running'; let crashed = false;
if (touch) try { crashed = sessionStorage.getItem(KEY) === '1'; sessionStorage.setItem(KEY, '1'); addEventListener('pagehide', () => sessionStorage.removeItem(KEY)); addEventListener('pageshow', () => sessionStorage.setItem(KEY, '1')); } catch { } // still set on load = the last visit was cut short
export const quality = Q.get('q') || (touch ? (crashed ? 'tiny' : 'low') : 'high');
export const LITE = quality === 'low' || quality === 'tiny', TINY = quality === 'tiny';
const K = TINY ? .45 : .6;
export const seg = n => !LITE || n <= 6 ? n : Math.max(6, Math.round(n * K)); // around
export const ring = n => !LITE || n <= 4 ? n : Math.max(4, Math.round(n * K)); // along
export const CFG = { high: { msaa: 4, ao: .6, sh: 3, dpr: 2, start: .85 }, med: { msaa: 4, ao: .5, sh: 2, dpr: 1.25, start: 1 }, low: { msaa: 2, ao: .4, sh: 1, dpr: 1.5, start: .67 }, tiny: { msaa: 0, ao: .4, sh: 1, dpr: 1, start: .8 } }[quality];
export const SIZE = { bake: TINY ? 256 : LITE ? 512 : 1024, canvas: TINY ? 512 : LITE ? 1024 : 8192, moon: TINY ? 1024 : LITE ? 2048 : 4096, lamp: LITE ? 512 : 1024, mirror: LITE ? 512 : 1024 };
