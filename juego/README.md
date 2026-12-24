# FaunaGol

Juego Android de fútbol con criaturas originales y modo carrera. Varias cuentas (equipos) en un mismo móvil
comparten una liga de 10 equipos; los que no son de una cuenta los lleva la máquina. Funciona sin internet.

- Cada cuenta puede tener PIN. La jornada se juega cuando todas las cuentas están marcadas como listas.
- Plantilla, alineación, táctica, mercado, entrenamiento, sucesos de vestuario y temporadas.
- La partida se guarda en el móvil; al desinstalar la app se puede perder.

```
node --test juego/test/engine.test.js      # pruebas de las reglas
./gradlew :juego:assembleRelease           # APK en juego/build/outputs/apk/release/
```

APK listo para instalar: `dist/FaunaGol.apk` (Android 7.0+).
