# Mugi con IA opcional

La versión de GitHub Pages utiliza acciones locales y un intérprete de comandos. Para conversación generativa, Wara incluye un servidor local opcional que conecta con la API de OpenAI.

## En Windows

1. Instala Node.js 22 o posterior y descarga el repositorio de Wara.
2. Abre PowerShell en la carpeta que contiene `index.html` y `server`.
3. Crea una clave en la plataforma de OpenAI y configura la facturación de la API. La API puede generar cargos independientes de ChatGPT.
4. Introduce la clave de forma privada en PowerShell.

```powershell
$secret = Read-Host "Clave de API de OpenAI" -AsSecureString
$env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
node .\server\mugi-server.mjs
```

5. Abre http://127.0.0.1:3210 y activa «Usar IA con OpenAI» dentro de Mugi. Lee el aviso de privacidad antes de activarlo.
6. Al terminar, pulsa Ctrl+C y ejecuta `Remove-Item Env:OPENAI_API_KEY`.

El servidor escucha solo en el equipo local. Se puede elegir otro modelo mediante `OPENAI_MODEL` y otro puerto mediante `PORT`.

## Datos y confirmaciones

La IA recibe los mensajes recientes y una lista limitada de nombres y ubicaciones de elementos para interpretar solicitudes. Estos nombres pueden contener información privada. Mugi muestra un editor antes de guardar, eliminar o mover elementos.

El navegador guarda datos distintos en GitHub Pages y en la dirección local. Para trasladar tu espacio, usa Personalizar → Exportar respaldo en la dirección original e Importar respaldo en la dirección local. El archivo contiene datos personales y financieros. Guárdalo en privado. Las credenciales del perfil no se exportan.

Este servidor es para uso local. Para ofrecer IA a visitantes de la web hace falta alojar un servidor con autenticación, límites de uso y una política de privacidad. Nunca publiques la clave de API en el repositorio.
