<#
 Publica cambios concretos en la cuenta autenticada con GitHub CLI (gh).
 No utiliza ni necesita git.exe. Cada archivo cambiado produce un commit.
 NUNCA subir .env ni otras credenciales; revisar el usuario antes de confirmar.
#>
param([string]$Repositorio = 'actividad6-biblioteca-microservicios')
$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $raiz

if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
  throw 'GitHub CLI (gh) no esta disponible.'
}
$usuario = (& gh api user --jq '.login')
if ($LASTEXITCODE -ne 0 -or -not $usuario) { throw 'No hay una cuenta GitHub CLI autenticada.' }
$usuario = $usuario.Trim()
$defaultBranch = (& gh api "repos/$usuario/$Repositorio" --jq '.default_branch')
if ($LASTEXITCODE -ne 0 -or -not $defaultBranch) {
  throw "No se encontro el repositorio $usuario/$Repositorio. Compruebe la cuenta del estudiante."
}
$branch = $defaultBranch.Trim()
Write-Host "Cuenta GitHub: $usuario" -ForegroundColor Cyan
Write-Host "Repositorio: $usuario/$Repositorio ($branch)" -ForegroundColor Cyan
$confirmacion = Read-Host "Escriba PUBLICAR para actualizar ESTE repositorio (sin usar git)"
if ($confirmacion -cne 'PUBLICAR') { Write-Host 'Cancelado sin cambios.'; exit 0 }

# Lista blanca: impide que se suban por accidente datos de .env o del ordenador.
$rutas = @(
  '.gitignore', 'package.json', 'README.md', 'render.yaml',
  'scripts/build-frontend.js', 'scripts/actualizar-github-gh.ps1',
  'docs/03_DESPLIEGUE_RENDER.md',
  'servicios/usuarios/server.js', 'servicios/libros/server.js',
  'servicios/prestamos/server.js', 'tests/integracion.test.js'
)
# Consultar una sola vez el arbol de la rama. Un archivo nuevo (render.yaml)
# no aparece en el arbol y se crea sin SHA: evita HTTP 404 bajo PowerShell 5.1.
$treeEndpoint = "repos/$usuario/$Repositorio/git/trees/${branch}?recursive=1"
$treeRaw = (& gh api $treeEndpoint --jq '.tree')
if ($LASTEXITCODE -ne 0 -or -not $treeRaw) {
  throw "No se pudo consultar el arbol de archivos de $usuario/$Repositorio ($branch)."
}
$tree = ($treeRaw -join "`n") | ConvertFrom-Json
$shas = @{}
foreach ($item in $tree) {
  if ($item.type -eq 'blob') { $shas[$item.path] = $item.sha }
}

$correctos = 0
foreach ($ruta in $rutas) {
  $local = Join-Path $raiz ($ruta.Replace('/', [IO.Path]::DirectorySeparatorChar))
  if (-not (Test-Path -LiteralPath $local -PathType Leaf)) {
    throw "Falta el archivo local: $ruta"
  }
  $segmentos = @($ruta.Split('/') | ForEach-Object { [Uri]::EscapeDataString($_) })
  $rutaRemota = $segmentos -join '/'
  $endpoint = "repos/$usuario/$Repositorio/contents/$rutaRemota"
  # La API de contenidos exige SHA solamente cuando el archivo YA existe.
  # Si no esta en el arbol, se trata de un archivo nuevo: no enviar SHA.
  $shaExistente = $null
  if ($shas.ContainsKey($ruta)) { $shaExistente = $shas[$ruta] }
  $payload = @{
    message = "Actividad 6: preparar Render - $ruta"
    content = [Convert]::ToBase64String([IO.File]::ReadAllBytes($local))
    branch = $branch
  }
  if ($shaExistente) { $payload.sha = $shaExistente.Trim() }
  $temporal = [IO.Path]::GetTempFileName()
  try {
    [IO.File]::WriteAllText($temporal, ($payload | ConvertTo-Json -Compress),
      (New-Object System.Text.UTF8Encoding($false)))
    & gh api -X PUT $endpoint --input $temporal --silent
    if ($LASTEXITCODE -ne 0) { throw "No fue posible actualizar $ruta" }
    Write-Host "Actualizado: $ruta" -ForegroundColor Green
    $correctos++
  } finally {
    Remove-Item -LiteralPath $temporal -ErrorAction SilentlyContinue
  }
}
Write-Host "Se publicaron $correctos archivos en $usuario/$Repositorio." -ForegroundColor Green
Write-Host "Abra el repositorio: gh repo view $usuario/$Repositorio --web"
