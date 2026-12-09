# HANDOFF — leno-portal-shopping
Este archivo es solo para agregar: no se edita ni se borra lo anterior. Cada entrada nueva va al final.

## 29/10/2026 — LunAI (Grok Bot)
1. **Auditoría de logs.** El exceso de cuota venía de dos `console.log` de diagnóstico en `fudo-pedidos`: el bloque DIAGNOSTICO TEMPORAL y `FUDO_RAW_SAMPLE`. Estaban activos desde el 17/08.
2. **Paso 1, aprobado.** Se desplegó la versión 11 de `fudo-pedidos` sin esos logs y con `--no-verify-jwt`, a las 11:02. Se verificó que responde 200, que no hay 401 ni 500, que la pantalla está OK y que el upsert de `orders` sigue funcionando.
3. **Medición.** Hay una medición única programada para el 30/10 a las 10:00, que compara los logs contra la base de unos 42 MB por día.
4. **Promo Bucket, aprobada (opción 2).** La imagen apuntaba a `bucket-24500.jpg`, que ya no existía. Se corrigió el `image_url` a `./images/bucket-24000.jpg` y el precio sigue en $24.500.
5. **Promo LEN IT Burger, aprobada.** Ramiro subió `images/lenit-16800.jpeg` y se insertó la promo `p-lenit`:
   - precio $16.800 y tag «Stock limitado»;
   - destacada, activa y con imagen completa (full_image);
   - la imagen responde 200.

**Próximo paso:** revisar el resultado de la medición del 30/10 y decidir si se hace el paso 2.

## 30/10/2026 — Bridge (Grok Bot)
1. Subidas del 28/10 sin nota previa: se reemplazó la imagen de la promo Bucket (commits 40e0b33 y a052eab).
2. Es la imagen que usa la promo Bucket desde la corrección del 29/10 (punto 4 de la nota anterior).
3. No se tocó código, datos ni la base.

## 22/11/2026 — fudo-pedidos en el repo, con timeout y 503 (sin deploy)
El código v11 quedó versionado y se propuso, sin desplegar, timeout de login 8 s y ventas 10 s, un log JSON de error como máximo una vez por minuto, y respuesta 503 `fudo_no_disponible` en lugar del texto crudo de Fudo. La pantalla ya ignora cualquier status que no sea 200 (`pollFudoOrders`). Vuelta atrás: redeploy del código v11.

## 09/12/2026 — Claude (seguridad, etapa 1 de 5)
1. Se recibió un aviso externo de fallas de seguridad en la pantalla. Se verificó contra el código y la base: son reales.
2. Etapa 1 (este PR): esc() escapa comillas, las imágenes solo aceptan https o images/, y los ids de los botones del panel se limpian. Pruebas en tests/xss.test.mjs.
3. No se tocó la base, la función ni producción.
**Pendiente:** etapa 2 (la función guarda los pedidos y la TV solo lee), etapa 3 (login en el panel para la PC de cocina; la TV sigue sin login), etapa 4 (políticas RLS nuevas, fuera de horario), etapa 5 (repo, 2FA y accesos de bots).
**Sigue:** Claude, con OK de Ramiro en cada etapa.
