# Pruebas de base de datos (esquema ceo)

Corren las migraciones reales 0013–0018 en un Postgres local con un «shim» mínimo de Supabase
y verifican el aislamiento entre usuarios (RLS). No tocan ningún proyecto de Supabase.

```bash
# requiere un Postgres local; METIS_PG_TEST apunta a una base vacía de prueba
METIS_PG_TEST="postgresql://postgres@localhost:5432/postgres" npx vitest run src/lib/ceo/db-rls.it.test.ts
```

Sin `METIS_PG_TEST` la prueba se omite (así corre en CI sin base).

## Respaldo de MÊTIS 2.0

`src/lib/ceo/metis2/respaldo.it.test.ts` corre `docs/sql/metis2_respaldo.sql` sobre las migraciones 0013–0023 y comprueba que
copia a todos los jugadores, que se puede repetir, que ningún navegador lee la copia, que no cambia partidas y que el bloque
de recuperación devuelve la partida guardada. Se corre igual y también se omite sin `METIS_PG_TEST`:

```bash
METIS_PG_TEST="postgresql://postgres@localhost:5432/postgres" npx vitest run src/lib/ceo/metis2/respaldo.it.test.ts
```

## Espacio de consultoría (migración 0032)

`consulting_test.sql` corre sobre el shim y las migraciones 0001–0032, dentro de una transacción que se deshace al final.
Crea dos empresas y nueve personas y verifica el aislamiento del espacio de consultoría: un consultor sin asignación y un
miembro del cliente no ven nada; asignar no crea membresía; el aprobador sólo ve versiones enviadas y evidencia compartida;
nadie valida lo que envió; publicar exige aprobación y permiso, no duplica, detecta conflictos y sólo toca a la empresa del encargo.
Imprime `OK: consulting`.

```bash
psql -v ON_ERROR_STOP=1 -d PRUEBA -f app/supabase/tests/consulting_test.sql
```

La reversa está en `docs/sql/0032_revertir.sql` (una transacción; quita sólo las tablas y funciones `cw_*`).

`prospectos_test.sql` corre sobre el shim y las migraciones 0001–0033, dentro de una transacción que se deshace al final.
Verifica que un lead nuevo del Índice crea su prospecto; que repetirlo (mismo correo y empresa, sin importar mayúsculas ni
espacios) no duplica y guarda el resultado anterior; que un lead raro nunca impide guardar; que anónimos, clientes y
consultores sin permiso no ven ni escriben nada; que el administrador sí; y que la función del disparador no se puede llamar.
Imprime `OK: prospectos`. La reversa está en `docs/sql/0033_revertir.sql` (no toca la tabla de leads).

## Paquete de alineación (migración 0034)

`alignment_test.sql` corre sobre el shim y las migraciones 0001–0034, dentro de una transacción que se deshace al final.
Crea dos empresas y ocho personas y verifica las reglas del paquete (catálogo sin duplicados, cada indicador nuevo con
alcance, Owner y fuente, scorecards al 100 % con metas en orden según la dirección); que un consultor sin asignación, un
miembro del cliente y otra empresa no ven nada; que el aprobador sólo ve lo enviado; que un colaborador sin permiso no
publica; que el conflicto se detecta; que publicar escribe en el portal sin duplicar ni borrar, deja los scorecards en
borrador y no toca uno ya enviado; que una segunda versión actualiza sin duplicar; y que el Blueprint sigue igual.
Imprime `OK: alignment`.

```bash
psql -v ON_ERROR_STOP=1 -d PRUEBA -f app/supabase/tests/alignment_test.sql
```

La reversa está en `docs/sql/0034_revertir.sql` (una transacción; deja la base igual que con 0033 y conserva lo ya
publicado al portal).

## Presentaciones por etapa (migración 0035)

`decks_test.sql` corre sobre el shim y las migraciones 0001–0035, dentro de una transacción que se deshace al final.
Crea dos empresas y siete personas y verifica que sólo el equipo del encargo crea y ve presentaciones; que un consultor
sin asignación, la dueña del cliente, otra empresa y un anónimo no; que la fotografía no lleva notas, entrevistas,
transcripciones, evidencia privada, hallazgos no incluidos ni nombres de quien respondió el Índice; que sólo toma el
Blueprint aprobado; que una versión guardada no cambia; que las versiones suben de uno en uno; que nadie la edita a mano;
que sólo el líder la borra; que una etapa no contratada se rechaza; y que no toca nada del portal. Imprime `OK: decks`.

