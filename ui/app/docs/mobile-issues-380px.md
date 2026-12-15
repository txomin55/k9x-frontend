# Problemas móviles a 380px — lista de trabajo

Fecha: 2026-12-15
Fuente: [mobile-audit-380px.md](mobile-audit-380px.md) (mediciones y detalle por página).

Cada problema indica su gravedad, dónde ocurre, qué se ve, la causa (si se conoce) y la solución propuesta.

Gravedad:

- 🔴 **Bloqueante**: la página deja de funcionar.
- 🟠 **Alto**: afecta al uso diario.
- 🟡 **Medio**: molesta o confunde.
- ⚪ **Bajo**: detalle visual o de texto.
- ✅ **Hecho**: ya resuelto.

---

## ✅ P1. Con 3 pins la clasificación queda bloqueada y no se puede scrollear

- **Estado:** hecho (2026-12-15).
- **Dónde:** Clasificación, en Lista y en Tabla.
- **Qué pasaba:**
  - Cada perro pineado se mostraba como una tarjeta completa (~270px) en una zona fija que no scrolleaba.
  - Con 3 pins la lista se quedaba en 2px y no había scroll en ningún sitio.
- **Solución aplicada:**
  - Pins como filas compactas (~66px): posición, bandera, perro, guía, total, pin y flecha. La tarjeta completa se abre al tocar la fila.
  - Bloque "Fijados (N)" plegable, de como mucho 3 filas de alto y con scroll propio. Nunca pasa del 35% de la pantalla, aunque haya una fila abierta.
- **Bug relacionado (backend):**
  - **Qué pasaba:** en pruebas importadas ya terminadas, todos los perros salían "en directo" (punto rojo). La app los fijaba solos y no dejaba desfijarlos.
  - **Causa:** las notas importadas están a nombre de jueces de relleno (`UNKNOWN_x`), así que ningún perro llegaba a `SETTLED`.
  - **Arreglo:** el backend devuelve como `SETTLED` a todos los perros de una prueba terminada.

## ✅ P2. Las listas muestran 1,7–3 elementos por pantalla

> **Hecho.** Componente común `DenseRow` (`src/components/common/dense-row/`): fila de 1–2 líneas tocable entera, con iconos de acción a la derecha y "›" cuando abre algo.
>
> | Pantalla | Estado |
> |---|---|
> | Clasificación | ✅ Fila densa con pin y tira de notas (`f0076d0`) |
> | Trials | ✅ Fila densa con chips de eventos y enroll (`02b4c4a`) |
> | Competidores del evento (organizador) | ✅ Fila densa: tocar abre notas, o el editor en modo edición; papelera y ✓ como iconos (`08199df`) |
> | Pruebas de una competición | ✅ Fila densa: tocar abre la prueba, o el editor en modo edición; papelera como icono (`86136fe`) |
> | Eventos de una prueba | ✅ Fila densa con rank, estado y disciplina (`5c3fad0`) |
> | My competitions | ✅ Fila densa con fechas, nº de pruebas y dirección (`88323da`) |
> | Jueces y ejercicios del evento | ✅ Fila densa; en modo edición tocar abre el editor (`d177454`) |
> | All dogs | ✅ Fila densa virtualizada con el índice K9X a la derecha; ~8 por pantalla (`347d59c`) |
> | My dogs | ✅ Fila densa virtualizada; tocar abre el editor (`f74f4d1`) |
> | My judges | ✅ Fila densa de una línea (`45da8e1`) |
> | My rankings | ✅ Fila densa; tocar abre el ranking, editar y borrar como iconos (`a14645b`) |
> | Collections | ✅ Fila densa; tocar abre la puntuación (`f14a9db`) |
> | Eventos en la info pública de una prueba | ✅ Fila densa desplegable como la de la clasificación: inscribirse y clasificación como iconos; al tocarla se despliegan la fecha límite, los inscritos y el enlace a rankings |

- **Dónde:** casi todas las listas.

  | Pantalla | Elementos por pantalla |
  |---|---|
  | Competidores del evento (organizador) | 1,7 |
  | Trials | 1,7 |
  | Pruebas de una competición | 2,3 |
  | Clasificación | 2,5 |
  | Eventos de una prueba | 2,6 |
  | My competitions | 2,5 |
  | Jueces y ejercicios del evento | 3 |
  | All dogs y My dogs | 3 |
  | My judges | 5 |

- **Qué pasa:**
  - Tarjetas de 190–380px con mucho relleno.
  - Datos en formato "etiqueta: valor", uno por línea.
  - Un botón propio al pie de cada tarjeta (ver P5).
  - Trials y My competitions llegan a ~52.000px de scroll.
