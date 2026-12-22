# Fokus

App personal para preparar exámenes, con portada. Hecha con React y Vite.

```bash
npm install
npm run dev      # desarrollo
npm run build    # genera dist/
npm test         # pruebas de la lógica de estudio
```

- `src/logica.js`: plan diario, repaso espaciado, tests e importación.
- `src/datos.js`: guardado en `localStorage` (clave `fokus:v1`).
- `src/Estudio.jsx` y `src/Sesion.jsx`: pantallas de la app (`#/hoy`, `#/asignatura/…`).
- `src/Portada.jsx`, `src/content.js`: portada y sus textos.
- `src/styles.css`: colores (variables al principio) y diseño.

Todo es gratis y funciona sin servidor, cuenta ni IA conectada. Los datos viven en el
navegador de cada dispositivo; en Ajustes se descargan y se restauran copias.
