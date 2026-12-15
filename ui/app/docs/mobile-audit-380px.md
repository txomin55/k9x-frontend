# Auditoría móvil a 380px — k9x.vercel.app

Fecha: 2026-12-15
Método: la app cargada en un iframe de 380px de ancho (~823px de alto), con la barra de scroll oculta como en un móvil, sesión iniciada como organizador.

Conclusión: las listas muestran muy poca información por pantalla. Además, el pin de la clasificación puede bloquear la página.

---

# Parte 1 — Problemas generales

## G1. Las tarjetas de lista desperdician espacio

Elementos por pantalla (~823px de alto):

| Pantalla | Lista | Tabla |
|---|---|---|
| Clasificación | **~2,5** | ~9,5 |
| Trials (139 pruebas) | ~1,7 (~52.000px de scroll) | ~7 |
| All dogs | ~3 | ~10 |
| My competitions | ~2,5 (~53.000px de scroll) | ~12 (filas de 39px) |
| My judges | ~5 | ~10 (filas de 57px) |
| My dogs | ~3 | ~10 (filas de 57px) |
| Pruebas de una competición (organizador) | ~2,3 (tarjetas de 194px) | ~11 (filas de 39px) |
| Eventos de una prueba (organizador) | ~2,6 (tarjetas de 206px) | ~11 (filas de 49px) |
| Jueces del evento (organizador) | ~3 (tarjetas de 107px) | ~10 (filas de 37px) |
| Ejercicios del evento (organizador) | ~3 (tarjetas de 85–128px) | 10 de 10 (filas de 37px) |
| Competidores del evento (organizador) | **~1,7** (tarjetas de 227px) | **~6** (filas de 57px) |
| Rankings del evento | ~11 ✅ | – |

Las cifras de pruebas, eventos y jueces en tabla son una proyección a partir de la altura de fila: en la World Cup 2026 solo hay 2 pruebas, 3 eventos y 4 jueces, y caben todos en pantalla.

En todas las pantallas del organizador, la tabla **oculta columnas (ancho 0)**: Handler en competidores, Tags y Judges en ejercicios, Email en jueces.

La vista de **Rankings del evento** usa filas de ~40px y muestra ~11 por pantalla sin dejar de parecer una lista. Es el modelo a seguir.

## G2. Tabla por defecto: no

La tabla tampoco funciona bien en móvil:

- Las columnas estrechas hacen que los nombres ocupen 2 o 3 líneas.
- Algunas columnas dan scroll horizontal (Trials) o se ocultan (Handler en los competidores del evento).
- Otras gastan espacio en un dato mínimo: Country ocupa 79px para una bandera y K9X 128px para un número de 3 cifras.
- Se pierde información: guía, raza, notas.

Lo que hay que hacer es una **lista densa**: tarjetas de 1 o 2 líneas, tocables enteras, con la información clave en línea.

## G3. Botones de pie de tarjeta

"+ Info", "See details", "Scores" y "Delete/Edit" ocupan ~50px por tarjeta. Mejor que toda la tarjeta sea tocable y que las acciones secundarias vayan en un menú "⋯".

En My judges y My dogs, el botón **Delete** rojo es la acción principal de cada tarjeta. Es peligroso y ocupa sitio.

## G4. Demasiado contenido encima de la lista

- Breadcrumb, línea de info, "Last updated" y colapsables de contexto suman 130–320px según la página.
- Los filtros siempre abiertos ocupan ~150px.
- Propuesta: filtros plegados con un chip que resuma lo activo, y una cabecera que se encoja al hacer scroll.

## G5. Formatos de fecha mezclados

- `10/24/2026` (formato EE. UU.) en los listados.
- `2026-06-24` en la info de la prueba y en la de la competición.
- Los rangos de un solo día salen como "12/12/2026 - 12/12/2026".
- Propuesta: un único formateador según el idioma, y mostrar una sola fecha si el día es el mismo.

## G6. Botones flotantes

- El "+" de las listas de My tapa contenido.
- El de descarga del evento tapa el botón "Scores".
- La lista necesita un espacio inferior igual a la altura del botón flotante más el selector de vista.

## G7. Menú lateral

- Tiene dos botones de cerrar (la hamburguesa convertida en X y otra "x" dentro).
- No incluye Methodology ni Collections.

## G8. Textos

- Aparecen "+Info" y "+ Info" mezclados.
- Cuando no hay descripción, la etiqueta "Description" se muestra sin valor.

---

# Parte 2 — Por página

## Inicio `/`

