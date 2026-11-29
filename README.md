# Invitación web · Boda Brayan & Jashay

**Viernes 5 de febrero de 2027 · Riohacha**

Invitación digital con confirmación de asistencia. Todos los invitados reciben **el mismo enlace**. Al abrirlo, cada uno escribe su **número de celular**, la página lo identifica y le muestra **su invitación personalizada**: sus nombres, sus cupos y la confirmación con un toque.

## Contenido del proyecto

| Archivo / carpeta | Para qué sirve |
|---|---|
| `index.html` | La invitación completa (HTML, CSS y JavaScript en un solo archivo). |
| `fotos/foto1.jpg … foto10.jpg` | Fotos de la galería. |
| `fotos/portada-movil.jpg` / `portada-escritorio.jpg` | Portada en alta resolución: vertical a pantalla completa en celular (1600 × 2400) y vertical enmarcada junto a los nombres en computador (1800 × 2250). |
| `fotos/og.jpg` | Imagen de vista previa al compartir por WhatsApp (1200 × 630). |
| `calendario/*.ics` | Archivos "Agregar al calendario" para iPhone y Outlook. |
| `apps-script/Code.gs` | Verifica el celular, entrega la invitación y guarda las respuestas en Google Sheets. |
| `privado/` | **Lista de invitados.** No se publica (está en `.gitignore`). |
| `privado/invitados.csv` | La lista: `Invitación;Cupos;Lado;Teléfonos;Trato`. |
| `privado/generar.py` | Convierte la lista en `invitados-hoja.csv` y `enlaces.html`. |
| `privado/cargar-invitados.gs` | Se pega en Apps Script y carga la lista en la pestaña **Invitados** con un clic. |
| `privado/invitados-hoja.csv` | Alternativa: la misma lista para importar a mano en la pestaña **Invitados**. |
| `privado/enlaces.html` | Página para enviar cada invitación por WhatsApp (ábrela en tu computador). |
| `musica/` | Opcional: pon aquí `cancion.mp3` para tener música de fondo. |
| `_originales/` | Fotos originales en alta resolución. No se publica. |

---

## Cómo funciona

```
Invitado abre el enlace
        │
        ▼
 Pantalla "Escribe tu número de celular"
        │  (la página pregunta a Google Sheets)
        ▼
 ¿El número está en la pestaña Invitados?
   ├─ No → "No encontramos este número…" + botón de WhatsApp
   └─ Sí → Invitación personalizada: "Con mucho cariño para Jorge y Jessy"
                 │
                 ▼
          Confirmación con un toque (cada persona ya marcada)
                 │
                 ▼
          Se guarda en la pestaña Respuestas
```

- **Privacidad:** los nombres y teléfonos **solo están en tu Google Sheet**. La página pública no los contiene, así que nadie puede ver la lista desde el código.
- **Una sola vez:** el celular queda recordado en ese teléfono. La próxima vez la invitación abre directo. Desde cualquier otro celular se verifica de nuevo y se ve la respuesta que ya dio.
- **Sin trampas:** nombres y cupos vienen de la hoja. Nadie puede agregar personas ni cupos.
- **Protección:** si hay muchos intentos fallidos seguidos (alguien probando números), la verificación se pausa 10 minutos.
- **Varias personas por invitación:** escribe los celulares de todos (separados por coma). Cualquiera de ellos abre la misma invitación y ve la misma respuesta.

---

## 1. Conseguir los teléfonos

Completa la columna **Teléfonos** de cada invitación, en cualquiera de estos lugares:

- **En la hoja de Google** (pestaña **Invitados**, columna D), una vez importada la lista. Es lo más práctico.
- **En `privado/invitados.csv`**, antes de importar. Luego ejecuta `python privado/generar.py`.

Formato: 10 dígitos, con o sin espacios ni +57. Si son varios, sepáralos por coma: `300 111 2222, 310 333 4444`.

> Un invitado **sin teléfono en la hoja no podrá abrir su invitación**. La pestaña **Resumen** muestra cuántas invitaciones no tienen teléfono.

---

## 2. Conectar Google Sheets (obligatorio antes de enviar)

