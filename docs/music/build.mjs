// Puts the synth inside listen.html, so the page is one file that works anywhere. Run: node docs/music/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const here = (f) => new URL(f, import.meta.url);
const synth = readFileSync(here('music.mjs'), 'utf8').replaceAll('export ', '');
writeFileSync(here('listen.html'), readFileSync(here('listen.template.html'), 'utf8').replace('/* SYNTH */', () => synth));
