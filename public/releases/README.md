# Releases de AURALIS (APK / AAB)

Este directorio sirve los binarios de Android una vez generados.

1. Publica el sitio en una URL HTTPS estable. En Netlify: importa el repo,
   framework Next.js autodetectado, `netlify.toml` ya fija Node 20 y el plugin;
   define `DATABASE_URL` y `AUTH_SECRET` en Environment variables y ejecuta
   `npx drizzle-kit push` una vez contra tu base alojada.
2. Genera el paquete con PWABuilder (web) o Bubblewrap:
   - `bubblewrap init --manifest https://TU-DOMINIO/manifest.webmanifest`
   - `bubblewrap build` → `app-release-signed.apk` + `app-release-bundle.aab`
3. Copia el APK aquí con este nombre exacto: `auralis-release.apk`
4. Redeploya: el panel “APK” de la sección Info activará el botón de descarga.

Opcional (pantalla completa sin barra de direcciones): publica el fingerprint
SHA-256 de tu keystore como `ANDROID_CERT_SHA256` para que
`/.well-known/assetlinks.json` sirva la verificación TWA real.