La hoja de la boda ya está configurada en el código (`ID_HOJA` en `Code.gs`):
`https://docs.google.com/spreadsheets/d/1a9U0Ts_jHPHnvotJQj2R4TMQZr5gtLDIkJJ1HQfmpCo/edit`

1. **Cierra el acceso público de la hoja.** Botón **Compartir** → *Acceso general* → **Restringido** → *Listo*. La hoja guardará los teléfonos de los invitados, y el script funciona igual con la hoja privada, porque corre con tu cuenta.
2. En la hoja: **Extensiones → Apps Script**.
3. Borra lo que aparece en `Código.gs` y pega **todo** el contenido de `apps-script/Code.gs`. Guarda (💾).
4. Agrega un segundo archivo: **＋ → Secuencia de comandos**, llámalo `cargarInvitados` y pega **todo** el contenido de `privado/cargar-invitados.gs`. Guarda. Este archivo tiene la lista de invitados: queda solo en tu proyecto de Google, nunca en GitHub.
5. En la barra superior elige la función **`configurar`** y pulsa **▶ Ejecutar**.
   - Google pedirá permisos: *Revisar permisos* → tu cuenta → *Configuración avanzada* → *Ir a (nombre del proyecto)* → *Permitir*. Es normal: el script es tuyo y solo trabaja con tu hoja.
   - Se crean las pestañas **Respuestas**, **Invitados** y **Resumen**.
6. Elige la función **`cargarInvitados`** y pulsa **▶ Ejecutar**. Aparecen las 39 invitaciones en la pestaña **Invitados**. Completa los teléfonos en la columna D. Si la ejecutas de nuevo más adelante, conserva los teléfonos ya escritos.
7. **Implementar → Nueva implementación**.
   - Tipo (engranaje ⚙): **Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - **Implementar** → copia la **URL de la aplicación web** (termina en `/exec`).
8. Abre `index.html`, busca `CONFIGURACIÓN` y pega la URL:
   ```js
   appsScriptUrl: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```
9. Publica el cambio (paso 3).
10. **Prueba:** pon tu propio celular en una invitación, abre la página, entra, confirma y revisa la pestaña **Respuestas**. Luego borra esa fila y quita tu número.

**Modo de prueba:** mientras `appsScriptUrl` esté vacío, la página solo abre con los celulares de prueba **300 000 0001**, **300 000 0002** y **300 000 0003** (invitaciones ficticias) y no guarda nada. Sirve para revisar el diseño. **No envíes la invitación en ese modo.**

**Si cambias el código del script después:** *Implementar → Gestionar implementaciones → ✏ Editar → Versión: Nueva versión → Implementar*. Así la URL no cambia.

**Qué guarda** (pestaña **Respuestas**):

| Fecha | Invitación | Respuesta | Asistentes | Cupos | Quiénes asisten | Quiénes no asisten | Mensaje | Teléfono usado |
|---|---|---|---|---|---|---|---|---|
| 02/12/2026 | Jorge Guerra y Jessy Ávila | Parcial | 1 | 2 | Jorge Guerra | Jessy Ávila | ¡Felicidades! | 3001112222 |

*Respuesta* puede ser **Sí, todos**, **Parcial** o **No asiste**. Si responden de nuevo, se actualiza la misma fila. La pestaña **Resumen** muestra el total de **personas que asistirán**.

**Ajustes en la pestaña Invitados:**
- **Cupos:** el total de personas. Si supera los nombres (por ejemplo *Yeilis Bermúdez, 3*), aparecen "Acompañante 1", "Acompañante 2".
- **Trato (opcional):** cómo saludar si no quieres los primeros nombres. Por ejemplo, `José Vicente` en lugar de "José".
- **Nombres:** puedes corregirlos en la hoja cuando quieras. La invitación los toma de ahí al abrirse.

---

## 3. Publicar la página en GitHub Pages (gratis)

El repositorio ya está conectado a `github.com/rastor65/jashay-brayan`.

1. Sube los archivos:
   ```bash
   git add .
   git commit -m "Invitación de boda"
   git push
   ```
2. En GitHub abre el repositorio → **Settings** → **Pages**.
3. En **Source** elige **Deploy from a branch**, rama **main**, carpeta **/ (root)** → **Save**.
4. Espera 1–2 minutos. La invitación quedará en:
   **https://rastor65.github.io/jashay-brayan/**

