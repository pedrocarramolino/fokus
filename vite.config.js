import { cpSync, mkdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Lo que necesitan los lectores de PDF y de fotos se sirve desde la propia web, sin CDN.
const M = 'node_modules/', L = 'public/lectores/'
mkdirSync(L, { recursive: true })
cpSync(`${M}pdfjs-dist/wasm`, `${L}wasm`, { recursive: true })
cpSync(`${M}pdfjs-dist/standard_fonts`, `${L}fuentes`, { recursive: true })
cpSync(`${M}pdfjs-dist/cmaps`, `${L}cmaps`, { recursive: true })
cpSync(`${M}pdfjs-dist/legacy/build/pdf.worker.min.mjs`, `${L}pdf.worker.min.mjs`)
cpSync(`${M}tesseract.js/dist/worker.min.js`, `${L}ocr.worker.min.js`)
for (const v of ['', '-simd', '-relaxedsimd']) cpSync(`${M}tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${L}tesseract-core${v}-lstm.wasm.js`)
cpSync(`${M}@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz`, `${L}spa.traineddata.gz`)

// base relativa: funciona igual en la raíz de un dominio que en GitHub Pages
export default defineConfig({ base: './', plugins: [react()] })
