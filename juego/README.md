# FaunaGol

Juego Android de fútbol con criaturas originales y modo carrera. Varias cuentas (equipos) en un mismo móvil
comparten una liga de 10 equipos de 11 jugadores; los que no son de una cuenta los lleva la máquina. Funciona sin internet.

- Cada cuenta puede tener PIN. La jornada se juega cuando todas las cuentas están marcadas como listas.
- Formaciones con química, cartas, sobres, mercado, entrenamiento, vestuario, partidos simulados o jugables (cámara, choques hasta 3 contra 3, técnicas, tiros, paradas y cambios) y temporadas. Colección de 420 criaturas propias con evoluciones y álbum, 13 formaciones, entrenamiento, mercado con pujas y cláusulas, tienda, estadio, finanzas, cantera, correo y redes.
- Estilo pixel art propio (criaturas, iconos y estadio se dibujan en `arte.js`). Fuentes Jersey 15 y Nunito (OFL).
- La partida se guarda en el móvil; al desinstalar la app se puede perder.

```
node --test juego/test/*.test.js          # pruebas de las reglas
./gradlew :juego:assembleRelease           # APK en juego/build/outputs/apk/release/
```

APK listo para instalar: `dist/FaunaGol.apk` (Android 7.0+).

## Sucesos

Previa y resumen de cada jornada, minuto a minuto con estadísticas, lesiones y sanciones, e historias del vestuario con decisiones (`historias.js`).

## Copas

Liga, Copa del Rey, Supercopa y Copa de Campeones (con clubes extranjeros) entre jornadas, con sorteo, cuadro, pantalla de campeón, penaltis, vitrina y gala de premios (`copas.js`).

## Sobres

Se abren carta a carta: deslizar a la izquierda ficha y a la derecha tritura por dinero. Hay uno gratis cada 6 horas y comprar uno cuesta 15.000 €.

## Más

Entreno por líneas con minijuegos, cofre de reservas, relaciones del vestuario, calendario con fechas, códigos secretos y guía para cuentas nuevas.

## Cambiar de móvil

En la pantalla de cuentas: «Guardar copia» crea un archivo con cuentas, criaturas y ajustes (incluye los PIN sin cifrar); «Restaurar una copia» lo carga en otro móvil (`copia.js`).

## Escudo

Cada cuenta puede usar una imagen propia como escudo (panel «Escudo» en Inicio).

## Tipos

Los 18 tipos clásicos, con ventajas, resistencias e inmunidades (`TIPOS` en `engine.js`).

## Eventos y poderes

Eventos especiales con premio y Clásico contra un rival a elegir (`eventos.js`), porcentaje de cartas buenas en la Tienda, poderes en el partido y metas de «me gusta».

## Forma

De -5 a +5 según resultados, goles, minutos, cansancio y entreno; se suma a la media y se reinicia cada temporada.

## Cargar criaturas desde archivos

En «Mis criaturas» se eligen a la vez un CSV y las imágenes. Cabecera: `nombre;tipo;evoluciona_a;imagen;mega;mega_tipo;mega_imagen` (solo «nombre» y, si es nueva, «tipo» son obligatorias) (ver `ejemplo-criaturas.csv`). `imagen` admite el nombre de un archivo o un enlace `https` a la imagen.

## Editor

Para cualquier criatura se puede fijar la media mínima y máxima, el precio, la preevolución y la evolución.

En «Editor» se crean criaturas propias (nombre, tipo, posición, media, evolución y dibujo) y en la ficha de cada jugador se le cambia el nombre.

## Criaturas de Tuxemon

`src/main/assets/tux/` y `tux.js` salen del proyecto [Tuxemon](https://tuxemon.org) con `tools/tuxemon.py`.
Autores y licencias en `src/main/assets/tux/CREDITOS.md`.
