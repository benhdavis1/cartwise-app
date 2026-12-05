// Colours and type from the Cartwise web demo.
export const C = {
  g: '#0f5e36', // app green
  gl: '#e3f3e8', // light green
  lime: '#d9f99d',
  bg: '#f3f5f4',
  card: '#ffffff',
  ink: '#101613',
  mute: '#66716b',
  line: '#e5e9e7',
  warn: '#e8553a',
  wbg: '#fff1ec',
  wink: '#5c1a0c',
  est: '#8a5a00',
  ebg: '#fff7e0',
};
// iOS ships no Archivo/Inter; the system font is close and needs no download.
export const F = { title: undefined as string | undefined, body: undefined as string | undefined };

export const money = (v: number) => (v < 0 ? '-' : '') + '$' + Math.abs(v).toFixed(2);
export const money0 = (v: number) => '$' + Math.round(v).toLocaleString('en-US');