```bash
psql -v ON_ERROR_STOP=1 -d PRUEBA -f app/supabase/tests/decks_test.sql
```

La reversa está en `docs/sql/0035_revertir.sql` (una transacción; deja la base igual que con 0034).

## Presentaciones: edición, validación y compartir (migración 0036)

`decks_d3_test.sql` corre sobre el shim y las migraciones 0001–0036, dentro de una transacción que se deshace al final.
Verifica que sólo el equipo edita y sólo textos (no cifras, listas ni la fotografía); que nadie cambia ediciones ni estado
a mano; que el cliente no ve borradores; que la aprobadora ve lo enviado, pide cambios con comentario obligatorio y aprueba;
que lo enviado o aprobado no se edita ni se borra; que sólo el líder comparte, sólo lo aprobado y sólo con personas
activas de la empresa; que quien la recibe sólo ve esa versión, no ve validaciones y deja de verla al darse de baja o al
quitarle el acceso; que duplicar copia fotografía, fecha y ediciones; que otra empresa, un consultor sin asignación y un
anónimo no ven nada; que todo queda en la bitácora; y que no toca el portal. Imprime `OK: decks D3`.

```bash
psql -v ON_ERROR_STOP=1 -d PRUEBA -f app/supabase/tests/decks_d3_test.sql
```

La reversa está en `docs/sql/0036_revertir.sql` (deja la base igual que con 0035; se verificó con una huella de funciones,
permisos, políticas, columnas y restricciones antes y después).

## Métis Intelligence (migración 0037)

`ai_test.sql` corre sobre el shim y las migraciones 0001–0037, dentro de una transacción que se deshace al final.
Crea dos empresas y siete personas y verifica que la IA arranca apagada (global y por empresa); que sólo la dueña del
portal o el administrador (con nota de cómo autorizó el cliente) la encienden; que sólo el equipo del encargo consulta y
ve resultados; que otra empresa, un consultor sin asignación, la dueña y un anónimo no; que el contexto sale sólo del
encargo, sin notas privadas, sin nombres de quien respondió el Índice y sin nombres de entrevistados; que sin material se
abstiene sin cobrar; que hay una consulta a la vez; los topes por empresa, globales y por persona; que nadie escribe
resultados ni gasto a mano (sólo el servidor con la llave de servicio); que la decisión del consultor queda registrada;
que apagar corta al momento; y que no toca el portal. Imprime `OK: IA`.

```bash
psql -v ON_ERROR_STOP=1 -d PRUEBA -f app/supabase/tests/ai_test.sql
```

La reversa está en `docs/sql/0037_revertir.sql` (deja la base igual que con 0036; se verificó con la huella de funciones,
permisos, políticas, columnas y restricciones antes y después).

## Presentaciones comerciales e IA en presentaciones (migración 0038)

`decks_d4_test.sql` corre sobre el shim y las migraciones 0001–0038, dentro de una transacción que se deshace al final.
Verifica que sólo el administrador mêtis ve y usa pitches y propuestas guardadas; que la fotografía no lleva correo,
consentimiento ni notas internas; las validaciones de ediciones, notas y alcance (sin campo de precio); que la IA de pitches
arranca apagada, cobra al presupuesto mêtis y no a una empresa, permite una consulta a la vez, ajusta al costo real y se
corta con tope 0; que sólo el servidor cierra consultas; que sólo una versión revisada da enlace; que el enlace público no
regresa notas ni datos de contacto, vence, se revoca y cuenta vistas; que sólo se borran borradores; que las notas del
presentador de consultoría no las ve el cliente; que la IA en consultoría necesita la autorización de la empresa y sólo
cobra a esa empresa; que un error no cobra; que lo enviado a validación no recibe IA; y que todo queda en la bitácora.
Imprime `OK: decks D4`.

```bash
psql -v ON_ERROR_STOP=1 -d PRUEBA -f app/supabase/tests/decks_d4_test.sql
```

La reversa está en `docs/sql/0038_revertir.sql` (una transacción; devuelve lo reservado de consultas en curso y deja la base
igual que con 0037; se verificó con la huella de funciones, permisos, políticas, columnas y restricciones antes y después).

