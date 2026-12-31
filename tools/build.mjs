// node tools/build.mjs — writes server/Code.gs (paste this one into Apps Script) and dist/massar-system.html (single file)
import fs from 'fs';
const R = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), B = p => fs.readFileSync(new URL('../' + p, import.meta.url)).toString('base64');
const W = (p, s) => { fs.mkdirSync(new URL('../' + p.split('/')[0], import.meta.url), { recursive: true }); fs.writeFileSync(new URL('../' + p, import.meta.url), s); };
const strip = s => s.replace(/if \(typeof module.*\n?$/m, '');
W('server/Code.gs', `/* Massar Group — سيرفر سيستم الأكونت والتيك (Google Apps Script)
 * الملف ده بيتولّد من tools/build.mjs. التعديل بيكون في assets/core.js و assets/api.js و server/main.gs.
 * خطوات التركيب في README.md. مفيش أي باسورد أو بيانات عملاء هنا. */
` + strip(R('assets/core.js')) + '\n' + strip(R('assets/api.js')) + '\n' + R('server/main.gs'));
const svg = p => 'data:image/svg+xml;base64,' + B(p);
const css = R('assets/style.css').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${B('assets/' + f)})`).replace('url(mark.svg)', `url(${svg('assets/mark.svg')})`);
let html = R('index.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]+>\n/, '').replace(/<link rel="stylesheet"[^>]+>/, () => `<style>${css}</style>`).replace('href="assets/mark.svg"', () => `href="${svg('assets/mark.svg')}"`);
html = html.replace(/<script src="([^"?]+)[^"]*"><\/script>/g, (_, f) => `<script>${R(f).replace(/<\/script/g, '<\\/script').replaceAll('assets/logo-white.svg', svg('assets/logo-white.svg')).replaceAll('assets/logo-dark.svg', svg('assets/logo-dark.svg'))}</script>`);
W('dist/massar-system.html', html);
console.log('built');
