<p align="center">
  <img src="images/logo-leno.png" alt="LENO" width="280">
</p>

# Pantalla de Retiro con Fudo + Supabase

Pantalla de retiro de pedidos para locales gastronómicos que usan **Fudo**. Muestra en una TV qué turnos están en preparación y cuáles están listos para retirar, con un carrusel de promos. La cocina marca los pedidos desde un panel con usuario y contraseña.

Es la pantalla que usa **LENO Hamburguesería** en Portal Shopping (Tucumán). Podés hacer un fork y armar la tuya: el logo, las imágenes y los textos de LENO quedan como ejemplo para que los reemplaces.

- Un solo archivo HTML, sin build. Se publica gratis con GitHub Pages.
- Base y función en Supabase (alcanza el plan gratis para un local).
- Seguridad lista desde el día uno: la TV solo lee; escribir requiere usuario.

## Cómo funciona

```
Fudo ──(API)──> Función fudo-pedidos (Supabase) ──guarda──> tabla orders
                       ▲                                       │
                       │ "¿hay pedidos nuevos?" cada 8 s       │ tiempo real
                       │                                       ▼
                  TV (index.html, sin login) <──lee── turno, nombre, estado
                                                               ▲
              PC de cocina (mismo index.html → ruedita ⚙) ─────┘
              con usuario: marca "listo" y "retirado", edita promos
```

| Quién | Qué puede |
|---|---|
| La TV (cualquiera con el link) | Ver turno, nombre y estado de las últimas 12 h y las promos activas. Nada más. |
| El usuario del local | Ver todo, marcar pedidos, crear y editar promos. |
| La función | Traer pedidos de Fudo y guardarlos (usa la clave de servidor; nunca sale de Supabase). |

## Estructura del repo

| Archivo | Qué es |
|---|---|
| `index.html` | La pantalla (TV) y el panel de control, en un solo archivo |
| `config.js` | Los tres datos de tu proyecto (lo único que cambiás para usarlo) |
| `supabase/schema.sql` | Tablas, trigger y políticas de seguridad de la base |
| `supabase/functions/fudo-pedidos/` | Función que trae los pedidos de Fudo y los guarda |
| `images/` | Imágenes de las promos e ícono |
| `manifest.json` | Para instalar la pantalla como app |
| `tests/` | Pruebas automáticas |

## Qué necesitás

