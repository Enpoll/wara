# Wara

Demo en línea: https://enpoll.github.io/wara/

Demo web estática de Wara para GitHub Pages.

## Publicación

1. Sube estos archivos a un repositorio público de GitHub.
2. En Settings → Pages, elige Deploy from a branch.
3. Selecciona la rama principal y la carpeta / (root).
4. Abre la dirección indicada por GitHub Pages.

El botón Comentarios prepara una incidencia pública en el repositorio cuando la web se sirve desde un dominio github.io. Activa Issues en el repositorio. Para un dominio propio, define WARA_FEEDBACK_REPO al generar la página.

Los perfiles y datos se guardan en el navegador de cada visitante. Esta demo no sincroniza datos ni ofrece autenticación de servidor. No introduzcas datos financieros sensibles.

Para regenerar la publicación desde el proyecto de trabajo ejecuta `node work/build-wara-pages.cjs`.
