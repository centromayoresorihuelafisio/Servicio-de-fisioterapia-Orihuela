# Biblioteca común: cambios en `generador-ejercicios.html`

Para quien mantiene el generador. La aplicación de fisioterapia guardará los ejercicios propios, los dibujos y las plantillas, para que salgan igual en todos los ordenadores. Aquí está **solo lo que cambia en el generador**. La aplicación se encarga de guardar, de mezclar lo que cambien dos personas y de ir rápido: el generador recibe la biblioteca entera al abrir y la devuelve cuando cambia.

## Qué se comparte

| Biblioteca común (`datos` y `dibujos`) | Sigue siendo de cada navegador | No cambia |
|---|---|---|
| `propios`, `retirados`, `plantillas`, `sinSerie`, `favs`, `mias`, `consejos` | `grande`, `dibujos` (el interruptor de enseñarlos), `recientes` | La hoja abierta y todos sus mensajes |
| Los dibujos propios (`I`) | | |

La biblioteca es del servicio: nunca lleva nombres ni datos de usuarios.

## Cuándo se usa

Solo dentro de la ficha (`?ficha=1`) y si llega el mensaje `ejercicios:biblioteca`. **Abierto por su cuenta, el generador funciona exactamente como ahora**, con lo guardado en su navegador.

## Mensajes

Todos llevan `v: 1`, con las mismas comprobaciones de origen y remitente que ya hay.

**1. Generador → ficha.** `listo` avisa de que sabe usar la biblioteca:
```js
{ v:1, tipo:'ejercicios:listo', biblioteca:true }
```

**2. Ficha → generador.** Llega **siempre antes** que `ejercicios:abrir`:
```js
{ v:1, tipo:'ejercicios:biblioteca', ok:true,
  datos: { propios:{}, retirados:[], plantillas:[], sinSerie:[], favs:[], mias:{}, consejos:'…' },  // null = todavía vacía
  dibujos: { 'es6':'data:image/webp;base64,…', 'ca1':'' } }      // '' = dibujo de serie quitado, como en I
{ v:1, tipo:'ejercicios:biblioteca', ok:false, error:'No hay conexión…' }   // no se ha podido leer
```

**3. Generador → ficha.** Cuando cambia algo de la biblioteca:
```js
{ v:1, tipo:'ejercicios:guardarBiblioteca', n:1,     // n: 1, 2, 3… para reconocer la respuesta
  datos: { /* los siete campos completos, tal como están ahora */ },
  dibujos: { 'p123':'data:image/webp;base64,…', 'es6':null } }   // SOLO los que han cambiado; null = ya no hay dibujo propio
```

**4. Ficha → generador.**
```js
{ v:1, tipo:'ejercicios:bibliotecaGuardada', n:1, ok:true }
{ v:1, tipo:'ejercicios:bibliotecaGuardada', n:1, ok:false, error:'…' }
```

## Qué tiene que hacer el generador

### Al abrir
1. Mandar `listo` con `biblioteca:true`. La biblioteca puede tardar unos segundos: mientras llega, enseñar «Cargando la biblioteca…» y esperar **30 segundos** en vez de 10 antes de decir «Sin conexión con la ficha».
2. Con `ok:true`, usar en memoria lo recibido, pasado por `sanear` y `sanearImg`, **en lugar** de lo guardado en el navegador. Con `datos:null`, empezar con la biblioteca de serie, sin nada propio.
3. Con `ok:false`, usar lo del navegador, como ahora, y avisar: «No se ha podido cargar la biblioteca común. Lo que cambies ahora se queda solo en este navegador». En esa visita **no se manda nunca** `guardarBiblioteca`.
4. Si llega `ejercicios:abrir` sin `ejercicios:biblioteca` antes, la aplicación es la antigua: todo como ahora. Así da igual cuál de las dos partes se publique primero.

