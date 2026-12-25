# MAPA de la app

Qué hace cada parte, qué archivos la controlan y qué vigilar al tocarla. Para pedir un cambio en un chat, adjunta este archivo y los de la fila que toque. Cómo guardar, publicar y volver atrás: `README.md`, «Mantener la app sin Claude Code».

**Cómo leer los nombres.** `.gs` = lo que pasa en Google (leer y guardar en la hoja). `.html` = lo que se ve: `CSS_…` es el aspecto, `JS_…` el comportamiento, `Panel_…` un formulario lateral y `…_Vista` el esqueleto de una pantalla.

## Pantallas

| Lo que ves | Archivos | Ten en cuenta |
|---|---|---|
| **Entrada**: usuario y contraseña, cambio de contraseña, menú de sesión, «Ver como usuario» | `ui/Acceso.html`, `ui/Pestanas.html` (barra de pestañas), `acceso/Cuentas.gs`, `acceso/Sesiones.gs` | Protege toda la app. Si falla, no entra nadie. |
| **Usuarios**: lista con buscador, filtros y orden; cambiar estado y gravedad con un clic; acciones con varios a la vez; eliminar y deshacer | `usuarios/JS_Usuarios_Base.html` (lista y filtros), `JS_Usuarios_Ficha.html` (menús y ficha), `JS_Usuarios_Acciones.html` (botones), `CSS_Usuarios.html`; `usuarios/BaseDatos.gs`, `usuarios/Ordenar.gs`, `usuarios/Alta.gs` | Comparte página con la Agenda (`principal/Principal_Vista.html`): prueba las dos. Eliminar es solo del administrador. |
| **Nuevo usuario**: formulario con cálculo de gravedad y aviso de duplicados | `usuarios/Panel_Nuevo.html`, `usuarios/Anadir_Usuario.gs` | Cada campo se llama igual que su columna de la hoja. |
| **Editar usuario** | `usuarios/Panel_Editar.html`, `usuarios/Editar_Usuario.gs` | Reescribe la fila entera: no debe perder «ID paciente» ni «Historia clínica». |
| **Ficha lateral** del usuario, con lápiz para teléfonos, observaciones y nombre habitual | `ui/JS_Ficha.html`, `ui/CSS_Ficha.html`, `ui/Ficha_Usuario.gs` | Sale en Usuarios y en Agenda; los menús de estado y gravedad, también en la Historia clínica. |
| **Agenda**: vistas Hoy, Semana y Cuadrícula; asistencia con un clic, sesión, notas, arrastrar citas, copiar semana, etiqueta «N faltas» | `agenda/JS_Agenda_Base.html` (datos, tabla y tarjetas), `JS_Agenda_Edicion.html` (editar, borrar, copiar), `JS_Agenda_Vistas.html` (cambio de vista, cuadrícula, arrastrar), `CSS_Agenda.html`; `agenda/Web_Semana_Citas.gs`, `agenda/Web_Escritura_Citas.gs` | Solo `agenda/Citas_Datos.gs` escribe en la hoja «Citas». Un hueco admite una sola cita. |
| **Resumen y recordatorios** (columna derecha de la Agenda) | `agenda/JS_Agenda_Resumen.html`, `agenda/Panel_Recordatorios.html`, `agenda/Recordatorios.gs` | |
| **Dar cita** | `agenda/Panel_Cita.html`, `agenda/Cita.gs`, `agenda/Citas_Datos.gs` | Se abre desde Usuarios, Agenda e Historia clínica. |
| **Disponibilidad**: cerrar horas | `agenda/Panel_Disponibilidad.html`, `agenda/Disponibilidad.gs` | Las citas ya dadas en una hora cerrada se respetan. |
| **Historia clínica**: datos, ingreso y alta, textos que se guardan solos, indicadores, imprimir | `historia/Panel_HC.html` (casi todo), `historia/HC_Vista.html` (página completa), `historia/HC_Web.gs`, `historia/Generar.gs` (crearla) | Los textos clínicos se guardan mientras escribes: pruébalo con un usuario inventado. |
| **Ejercicios en casa** (dentro de la Historia clínica; se pliega): hojas dadas, progresar, borrar y deshacer. El generador solo se abre en la app instalada | `historia/Panel_HC.html` (busca «ejercicios en casa»), `historia/Ejercicios_Web.gs`, `historia/Ejercicios_Biblioteca.gs`, `pwa/generador-ejercicios.html` | Se guardan en «Hojas de ejercicios», y los ejercicios propios, dibujos y plantillas en «Biblioteca de ejercicios»: no muevas sus columnas. El generador es enorme: no se edita ni se adjunta, se sustituye entero. |
| **Valoraciones**: lista, gráfica de evolución, editar y eliminar | `valoraciones/JS_Valoraciones_Base.html`, `JS_Valoraciones_Acciones.html`, `CSS_Valoraciones.html`, `Web_Vista.html`; `valoraciones/Web.gs` | La hoja «Valoraciones» se lee por posición: no muevas ni quites columnas. |
| **Nueva valoración** y valoraciones de un usuario en el lateral | `valoraciones/Panel_Valoracion.html`, `valoraciones/Panel_Valoraciones.html`, `valoraciones/Guardar.gs` | Se abren desde varias pestañas. |
| **Estadísticas** (administrador): tarjetas, gráficos, periodo, exportar a Excel o imagen | `dashboard/JS_Estadisticas_Resumen.html`, `JS_Estadisticas_Graficos.html`, `JS_Graficos.html` (dibujo), `JS_Exportar.html`, `CSS_Estadisticas.html`; `dashboard/Dashboard_Metricas.gs` (cálculos), `Dashboard_Datos.gs` (lectura) | Si una cifra está mal, mira `Dashboard_Metricas.gs`. |
| **Configuración** (administrador): accesos, registro, copias, emergencia | `configuracion/Web_Vista.html` y un `Seccion_….html` por apartado; `acceso/Administrar.gs`, `acceso/Registro.gs`, `core/Copias_Seguridad.gs` | «Registro» solo añade filas: no lo ordenes ni lo edites a mano. |