- **Solución:** un componente de **fila densa** de 1 o 2 líneas (~60–70px), tocable entera, con la información clave en línea. Rankings del evento ya lo hace (~11 por pantalla) y sirve de modelo.
  - **Clasificación:**
    - Línea 1: posición, bandera, perro, total y calificación.
    - Línea 2: guía y tira de notas.
  - **Competidores del organizador:**
    - Orden de salida, perro (como título), guía y estado o total.
  - **Trials:**
    - Bandera, nombre, fecha y nº de eventos, con los eventos desplegables.

## ✅ P3. La tabla no sirve como solución: oculta columnas y pierde datos

> **Decisión:** con la fila densa la tabla sobra; se quita en cada lista al hacer su fila densa. Solo la clasificación conserva su tabla (sirve para comparar notas).
> - ✅ Trials: sin columna Country ni scroll horizontal (`01f03c4`), y después sin vista Tabla (`e0ee4d1`).
> - ✅ Competidores del evento: sin vista Tabla (`e0ee4d1`).
> - ✅ Sin vista Tabla en todas las listas anteriores. Solo queda la tabla de la clasificación.
> - ✅ Tabla de la clasificación en el móvil: el guía va como segunda línea bajo el perro, la medalla bajo la posición y la calificación bajo el total, así el nombre gana ancho (2 líneas como mucho en lugar de 3) y la tabla ya no hace scroll lateral. Las notas por ejercicio no se meten en la celda (la tabla crecía tanto como la Lista y se salía de ancho): siguen en el detalle ▸ de cada fila.
> - ✅ Los datos que la tabla ocultaba (jueces por ejercicio, email del juez, guía del competidor) ya salen en la segunda línea de las filas densas.

- **Dónde:** todas las tablas.
- **Qué pasa:**
  - **Columnas ocultas en silencio (ancho 0):**
    - Handler en los competidores del evento.
    - Tags y **Judges** en los ejercicios: no se sabe qué juez puntúa cada ejercicio.
    - Email en los jueces del evento.
  - **Columnas demasiado estrechas:** Dog en la clasificación (~110px) parte los nombres en 2 o 3 líneas.
  - **Columnas que gastan espacio en un dato mínimo:**
    - Country en Trials: 79px para una bandera.
    - K9X en All dogs: 128px para 3 cifras.
    - Acciones en My dogs: 148px para un solo botón.
  - **Scroll horizontal:** en Trials la tabla mide 391px y la caja 348px.
  - **Faltan datos clave:** guía, raza, notas, fechas, nº de competidores.
- **Solución:**
  - No poner la tabla por defecto. Dejarla como alternativa, con la fila densa (P2) como vista principal.
  - En móvil, si una columna no cabe, que su dato pase como segunda línea de la celda principal en lugar de desaparecer.

## ✅ P4. La cabecera ocupa casi media pantalla antes de la lista

- **Dónde:**
  - Detalle del evento del organizador: ~340–380px.
  - Detalle de la competición: ~294px.
  - Clasificación: ~130px.
  - Listas con filtros siempre abiertos (Dogs, My competitions, My judges, My dogs): ~150px.
- **Qué pasa:** breadcrumb en 2 líneas, estado, logo, metadatos, pestañas, "Accept pending" y filtros. En los competidores del evento, ni la tabla pasa de ~6 filas.
- **Solución:**
  - Metadatos del evento y de la competición plegados, con un resumen de una línea.
  - Filtros plegados, con un chip que resuma lo que está activo.
  - Cabecera que se encoja al hacer scroll.

> **Hecho.** En el móvil, los filtros de Dogs, My dogs, My judges, My competitions y Trials empiezan plegados en una fila "Filtros" con un chip por cada filtro activo (texto, bandera + país, estado, rango de fechas); en tablet y escritorio siguen abiertos (`CollapsibleFilters`). En el detalle del evento (modo lectura) los campos se pliegan en una línea "Open · Config One · 1 jun 2024" y el estado comparte fila con el icono de disciplina: de ~280px a ~110px antes de las pestañas. En el detalle de la competición, estado junto al título y descripción + dirección plegadas tras una línea con la dirección (`SummaryToggle`). En edición todo sigue desplegado. La cabecera que se encoge al hacer scroll no se ha hecho: con lo plegado ya no hace falta.

## ✅ P5. Botones al pie de cada tarjeta y "Delete" como acción principal

- **Dónde:** "+ Info", "See details", "See detail", "Scores" y "Delete/Edit" en casi todas las listas.
- **Qué pasa:**
  - Cada botón de pie ocupa ~50px por tarjeta.
  - En My judges y My dogs, el Delete rojo es el botón más visible.
  - En la tabla de My dogs, el borrado es la única acción.
