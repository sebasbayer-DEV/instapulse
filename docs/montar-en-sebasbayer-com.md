# Montar InstaPulse en sebasbayer.com/instapulse

Arquitectura elegida el 2026-08-03. **No se mueve nada a Netlify y no se
borra nada**: la app sigue corriendo en Railway, con su Volume intacto.

```
  sebasbayer.com/instapulse/*  ──proxy Netlify──►  Railway (interfaz, HTML+JS)
  api.sebasbayer.com/api/*     ──directo────────►  Railway (datos)
```

## Por qué la API va por fuera del proxy

El proxy de Netlify **corta a los 26 segundos**
([docs](https://docs.netlify.com/routing/redirects/rewrites-proxies/)). Una
búsqueda del Viral Radar tarda entre 30 y 90 segundos porque le consulta al
proveedor de datos y transcribe. Si los datos pasaran por Netlify, el radar
—lo que mejor funciona hoy— fallaría siempre con un timeout que además parece
un bug de la app.

Los archivos de la interfaz sí pasan por el proxy: son estáticos y se
resuelven en milisegundos.

Que la interfaz y la API queden en orígenes distintos no rompe la sesión: la
autenticación viaja en headers (`X-IG-Access-Token`), no en cookies, y el
backend ya tiene CORS abierto.

## 1. DNS (en Netlify, donde está el dominio)

Dos registros, para que `api.sebasbayer.com` apunte a Railway:

| Tipo  | Nombre                | Valor                                                                       |
|-------|-----------------------|-----------------------------------------------------------------------------|
| CNAME | `api`                 | `zhl94txr.up.railway.app`                                                     |
| TXT   | `_railway-verify.api` | `railway-verify=f4cbe979031d276c3c9b780760bd61552b5256d07f1a7aaaa43860b89565e4ec` |

El TXT es la verificación de propiedad; sin él Railway no emite el
certificado. Propaga en minutos, aunque formalmente puede tardar hasta 72 h.

## 2. Rewrite (en el repo de la web personal, NO en este)

En `netlify.toml`, en la raíz del sitio:

```toml
# InstaPulse: la interfaz se sirve desde Railway sin cambiar la URL.
# El :splat conserva el resto de la ruta y quita el prefijo /instapulse,
# que es justo lo que espera el servidor del otro lado.
[[redirects]]
  from = "/instapulse/*"
  to = "https://instapulse-production.up.railway.app/:splat"
  status = 200
  force = true

# Sin esto, entrar a /instapulse (sin barra) da 404.
[[redirects]]
  from = "/instapulse"
  to = "https://instapulse-production.up.railway.app/"
  status = 200
  force = true
```

Si el sitio usa `_redirects` en vez de `netlify.toml`, el equivalente es:

```
/instapulse/*  https://instapulse-production.up.railway.app/:splat  200!
/instapulse    https://instapulse-production.up.railway.app/        200!
```

El mismo patrón sirve para lo que sigas montando (`/conferencias`, etc.):
cada proyecto vive donde le convenga y el dominio los unifica.

## 3. Variables (en Railway, las hago yo por CLI cuando el DNS resuelva)

```bash
railway variables --set "VITE_API_BASE=https://api.sebasbayer.com" \
                  --set "META_OAUTH_REDIRECT_URI=https://sebasbayer.com/instapulse/"
```

- `VITE_API_BASE` es de **build**: el cliente la compila adentro. Por eso hay
  que redesplegar después de ponerla, no alcanza con reiniciar.
- Mientras no esté, el build sigue usando rutas relativas y **el dominio de
  Railway funciona igual que hoy**. Esa es la red de seguridad: si algo del
  dominio propio falla, `instapulse-production.up.railway.app` sigue en pie.

## 4. Facebook Login

En la app de Meta → Facebook Login → *Valid OAuth Redirect URIs*, agregar:

```
https://sebasbayer.com/instapulse/
```

Con la barra final, igual que el valor de `META_OAUTH_REDIRECT_URI`. Conviene
**dejar también la de Railway** en la lista: si alguna vez hay que entrar por
el dominio de respaldo, el login tiene que seguir andando.

## Orden de ejecución

1. Agregar los dos registros DNS (paso 1).
2. Esperar a que `api.sebasbayer.com` responda — se verifica con
   `curl -s https://api.sebasbayer.com/api/diag/persistencia`.
3. Recién ahí poner las variables y redesplegar (paso 3). Si se ponen antes,
   la app queda apuntando a un dominio que todavía no resuelve.
4. Agregar el rewrite en la web (paso 2) y la URI en Meta (paso 4).
