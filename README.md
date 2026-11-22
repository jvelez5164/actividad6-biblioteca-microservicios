# Biblioteca distribuida · Actividad #6 (UTM)

Aplicación web académica basada en tres microservicios independientes que intercambian información mediante APIs REST. Proyecto de **Desarrollo de Aplicaciones Web, Unidad 3**.

## Cumplimiento de la consigna

| Requisito | Implementación |
| --- | --- |
| 3 microservicios | `servicios/usuarios`, `servicios/libros`, `servicios/prestamos` |
| Tablas propias | Supabase PostgreSQL: `a6_usuarios`, `a6_libros`, `a6_prestamos` |
| Validar Usuario antes del préstamo | Préstamos llama a `GET /api/usuarios/:id` |
| Validar disponibilidad del Libro | Préstamos llama a `GET /api/libros/:id` |
| Evitar préstamos duplicados | Reserva atómica en servicio Libros por REST |
| Frontend | `frontend/`: HTML, CSS y JavaScript, consume tres APIs |
| Consultar historial | `GET /api/prestamos` |
| Código comentado | Comentarios explicativos en frontend, backend y SQL |
| Repositorio compartido | Publicación manual en GitHub del estudiante; véase documentación |
| Aportes individuales | Registro editable en `docs/APORTES_EQUIPO.md` y en el informe Word |

**Límites:** cada servicio usa una tabla propia dentro de **un mismo proyecto de Supabase**, no tres bases de datos físicamente aisladas. No hay autenticación de usuarios finales, devolución de libros ni gestión de múltiples ejemplares: no se exigieron en la consigna. Es un proyecto demostrativo y no un sistema de producción.

## Estructura

```text
actividad6-biblioteca-microservicios/
├── frontend/                   # Interfaz web estática
├── servicios/
│   ├── usuarios/server.js      # Puerto 3001
│   ├── libros/server.js        # Puerto 3002
│   └── prestamos/server.js     # Puerto 3003
├── shared/                     # HTTP, validación y acceso privado a Supabase
├── supabase/01_esquema.sql     # Crear tablas y activar RLS
├── tests/integracion.test.js   # Pruebas con servidor Supabase simulado
├── scripts/                    # Entorno local y arranque simultáneo
├── docs/                       # Guías de GitHub, despliegue y equipo
├── .env.example                # Solo ejemplo, NO contiene credenciales
└── package.json
```

## Primer paso: trabajar en disco D: de Windows