- **Solución:**
  - Tarjeta tocable entera.
  - Acciones secundarias en un menú "⋯".
  - Borrar nunca como acción principal.

> **Hecho** con la fila densa (P2): la fila entera es tocable y abre el detalle, sin botones al pie; las acciones van como iconos pequeños a la derecha y borrar es un icono de papelera con confirmación, nunca la acción principal.

## ✅ P6. Los botones flotantes tapan contenido

- **Dónde:**
  - El "+" en las listas de My.
  - El de descarga en el detalle del evento, que tapa "Scores".
- **Solución:** dejar al final de la lista un espacio igual a la altura del botón flotante más el selector Lista/Tabla.
- **Nuevo (con la fila densa):** en modo edición, con el menú abierto, la pila de botones flotantes de la derecha tapa los iconos de acción de las filas (papelera, ✓) que quedan a esa altura. Los tests lo esquivan desactivando los flotantes.

> **Hecho.** Toda página con botones flotantes deja debajo un hueco igual a la pila abierta: el círculo base más cada nivel que haya encima (`--floating-stack-clearance`). Así la última fila siempre puede subir por encima de la pila, también en modo edición con 3 o 4 botones. Las listas que llenan la pantalla y hacen scroll en su propia caja (My dogs, My judges) guardan ese hueco dentro de sí mismas, sin franja muerta. Los tests ya no desactivan los flotantes.

## ✅ P7. Formatos de fecha mezclados

- **Dónde:**
  - `10/24/2026` (formato EE. UU.) en los listados.
  - `2026-06-24` (ISO) en la info de la prueba y en el detalle del organizador.
  - "12/12/2026 - 12/12/2026" en pruebas de un solo día.
- **Solución:**
  - Un único formateador según el idioma.
  - Mostrar una sola fecha cuando el día es el mismo.

> **Hecho.** Todas las fechas pasan por `utils/date.ts`, que formatea con `Intl` en el idioma de la app (no el del navegador), con el mes en letras para que día y mes no se confundan: "Oct 24, 2026", "24 oct 2026", "24 de out. de 2026". Los rangos se compactan ("24–27 oct 2026") y si es el mismo día se muestra una sola fecha. Fuera los ISO de la info de la prueba, el detalle del organizador, la fecha límite de inscripción y el mapa. Fecha y hora en 24h.

## ✅ P8. "Last updated 01/01/1970"

- **Dónde:** Clasificación de un evento sin puntuaciones (Obediencia 12/12/2026, Grado 1).
- **Causa probable:** la fecha está vacía o vale 0 y se formatea igualmente.
- **Solución:** ocultar la línea, o mostrar "—", si no hay fecha.

> **Hecho.** La causa era esa: el backend manda `lastUpdated: 0` mientras no hay puntuaciones y se formateaba como 1970. La clasificación ya no muestra la línea "Last updated" sin fecha; la ficha pública del perro, que tenía el mismo patrón con "Last update", muestra "—".

## ⚪ P9. La ficha del perro abre ya scrolleada

- **Dónde:** `/dogs/:identification` al entrar desde la clasificación.
- **Qué pasa:** el título se ve cortado.
- **Solución:** volver arriba del todo al entrar en la página.

> **No reproducible.** Probado contra producción a 380px: desde una clasificación de 21 perros scrolleada hasta el final, desde All dogs con la lista muy abajo, desde otra ficha scrolleada pasando por participaciones y clasificación, y con atrás/adelante. Siempre abre arriba. La app ya vuelve arriba al cambiar de página desde agosto (`5955eaa`). De paso se quitó el chip (Identification) de la ficha pública (`b8948e5`).

## ✅ P10. El detalle de puntuaciones de la clasificación no cabe

- **Dónde:** "See detail" en la clasificación.
- **Qué pasa:**
  - La tercera columna de juez queda cortada (scroll horizontal interno).
  - Los nombres de ejercicio ocupan 3 líneas.
  - La cabecera del bloque dice "Close".
- **Solución:**
  - Abreviar los ejercicios (SG, DG… como en los chips) o fijar la primera columna.
  - Usar un título real en la cabecera del bloque.

> **Hecho.** Con datos reales (final del World Cup, 4 jueces) la tabla medía 404px en una caja de 330px: lo que quedaba cortado era la columna Score. En pantallas de menos de 500px cada ejercicio ocupa ahora dos líneas: su nombre completo a todo el ancho y, debajo, las notas de cada juez alineadas con sus iniciales y el total a la derecha. Sin scroll horizontal de 320 a 480px, y sin abreviar los ejercicios. La tabla conserva su semántica con roles ARIA. La cabecera "Close" ya no existía desde que la clasificación pasó a fila densa.

