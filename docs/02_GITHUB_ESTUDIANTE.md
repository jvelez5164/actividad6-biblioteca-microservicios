# Cambiar a la cuenta de GitHub del estudiante (Windows / VS Code)

**No realizar `git push` antes de comprobar la cuenta y el destino.** Esta guía supone que el proyecto está en `D:\actividad6-biblioteca-microservicios`.

## 1. Diferenciar dos identidades

- **Identidad de commits**: `git config user.name` y `git config user.email`. Se configura **solo para esta carpeta** con `--local`; no cambia proyectos personales.
- **Cuenta de autenticación remota**: cuenta de GitHub que realmente autoriza `git push`. Cambiar nombre y correo NO cambia la cuenta autenticada.

## 2. Cambiar cuenta en Visual Studio Code

1. En VS Code, abrir el menú de **Cuentas** (icono de perfil, generalmente abajo a la izquierda).
2. Seleccionar la sesión de GitHub personal y **Cerrar sesión / Sign out**, si se va a reemplazar.
3. Seleccionar **Iniciar sesión con GitHub / Sign in with GitHub** y autenticarse en el navegador como el estudiante.
4. Si GitHub Authentication ofrece **Manage Extension Account Preferences**, seleccionar expresamente la cuenta del estudiante para la extensión correspondiente.
5. En navegador, confirmar que el perfil mostrado en `github.com` pertenece al estudiante. Si mantiene múltiples sesiones, usar el selector de cuentas para escoger la correcta.

**Nota:** Git Credential Manager de Windows también puede mantener credenciales anteriores. Si un `push` termina en la cuenta equivocada, detenerse y revisar el Administrador de credenciales de Windows → Credenciales de Windows → entradas de `git:https://github.com` / `github.com`; eliminar solo la credencial anterior que corresponde, si es necesario, y volver a autenticarse. No es necesario borrar toda la configuración global de Git.

## 3. Configurar identidad LOCAL (PowerShell en VS Code)

```powershell
cd D:\actividad6-biblioteca-microservicios
git init
git branch -M main
git config --local user.name "NOMBRE_APELLIDO_ESTUDIANTE"
git config --local user.email "CORREO_GITHUB_ESTUDIANTE"
git config --local --get user.name
git config --local --get user.email
```

Reemplazar los valores, sin incluir claves ni contraseñas. Si no se ha inicializado el repositorio, `git init` debe hacerse antes de usar `--local`.

## 4. Antes de publicar

```powershell
git status
git check-ignore .env
git remote -v
```

La instrucción `git check-ignore .env` debe mostrar `.env`. Si muestra vacío, **no subir el repositorio** antes de corregir `.gitignore`.

## 5. Repositorio del estudiante (se hará en el siguiente paso)

Crear en GitHub **del estudiante** un repositorio vacío llamado, por ejemplo, `actividad6-biblioteca-microservicios` (preferiblemente sin README inicial; el ZIP ya incluye README). No crear ni conectar el repositorio mientras no se haya comprobado la identidad.

Cuando autorizamos el siguiente paso:

```powershell
git add .
git commit -m "Actividad 6: microservicios de biblioteca con Supabase"
git remote add origin https://github.com/USUARIO_DEL_ESTUDIANTE/actividad6-biblioteca-microservicios.git
git remote -v
git push -u origin main
```

**No ejecutar aún** esos comandos con `USUARIO_DEL_ESTUDIANTE` sin sustituir. El trabajo de cada integrante debe realizarse con su identidad real y commits verificables.

## 6. Compartir el repositorio con el grupo

En GitHub del estudiante: repositorio → **Settings → Collaborators / Collaborators and teams** → invitar a los compañeros si disponen de cuentas. El repositorio puede ser privado mientras se trabaja; comprobar que docente/tutor tenga acceso antes de entregar el enlace.

## 7. Errores comunes

- `403 Permission denied`: cuenta autenticada sin permiso de escritura o URL de repositorio incorrecta.
- `remote origin already exists`: revisar `git remote -v`; no modificar a ciegas.
- `Author identity unknown`: ajustar `user.name` y `user.email` con `--local`.
- Se subieron credenciales por error: revocar inmediatamente la clave en Supabase y limpiar el historial del repositorio; borrar solamente el archivo del último commit no revoca la clave filtrada.