1. Descomprimir este ZIP en **`D:\actividad6-biblioteca-microservicios`**. Evitar que quede una carpeta anidada con el mismo nombre.
2. Abrir **Visual Studio Code → Archivo → Abrir carpeta** y seleccionar esa ruta.
3. Abrir **Terminal → Nueva terminal**; verificar `node -v` (requiere Node.js 22.13 o superior).
4. Ejecutar `npm run init:env`. Se crea `.env` privado con una clave interna aleatoria.
5. En [Supabase](https://supabase.com/dashboard), crear proyecto (si aún no existe) y ejecutar en **SQL Editor** todo `supabase/01_esquema.sql`.
6. Abrir `.env` en VS Code y reemplazar `SUPABASE_URL` y `SUPABASE_SECRET_KEY` con los valores reales de **Project Settings → API Keys** (la navegación exacta puede variar). **No copiar la clave pública `anon` en lugar de la secreta.** Nunca enviar la clave secreta por chat, captura ni GitHub.
7. Ejecutar `npm start`. Abrir **http://localhost:5173**. La terminal ejecuta simultáneamente los tres backends y el frontend.
8. Registrar primero un usuario, después un libro y finalmente un préstamo. Comprobar que el libro pasa a estado *Prestado* y aparece en historial.

No hace falta `npm install`: se utilizan las APIs incorporadas en Node.js 22, sin dependencias de terceros.

**Importante:** si ejecuta solo `npm run start:prestamos`, necesita además Usuarios y Libros activos y las URLs definidas. En Render, cada uno se ejecuta de manera independiente.

## Pruebas automáticas locales

```powershell
cd D:\actividad6-biblioteca-microservicios
npm run check
npm test
```

Las pruebas usan un **doble local de Supabase** sin credenciales reales. Después debe comprobarse también el funcionamiento contra la base Supabase del estudiante y tomar capturas auténticas.

## Endpoints

| Microservicio | Método | Ruta | Función |
| --- | --- | --- | --- |
| Usuarios (3001) | GET | `/health` | Estado del servicio |
| Usuarios | POST | `/api/usuarios` | Registrar usuario |
| Usuarios | GET | `/api/usuarios` | Consultar usuarios |
| Usuarios | GET | `/api/usuarios/:id` | Validar usuario |
| Libros (3002) | POST | `/api/libros` | Registrar libro |
| Libros | GET | `/api/libros` | Consultar libros |
| Libros | GET | `/api/libros/disponibles` | Solo disponibles |
| Libros | GET | `/api/libros/:id` | Consultar libro |
| Libros | PATCH | `/interno/libros/:id/reservar` | Reserva protegida con `X-Internal-Key` |
| Libros | PATCH | `/interno/libros/:id/liberar` | Compensación protegida |
| Préstamos (3003) | POST | `/api/prestamos` | Crear préstamo validando por REST |
| Préstamos | GET | `/api/prestamos` | Consultar historial |

Ejemplos JSON:

```json
// POST /api/usuarios
{"nombre":"María Cedeño","correo":"maria@example.com"}
```

```json
// POST /api/libros
{"titulo":"Introducción a las Redes","autor":"Autor de ejemplo"}
```

```json
// POST /api/prestamos (reemplazar ID por los generados)
{"usuario_id":1,"libro_id":1}
```

## Arquitectura

```text
                  ┌────────────────────────────┐
                  │ Frontend HTML/CSS/JS        │
                  └─────────────┬──────────────┘
                       API REST HTTP/HTTPS
                 ┌──────────────┼──────────────┐
                 ▼              ▼              ▼
            [Usuarios]       [Libros]       [Préstamos]
             tabla U          tabla L         tabla P
                └──────────┐    │    ┌─────────┘
                     Supabase PostgreSQL

Préstamos ──HTTP GET──> Usuarios  (existe)
Préstamos ──HTTP GET──> Libros    (disponible)
Préstamos ──HTTP PATCH autenticado──> Libros (reserva atómica)
```

La API REST de Supabase se utiliza solo desde los backends. Las tablas tienen RLS habilitado y acceso del backend mediante la clave secreta de servidor almacenada en variables privadas. La reserva utiliza un `PATCH` condicional, pero la coordinación entre servicios no constituye una transacción distribuida plenamente tolerante a fallos. Existe una compensación básica si no se puede guardar el préstamo.

## Despliegue automático en Render con `render.yaml` (v1.2)

Se recomienda usar **Render → New → Blueprint** para crear **tres Web Services Node.js** y **un Static Site** desde este mismo repositorio. `render.yaml` enlaza automáticamente URLs HTTPS entre microservicios, genera la clave interna en Render y monta el frontend con las rutas públicas. Solo se introducen por el Dashboard las credenciales privadas de Supabase.

- Actualizar el repositorio del estudiante **sin usar Git**: `powershell -ExecutionPolicy Bypass -File .\scripts\actualizar-github-gh.ps1` (requiere `gh` autenticado). El script solo publica una lista verificada de archivos del proyecto, excluyendo `.env`.
- Render → **New → Blueprint** → vincular el repositorio → rama `main` → `render.yaml` → revisar los cuatro servicios.
- Para cada uno de los tres servicios backend, rellenar `SUPABASE_URL` y `SUPABASE_SECRET_KEY` desde el Dashboard, sin pegarlas en el repositorio.
- Comprobar `https://...onrender.com/health` (proceso activo) y `https://...onrender.com/health/db` (conexión real a Supabase) en cada backend.
- Abrir el servicio `utm-a6-frontend` y probar usuario, libro, préstamo y validaciones.

La guía completa está en `docs/03_DESPLIEGUE_RENDER.md`. Render Free proporciona 750 horas compartidas por workspace/mes, y los servicios gratuitos se suspenden tras inactividad: **tres servicios permanentemente activos excederían la cuota**. El despliegue está pensado para realizar las demostraciones, no para alojar un sistema real de uso continuo.

## Publicación y cambio de cuenta GitHub

- `docs/02_GITHUB_ESTUDIANTE.md`: pasos para no mezclar las cuentas personal y del estudiante.
- `docs/03_DESPLIEGUE_RENDER.md`: 3 Web Services en Render, frontend y configuración de entornos.
- `docs/04_EVIDENCIAS.md`: checklist de capturas y enlaces para el informe Word.
- `docs/APORTES_EQUIPO.md`: completar con contribuciones **reales** del grupo.

**No se publica automáticamente a GitHub al descargar o ejecutar este proyecto.** La configuración de GitHub Pages, si se elige, se realiza después y manualmente.

## Seguridad del ejercicio

- `.env` no se versiona; `.gitignore` lo excluye.
- La clave secreta de Supabase nunca se copia a `frontend/config.js`.
- Las llamadas de reserva entre microservicios requieren `INTERNAL_API_KEY`.
- Render Free puede suspender procesos por inactividad y tardar en reactivarlos: la interfaz tolera respuestas lentas, pero pueden ocurrir reintentos manuales.
- Los endpoints de registro no cuentan con login ni protección anti-abuso: **no introducir datos personales reales** de terceros ni anunciar el sitio como sistema de biblioteca en producción.

---

Actividad académica. El informe final se completa solo con evidencias obtenidas de una ejecución real y se exporta a PDF de acuerdo con la consigna.