## ✅ P11. Fichas con formato etiqueta-encima-del-valor

- **Dónde:** Bio del perro (10 campos, ~600px). También las tarjetas de competidor ("Dog:", "Origin:", "Team:").
- **Solución:** 2 columnas, o pares etiqueta-valor en una línea.

> **Hecho.** La Bio del perro va en pares etiqueta-valor en una línea (etiqueta en gris a la izquierda, valor a la derecha, separador fino): de ~550px a ~340px a 380px. En pantallas anchas se reparte en varias columnas. Las tarjetas de competidor ("Dog:", "Origin:"…) ya no existen: son filas densas desde P2.

## 🟡 P12. Datos importados corruptos

- **Dónde:** My dogs.
- **Qué pasa:** hay un perro sin nombre cuyo campo de guía contiene "Lisa-Marie Designed by of Silent Storm…". En la tabla aparece como una primera fila vacía.
- **Solución:** revisar la importación y corregir el registro.

## ✅ P13. Menú lateral

- **Qué pasa:**
  - Tiene dos botones de cerrar (la hamburguesa convertida en X y otra "x" dentro).
  - No incluye Methodology ni Collections.
- **Solución:** dejar un solo cierre y decidir si esas secciones van en el menú.

> **Hecho.** En móvil el menú ya no es un diálogo centrado: es un panel lateral que entra desde la izquierda bajo la barra superior. El único cierre es la hamburguesa convertida en X; también se cierra tocando fuera, con Esc o al navegar. Cerrado es `inert`. Se añade el grupo **Metodología** (Índice K9X y Puntuación OBDX) para todos, también en escritorio. Collections ya estaba: solo aparece cuando hay puntuaciones pendientes de recoger.

## ✅ P14. Rankings del evento: contexto y cabecera

- **Qué pasa:**
  - El título "Event rankings" ocupa ~80px.
  - El breadcrumb no dice de qué prueba es.
  - No se ven banderas.
  - El campo "Criterion" no tiene ninguna pista de para qué sirve.
- **Solución:**
  - Título más pequeño.
  - Breadcrumb con la prueba.
  - Banderas en cada fila.
  - Texto de ayuda en "Criterion".

> **Hecho.** Sin título grande: el breadcrumb ya es "Pruebas > prueba > evento > ranking" (la página pide la prueba para tener su nombre). Si el ranking agrupa por países, cada fila lleva su bandera, la columna se llama "País" y el filtro "Filtrar por país"; si no, "Filtrar por equipo o perro".

## ✅ P15. Textos y detalles visuales

- Aparecen "+Info" y "+ Info" mezclados.
- Cuando no hay descripción, la etiqueta "Description" se muestra sin valor.
- En los competidores inscritos, el "(" de la raza sale en negrita pegado al nombre del perro.
- Hay una línea vacía bajo el nombre en las tarjetas de My dogs.

> **Hecho.** Todo es "+Info". La info de la competición no muestra "Description" ni "Address" si no tienen valor. En los inscritos solo el nombre del perro va en negrita: "**Rex** (Border Collie)". La línea vacía de My dogs ya no existía: la fila densa (P2) no pinta el subtítulo si no hay raza ni guía.

## ✅ P16. Filtro de fechas de Trials

- **Qué pasa:** al recargar, el rango vuelve al de por defecto, en el que solo había 1 prueba visible.
- **Pendiente:** confirmar si también se pierde navegando dentro de la app.

> **Hecho.** El rango de fechas se guarda (sessionStorage) y sobrevive a la recarga y a la navegación dentro de la app; nombre, país y estado no se guardan a propósito. Desde P4 el rango se ve como chip en la fila "Filtros".

---

## ✅ Extra: botón de clasificación en el detalle del evento

El organizador no tenía forma de ir a la clasificación desde el evento. Botón flotante primario encima del de descarga (`5c60ef1`).

## Orden de ataque propuesto

1. ~~**P1**: bug bloqueante, arreglo acotado.~~ Hecho.
2. ~~**P2 + P5**: fila densa en todas las listas y sin tablas.~~ Hecho.
3. ~~**P4**: cabeceras y filtros plegables.~~ Hecho.
4. ~~**P3**: que las columnas que no caben pasen a segunda línea en vez de ocultarse.~~ Hecho.
5. ~~**P6–P10**: bugs medios.~~ Hecho (P9 no reproducible).
6. ~~**P11–P16**: detalles.~~ Hecho, salvo P12 (datos del ETL).
