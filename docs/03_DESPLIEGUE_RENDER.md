# Configuración en Render (GitHub del estudiante + Supabase)

Esta versión incluye **`render.yaml`**: tres Web Services, un Static Site, enlaces automáticos entre servicios y configuración privada a través del Dashboard. No hay claves en el repositorio.

## 1. Actualizar código publicado SIN Git

Descargar la **actualización ZIP** y descomprimirla directamente en `D:\actividad6-biblioteca-microservicios`, conservando el `.env` privado existente. En PowerShell dentro de VS Code:

```powershell
cd D:\actividad6-biblioteca-microservicios
npm run check
npm test
powershell -ExecutionPolicy Bypass -File .\scripts\actualizar-github-gh.ps1
```

El publicador pregunta la cuenta y exige escribir `PUBLICAR`. Utiliza solamente `gh api`; no ejecuta `git` y únicamente sube los 11 archivos listados, nunca `.env`. Cada actualización se registra como un commit en GitHub.

Si falla la operación en alguno de los archivos, el script muestra el error. Los archivos anteriores podrían haber quedado subidos; puede ejecutarse de nuevo para completar la lista. La rama usada es la rama predeterminada del repositorio.

## 2. Crear los cuatro recursos desde un Blueprint

1. Acceder a https://dashboard.render.com.
2. **New → Blueprint** y conectar la cuenta GitHub **del estudiante**.
3. Elegir el repositorio `actividad6-biblioteca-microservicios` y su rama predeterminada (habitualmente `main`).
4. Ruta del Blueprint: `render.yaml`.
5. Render debe mostrar **3 Web Services** (`utm-a6-usuarios`, `utm-a6-libros`, `utm-a6-prestamos`) y **1 Static Site** (`utm-a6-frontend`).
6. Cuando Render solicite los valores de `SUPABASE_URL` y `SUPABASE_SECRET_KEY`, rellenar los de **cada backend** (son seis casillas, dos por servicio). La URL no es una contraseña; la clave `sb_secret_...` sí es privada. **No compartas la clave por chat ni capturas**.
7. Revisar los recursos y confirmar **Deploy Blueprint**. No hace falta crear una base PostgreSQL en Render.

**Variable interna:** `INTERNAL_API_KEY` se genera para Libros y se comparte con Préstamos mediante una referencia segura del Blueprint; no se introduce en el frontend.

**Conexiones:** `USUARIOS_URL` y `LIBROS_URL` de Préstamos se enlazan con sus servicios en Render; `ALLOWED_ORIGINS` usa la URL HTTPS del sitio estático. El paso de construcción `npm run build:frontend` genera `dist/config.js` con URLs públicas, sin secretos. No hay que editar `frontend/config.js` manualmente.

> Si Render informa error al resolver referencias entre servicios durante la creación, comparte el texto del error (sin credenciales). Se puede usar una alternativa manual con las mismas 3 APIs y 1 sitio estático.

## 3. Comprobar la publicación

Cada backend recibe una URL HTTPS propia al crearse; no suponemos que sea exactamente el nombre del servicio, porque Render puede agregar un sufijo.

Con las URL **reales** que muestre Render, abrir:

```text
https://URL-REAL-USUARIOS.onrender.com/health
https://URL-REAL-USUARIOS.onrender.com/health/db
https://URL-REAL-LIBROS.onrender.com/health/db
https://URL-REAL-PRESTAMOS.onrender.com/health/db
```

`/health` solo confirma que el proceso Node responde; **`/health/db` consulta realmente la tabla correspondiente de Supabase** y devuelve `"supabase":"conectado"`. Si `/health` funciona pero `/health/db` falla, revisar `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, la conexión del proyecto y las tablas en Supabase.

Abrir el frontend publicado y realizar en este orden:

1. Registrar un usuario de **datos ficticios**.
2. Registrar un libro.
3. Registrar un préstamo vinculando el usuario al libro.
4. Intentar prestar nuevamente el mismo libro (debe rechazarse).
5. Revisar el historial y verificar los tres registros en Supabase.
6. Guardar capturas de las cuatro URLs, las tablas y el frontend para el informe académico.

## 4. Si algo falla

- **Build failed:** revisar Logs del servicio y que la rama tenga `render.yaml`, `scripts/build-frontend.js` y los scripts npm.
- **Error 503/502 en `/health/db`:** URL o clave de Supabase incorrecta, RLS/permisos, tablas ausentes o Supabase pausado.
- **Frontend sin conexión aunque `/health/db` responde:** verificar que `dist/config.js` del sitio estático contiene URLs HTTPS públicas y que la respuesta CORS tiene el origen real del frontend. Puede ser necesario `Manual Deploy` del frontend si se construyó antes que los backends.
- **Un préstamo falla la primera vez:** los tres servicios Free pueden estar dormidos. Reintentar tras verificar `/health` de cada uno.
- **Blueprint no aparece:** confirmar que `render.yaml` esté visible en GitHub; Render necesita permiso para acceder al repositorio, especialmente si es privado.

## 5. Límites de Render Free

Render asigna **750 horas de instancia gratis por workspace y mes**, compartidas por los Web Services; tres servicios activos de forma permanente consumen más que la cuota. Los servicios gratuitos se suspenden tras 15 minutos sin tráfico. Para la demostración del curso no debería ser necesario mantenerlos despiertos 24/7. El sitio estático cuenta con su propia categoría de alojamiento gratuito.

La aplicación es académica: no hay autenticación de usuarios finales ni mitigación de abusos. No utilizar datos personales reales ni exponerla como servicio productivo.
