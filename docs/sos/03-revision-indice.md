# Revisión del Alignment Index y del modelo de madurez · documento de brechas

Estado: **revisión, sin cambios aplicados**. No se reemplaza nada del Índice actual. Cualquier ajuste se propone aquí y se aprueba antes de tocar el cuestionario o el sitio.

## 1. Qué existe hoy

El Índice vive en `app/src/lib/indice/questions.ts` (español) y `questions.en.ts` (inglés), y su diseño en `docs/indice-de-alineacion.md`. Tiene 5 dimensiones × 4 preguntas, escala 0–4 con opciones redactadas para cada pregunta, resultado 0–100 (promedio simple de dimensiones) y cuatro niveles: Desconectada (0–29), En construcción (30–54), Alineada con esfuerzo (55–74) y Alineada y en ritmo (75–100). Muestra la dimensión más baja con dos recomendaciones y una comparación con un benchmark de referencia por tamaño de empresa.

## 2. Brechas encontradas

| # | Brecha | Por qué importa | Propuesta (no aplicada) |
|---|---|---|---|
| 1 | Las preguntas 1 y 2 del documento de diseño hablan de «objetivos a 3–5 años»; el código ya usa «MEGA a 5–10 años». | Dos versiones del mismo instrumento. | Actualizar el documento de diseño para que diga lo mismo que el código. |
| 2 | El benchmark por tamaño es un supuesto, no una muestra. | Se podría leer como dato real. | Mantener la etiqueta «referencia» visible en la página de resultados y reemplazarlo cuando haya al menos 30 respuestas por segmento. |
| 3 | No hay dimensión explícita de personas o liderazgo (las 1:1 y el desarrollo sólo aparecen indirectamente). | La metodología pone a las personas al centro. | Evaluar, en una versión 2, una pregunta de conversaciones 1 a 1 dentro de «Ritmo de gestión», sin cambiar el número de dimensiones. |
| 4 | Growth no se mide. | Es una de las tres prácticas. | No agregar al Índice; medir Growth con el Growth Engine para no alargar el cuestionario. |
| 5 | Los niveles son de un solo eje (0–100) y no relacionan nivel con fase del método. | La recomendación ya sugiere servicio, pero no fase. | Agregar a cada nivel la fase de entrada sugerida (Desconectada y En construcción: Discover + Design; Alineada con esfuerzo: Align + Execute; Alineada y en ritmo: Evolve). Sólo texto. |
| 6 | Una sola persona responde en el sitio. | La dispersión entre directivos es un hallazgo importante. | En consultoría, aplicarlo a todo el equipo directivo con la plantilla del Toolkit (ya incluido en la metodología). |
| 7 | No hay registro de versión del cuestionario en cada respuesta. | Si cambian preguntas, no se pueden comparar resultados. | Guardar la versión del cuestionario con cada respuesta (requiere migración; se propone para después). |

## 3. Lo que no se va a afirmar

El Índice es una herramienta de diagnóstico práctica basada en experiencia de consultoría. No tiene validación psicométrica ni científica y no se presentará como tal. Tampoco se afirma que mida el desempeño financiero.

## 4. Siguiente paso

Si apruebas, se hacen primero las brechas 1 y 5 (solo texto, sin base de datos). Las brechas 3 y 7 se dejan para una versión 2 del Índice.
