/**
 * Aviso de privacidad y términos de mêtis Align (www.metisalign.mx/privacidad y /terminos).
 * Son distintos de los de MÊTIS CEO (components/site/ceo-landing/legal-content.ts), que siguen en /legal/*.
 *
 * La sección de Google y Microsoft es la que revisa Google para verificar la app (permiso drive.file).
 * Si cambia lo que se lee de Google/Microsoft, o con quién se comparte, se actualiza aquí ANTES de publicar el cambio.
 * Compromisos que la integración debe cumplir: solo archivos elegidos por el usuario, sin publicidad,
 * sin venta, sin entrenar modelos de IA y sin mandar esos datos a proveedores de IA.
 * Debe revisarlo un abogado.
 */
import { CONTACT_EMAIL } from "../../../lib/site";

export const LEGAL_ALIGN_UPDATED = "22 de diciembre de 2026";

export const GOOGLE_POLICY_URL = "https://developers.google.com/terms/api-services-user-data-policy";

export interface SeccionLegal { id: string; title: string; body: string[]; items?: string[] }
export interface DocLegal { title: string; description: string; intro: string; sections: SeccionLegal[] }

export const PRIVACIDAD_ALIGN: DocLegal = {
  title: "Aviso de privacidad",
  description: "Qué datos trata la plataforma mêtis Align, para qué los usa, cómo funciona la conexión con Google y Microsoft y cómo ejercer tus derechos.",
  intro: "Este aviso explica qué datos personales trata mêtis en su sitio metisalign.mx y en la plataforma mêtis Align (tablero de indicadores, compromisos, sesiones, proyectos y reportes para empresas), para qué los usa y cómo puedes ejercer tus derechos, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.",
  sections: [
    {
      id: "responsable",
      title: "Responsable",
      body: [`El responsable del tratamiento de tus datos es mêtis, con domicilio en Monterrey, Nuevo León, México. Para cualquier asunto relacionado con tus datos escribe a ${CONTACT_EMAIL}.`],
    },
    {
      id: "datos",
      title: "Datos que tratamos",
      body: ["La plataforma es para empresas que contratan a mêtis. Para entrar necesitas que tu empresa te invite por correo y una cuenta con ese correo, con contraseña o con Google. Tratamos:"],
      items: [
        "Datos de cuenta: nombre, correo electrónico y, si entras con Google o Microsoft, el identificador de tu cuenta y tu foto de perfil.",
        "Datos de tu papel en la empresa: puesto, área, equipo y permisos dentro de la plataforma.",
        "La información de trabajo que tú y tu empresa capturan: indicadores y sus valores, metas, compromisos y subcompromisos, responsables y fechas, notas, sesiones, proyectos, decisiones y reportes.",
        "Preferencias de avisos, como los recordatorios por correo.",
        "Registros técnicos de uso cuando tienes sesión iniciada, para mantener la seguridad, medir qué funciones se usan y corregir errores.",
        "Si usas el formulario de contacto del sitio: nombre, correo, empresa y tu mensaje. Ese mensaje nos llega por correo y no se guarda en la plataforma.",
      ],
    },
    {
      id: "finalidades",
      title: "Para qué los usamos",
      body: [
        "Usamos tus datos para darte el servicio: identificarte al entrar, mostrar a cada persona lo que le corresponde según su empresa y sus permisos, guardar la información de trabajo, enviar los recordatorios que se activen y dar soporte. También para mejorar el producto con información agregada.",
        "La información de trabajo pertenece a tu empresa. mêtis la trata por cuenta de ella y solo para prestarle el servicio. No vendemos datos personales ni los usamos para publicidad.",
      ],
    },
    {
      id: "google-microsoft",
      title: "Conexión con Google y Microsoft",
      body: [
        "Puedes entrar con tu cuenta de Google. En ese caso Google nos comparte tu nombre, correo y foto de perfil, que usamos solo para crear tu cuenta e identificarte.",
        "Si tú lo decides, puedes conectar Google Sheets o Microsoft Excel para traer datos a la plataforma, por ejemplo los valores de tus indicadores, o para llevar un reporte a una hoja de cálculo. Para eso pedimos el permiso más limitado que existe: acceso únicamente a los archivos que tú eliges con el selector de Google o Microsoft, o a los que la plataforma crea por indicación tuya. No vemos ni podemos abrir el resto de tu Drive o OneDrive.",
        "De esos archivos leemos solo las celdas necesarias para lo que pediste, y escribimos solo cuando tú das la instrucción. Lo que importas queda guardado en la plataforma como información de trabajo de tu empresa. Guardamos el permiso de acceso de forma cifrada, solo mientras la conexión esté activa.",
        "Los datos que obtenemos de Google o Microsoft:",
      ],
      items: [
        "Se usan solo para dar o mejorar las funciones que ves en la plataforma y que tú activaste.",
        "No se venden, no se usan para publicidad ni para crear perfiles de publicidad.",
        "No se usan para entrenar modelos de inteligencia artificial, ni nuestros ni de terceros, y no se envían a proveedores de inteligencia artificial.",
        "No se transfieren a terceros, salvo a los proveedores que alojan la plataforma, cuando la ley lo exija o en una fusión o venta de mêtis con aviso previo.",
        "Ninguna persona de mêtis los lee, salvo que nos des permiso para un caso de soporte concreto, cuando sea necesario por seguridad o cuando la ley lo exija.",
      ],
    },
    {
      id: "google-limited-use",
      title: "Uso limitado de los datos de Google",
      body: [
        "El uso y la transferencia que hace mêtis de la información recibida de las API de Google se ajustan a la Política de Datos de Usuario de los Servicios de API de Google, incluidos los requisitos de Uso Limitado.",
        "mêtis’s use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.",
      ],
    },
    {
      id: "desconectar",
      title: "Cómo desconectar Google o Microsoft",
      body: [
        "Puedes desconectar la integración en cualquier momento desde la configuración de la plataforma. Al hacerlo borramos el permiso de acceso guardado. También puedes quitar el acceso directamente en tu cuenta de Google (myaccount.google.com/permissions) o de Microsoft (myapps.microsoft.com o account.microsoft.com).",
        "Desconectar no borra los datos que ya importaste a la plataforma, porque forman parte de la información de trabajo de tu empresa. Si quieres que también los eliminemos, escríbenos.",
      ],
    },
    {
      id: "inteligencia",
      title: "Funciones de inteligencia artificial",
      body: ["Algunas empresas activan funciones de apoyo con inteligencia artificial, como sugerencias para presentaciones o diagnósticos. Cuando tu empresa las activa, enviamos a OpenAI solo el texto y el contexto de trabajo necesarios para esa sugerencia, sin tu correo ni tu teléfono, y nunca datos obtenidos de Google o Microsoft. OpenAI no usa esa información para entrenar sus modelos."],
    },
    {
      id: "proveedores",
      title: "Con quién compartimos datos",
      body: ["Para operar el servicio usamos proveedores que tratan datos por cuenta nuestra, bajo contrato y con sus propias medidas de seguridad. Algunos están fuera de México:"],
      items: [
        "Supabase, para las cuentas y la base de datos.",
        "Vercel, para alojar el sitio y la plataforma.",
        "Resend, para enviar correos, como invitaciones y recordatorios.",
        "Google y Microsoft, para entrar con tu cuenta y para las conexiones con hojas de cálculo que tú actives.",
        "OpenAI, solo si tu empresa activa las funciones de inteligencia artificial.",
      ],
    },
    {
      id: "conservacion",
      title: "Seguridad y conservación",
      body: ["La información viaja cifrada y cada empresa solo puede ver la suya. Conservamos los datos mientras tu empresa tenga el servicio contratado o tu cuenta siga activa. Cuando termina, los eliminamos o anonimizamos en un plazo razonable, salvo lo que la ley nos obligue a guardar."],
    },
    {
      id: "dispositivo",
      title: "Almacenamiento en tu dispositivo",
      body: ["Usamos una cookie de sesión para mantenerte dentro de la plataforma y el almacenamiento local del navegador para recordar preferencias y trabajar más rápido. No usamos cookies de publicidad."],
    },
    {
      id: "derechos",
      title: "Tus derechos",
      body: [`Puedes acceder a tus datos, corregirlos, pedir que los eliminemos u oponerte a un uso específico (derechos ARCO), así como revocar tu consentimiento. Escribe a ${CONTACT_EMAIL} desde el correo de tu cuenta indicando qué solicitas. Te respondemos en un máximo de 20 días hábiles. Si la información es de tu empresa, coordinamos la solicitud con ella.`],
    },
    {
      id: "cambios",
      title: "Cambios a este aviso",
      body: ["Si cambia lo que tratamos o con quién lo compartimos, actualizaremos este aviso y la fecha de arriba. Si el cambio es relevante, te avisaremos por correo o dentro de la plataforma."],
    },
  ],
};