> En una cuenta gratuita, GitHub Pages necesita que el repositorio sea **público**. La lista de invitados no se sube (`privado/` está excluida). Lo único público son los datos generales del evento (fechas, lugares y fotos).

**¿Otro dominio (Netlify, Vercel o uno propio)?** Cambia la dirección en las etiquetas `og:url`, `og:image` y `og:image:secure_url` de `index.html`, y `ENLACE` en `privado/generar.py`.

---

## 4. Enviar las invitaciones

1. Ejecuta `python privado/generar.py` (si cambiaste la lista) y abre `privado/enlaces.html` con doble clic.
2. Cada invitación tiene **WhatsApp** (abre el chat con su mensaje personalizado), **Copiar mensaje** y **Ver invitación**.
3. Si la invitación tiene teléfono, WhatsApp abre directamente ese chat. Si no, te deja elegir el contacto.
4. La casilla **Enviada** se marca sola. El filtro **Sin enviar** muestra lo que falta. Las invitaciones sin teléfono aparecen con ⚠.

### Mensaje de ejemplo

```
Hola, Jorge y Jessy 🤍

Con la bendición de Dios y de nuestros padres, tenemos la alegría de invitarlos a nuestra boda.

💍 Brayan & Jashay
📅 Viernes 5 de febrero de 2027
⛪ Ceremonia: 5:30 p. m. · Riohacha

Hemos reservado 2 cupos en su honor. En este enlace encontrarán todos los detalles y podrán confirmar con un solo toque antes del 29 de diciembre:

https://rastor65.github.io/jashay-brayan/

🔐 Para abrirla, escriban su número de celular.

¡Será un honor contar con ustedes!
Brayan & Jashay
```

Para una sola persona el mensaje cambia solo a "invitarte", "un cupo en tu honor", "escribe tu número" y "contar contigo".

**Consejos**
- Pon el enlace **en una línea sola** para que WhatsApp muestre la vista previa con la foto.
- Antes de enviar a todos, envíatelo a ti y revisa la vista previa. WhatsApp la guarda en caché: si cambias `og.jpg`, renómbralo (por ejemplo `og2.jpg`) y actualiza `og:image`.

---

## 5. Personalizar

- **Fotos:** reemplaza `fotos/foto1.jpg … foto10.jpg` manteniendo los nombres. Se recomienda ~1600 px en el lado largo y menos de 400 KB cada una. `foto9` aparece ancha en la galería (mejor si es horizontal).
- **Portada:** reemplaza `fotos/portada-movil.jpg` (vertical, mínimo 1600 × 2400) y `fotos/portada-escritorio.jpg` (vertical 4:5, unos 1800 × 2250). Para máxima nitidez usa los archivos originales del fotógrafo, no los enviados por WhatsApp.
- **Música:** guarda la canción como `musica/cancion.mp3` (idealmente menos de 4 MB). Empieza al tocar "Ver invitación" y aparece un botón para pausarla.
- **Ubicaciones:** en `index.html`, objeto `EVENTOS`, campo `mapa`. Si Waze o Maps no encuentran el sitio exacto, puedes poner coordenadas, por ejemplo `'11.5444,-72.9072'`.
- **Fechas:** `CONFIG.fechaBoda` y `CONFIG.cierreRSVP` en `index.html`, y `CIERRE_RSVP` en `Code.gs`.
- **WhatsApp de los novios:** `CONFIG.whatsapp` en `index.html`.

## 6. Lista de verificación antes de enviar

- [ ] `appsScriptUrl` configurado; el aviso de "Vista previa" ya no aparece en la pantalla de entrada.
- [ ] Todas las invitaciones tienen teléfono (pestaña **Resumen** → "Invitaciones sin teléfono" = 0).
- [ ] Con tu celular de prueba entras, confirmas y la respuesta llega a **Respuestas**.
- [ ] Un número que no está en la lista muestra "No encontramos este número…".
- [ ] "Google Maps", "Waze" y "Agregar al calendario" funcionan en el celular.
- [ ] La vista previa en WhatsApp muestra la foto y el título.
