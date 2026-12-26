# En casa

Plan de 12 semanas para entrenar en casa con ligas cerradas, cuerda, mat, bloque y dos mancuernas de 2 kg. PWA sin dependencias ni compilación.

- **Hoy**: elige mañana (energía), tarde (fuerza) o noche (calma, sin ruido) y la app propone la sesión.
- **Plan**: cinco sesiones que rotan (glúteos y piernas, cuerda y abdomen, brazos y postura, flexibilidad, cuerpo completo) y tres niveles que suben cada 20 sesiones.
- **Plan a medida** (`#plan`): metas, días de gym y paseo, molestias y largo de las ligas arman la semana, cambian ejercicios y suman bloques extra.
- **Calentamientos** ilustrados por tipo de sesión, 15 rutinas sueltas y 7 salidas con la perra.
- **Sesión guiada**: la figura marca el ritmo de cada repetición y la app cuenta en voz alta; descansos, cambio de lado, ritmo de fondo a 120 por minuto y progresión según el esfuerzo.
- **Ficha de cada ejercicio**: técnica, error típico animado, tus marcas y cambio por otro del mismo músculo.
- **Progreso**: calendario, minutos por semana, mapa del cuerpo, mejores marcas, cinco pruebas, medidas e historial.

## Archivos

| Archivo | Qué tiene |
| --- | --- |
| `js/figures.js` | Motor de figuras: poses, codos y rodillas calculados con longitudes fijas, escenas y perra |
| `js/data.js` | Ejercicios, calentamientos, niveles, rutinas, paseos, guía y fuentes |
| `js/app.js` | Vistas, reproductor, guardado |
| `sw.js` | Uso sin conexión. Sube `VERSION` al cambiar archivos |

Los datos se guardan en el navegador (`encasa-v1`). Abierta como artefacto de Claude, también en el espacio privado de quien la usa.

Orientación general de ejercicio, no consejo médico.
