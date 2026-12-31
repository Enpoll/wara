# Wara

Demo en línea: https://enpoll.github.io/wara/

Demo web estática de Wara para GitHub Pages.

Mugi entiende comandos en lenguaje natural para crear, editar, borrar y reorganizar contenido. Los cambios que modifican datos se presentan para revisión y confirmación. La versión pública funciona localmente en el navegador; no envía los datos a un servicio de IA.

## Publicación

1. Sube estos archivos a un repositorio público de GitHub.
2. En Settings → Pages, elige Deploy from a branch.
3. Selecciona la rama principal y la carpeta / (root).
4. Abre la dirección indicada por GitHub Pages.

El botón Comentarios prepara una incidencia pública en el repositorio cuando la web se sirve desde un dominio github.io. Activa Issues en el repositorio. Para un dominio propio, define WARA_FEEDBACK_REPO al generar la página.

Los perfiles y datos se guardan en el navegador de cada visitante. Esta demo no sincroniza datos ni ofrece autenticación de servidor. No introduzcas datos financieros sensibles.

Cada cambio enviado a `main` activa el workflow de GitHub Pages.

La integración opcional con IA generativa y sus pasos de uso local están descritos en [MUGI-IA.md](MUGI-IA.md). GitHub Pages no ejecuta ese servidor.

El formulario privado de comentarios y su panel administrador se conectan a Supabase. Consulta [FEEDBACK-SETUP.md](FEEDBACK-SETUP.md) para crear el backend, invitar la cuenta administradora y configurar los secretos de despliegue.
