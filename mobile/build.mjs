import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import {siteCSS,website} from './src/web.mjs'

const bundle = await build({
  plugins:[website],nodePaths:[path.resolve('node_modules')],entryPoints: ['src/app.jsx'], bundle: true, write: false, outfile: 'build/mobile.js',
  minify: true, target: ['safari16', 'chrome100'], jsx: 'automatic', charset: 'utf8',
  legalComments: 'none', alias: { '@': path.resolve('..') },
  define: { 'process.env.NODE_ENV': '"production"' }
})
let js = bundle.outputFiles.find(f => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script')
// Simulator-only probe. Normal and distributable builds never embed the test.
if (process.env.RI_SIMULATOR_PROBE === '1') {
  js += '\n' + await readFile('tests/simulator-probe.js','utf8')
}
const css = (await siteCSS()) + '\n' + bundle.outputFiles.find(f => f.path.endsWith('.css')).text
const digest = createHash('sha256').update(js).digest('base64')

// The website names Avenir Next and Georgia, which iPhones have and Android phones do not.
// Android uses these open-licensed look-alikes (SIL Open Font License) under the same names.
const latin = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
async function face(family, file, style, weight) {
  const data = (await readFile('node_modules/@fontsource-variable/'+file)).toString('base64')
  return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:block;unicode-range:${latin};src:url(data:font/woff2;base64,${data}) format("woff2")}`
}
const sans = ['Avenir Next','Avenir']
const androidFonts = (await Promise.all([
  ...sans.flatMap(family => [
    face(family,'nunito-sans/files/nunito-sans-latin-wght-normal.woff2','normal','200 1000'),
    face(family,'nunito-sans/files/nunito-sans-latin-wght-italic.woff2','italic','200 1000')]),
  face('Georgia','gelasio/files/gelasio-latin-wght-normal.woff2','normal','400 700'),
  face('Georgia','gelasio/files/gelasio-latin-wght-italic.woff2','italic','400 700'),
])).join('')

const html = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; font-src data:; script-src \'sha256-'+digest+'\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'; frame-src \'none\'">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">',
  '<title>Recovery Inventory</title><style>'+css+'</style>',
  '<template id="android-fonts">'+androidFonts+'</template></head>',
  '<body><div id="app"></div><script>'+js+'</script></body></html>'
].join('')
const icons = 'build/Assets.xcassets/AppIcon.appiconset'
const logoSet = 'build/Assets.xcassets/Logo.imageset'
await Promise.all(['build/www',icons,logoSet,'build/res/drawable-nodpi','build/res/drawable-xxxhdpi'].map(dir => mkdir(dir,{recursive:true})))
await writeFile('build/www/index.html',html)

// App icons. The artwork is the website's own logo.
const svg = await readFile('../public/favicon.svg')
const icon = sharp(svg, {density: 576}).flatten({background:'#071c2b'})
await icon.clone().resize(1024).png().toFile(icons+'/app.png')
// The rounded logo, for the lock screens.
await sharp(svg, {density: 576}).resize(264).png().toFile(logoSet+'/logo.png')
await sharp(svg, {density: 576}).resize(264).png().toFile('build/res/drawable-nodpi/lock_logo.png')
// Android adaptive icon: the letters on their own layer, so every launcher shape fits.
const letters = (white) => `<g transform="translate(19.5 19.7) scale(.46)">
  <path d="M31 117 V46 H72 Q94 46 94 66 Q94 85 71 86 H31 M65 86 L97 117" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M119 47 V118" stroke="${white?'#fff':'#21bda8'}" stroke-width="12" stroke-linecap="round"/>
  <circle cx="119" cy="31" r="6" fill="${white?'#fff':'#21bda8'}"/></g>`
const layer = (white) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">${letters(white)}</svg>`)
await sharp(layer(false), {density: 1152}).resize(432).png().toFile('build/res/drawable-nodpi/ic_launcher_foreground.png')
await sharp(layer(true), {density: 1152}).resize(432).png().toFile('build/res/drawable-nodpi/ic_launcher_monochrome.png')
// Status bar icon for the daily reminder: white letters, as Android requires.
const small = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(54 54) scale(1.95) translate(-54 -54)">${letters(true)}</g></svg>`)
await sharp(small, {density: 576}).resize(96).png().toFile('build/res/drawable-xxxhdpi/ic_stat_ri.png')

const info = {author: 'xcode',version: 1}
await writeFile('build/Assets.xcassets/Contents.json',JSON.stringify({info}))
await writeFile(icons+'/Contents.json', JSON.stringify({
  images: [{filename:'app.png',idiom:'universal',platform:'ios',size:'1024x1024'}],info
}))
await writeFile(logoSet+'/Contents.json', JSON.stringify({
  images: [{filename:'logo.png',idiom:'universal'}],info
}))