- Sin problemas graves a 380px.

## Trials `/stages`

- **Lista:** ~1,7 pruebas por pantalla. Cada tarjeta (~380px) muestra todos los eventos con su botón de clasificación, y además "+ Info".
- **Tabla:**
  - Mide 391px dentro de una caja de 348px, así que hay scroll horizontal y el chevron queda cortado.
  - La columna Country (79px) solo muestra una bandera.
- **Filtros:** al recargar, el rango de fechas vuelve al de por defecto, en el que solo hay 1 prueba. No está comprobado si también pasa navegando dentro de la app.
- **Propuesta:** una fila compacta por prueba (bandera, nombre, fecha, nº de eventos), con los eventos desplegables.

## Info de la prueba `/stages/:id/info`

- Cada evento ocupa una tarjeta de ~275px (clasificación, "Competitors enrolled" y "See rankings").
- Las fechas van en ISO (`2026-06-24 - 2026-06-27`).
- **Competidores inscritos:** el "(" de la raza sale en negrita pegado al nombre del perro y la raza pasa a la línea siguiente. Cada competidor ocupa ~74px.

## Clasificación `/stages/:id/events/:eventId/classification`

- **Bug crítico: el pin.**

  | Pins | Qué pasa |
  |---|---|
  | 1 | La tarjeta pineada (~270px) se queda fija arriba y la zona que scrollea se queda en ~280px (~5 filas). |
  | 2 | La tabla scrollea dentro de una caja de **60px**. |
  | 3 | La tabla mide **2px**, el tercer pin sale cortado y **la página no scrollea en ningún sitio**. |

  - Los pins se guardan al recargar, así que el usuario se queda atascado.
  - Causa: los pins se muestran como tarjetas completas en una zona fija sin scroll. Solo scrollean `atom-table__scroller` / `obdx-clf__list`, con la altura que les sobra.
  - Arreglo:
    - Pins como filas compactas.
    - Bloque "Pineados (N)" plegable, con altura máxima (~35%) y scroll propio.
    - La tarjeta grande solo al tocar.
- **Lista:**
  - Tarjetas de ~246px más el margen: ~2,5 perros por pantalla, ~10.000px para 39 perros.
  - Cada tarjeta tiene ~30px vacíos debajo de "See detail".
- **Tabla:** ~9,5 perros por pantalla, pero la columna Dog mide ~110px, así que los nombres ocupan 2 o 3 líneas. No aparecen el guía ni las notas.
- **"See detail":**
  - Se corta la tercera columna de juez (scroll horizontal interno).
  - Los nombres de ejercicio ocupan 3 líneas.
  - La cabecera del bloque dice "Close".
- **"Last updated 01/01/1970, 01:00"** cuando todavía no hay puntuaciones (Obediencia 12/12/2026, Grado 1).
- **Contexto:** breadcrumb, "Last updated" y colapsable de la prueba suman ~130px fijos encima de la lista.
- **Propuesta de tarjeta compacta (~70px):**
  - Línea 1: posición, bandera, perro en una línea, total y calificación.
  - Línea 2: guía y una tira de 10 chips de nota pequeños.
  - El detalle se abre tocando la tarjeta.
  - Resultado: unos 9 perros por pantalla con más información que la tabla.

## Rankings del evento `/stages/:id/events/:eventId/rankings`

- ✅ Lista densa (~11 por pantalla). Es el modelo para el resto.
- El título grande "Event rankings" ocupa ~80px.
- El breadcrumb ("Rankings > Countries classification") no dice de qué prueba es.
- No se ven banderas.
- El campo "Criterion" no tiene ninguna pista de para qué sirve.

## All dogs `/dogs`

- **Lista:** ~3 perros por pantalla. El botón "See details" ocupa ~50px por tarjeta, cuando podría tocarse la tarjeta entera.
- **Tabla:**
  - La columna K9X mide 128px para un número de 3 cifras.
  - No muestra ni el guía ni la raza.
  - Las filas de 56px tienen mucho espacio vacío.
- Los filtros abiertos ocupan ~150px.

## Ficha del perro `/dogs/:identification`

- **Abre ya scrolleada**: el título se ve cortado.
- **Bio:** 10 campos en formato etiqueta-encima-del-valor ocupan ~600px. Se podrían mostrar en 2 columnas o como pares etiqueta-valor en una línea.

## My competitions `/my/competitions`

