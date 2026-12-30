package com.ahmetcanisik.remot

import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(RemotAndroidBridge(this, webView), "RemotAndroid")
    applySystemBarAppearance(isLightShell = false, shellColorHex = "#18181B")
  }

  @Suppress("DEPRECATION")
  fun applySystemBarAppearance(isLightShell: Boolean, shellColorHex: String) {
    runOnUiThread {
      val insetsController = WindowCompat.getInsetsController(window, window.decorView)
      insetsController.isAppearanceLightStatusBars = isLightShell
      insetsController.isAppearanceLightNavigationBars = isLightShell

      val parsedColor = try {
        Color.parseColor(shellColorHex)
      } catch (_: IllegalArgumentException) {
        if (isLightShell) Color.WHITE else Color.parseColor("#18181B")
      }

      window.decorView.setBackgroundColor(parsedColor)
      if (Build.VERSION.SDK_INT < 35) {
        window.statusBarColor = parsedColor
        window.navigationBarColor = parsedColor
      }
    }
  }
}

class RemotAndroidBridge(
  private val activity: MainActivity,
  @Suppress("unused") private val webView: WebView,
) {
  @JavascriptInterface
  fun setSystemBarAppearance(isLightShell: Boolean, shellColorHex: String) {
    activity.applySystemBarAppearance(isLightShell, shellColorHex)
  }
}
