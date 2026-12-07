#!/usr/bin/env bash
# Semana 12: 10 comprobaciones PASS/FAIL de JSON-LD, HAL, FHIR, modelo canónico y CRUD.
#
# Uso:  bash scripts/verificar-semantica.sh [URL_BASE]
#       URL_BASE por defecto http://localhost:3000 (sin /api/v1).
#       Ej.: bash scripts/verificar-semantica.sh https://ajrm18-p12-semantica-api.onrender.com
#
# Requisitos: curl y node (para leer JSON sin depender de jq).
# Crea un producto de prueba en la comprobación 7 y lo borra al terminar (también si algo falla).
# Código de salida: 0 si las 10 pasan, 1 si alguna falla.
set -u

BASE="${1:-http://localhost:3000}"
BASE="${BASE%/}"
API="$BASE/api/v1"
TMP="$(mktemp -d "${TMPDIR:-${TEMP:-.}}/p12-verificar.XXXXXX")"
CURL=(curl -s --max-time 90)
PASA=0
FALLA=0
CREADO=""

limpiar() {
  [ -n "$CREADO" ] && "${CURL[@]}" -o /dev/null -X DELETE "$API/productos/$CREADO"
  rm -rf "$TMP"
}
trap limpiar EXIT

resultado() { # $1 = 0 ok, $2 = texto
  if [ "$1" -eq 0 ]; then PASA=$((PASA + 1)); echo "PASS  $2"; else FALLA=$((FALLA + 1)); echo "FAIL  $2"; fi
}

