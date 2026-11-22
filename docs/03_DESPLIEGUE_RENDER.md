# Despliegue de los microservicios en Render + Supabase

Esta guía se utiliza **después** de probar localmente y subir el repositorio a GitHub del estudiante. No se requiere configurar bases de datos en Render: la base persistente está en Supabase.

## A. Supabase

1. Tener creado el proyecto en Supabase.
2. Ejecutar `supabase/01_esquema.sql` en SQL Editor.
3. Verificar que existen `public.a6_usuarios`, `public.a6_libros`, `public.a6_prestamos`.
4. Copiar Project URL y Secret API key (`sb_secret_...`) a un gestor seguro: no compartirlas ni introducirlas en un archivo rastreado por Git.

## B. Render: crear tres Web Services

En Render → **New → Web Service** → conectar el repositorio GitHub del estudiante. Crear tres servicios **distintos** desde el mismo repositorio y con el directorio raíz por defecto (repositorio completo):

| Nombre sugerido | Runtime | Build Command | Start Command | Health Check |
| --- | --- | --- | --- | --- |
| `utm-a6-usuarios` | Node | `npm run check` | `npm run start:usuarios` | `/health` |
| `utm-a6-libros` | Node | `npm run check` | `npm run start:libros` | `/health` |
| `utm-a6-prestamos` | Node | `npm run check` | `npm run start:prestamos` | `/health` |

Plan Free si está disponible. Render establece `PORT` automáticamente; los tres scripts ya lo admiten.

**Variables privadas de entorno** (Render → servicio → Environment):

| Variable | Usuarios | Libros | Préstamos |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Sí | Sí | Sí |
| `SUPABASE_SECRET_KEY` | Sí | Sí | Sí |
| `INTERNAL_API_KEY` | — | Sí | Sí |
| `USUARIOS_URL` | — | — | URL pública exacta de Usuarios |
| `LIBROS_URL` | — | — | URL pública exacta de Libros |
| `ALLOWED_ORIGINS` | Sí | Sí | Sí |

La `INTERNAL_API_KEY` debe ser **la misma** en Libros y Préstamos. Se puede obtener del `.env` local, pero compartirla **solo** por variables privadas Render, nunca en frontend o GitHub.

`ALLOWED_ORIGINS` debe contener la URL pública real del frontend (ejemplo `https://NOMBRE.onrender.com`), sin barra final. Se puede separar varios orígenes con comas para habilitar localhost y GitHub Pages durante pruebas.

Después de crear Usuarios y Libros, copiar sus URLs `https://...onrender.com` a `USUARIOS_URL` y `LIBROS_URL` de Préstamos.

## C. Publicar frontend (opción recomendada: Render Static Site)

1. Editar `frontend/config.js` localmente y reemplazar las tres URL `http://localhost:*` con las HTTPS públicas de cada backend.
2. Revisar que **no hay secretos** en `frontend/config.js`.
3. Hacer commit/push al repositorio del estudiante cuando sea autorizado.
4. En Render → New → **Static Site** → mismo repositorio.
5. Root Directory: dejar en blanco; Build Command: `echo frontend-estatico`; Publish Directory: `frontend`.
6. Abrir URL del sitio; actualizar `ALLOWED_ORIGINS` de los tres backend con esa URL y volver a desplegar si lo solicita Render.

## D. Alternativa: GitHub Pages

GitHub Pages publica archivos estáticos, pero **no ejecuta Node.js ni el backend**. Crear una configuración manual de Pages que publique `frontend/` (por ejemplo con una acción oficial de Pages activada explícitamente), después de actualizar `frontend/config.js` con las URLs de Render. Establecer `ALLOWED_ORIGINS=https://USUARIO_DEL_ESTUDIANTE.github.io` en los tres servicios, sin ruta del repositorio.

No se incluye un workflow de publicación automática para evitar despliegues no autorizados. La opción Render Static Site es la más simple para el ejercicio.

## E. Validación final

1. `/health` de cada servicio devuelve `{ "estado": "ok", "servicio": "..." }`.
2. Registrar usuario desde frontend y observarlo en Supabase.
3. Registrar libro y comprobar `disponible=true`.
4. Registrar préstamo y comprobar `disponible=false` e historial.
5. Intentar segundo préstamo del mismo libro: debe ser rechazado.
6. Verificar que los secretos no aparecen en repositorio, DevTools ni capturas.

**Límites del plan Free:** Render puede suspender los servicios inactivos y reactivarlos con retraso. Los planes y cuotas pueden cambiar; consultarlos antes de publicar. No usar en producción.
