package com.faunagol.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Muestra el juego (assets/index.html). La partida se guarda en el almacenamiento local de la app. */
public class MainActivity extends Activity {
    private static final int ELEGIR_ARCHIVO = 1;
    private static final int GUARDAR_COPIA = 2;
    private WebView web;
    private ValueCallback<Uri[]> pendiente;
    private String copia;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        // Sin esto el WebView no abre el selector de archivos (imágenes y copias).
        web.setWebChromeClient(new Selector(this));
        // El juego solo carga sus propios archivos, así que el puente no queda expuesto a páginas ajenas.
        web.addJavascriptInterface(new Puente(this), "Android");
        setContentView(web);
        if (state != null) copia = state.getString("copia");
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (copia != null && copia.length() < 200000) state.putString("copia", copia);
    }

    private void pedirDestino(String nombre, String contenido) {
        copia = contenido;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("application/json");
        i.putExtra(Intent.EXTRA_TITLE, nombre);
        try {
            startActivityForResult(i, GUARDAR_COPIA);
        } catch (android.content.ActivityNotFoundException e) {
            aviso("Este móvil no tiene dónde guardar archivos.");
        }
    }

    private void escribir(Uri destino) {
        try (OutputStream salida = getContentResolver().openOutputStream(destino, "wt")) {
            salida.write(copia.getBytes(StandardCharsets.UTF_8));
            aviso("Copia guardada.");
        } catch (Exception e) {
            aviso("No se ha podido guardar la copia.");
        }
    }

    private void aviso(String texto) {
        Toast.makeText(this, texto, Toast.LENGTH_LONG).show();
    }

    /* Lo que el juego puede pedirle a Android. */
    private static final class Puente {
        private final MainActivity app;

        Puente(MainActivity app) {
            this.app = app;
        }

        @JavascriptInterface
        public void guardar(String nombre, String contenido) {
            app.runOnUiThread(() -> app.pedirDestino(nombre, contenido));
        }
    }

    /* Clase con nombre y estática: la herramienta d8 falla con la clase anónima. */
    private static final class Selector extends WebChromeClient {
        private final MainActivity app;

        Selector(MainActivity app) {
            this.app = app;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> respuesta, FileChooserParams params) {
            if (app.pendiente != null) app.pendiente.onReceiveValue(null);
            app.pendiente = respuesta;
            try {
                Intent i = params.createIntent();
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                app.startActivityForResult(i, ELEGIR_ARCHIVO);
            } catch (android.content.ActivityNotFoundException e) {
                app.pendiente = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int codigo, int resultado, Intent datos) {
        if (codigo == GUARDAR_COPIA) {
            if (resultado == RESULT_OK && datos != null && datos.getData() != null && copia != null) escribir(datos.getData());
            copia = null;
            return;
        }
        if (codigo != ELEGIR_ARCHIVO || pendiente == null) return;
        Uri[] elegidos = WebChromeClient.FileChooserParams.parseResult(resultado, datos);
        // Al marcar varios archivos llegan en el ClipData, que parseResult no siempre mira.
        if (resultado == RESULT_OK && datos != null && datos.getClipData() != null) {
            elegidos = new Uri[datos.getClipData().getItemCount()];
            for (int n = 0; n < elegidos.length; n++) elegidos[n] = datos.getClipData().getItemAt(n).getUri();
        }
        pendiente.onReceiveValue(elegidos);
        pendiente = null;
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.atras && window.atras()", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }
}
