# Integraciones Google y Microsoft: avance y pendientes

Última actualización: 22 de diciembre de 2026.

## Hecho

- Inteligencia artificial (OpenAI) configurada y verificada en vivo (`/api/consultoria/ia` y `/api/presentaciones/ia` responden `configured: true`).
- Google, paso A: entrar con Google por Supabase.
- Google, pasos B1 a B7, ya terminados:
  - APIs de Sheets, Drive y Picker activadas.
  - Permiso `drive.file`.
  - Clave de API restringida.
  - Orígenes y redirecciones configurados, incluidos `https://www.metisalign.mx` y `https://www.metisalign.mx/api/integraciones/google/callback`.
  - Número de proyecto.
  - Marca, dominio verificado en Search Console y app publicada.
  - Verificación aprobada.
  - Variables en Vercel: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_PICKER_API_KEY`, `GOOGLE_APP_ID`.
- Avisos legales de mêtis Align en `/privacidad` y `/terminos` (PR #271), con la sección de Uso Limitado de Google.

## Pendiente para Oziel: Microsoft (pasos C)

1. **C1.** En entra.microsoft.com › Registros de aplicaciones › Nuevo registro:
   - Nombre: «mêtis».
   - Cuentas: cualquier directorio y cuentas personales.
   - Redirección Web: `https://www.metisalign.mx/api/integraciones/microsoft/callback`.
2. **C2.** Copiar el «Id. de aplicación (cliente)».
3. **C3.** Crear un secreto de cliente con vencimiento de 24 meses y copiar el «Valor». Anotar la fecha de vencimiento.
4. **C4.** Agregar los permisos delegados de Microsoft Graph: `openid`, `profile`, `email`, `offline_access`, `User.Read`, `Files.ReadWrite`.
5. **C5.** Poner las variables en Vercel (Production y Preview) y hacer Redeploy:
   - `MS_CLIENT_ID`;
   - `MS_CLIENT_SECRET` (marcada como Sensitive);
   - `MS_TENANT=common`.

## Pendiente de código (cuando Oziel lo pida)

- **Corregir el aviso de privacidad para Microsoft.** `Files.ReadWrite` da acceso al OneDrive completo, no solo a los archivos elegidos. El aviso debe decir que con Microsoft el permiso cubre el OneDrive, pero que solo se abren los archivos que la persona elige.
- **Construir la conexión con Google Sheets y Excel:** importar los valores de los indicadores y exportar reportes.
  - Regla escrita en el aviso: los datos de Google y Microsoft no se mandan a la IA.
- **Revisión de configuración** que diga si las claves están puestas, sin mostrarlas (como `/api/consultoria/ia`).
- **Botón «Continuar con Microsoft»** en el login.
- **Presentaciones:** precios y duración de los enlaces. Oziel debe dar los montos.
- **Más adelante:** publicador verificado de Microsoft, si algún cliente empresarial lo bloquea.
