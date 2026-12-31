#!/bin/sh
# Empaqueta el APK sin Gradle. Necesita ANDROID_HOME con platforms;android-34 y build-tools;34.0.0.
# KEYSTORE = ruta absoluta del almacén de firma (no se guarda en el repositorio, que es público).
set -e
cd "$(dirname "$0")"
B="$ANDROID_HOME/build-tools/34.0.0"; J="$ANDROID_HOME/platforms/android-34/android.jar"
O=$(mktemp -d); M=src/main
sed 's|<manifest \(.*\)>|<manifest \1 package="com.faunagol.app">|' $M/AndroidManifest.xml > $O/AndroidManifest.xml
"$B/aapt2" compile --dir $M/res -o $O/res.zip
"$B/aapt2" link -I "$J" --manifest $O/AndroidManifest.xml -A $M/assets --min-sdk-version 24 --target-sdk-version 34 \
  --version-code 101 --version-name 101.0 -o $O/base.apk $O/res.zip
javac -nowarn --release 17 -cp "$J" -d $O/classes $M/java/com/faunagol/app/*.java
"$B/d8" --min-api 24 --lib "$J" --output $O $O/classes/com/faunagol/app/*.class
(cd $O && zip -q base.apk classes.dex)
"$B/zipalign" -f 4 $O/base.apk $O/aligned.apk
"$B/apksigner" sign --ks "${KEYSTORE:?indica el almacén de claves en KEYSTORE}" --ks-pass pass:android --out ../dist/FaunaGol.apk $O/aligned.apk
rm -rf $O ../dist/FaunaGol.apk.idsig
