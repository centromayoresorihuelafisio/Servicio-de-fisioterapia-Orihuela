# Servicio de Fisioterapia · Orihuela

Gestión del servicio de fisioterapia con **Google Sheets + Google Apps Script**: base de datos de usuarios, agenda de citas (hoja plana "Citas"), valoraciones e historias clínicas (fichas web en hojas, sin Docs). Este repositorio es la copia de seguridad del código.

Se usa como **Web App** (`doGet`): Usuarios, Agenda, Valoraciones, Estadísticas y Configuración como pestañas de una aplicación web, con usuario y contraseña propios y dos roles (administrador y usuario). La hoja es solo la base de datos: no tiene menús ni diálogos.

## Mantener la app sin Claude Code

Qué archivo controla cada pantalla: [`MAPA.md`](MAPA.md).

### Pedir un cambio en un chat
1. Descarga de GitHub `MAPA.md` y los archivos de la fila que toque (en cada archivo, botón «Download raw file») y adjúntalos.
2. Escribe algo así: «No sé programar. Esta es mi app de Google Apps Script; lee el mapa y sus reglas. Quiero que en *(pantalla)* pase *(lo que quieres)*. Dime qué archivos cambian, dame cada uno completo y explícame qué debo probar.»
3. No pegues nunca datos reales de usuarios, contraseñas ni la dirección de la app.

### Guardar y publicar
1. En la página del repositorio en GitHub, pulsa la tecla `.` (punto): se abre un editor en el navegador.
2. Abre el archivo, selecciona todo, bórralo y pega el nuevo. Si cambian varios archivos, cámbialos todos **antes** de guardar.
3. Icono de ramas de la izquierda (Source Control): escribe qué has cambiado y pulsa «Commit & Push».
4. En GitHub, pestaña **Actions**, «Publicar la app»: en unos minutos debe salir en verde. Recarga la app y pruébala.

Si sale en rojo en «Comprobar el código», no se ha publicado nada y la app sigue como estaba. Abre ese paso, copia las líneas que dicen «FALLO» o «REVISAR» y pégalas en el chat.

### Volver a la versión anterior
1. En GitHub, abre la lista de commits (el reloj, encima de los archivos) y busca el último con el que la app **iba bien**. Copia su código con el botón de copiar.
2. **Actions** › «Publicar la app» › **Run workflow** › pega el código › **Run workflow**.

Vuelve todo el código (web y app instalable) y queda guardado como un cambio más, así que también se puede deshacer. **No cambia los datos** de la hoja: para eso están las copias de seguridad (Configuración). No deja volver a versiones sin contraseña.

Si GitHub no funciona y hay prisa: editor de Apps Script › Implementar › Gestionar implementaciones › lápiz › elige en «Versión» una anterior › Implementar. Solo cambia la web, y la próxima publicación lo sustituye. Nunca elijas una anterior al 2-nov-2026: no pide contraseña.

### Si algo falla
- **«Google no deja entrar sin cuenta» o «Necesitas acceso»**: editor de Apps Script › ejecuta cualquier función y acepta los permisos si los pide. Si sigue igual: Implementar › Gestionar implementaciones › lápiz › «Solo yo» › Implementar, y otra vez con «Cualquier usuario».
- **«Google no acepta la conexión»**: en el ordenador, abre una terminal en la carpeta del proyecto, ejecuta `clasp login` y repite el primer comando de «Activar la publicación automática».

### Límite de versiones
Google guarda como máximo 200 versiones y cada publicación gasta una. Al llegar a 190, «Publicar la app» avisa. Para borrar las viejas: editor de Apps Script › Historial del proyecto › icono de la papelera (borrar versiones en bloque) › márcalas › Eliminar. Deja las 20 últimas. No se pierde código: todo está en GitHub.

### Activar la publicación automática (una vez)
En PowerShell, en la carpeta del proyecto. El primero guarda en GitHub, cifrada, la sesión de `clasp`; el segundo, cuál es la implementación real. Ninguno enseña los valores.

```powershell
@{tokens=@{default=(Get-Content "$HOME\.clasprc.json" -Raw | ConvertFrom-Json).tokens.default}} | ConvertTo-Json -Depth 5 | gh secret set CLASPRC_JSON
```

```powershell
[regex]::Match((clasp deployments | Out-String), 'AKfy\S+(?= @\d)').Value | gh secret set DEPLOYMENT_ID
```