## Piezas que usan todas las pantallas

| Qué es | Archivos | Ten en cuenta |
|---|---|---|
| **WhatsApp**: mensaje con plantilla | `usuarios/Whatsapp_Dialogo.html`, `usuarios/Whatsapp.gs` | |
| **Aspecto general**: colores, botones, letra, tema oscuro | `ui/CSS_Global.html` | Un cambio aquí se ve en toda la app. Míralo en `?page=guiaVisual`, en claro y en oscuro. |
| **Avisos, confirmaciones y «Deshacer»** | `ui/JS_Modal_Deshacer.html`, `ui/Modal_Deshacer.html` | El icono depende de cómo empieza el texto («… correctamente», «No se pudo …»). |
| **Calendario, teléfonos y nombres** | `ui/JS_Selector_Fecha.html`, `ui/JS_Telefono.html`, `ui/JS_Formato_Nombre.html`, `ui/JS_Aviso_Nombre.html`, `core/Nombres_Oficiales.gs` | |
| **Rapidez**: datos que se cargan por adelantado | `ui/JS_Carga_Compartida.html`, `ui/JS_HC_Cache.html`, `ui/JS_Valoraciones_Cache.html`, `ui/JS_Paneles_Diferidos.html` | Si ves datos viejos tras un cambio, suele ser esto. |
| **Listas y nombres de la hoja**: estados, gravedad, tipos de ingreso, columnas, umbral de faltas | `core/Config.gs`; patologías en `core/Patologias.gs` | Un nombre de aquí debe ser idéntico al de la hoja. |
| **Puerta de seguridad**: qué puede hacer cada rol | `acceso/Api.gs` | Toda acción nueva se apunta aquí con su rol. |
| **Qué páginas existen** | `core/WebApp.gs` | No lo toques salvo que sea imprescindible. |
| **App instalable**: icono, nombre, ventana | `pwa/` | Usa las mismas pantallas: no hay que cambiar nada dos veces. |
| **Publicación y comprobaciones** | `.github/workflows/pwa.yml`, `comprobar/` | No los toques para «hacer que pase» un aviso: el aviso suele tener razón. |

## Reglas para cualquier cambio (cópialas en el chat)

1. Dame los archivos **completos**, sin «el resto sigue igual», y dime la ruta de cada uno.
2. Cambia lo mínimo y no renombres nada. No repitas nombres de función: los `.gs` se unen en un solo programa.
3. Las funciones nuevas de los `.gs` acaban en `_` (guion bajo). Sin él, cualquiera podría llamarlas sin contraseña.
4. La pantalla pide las cosas a Google solo con `llamar('accion', [datos])`, y la acción se apunta en `acceso/Api.gs`.
5. Los usuarios se identifican siempre por «ID paciente», nunca por fila ni por nombre.
6. Colores, esquinas y sombras: solo las variables de `ui/CSS_Global.html`.
7. En pantalla se dice «usuario», nunca «paciente», y sin emojis.
8. Si cambia lo que hace una pantalla, actualiza también este mapa (máximo 2 páginas).

**Nunca** pegues en un chat datos reales de usuarios, contraseñas ni la dirección de la app.