export const TERMINOS_ALIGN: DocLegal = {
  title: "Términos de uso",
  description: "Las reglas para usar la plataforma mêtis Align.",
  intro: "Estos términos regulan el uso del sitio metisalign.mx y de la plataforma mêtis Align. Si tu empresa firmó un contrato con mêtis, ese contrato prevalece sobre estos términos en lo que sea distinto. Al usar la plataforma aceptas estas condiciones.",
  sections: [
    {
      id: "servicio",
      title: "Qué es mêtis Align",
      body: ["Es una plataforma para que las empresas den seguimiento a su estrategia: indicadores, compromisos, sesiones de seguimiento, proyectos y reportes. Se usa como parte de los servicios de consultoría de mêtis o por contratación directa de la empresa."],
    },
    {
      id: "cuenta",
      title: "Tu cuenta",
      body: ["Entras por invitación de tu empresa. Eres responsable de cuidar el acceso a tu correo y a tu cuenta de Google o Microsoft, y de la actividad que se haga con tu usuario. Tu empresa decide quién tiene acceso y con qué permisos, y puede quitarlo en cualquier momento."],
    },
    {
      id: "informacion",
      title: "La información de tu empresa",
      body: ["La información que tu empresa captura o importa sigue siendo suya. mêtis la usa solo para prestar el servicio, conforme al aviso de privacidad. Tu empresa es responsable de tener derecho a cargar esa información y de que sea correcta."],
    },
    {
      id: "integraciones",
      title: "Conexiones con Google y Microsoft",
      body: ["Las conexiones con Google Sheets y Microsoft Excel son opcionales y las activa cada persona. Solo acceden a los archivos que eliges. Su uso también está sujeto a los términos de Google y de Microsoft. Puedes desconectarlas cuando quieras."],
    },
    {
      id: "uso",
      title: "Uso permitido",
      body: ["Usa la plataforma solo para fines de trabajo legítimos de tu empresa. No está permitido:"],
      items: [
        "Intentar acceder a cuentas, empresas o datos que no te corresponden.",
        "Usar herramientas automatizadas para extraer información o saturar el servicio.",
        "Cargar contenido ilegal, ofensivo, con virus o datos personales de terceros sin tener derecho a hacerlo.",
        "Copiar, revender o redistribuir la plataforma, sus metodologías o sus materiales.",
      ],
    },
    {
      id: "propiedad",
      title: "Propiedad intelectual",
      body: ["La plataforma, sus metodologías, textos, diseño y la marca mêtis son de mêtis. Te damos permiso de usarlos dentro del servicio mientras tu empresa tenga acceso."],
    },
    {
      id: "ia",
      title: "Sugerencias de inteligencia artificial",
      body: ["Cuando están activas, las sugerencias de inteligencia artificial son un apoyo. Pueden contener errores y siempre debe revisarlas una persona antes de usarlas. No son asesoría legal, financiera ni fiscal."],
    },
    {
      id: "disponibilidad",
      title: "Disponibilidad y cambios",
      body: ["Buscamos que el servicio funcione sin interrupciones, pero puede haber fallas o mantenimiento. Podemos mejorar o ajustar funciones. Si cambiamos estos términos de forma relevante, te avisaremos."],
    },
    {
      id: "responsabilidad",
      title: "Responsabilidad",
      body: ["La plataforma se ofrece tal como está, en los términos del contrato de tu empresa. En la medida que permita la ley, mêtis no responde por decisiones de negocio tomadas con base en la información capturada en la plataforma."],
    },
    {
      id: "ley",
      title: "Ley aplicable",
      body: ["Estos términos se rigen por las leyes de México. Cualquier controversia se resolverá ante los tribunales competentes de Monterrey, Nuevo León."],
    },
  ],
};
