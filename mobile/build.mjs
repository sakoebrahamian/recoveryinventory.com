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
const html = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; script-src \'sha256-'+digest+'\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'; frame-src \'none\'">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">',
  '<title>Recovery Inventory</title><style>'+css+'</style></head>',
  '<body><div id="app"></div><script>'+js+'</script></body></html>'
].join('')
const icons = 'build/Assets.xcassets/AppIcon.appiconset'
await Promise.all(['build/www',icons,'build/res/drawable-nodpi'].map(dir => mkdir(dir,{recursive:true})))
await writeFile('build/www/index.html',html)
const svg = await readFile('../public/favicon.svg')
const icon = sharp(svg, {density: 576}).flatten({background:'#071c2b'})
await icon.clone().resize(1024).png().toFile(icons+'/app.png')
await icon.clone().resize(256).png().toFile('build/res/drawable-nodpi/ic_launcher.png')
const info = {author: 'xcode',version: 1}
await writeFile('build/Assets.xcassets/Contents.json',JSON.stringify({info}))
await writeFile(icons+'/Contents.json', JSON.stringify({
  images: [{filename:'app.png',idiom:'universal',platform:'ios',size:'1024x1024'}],info
}))