Para apagarla, borra esos dos secretos en GitHub › Settings › Secrets and variables › Actions.

## Estructura del proyecto

| Carpeta | Contenido |
|---|---|
| `core/` | Base común: `Config.gs` (nombres de hojas, columnas, claves de propiedades e interruptor de paneles), `Utils.gs` (funciones compartidas), `PanelAdmin.gs` y `WebApp.gs` (router de la Web App) |
| `usuarios/` | Alta, edición, búsqueda y ordenación de usuarios; pestaña Usuarios; WhatsApp; sincronización con Contactos de Google |
| `agenda/` | Capa de datos de la hoja "Citas" (`Citas_Datos.gs`), vista web de la Agenda, formulario de cita, disponibilidad y recordatorios |
| `valoraciones/` | Formulario de valoración y vista web de evolución |
| `historia/` | Historia clínica como ficha web (`HC_Web.gs`, `Panel_HC.html`, `HC_Vista.html`) y creación de HC (`Generar.gs`) |
| `ui/` | Piezas compartidas de interfaz: CSS global, ficha lateral de usuario, selector de fecha, login, barra de pestañas y modal de deshacer |
| `acceso/` | Control de acceso: puerta única `api`, cuentas, sesiones, «Registro» y funciones del editor |
| `configuracion/` | Pestaña Configuración (solo administrador): accesos, registro y emergencia |
| `herramientas/` | Utilidades esporádicas o de un solo uso (asignar IDs, backup…) |

Convención de archivos: `X.gs` es la lógica del servidor y `X_Vista.html` (o `Panel_*.html`, `Dialogo_*.html`) su interfaz. Los `.html` que empiezan por `JS_` o `CSS_` se incluyen en otras vistas con `include_()`.

## Web App

El router está en `core/WebApp.gs` y sirve cada página según `?page=`. Sin parámetro, o con uno desconocido, abre Usuarios.

| `?page=` | Página |
|---|---|
| `baseDatos` (por defecto) | Usuarios |
| `agenda` | Agenda |
| `valoraciones` | Valoraciones |
| `dashboard` | Estadísticas (solo administrador) |
| `configuracion` | Configuración (solo administrador) |
| `hc&id=ID_HC` | Historia clínica (ficha web) |

## Paneles de formulario bajo demanda

Los formularios del panel lateral (`Panel_Valoracion`, `Panel_Editar`, `Panel_Cita`, `Panel_Nuevo`, `Panel_HC`…) no van dentro del HTML de cada página: se descargan la primera vez que se abren y, además, se precargan en segundo plano cuando la página ya tiene lo suyo (la tabla, la semana o la lista).

- Las páginas los declaran con `<?!= incluirPanel_('ruta/Panel_X', 'PanelX'); ?>` (`core/WebApp.gs`) y el cargador está en `ui/JS_Paneles_Diferidos.html`.
- El servidor los sirve con la acción `obtenerPanelWeb` (`obtenerPanelWeb_`), que solo acepta los nombres de la lista `PANELES_DIFERIDOS_`.
- Al añadir un panel nuevo hay que darlo de alta en esa lista.
- Interruptor: `PANELES_BAJO_DEMANDA` en `core/Config.gs`. Con `false` los paneles vuelven a incluirse dentro de la página, como antes.
- `Panel_Recordatorios` y `Whatsapp_Dialogo` siguen incluidos con `include_()`: sus estilos o su HTML se usan fuera del panel.

## Configuración

- **Hojas y columnas**: todos los nombres están en `core/Config.gs`. Si renombras una pestaña o una cabecera en Sheets, solo hay que cambiarlo ahí.
- **Propiedades del script**: mensaje de WhatsApp (se cambia en el diálogo de WhatsApp con «Guardar como plantilla»; `configurarMensajeWhatsapp`, desde el editor, vuelve al texto por defecto).
- **Servicios avanzados**: People API (contactos), activada en `appsscript.json`.
- **Zona horaria**: `Europe/Madrid`.

## Desarrollo

- Código local con VS Code y [clasp](https://github.com/google/clasp) (`.clasp.json`); autocompletado con `@types/google-apps-script`.
- Primera vez: `npm install`, luego `clasp pull` / `clasp push`.
- Los archivos con barra en el nombre (`agenda/Web_Vista`) son carpetas en este repositorio y prefijos en el editor de Apps Script.
- Los saltos de línea están normalizados a LF con `.gitattributes`.