- Cuenta de **Fudo** con acceso a la API (API key y API secret).
- Cuenta de **Supabase** (gratis) y el [CLI de Supabase](https://supabase.com/docs/guides/cli).
- Cuenta de **GitHub**.
- Una TV o monitor con navegador para la pantalla, y una PC o celular para la cocina.

## Paso a paso

### 1. Fork
Hacé un fork de este repo en tu cuenta de GitHub y clonalo en tu PC.

### 2. Proyecto de Supabase
1. Creá un proyecto nuevo en Supabase.
2. **Authentication → Sign In / Providers:** apagá **"Allow new users to sign up"**. Si queda prendido, cualquiera puede crearse un usuario.
3. **Authentication → Users → Add user → Create new user:** creá el usuario del local (mail y contraseña **larga y única**). Ese usuario lo usan la cocina y quien edite las promos.

### 3. Base de datos
1. Abrí `supabase/schema.sql` y reemplazá `USUARIO_DEL_LOCAL@ejemplo.com` por el mail del paso anterior.
2. Pegalo completo en **SQL Editor** y ejecutalo.
3. La última consulta tiene que mostrar `politicas = 4` y `staff = 1`.

### 4. Función que trae los pedidos de Fudo
Desde la carpeta del repo:

```bash
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase secrets set FUDO_API_KEY=... FUDO_API_SECRET=...
supabase secrets set CORS_ORIGINS=https://TU_USUARIO.github.io
supabase functions deploy fudo-pedidos --no-verify-jwt
```

- `TU_PROJECT_REF` está en la URL de tu proyecto de Supabase.
- `CORS_ORIGINS` es el dominio donde vas a publicar la pantalla (sin la ruta). Si publicás en otro lado, poné ese dominio.
- `--no-verify-jwt` hace falta porque la TV llama sin usuario. La función no devuelve datos: solo `{"nuevos": N, "guardado": true}`.
- La función toma los pedidos **para llevar** (`TAKEAWAY`) de Fudo. Si tu local usa otro tipo de venta, ajustá `queryVentas()` en `supabase/functions/fudo-pedidos/index.ts`.

Para probarla, abrí `https://TU_PROJECT_REF.supabase.co/functions/v1/fudo-pedidos` en el navegador: tiene que responder `{"nuevos":...,"guardado":true}`.

### 5. Configuración de la pantalla
Editá `config.js` con los datos de **tu** proyecto (Supabase → Project Settings → API):

```js
window.PANTALLA_CONFIG = {
  supabaseUrl: 'https://TU_PROJECT_REF.supabase.co',
  supabaseKey: 'sb_publishable_...',   // la clave PUBLISHABLE, nunca la secret/service_role
  fudoFunctionUrl: 'https://TU_PROJECT_REF.supabase.co/functions/v1/fudo-pedidos'
};
```

### 6. Publicar
En tu repo de GitHub: **Settings → Pages → Deploy from a branch → `main` / root**. En un par de minutos la pantalla queda en `https://TU_USUARIO.github.io/NOMBRE_DEL_REPO/`.

### 7. Tu marca
- **Nombre y título:** buscá `LENO` en `index.html` (título de la pestaña, encabezado y panel).
- **Logo:** está embebido en `index.html` (imagen en base64 con `alt="LENO"`).
- **Colores:** variables CSS al principio de `index.html`.
- **Promos iniciales:** función `defaultPromosSeed()` en `index.html` e imágenes en `images/`. Después se manejan desde el panel.
- **Ícono de la app:** `images/icon-512.png` y `manifest.json`.
- **Tipografías (opcional):** la pantalla busca Morganite y Argentum Sans en una carpeta `fonts/` (no incluida, son fuentes con licencia propia). Si no están, usa Anton y Montserrat de Google Fonts sin romper nada.

## Uso diario
- **TV:** abrir el link y tocar la pantalla una vez para que pase a pantalla completa. No necesita login.
- **Cocina:** abrir el mismo link → ruedita ⚙ abajo a la izquierda → ingresar con el usuario del local (una sola vez; la sesión queda guardada). Desde ahí se marca "listo" y "retirado", se pueden cargar pedidos a mano y se manejan las promos.
- Los pedidos retirados se ocultan de la pantalla a los 10 minutos (con opción de deshacer mientras tanto). Quedan guardados en la base.
- Si la conexión en vivo se corta, la pantalla igual se refresca sola cada 60 segundos y avisa en pantalla si algo falla.

## Mantenimiento
- Los pedidos no se borran solos: la tabla crece poco (del orden de decenas de MB por año para un local con cientos de pedidos por día), muy por debajo del límite del plan gratis. Si alguna vez hace falta, se puede borrar historial viejo a mano desde el SQL Editor.
- Revisá de vez en cuando Supabase → Usage y los logs de la función (Edge Functions → fudo-pedidos → Logs).

## Pruebas
```bash
node --test tests/*.test.mjs                                                     # página
deno test --allow-env --allow-net supabase/functions/fudo-pedidos/index_test.ts  # función
```

## Seguridad
- `config.js` solo lleva la clave **publishable**, que es pública por diseño. La protección la dan las políticas de `supabase/schema.sql`.
- La clave de servidor y las credenciales de Fudo van **solo** como secretos de Supabase (`supabase secrets set`), nunca en el repo.
- **Nombres de clientes:** si en Fudo cargan el nombre del cliente, se muestra en la TV y queda visible sin login durante 12 horas. Si no querés mostrarlo, no lo cargues en Fudo o ajustá la pantalla.
- Activá la verificación en dos pasos en Supabase y GitHub.
- En tu repo, protegé la rama `main` (Settings → Rules → Rulesets: exigir PR y bloquear force push).
- Revisá de vez en cuando el consumo en Supabase → Usage.
- Si encontrás una falla de seguridad en este repo, avisá en privado al dueño del repo; por favor no la publiques en un issue.

## Agradecimientos

- **Cristian Albarez**: por detectar y reportar de forma responsable un problema de seguridad, que permitió reforzar el proyecto.

## Licencia
[MIT](LICENSE). Podés usarlo, modificarlo y compartirlo libremente, manteniendo el aviso de autoría.