# pedir METODO URL [cuerpo] -> deja el cuerpo en $TMP/cuerpo y las cabeceras en $TMP/cab; imprime el código.
pedir() {
  local args=(-o "$TMP/cuerpo" -D "$TMP/cab" -w '%{http_code}' -X "$1" "$2")
  [ $# -ge 3 ] && args+=(-H 'Content-Type: application/json' -d "$3")
  local c
  c="$("${CURL[@]}" "${args[@]}")"
  printf '%s\n' "${c:-000}"
}

tipo() { grep -i '^content-type:' "$TMP/cab" | tail -1 | cut -d' ' -f2- | tr -d '\r'; }

# js 'expresión con c (el cuerpo parseado)' -> imprime el resultado; falla si la expresión no es verdadera.
js() { node -e "const c=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const r=($1);if(!r)process.exit(1);if(r!==true)console.log(r)" "$TMP/cuerpo" 2>/dev/null; }

echo "Verificando $API"
echo "(Render Free puede tardar 30-60 s en despertar en la primera petición)"
echo

# 1. health
c=$(pedir GET "$API/health")
[ "$c" = 200 ] && js "c.status==='ok'" >/dev/null
resultado $? "1. GET /health -> $c"

# Se toma un producto que exista (el primero de la colección), sin suponer que es el id 1 (R26).
pedir GET "$API/productos" >/dev/null
ID=$(js "c._embedded.productos[0] && String(c._embedded.productos[0].id)")
ID="${ID:-1}"
cp "$TMP/cuerpo" "$TMP/coleccion" 2>/dev/null; cp "$TMP/cab" "$TMP/cab-coleccion" 2>/dev/null

# 2. JSON-LD
c=$(pedir GET "$API/productos/$ID/ld+json")
t=$(tipo)
[ "$c" = 200 ] && [[ "$t" == application/ld+json* ]] &&
  js "c['@context']==='https://schema.org' && c['@type']==='Product' && typeof c.offers.price==='number' && c.offers.priceCurrency==='USD' && /^https?:\/\//.test(c['@id'])" >/dev/null
resultado $? "2. GET /productos/$ID/ld+json -> $c, $t, @context, @type Product, price, priceCurrency USD"
ID_LD=$(js "c['@id']")

# 3. JSON-LD de un id inexistente
c=$(pedir GET "$API/productos/2147483647/ld+json")
t=$(tipo)
[ "$c" = 404 ] && [[ "$t" == application/json* ]]
resultado $? "3. GET /productos/2147483647/ld+json -> $c ($t)"

# 4. HAL detalle
c=$(pedir GET "$API/productos/$ID")
t=$(tipo)
[ "$c" = 200 ] && [[ "$t" == application/hal+json* ]] &&
  js "c._links.self.href && c._links.coleccion.href && c._links['ld+json'].href" >/dev/null
resultado $? "4. GET /productos/$ID -> $c, $t, _links.self, coleccion y ld+json"
cp "$TMP/cuerpo" "$TMP/detalle" 2>/dev/null

# 5. HAL colección
cp "$TMP/coleccion" "$TMP/cuerpo" 2>/dev/null; cp "$TMP/cab-coleccion" "$TMP/cab" 2>/dev/null
t=$(tipo)
[[ "$t" == application/hal+json* ]] &&
  js "Array.isArray(c._embedded.productos) && c._links.self.href && c._embedded.productos.every(p=>p._links.self.href)" >/dev/null
resultado $? "5. GET /productos -> $t, _embedded.productos con self, _links.self"

# 6. Todos los href navegables (GET) responden 200 y el @id coincide con el self
cp "$TMP/detalle" "$TMP/cuerpo" 2>/dev/null
HREFS=$(js "Object.values(c._links).filter(e=>!e.method||e.method==='GET').map(e=>e.href).join('\n')")
cp "$TMP/coleccion" "$TMP/cuerpo" 2>/dev/null
HREFS="$HREFS
$(js "[c._links.self.href, ...c._embedded.productos.map(p=>p._links.self.href)].join('\n')")"
malos=""
n=0
while IFS= read -r h; do
  [ -z "$h" ] && continue
  n=$((n + 1))
  c=$("${CURL[@]}" -o /dev/null -w '%{http_code}' "$h")
  [ "$c" = 200 ] || malos="$malos $h=$c"
done <<<"$HREFS"
cp "$TMP/detalle" "$TMP/cuerpo" 2>/dev/null
SELF=$(js "c._links.self.href")
[ -z "$malos" ] && [ "$n" -ge 5 ] && [ "$SELF" = "$ID_LD" ] && [[ "$SELF" == "$API/productos/$ID" ]]
resultado $? "6. $n href seguidos -> 200${malos:+ (fallan:$malos)}; @id == _links.self == $SELF"

# 7. CRUD sigue funcionando
ok=0
c=$(pedir POST "$API/productos" '{"nombre":"Verificacion P12","precio":12.5}')
CREADO=$(js "String(c.id)")
[ "$c" = 201 ] && [ -n "$CREADO" ] && grep -qi "^location: /api/v1/productos/$CREADO" "$TMP/cab" || ok=1
c1=$(pedir PUT "$API/productos/$CREADO" '{"nombre":"Verificacion P12","precio":13,"categoria":"oficina"}')
c2=$(pedir PATCH "$API/productos/$CREADO" '{"precio":14}')
js "c.precio===14 && c.categoria==='oficina'" >/dev/null || ok=1
c3=$(pedir DELETE "$API/productos/$CREADO")
c4=$(pedir GET "$API/productos/$CREADO")
[ "$c1" = 204 ] && [ "$c2" = 200 ] && [ "$c3" = 204 ] && [ "$c4" = 404 ] || ok=1
[ "$c3" = 204 ] && CREADO=""
resultado $ok "7. CRUD: POST 201 + Location, PUT $c1, PATCH $c2, DELETE $c3, GET después $c4"

# 8. FHIR Medication
c=$(pedir GET "$API/medicamentos/med-001")
t=$(tipo)
[ "$c" = 200 ] && [[ "$t" == application/fhir+json* ]] &&
  js "c.resourceType==='Medication' && c.id==='med-001' && c.status==='active' && c.code.text" >/dev/null
resultado $? "8. GET /medicamentos/med-001 -> $c, $t, Medication"

# 9. FHIR inexistente -> OperationOutcome
c=$(pedir GET "$API/medicamentos/med-999")
t=$(tipo)
[ "$c" = 404 ] && [[ "$t" == application/fhir+json* ]] &&
  js "c.resourceType==='OperationOutcome' && c.issue[0].severity==='error' && c.issue[0].code==='not-found' && c.issue[0].diagnostics" >/dev/null
resultado $? "9. GET /medicamentos/med-999 -> $c, OperationOutcome not-found"

# 10. Modelo canónico sin claves internas
c=$(pedir GET "$API/productos/$ID/canonico")
[ "$c" = 200 ] &&
  js "c.identificador==='$ID' && c.denominacion && c.valorMonetario.moneda==='USD' && typeof c.valorMonetario.monto==='number' && !['id','nombre','precio','categoria'].some(k=>k in c)" >/dev/null
resultado $? "10. GET /productos/$ID/canonico -> $c, sin id/nombre/precio/categoria"

echo
echo "Resultado: $PASA PASS, $FALLA FAIL"
[ "$FALLA" -eq 0 ]
