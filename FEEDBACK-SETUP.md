# Mensajes privados y acceso de administración

Wara conserva GitHub Pages para la interfaz. Supabase guarda los mensajes y autentica al administrador. El formulario público solo puede enviar mensajes por la función `submit-feedback`; las lecturas y cambios de estado requieren una sesión autenticada cuyo correo esté en `feedback_admins`.

## Preparar Supabase

1. Crea un proyecto en Supabase y guarda su Project URL y publishable key (`sb_publishable_...`).
2. En SQL Editor, ejecuta `supabase/migrations/20261231000000_private_feedback.sql` y después `supabase/migrations/20261231000001_feedback_service_role_grant.sql`.
3. En Authentication → Users, crea el usuario administrador con el correo autorizado y una contraseña propia. El acceso no usa GitHub.
4. En SQL Editor, añade el correo autorizado. Sustituye el ejemplo por el correo real:

```sql
insert into public.feedback_admins(email)
values (lower(trim('ADMIN_EMAIL_HERE')))
on conflict (email) do nothing;
```

5. En Edge Functions → Secrets, crea `FEEDBACK_RATE_SALT` con un valor aleatorio y privado. Después abre Edge Functions → Deploy a new function → Via Editor, llama a la función `submit-feedback`, pega el contenido de `supabase/functions/submit-feedback/index.ts` y despliega. En los detalles de la función, desactiva `Verify JWT`.
6. Para recibir un aviso por correo con cada mensaje nuevo, crea una cuenta en Resend y una API key con permiso **Sending access**. En Edge Functions → Secrets, guarda la clave como `RESEND_API_KEY` y vuelve a desplegar `submit-feedback`. El aviso se envía a `jtpoll205@gmail.com` con el asunto, tipo, descripción y enlace a la bandeja privada. El remitente inicial usa `onboarding@resend.dev`; para enviar desde una dirección de Wara, verifica un dominio propio en Resend y configura `WARA_FEEDBACK_FROM` como otro secreto con una dirección de ese dominio.

`FEEDBACK_RATE_SALT` debe ser un secreto aleatorio de al menos 24 caracteres. No lo pongas en el navegador ni en GitHub. La función usa `@supabase/server` y la secret key predeterminada que Supabase proporciona al runtime. Esa clave nunca se copia al frontend ni a GitHub Pages.

7. El Project URL y la publishable key del proyecto se configuran en el frontend como claves públicas. No agregues una secret key al repositorio.
8. Cuando la tabla y la función estén desplegadas, un cambio a `main` publicará la conexión.

## Recuperar la contraseña del administrador

En Authentication → URL Configuration, añade `https://enpoll.github.io/wara/` a Redirect URLs. En la pantalla de acceso, escribe el correo de la cuenta y pulsa «¿Olvidaste tu contraseña?». El enlace de Supabase vuelve a Wara para guardar una contraseña nueva. Supabase no confirma si la cuenta existe en la respuesta de recuperación; revisa también spam.

## Usar el panel

En Wara, abre Comentarios → Acceso de administración e inicia sesión con el correo invitado. El panel permite leer los últimos mensajes y cambiar su estado a Nuevo, En revisión, Atendido o Archivado. Cerrar la ventana cierra la sesión del panel en ese navegador.

Los visitantes envían sin cuenta de GitHub y sin crear una cuenta en Wara. El correo de respuesta es opcional. El contenido queda privado y no se publica como GitHub Issue. El endpoint limita el tamaño y la frecuencia de envíos; los registros internos guardan un hash con sal de la dirección de red para aplicar ese límite.
