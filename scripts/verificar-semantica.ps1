# Semana 12: 10 comprobaciones PASS/FAIL de JSON-LD, HAL, FHIR, modelo canonico y CRUD.
#
# Uso (Windows PowerShell 5.1 o PowerShell 7):
#   powershell -ExecutionPolicy Bypass -File scripts\verificar-semantica.ps1 [-UrlBase URL] [-SinRevocacion]
#   -UrlBase por defecto http://localhost:3000 (sin /api/v1).
#   -SinRevocacion agrega --ssl-no-revoke a curl.exe: en equipos donde el antivirus intercepta TLS,
#   curl.exe falla con CRYPT_E_NO_REVOCATION_CHECK al llamar a Render.
#
# Usa curl.exe (no el alias curl de PowerShell). Crea un producto de prueba en la comprobacion 7
# y lo borra al terminar. Codigo de salida: 0 si las 10 pasan, 1 si alguna falla.
param(
  [string]$UrlBase = 'http://localhost:3000',
  [switch]$SinRevocacion
)
$ErrorActionPreference = 'Stop'

$Api = $UrlBase.TrimEnd('/') + '/api/v1'
$Tmp = Join-Path $env:TEMP ('p12-verificar-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $Tmp | Out-Null
$Cuerpo = Join-Path $Tmp 'cuerpo'
$Cab = Join-Path $Tmp 'cab'
$Entrada = Join-Path $Tmp 'entrada.json'
$script:Pasa = 0
$script:Falla = 0
$script:Creado = $null

$Base = @('-s', '--max-time', '90')
if ($SinRevocacion) { $Base += '--ssl-no-revoke' }

function Invoke-Pedido([string]$Metodo, [string]$Url, [string]$Json) {
  $args2 = $Base + @('-o', $Cuerpo, '-D', $Cab, '-w', '%{http_code}', '-X', $Metodo, $Url)
  if ($Json) {
    # El cuerpo va en un archivo: PowerShell 5.1 rompe las comillas de un JSON pasado como argumento.
    [IO.File]::WriteAllText($Entrada, $Json)
    $args2 += @('-H', 'Content-Type: application/json', '--data-binary', "@$Entrada")
  }
  $codigo = & curl.exe @args2
  if (-not $codigo) { $codigo = '000' }
  return [string]$codigo
}

function Get-Tipo {
  $linea = Get-Content $Cab -ErrorAction SilentlyContinue | Where-Object { $_ -match '^content-type:' } | Select-Object -Last 1
  if ($linea) { return ($linea -replace '^content-type:\s*', '').Trim() } else { return '' }
}

function Read-Cuerpo {
  try { return (Get-Content $Cuerpo -Raw -Encoding UTF8 | ConvertFrom-Json) } catch { return $null }
}

function Write-Resultado([bool]$Ok, [string]$Texto) {
  if ($Ok) { $script:Pasa++; Write-Output "PASS  $Texto" } else { $script:Falla++; Write-Output "FAIL  $Texto" }
}

try {
  Write-Output "Verificando $Api"
  Write-Output '(Render Free puede tardar 30-60 s en despertar en la primera peticion)'
  Write-Output ''

  # 1. health
  $c = Invoke-Pedido 'GET' "$Api/health"
  $b = Read-Cuerpo
  Write-Resultado ($c -eq '200' -and $b.status -eq 'ok') "1. GET /health -> $c"

  # Primer producto existente (no se supone que el id 1 exista, R26).
  $null = Invoke-Pedido 'GET' "$Api/productos"
  $coleccion = Read-Cuerpo
  $tipoColeccion = Get-Tipo
  $id = '1'
  if ($coleccion -and $coleccion._embedded.productos.Count -gt 0) { $id = [string]$coleccion._embedded.productos[0].id }

  # 2. JSON-LD
  $c = Invoke-Pedido 'GET' "$Api/productos/$id/ld+json"
  $t = Get-Tipo
  $ld = Read-Cuerpo
  $ok = $c -eq '200' -and $t -like 'application/ld+json*' -and $ld.'@context' -eq 'https://schema.org' -and
    $ld.'@type' -eq 'Product' -and ($ld.offers.price -is [double] -or $ld.offers.price -is [int] -or $ld.offers.price -is [decimal]) -and
    $ld.offers.priceCurrency -eq 'USD' -and $ld.'@id' -match '^https?://'
  Write-Resultado $ok "2. GET /productos/$id/ld+json -> $c, $t, @context, @type Product, price, priceCurrency USD"

  # 3. JSON-LD inexistente
  $c = Invoke-Pedido 'GET' "$Api/productos/2147483647/ld+json"
  $t = Get-Tipo
  Write-Resultado ($c -eq '404' -and $t -like 'application/json*') "3. GET /productos/2147483647/ld+json -> $c ($t)"

  # 4. HAL detalle
  $c = Invoke-Pedido 'GET' "$Api/productos/$id"
  $t = Get-Tipo
  $detalle = Read-Cuerpo
  $ok = $c -eq '200' -and $t -like 'application/hal+json*' -and $detalle._links.self.href -and
    $detalle._links.coleccion.href -and $detalle._links.'ld+json'.href
  Write-Resultado $ok "4. GET /productos/$id -> $c, $t, _links.self, coleccion y ld+json"

  # 5. HAL coleccion
  $sinSelf = @($coleccion._embedded.productos | Where-Object { -not $_._links.self.href }).Count
  $ok = $tipoColeccion -like 'application/hal+json*' -and $coleccion._links.self.href -and
    $coleccion._embedded.productos.Count -gt 0 -and $sinSelf -eq 0
  Write-Resultado $ok "5. GET /productos -> $tipoColeccion, _embedded.productos con self, _links.self"

  # 6. Todos los href navegables responden 200 y @id == self
  $hrefs = @()
  foreach ($p in $detalle._links.PSObject.Properties) {
    if (-not $p.Value.method -or $p.Value.method -eq 'GET') { $hrefs += $p.Value.href }
  }
  $hrefs += $coleccion._links.self.href
  $hrefs += @($coleccion._embedded.productos | ForEach-Object { $_._links.self.href })
  $malos = @()
  foreach ($h in $hrefs) {
    $cod = & curl.exe @($Base + @('-o', 'NUL', '-w', '%{http_code}', $h))
    if ($cod -ne '200') { $malos += "$h=$cod" }
  }
  $self = $detalle._links.self.href
  $ok = $malos.Count -eq 0 -and $hrefs.Count -ge 5 -and $self -eq $ld.'@id' -and $self -eq "$Api/productos/$id"
  $extra = ''
  if ($malos.Count) { $extra = ' (fallan: ' + ($malos -join ' ') + ')' }
  Write-Resultado $ok "6. $($hrefs.Count) href seguidos -> 200$extra; @id == _links.self == $self"

  # 7. CRUD
  $ok = $true
  $c = Invoke-Pedido 'POST' "$Api/productos" '{"nombre":"Verificacion P12","precio":12.5}'
  $nuevo = Read-Cuerpo
  if ($nuevo.id) { $script:Creado = [string]$nuevo.id }
  $location = Get-Content $Cab | Where-Object { $_ -match '^location:' }
  if ($c -ne '201' -or -not $script:Creado -or $location -notmatch "/api/v1/productos/$($script:Creado)\s*$") { $ok = $false }
  $c1 = Invoke-Pedido 'PUT' "$Api/productos/$($script:Creado)" '{"nombre":"Verificacion P12","precio":13,"categoria":"oficina"}'
  $c2 = Invoke-Pedido 'PATCH' "$Api/productos/$($script:Creado)" '{"precio":14}'
  $parchado = Read-Cuerpo
  if ($parchado.precio -ne 14 -or $parchado.categoria -ne 'oficina') { $ok = $false }
  $c3 = Invoke-Pedido 'DELETE' "$Api/productos/$($script:Creado)"
  $c4 = Invoke-Pedido 'GET' "$Api/productos/$($script:Creado)"
  if ($c1 -ne '204' -or $c2 -ne '200' -or $c3 -ne '204' -or $c4 -ne '404') { $ok = $false }
  if ($c3 -eq '204') { $script:Creado = $null }
  Write-Resultado $ok "7. CRUD: POST $c + Location, PUT $c1, PATCH $c2, DELETE $c3, GET despues $c4"

  # 8. FHIR Medication
  $c = Invoke-Pedido 'GET' "$Api/medicamentos/med-001"
  $t = Get-Tipo
  $m = Read-Cuerpo
  $ok = $c -eq '200' -and $t -like 'application/fhir+json*' -and $m.resourceType -eq 'Medication' -and
    $m.id -eq 'med-001' -and $m.status -eq 'active' -and $m.code.text
  Write-Resultado $ok "8. GET /medicamentos/med-001 -> $c, $t, Medication"

  # 9. FHIR inexistente
  $c = Invoke-Pedido 'GET' "$Api/medicamentos/med-999"
  $t = Get-Tipo
  $oo = Read-Cuerpo
  $ok = $c -eq '404' -and $t -like 'application/fhir+json*' -and $oo.resourceType -eq 'OperationOutcome' -and
    $oo.issue[0].severity -eq 'error' -and $oo.issue[0].code -eq 'not-found' -and $oo.issue[0].diagnostics
  Write-Resultado $ok "9. GET /medicamentos/med-999 -> $c, OperationOutcome not-found"

  # 10. Canonico
  $c = Invoke-Pedido 'GET' "$Api/productos/$id/canonico"
  $can = Read-Cuerpo
  $internas = @('id', 'nombre', 'precio', 'categoria') | Where-Object { $can.PSObject.Properties.Name -contains $_ }
  $ok = $c -eq '200' -and $can.identificador -eq $id -and $can.denominacion -and
    $can.valorMonetario.moneda -eq 'USD' -and @($internas).Count -eq 0
  Write-Resultado $ok "10. GET /productos/$id/canonico -> $c, sin id/nombre/precio/categoria"
}
finally {
  if ($script:Creado) { $null = & curl.exe @($Base + @('-o', 'NUL', '-X', 'DELETE', "$Api/productos/$($script:Creado)")) }
  Remove-Item -Recurse -Force $Tmp -ErrorAction SilentlyContinue
}

Write-Output ''
Write-Output "Resultado: $($script:Pasa) PASS, $($script:Falla) FAIL"
if ($script:Falla -gt 0) { exit 1 } else { exit 0 }
