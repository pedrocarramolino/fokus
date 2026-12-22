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
- `src/archivos.js`: saca el texto de PDF, Word, PowerPoint y fotos en el propio navegador.
- `src/Podcast.jsx`: episodios a dos voces con la voz del dispositivo.
- `src/nube.js`: sincronización con Firebase (cuenta y Firestore).
- `src/Estudio.jsx` y `src/Sesion.jsx`: pantallas de la app (`#/hoy`, `#/asignatura/…`).
- `src/Portada.jsx`, `src/content.js`: portada y sus textos.
- `src/styles.css`: colores (variables al principio) y diseño.

Todo es gratis y no hay IA conectada.

## Guardar en la nube (Firebase, plan Spark)

1. Crea un proyecto en https://console.firebase.google.com (sin facturación).
2. Authentication > Comenzar > activa «Correo electrónico/contraseña».
3. Firestore Database > Crear base de datos, en modo de producción.
4. Firestore > Reglas: pega el contenido de `firestore.rules` y publica.
5. Configuración del proyecto > Tus apps > Web: copia `firebaseConfig` en `src/firebase-config.js`.
6. Entra en la app, crea tu cuenta y después desactiva el registro de usuarios nuevos en
   Authentication > Configuración > Acciones del usuario.

Sin ese archivo configurado, los datos se quedan en el navegador.
