// Bundles the Lucide icons (ISC licence) the app uses into app/icons.js. Usage: node tools/build-icons.mjs <path to lucide-static/icons>
import fs from 'node:fs';
const dir=process.argv[2], names='landmark utensils telescope drama trees shopping-bag trophy sparkles train-front camera plane house map list-checks ticket star wallet chart-no-axes-column navigation volume-2 volume-x x check plus minus locate external-link triangle-alert sun sunset moon chevron-right chevron-left trash-2 crosshair play backpack footprints ship calendar-x search map-pin gem box layers circle-dollar-sign'.split(' ');
const o={};for(const n of names)o[n]=fs.readFileSync(`${dir}/${n}.svg`,'utf8').replace(/<!--.*?-->/gs,'').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/\s+/g,' ').trim();
fs.writeFileSync(new URL('../app/icons.js',import.meta.url),'/* Lucide icons, ISC licence */\nwindow.ICONS='+JSON.stringify(o)+';\n');