- ~2,5 competiciones por pantalla, ~53.000px de scroll.
- Las pruebas de un solo día salen como "12/12/2026 - 12/12/2026".
- El botón "+" flotante tapa contenido.
- **Tabla:** ~12 por pantalla (filas de 39px; las de nombre largo, de 56px). Solo hay dos columnas: Name (270px) y Status (76px). Sin fecha ni país.

## Detalle de la competición `/my/competitions/:id`

- Cuando no hay descripción, la etiqueta "Description" se muestra sin valor.
- La tarjeta de la prueba (~194px) solo dice "Events: N" y tiene un "+Info".
- **Lista:** ~2,3 pruebas por pantalla. Antes de la lista hay ~294px de cabecera.
- **Tabla:** filas de 39px (~11 por pantalla). Solo hay dos columnas, Name (199px) y Status (147px). Sin fechas.

## Detalle de la prueba (organizador) `/my/competitions/:id/stages/:stageId`

- Cada evento ocupa una tarjeta de ~206px con nombre, estado, logo y "+Info". No muestra ni el número de competidores.
- **Lista:** ~2,6 eventos por pantalla.
- **Tabla:** filas de 49px (~11 por pantalla). Columnas: Name (144px), Status (101px) y Disc. (101px). Tampoco muestra el número de competidores.

## Detalle del evento (organizador) `/my/competitions/:id/stages/:stageId/events/:eventId`

Medido en Qualification 1 de la Ob World Cup 2026 (39 competidores, 4 jueces, 10 ejercicios).

- Antes de la lista hay **~340–380px de cabecera**, casi media pantalla: breadcrumb (2 líneas), estado, logo, categoría, grado, fecha límite, comisario, premios, pestañas y "Accept pending".
- **Pestaña Judges:**
  - Lista: tarjetas de 107px, ~3 por pantalla.
  - Tabla: filas de 37px (~10 por pantalla), pero la columna Email se oculta (ancho 0) y solo queda el nombre.
- **Pestaña Exercises:**
  - Lista: tarjetas de 85–128px (el nombre del ejercicio y los jueces en una rejilla de 2 columnas), ~3 por pantalla.
  - Tabla: caben los 10 en filas de 37px, pero las columnas Tags y **Judges** se ocultan (ancho 0). Se pierde qué juez puntúa cada ejercicio.
- **Pestaña Competitors:**
  - Lista: tarjetas de **227px**, **~1,7 por pantalla**. Solo una se ve entera.
    - El título de la tarjeta es el guía en vez del perro.
    - Los datos van como "Dog: …", "Origin: …", "Team: …", uno por línea.
    - No se ven ni el orden de salida ni el estado de la puntuación.
    - El botón "Scores" va en su propio pie de tarjeta.
  - Tabla: filas de 57px, **~6 por pantalla**, por la cabecera enorme. La columna Handler se oculta (ancho 0).
- El botón flotante de descarga tapa el botón "Scores".
- **Propuesta:**
  - Plegar los metadatos del evento.
  - Lista densa con el orden de salida, el perro, el guía y el estado o total.

## My rankings `/my/rankings`

- Estado vacío correcto ("No rankings available yet.").

## My judges `/my/judges`

- ~5 por pantalla: tarjeta de 128px para un nombre y una bandera.
- El botón **Delete** rojo es la acción principal de cada tarjeta.
- **Tabla:** ~10 por pantalla (filas de 57px). Solo hay dos columnas: Name (241px) y una columna de acciones de 105px.
- **Propuesta:** una fila por juez con las acciones en "⋯".

## My dogs (Competitors) `/my/dogs`

- ~3 por pantalla.
- **Datos:** hay un perro sin nombre cuyo campo de guía contiene "Lisa-Marie Designed by of Silent Storm…" (parece un fallo de importación).
- Hay una línea vacía bajo el nombre.
- El Delete rojo vuelve a ser la acción principal.
- **Tabla:** ~10 por pantalla (filas de 57px).
  - Columnas: Name (198px, los nombres largos se cortan con "…") y una de acciones de **148px** que solo contiene un botón rojo de borrar.
  - Sin guía ni raza.
  - La primera fila está vacía: es el perro sin nombre.

---

# Prioridades sugeridas

1. Bug del pin en la clasificación.
2. Tarjeta compacta para la clasificación, tomando como modelo Rankings.
3. Lista densa para los competidores del organizador y cabecera del evento plegable.
4. Patrón general: tarjeta tocable, acciones en "⋯", filtros plegados.
5. Bugs menores: fecha de 1970, formatos de fecha, scroll de la ficha del perro, botones flotantes, menú.
