# Activación de autenticación BodyVision IA

La autenticación local se mantiene desactivada mientras `DEMO_MODE=true`. Para activar el acceso DNI/contraseña en Render:

1. Confirma que `DATABASE_URL` apunta a la base PostgreSQL persistente de Render (no SQLite).
2. En el servicio API, abre **Environment** y configura:
   - `DEMO_MODE=false`
   - `CORS_ORIGINS=https://bodyvisionia2.vercel.app`
   - `AUTH_SECRET`: valor aleatorio de al menos 32 caracteres. Genera uno localmente, por ejemplo con `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
   - `INITIAL_SUPERADMIN_DNI=000000001` (ya es el valor predeterminado; puedes dejarlo sin configurar)
   - `INITIAL_SUPERADMIN_NAME=Superadministrador`
   - `INITIAL_SUPERADMIN_PASSWORD`: contraseña única de al menos 12 caracteres, configurada directamente en Render.
3. Guarda los cambios y despliega. El contenedor ejecuta `alembic upgrade head` antes de iniciar FastAPI.
4. En cuanto la API inicie, el bootstrap crea la cuenta SUPERADMIN una sola vez. La marca `bootstrap_state` impide que se vuelva a crear en reinicios posteriores. Si ya existe cualquier cuenta, no crea una cuenta inicial nueva.
5. Comprueba `/api/v1/health` y prueba el inicio de sesión en `https://bodyvisionia2.vercel.app/login`.

## Seguridad y operación

- No pongas contraseñas ni `AUTH_SECRET` en GitHub, Vercel ni mensajes de chat.
- El DNI se enmascara en la lista de cuentas; las contraseñas se almacenan con Argon2id.
- Los tokens duran 8 horas y cada petición vuelve a comprobar que la cuenta siga activa y conserva su rol actual.
- El inicio de sesión limita los intentos por IP a 5 por minuto.
- La administración de cuentas requiere permisos verificados en el backend. Un ADMIN no puede crear ni promover otras cuentas a ADMIN o SUPERADMIN.
- El primer DNI es un identificador de prueba solicitado para la instalación. Cámbialo por un DNI válido antes de usar el sistema con personal real.
- No cambies `DEMO_MODE` a false hasta confirmar que PostgreSQL y las variables anteriores están configuradas. Si falta alguna, la API debe fallar al arrancar en lugar de abrir un acceso incompleto.