### Al cambiar algo
1. Detectarlo comparando con lo último guardado, en un solo sitio (por ejemplo, `guardar()` y `guardarImg()`), para que valga con todo: crear, editar, eliminar, recuperar, favoritos, etiquetas, plantillas, consejos, láminas, «Recuperar copia» y también **«Deshacer»**.
2. Esperar 1,5 segundos sin cambios y mandar un solo mensaje.
3. **Un envío cada vez**: si algo cambia mientras se espera la respuesta, se manda otro después, con lo más reciente.
4. Solo con `ok:true` se da por guardado lo que iba en ese envío. Si falla, o no contesta en 30 segundos de página en marcha (el mismo reloj que ya tienen las hojas), avisar «La biblioteca no se ha guardado» con «Reintentar». Lo pendiente no se pierde y va en el siguiente envío.
5. Es independiente de guardar la hoja: un fallo de la biblioteca no impide imprimir ni guardar la hoja.

### Al volver a la ficha
Si queda algo de la biblioteca sin guardar, mandarlo ya y esperar la respuesta antes de `ejercicios:cerrar`. Si falla, ofrecer «Reintentar», «Guardar copia» y «Salir sin guardar».

### No mezclar con lo del navegador
Con la biblioteca común cargada, `hojasEjercicios1` y `hojasEjerciciosDibujos1` **no se tocan**, salvo `grande` y `dibujos`. Ahora `guardar()` escribe todo `E` también dentro de la ficha: hay que cambiarlo, o lo común taparía lo que haya en ese navegador.

### Subir lo que ya había en el navegador
Si la biblioteca ha cargado bien y en el navegador hay ejercicios propios, dibujos, plantillas o etiquetas que no están en ella, enseñar un aviso una vez, y dejarlo siempre a mano en Ajustes:

> En este navegador hay 6 ejercicios, 4 dibujos y 2 plantillas que no están en la biblioteca común. **Añadirlos** · Ahora no

- «Añadirlos» suma **solo lo que falta**. Si algo ya está en la común (mismo ID, o mismo nombre en plantillas y etiquetas), gana lo común. En una etiqueta que ya existe se suman sus ejercicios.
- Lo del navegador no se borra.
- «Ahora no» se recuerda en ese navegador.

### Textos
En Ajustes, dentro de la ficha, cambiar «se guardan en este navegador» por «se guardan en la aplicación y salen en todos los ordenadores». «Guardar copia» y «Recuperar copia» se quedan. Al eliminar un ejercicio, una plantilla o una etiqueta dentro de la ficha, avisar de que se quita para todos.

## Límites
La aplicación rechaza lo que pase de esto, con un mensaje que el generador enseña tal cual:
- Cada dibujo: imagen `webp`, `jpeg` o `png` en `data:`, de hasta 300.000 caracteres. Si uno sale mayor, bajar la calidad o el tamaño antes de mandarlo.
- ID de ejercicio: letras, números, `-` y `_`, hasta 64. Nombre de plantilla o etiqueta: hasta 100 caracteres.
- `datos`: hasta 400.000 caracteres en total.

## Pruebas (con una ficha de ejemplo que conteste a estos mensajes)
1. Por su cuenta, sin `?ficha=1`: todo igual que antes.
2. Con una ficha antigua, que solo manda `abrir`: todo igual que antes.
3. Biblioteca que tarda 8 segundos: se ve «Cargando la biblioteca…» y después abre bien.
4. Una hoja con un ejercicio propio que **solo** está en la biblioteca común: se abre completa, sin «No está en este ordenador».
5. Crear un ejercicio con dibujo: un solo envío, con ese dibujo y ninguno más. Pulsar «Deshacer» o quitar el dibujo también se envía.
6. Diez cambios seguidos: no salen diez envíos, y el último lleva todo.
7. Respuesta con error: aviso, «Reintentar» funciona y no se pierde nada.
8. Crear un ejercicio y pulsar «Volver a la ficha» al momento: espera a que se guarde.
9. `ok:false` al cargar: usa lo del navegador y no envía nada en toda la visita.
10. Con la biblioteca común cargada, cerrar y abrir el generador por su cuenta: sigue lo que ese navegador tenía antes.
11. «Añadirlos»: suma lo que falta, no pisa lo común y no vuelve a preguntar.

## Entrega
El archivo `generador-ejercicios.html` completo, en LF y sin ninguna dirección externa, como hasta ahora. Hay que decir qué mensajes se han cambiado respecto a este documento, si se ha cambiado alguno.
