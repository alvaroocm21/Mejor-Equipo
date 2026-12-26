package com.faunagol.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

/** Muestra el juego (assets/index.html). La partida se guarda en el almacenamiento local de la app. */
public class MainActivity extends Activity {
    private static final int ELEGIR_IMAGEN = 1;
    private WebView web;
    private ValueCallback<Uri[]> pendiente;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        // Sin esto el WebView no abre el selector de imágenes del editor.
        web.setWebChromeClient(new Selector(this));
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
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
                app.startActivityForResult(params.createIntent(), ELEGIR_IMAGEN);
            } catch (android.content.ActivityNotFoundException e) {
                app.pendiente = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int codigo, int resultado, Intent datos) {
        if (codigo != ELEGIR_IMAGEN || pendiente == null) return;
        pendiente.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultado, datos));
        pendiente = null;
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.atras && window.atras()", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }
}
