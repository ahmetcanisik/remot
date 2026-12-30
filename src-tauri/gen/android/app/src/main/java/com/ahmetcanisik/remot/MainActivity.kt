package com.ahmetcanisik.remot

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    createNotificationChannel()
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

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        NOTIFICATION_CHANNEL_ID,
        "remot Notifications",
        NotificationManager.IMPORTANCE_HIGH,
      ).apply {
        description = "Updates, timer alerts, and workspace reminders"
      }
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      manager?.createNotificationChannel(channel)
    }
  }

  companion object {
    const val NOTIFICATION_CHANNEL_ID = "remot_alerts"
    const val REQ_POST_NOTIFICATIONS = 1001
  }
}

class RemotAndroidBridge(
  private val activity: MainActivity,
  private val webView: WebView,
) {
  private val notificationSeq = AtomicInteger(1)
  private val isDownloading = AtomicBoolean(false)
  @Volatile
  private var lastDownloadedApk: File? = null

  @JavascriptInterface
  fun setSystemBarAppearance(isLightShell: Boolean, shellColorHex: String) {
    activity.applySystemBarAppearance(isLightShell, shellColorHex)
  }

  @JavascriptInterface
  fun requestNotificationPermission() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted = ContextCompat.checkSelfPermission(
        activity,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED
      if (!granted) {
        activity.runOnUiThread {
          ActivityCompat.requestPermissions(
            activity,
            arrayOf(Manifest.permission.POST_NOTIFICATIONS),
            MainActivity.REQ_POST_NOTIFICATIONS,
          )
        }
      }
    }
  }

  @SuppressLint("MissingPermission")
  @JavascriptInterface
  fun showNotification(title: String, body: String) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted = ContextCompat.checkSelfPermission(
        activity,
        Manifest.permission.POST_NOTIFICATIONS,
      ) == PackageManager.PERMISSION_GRANTED
      if (!granted) return
    }

    val openIntent = Intent(activity, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pendingFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val pendingIntent = PendingIntent.getActivity(activity, 0, openIntent, pendingFlags)

    val notification = NotificationCompat.Builder(activity, MainActivity.NOTIFICATION_CHANNEL_ID)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(pendingIntent)
      .build()

    NotificationManagerCompat.from(activity).notify(notificationSeq.getAndIncrement(), notification)
  }

  @JavascriptInterface
  fun downloadAndInstallApk(apkUrl: String, version: String) {
    if (!apkUrl.startsWith("https://")) {
      emitUpdateEvent("error", 0, "Invalid update download URL.")
      return
    }
    if (!isDownloading.compareAndSet(false, true)) {
      return
    }

    val safeVersion = version.replace(Regex("[^0-9A-Za-z._-]"), "")
      .ifBlank { "latest" }

    Thread {
      var connection: HttpURLConnection? = null
      try {
        emitUpdateEvent("downloading", 0, "Connecting to release server...")

        val updatesDir = File(activity.cacheDir, "updates").apply { mkdirs() }
        val outFile = File(updatesDir, "remot-v$safeVersion.apk")

        var currentUrl = apkUrl
        var redirects = 0
        while (redirects < 6) {
          val url = URL(currentUrl)
          if (!url.protocol.equals("https", ignoreCase = true)) {
            throw SecurityException("Refusing non-HTTPS redirect.")
          }
          val conn = (url.openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = false
            connectTimeout = 20_000
            readTimeout = 30_000
            setRequestProperty("User-Agent", "remot-android-updater")
          }
          val code = conn.responseCode
          if (code in listOf(
              HttpURLConnection.HTTP_MOVED_PERM,
              HttpURLConnection.HTTP_MOVED_TEMP,
              HttpURLConnection.HTTP_SEE_OTHER,
              307,
              308,
            )
          ) {
            val location = conn.getHeaderField("Location")
              ?: throw IllegalStateException("Redirect missing Location header.")
            conn.disconnect()
            currentUrl = URL(url, location).toString()
            redirects += 1
            continue
          }
          if (code !in 200..299) {
            conn.disconnect()
            throw IllegalStateException("Download failed with HTTP $code.")
          }
          connection = conn
          break
        }

        val activeConn = connection
          ?: throw IllegalStateException("Too many redirects while downloading update.")

        val totalBytes = activeConn.contentLengthLong
        var downloadedBytes = 0L
        var lastPct = -1
        var lastEmitMs = 0L

        activeConn.inputStream.use { input ->
          FileOutputStream(outFile).use { output ->
            val buffer = ByteArray(16 * 1024)
            while (true) {
              val read = input.read(buffer)
              if (read <= 0) break
              output.write(buffer, 0, read)
              downloadedBytes += read
              val now = System.currentTimeMillis()
              if (totalBytes > 0) {
                val pct = ((downloadedBytes * 100) / totalBytes).toInt().coerceIn(0, 99)
                if (pct >= lastPct + 2 || now - lastEmitMs >= 180L) {
                  lastPct = pct
                  lastEmitMs = now
                  emitUpdateEvent("downloading", pct, "Downloading update ($pct%)...")
                }
              } else if (now - lastEmitMs >= 350L) {
                lastEmitMs = now
                val mb = String.format(Locale.US, "%.1f", downloadedBytes / (1024.0 * 1024.0))
                emitUpdateEvent("downloading", 50, "Downloading ($mb MB)...")
              }
            }
            output.flush()
          }
        }

        if (!outFile.exists() || outFile.length() == 0L) {
          throw IllegalStateException("Downloaded APK file is empty.")
        }

        lastDownloadedApk = outFile
        emitUpdateEvent("downloading", 100, "Download complete. Preparing installer...")
        launchApkInstaller(outFile)
      } catch (e: Exception) {
        emitUpdateEvent("error", 0, e.message ?: "APK download failed.")
      } finally {
        connection?.disconnect()
        isDownloading.set(false)
      }
    }.start()
  }

  @JavascriptInterface
  fun installDownloadedApk() {
    val file = lastDownloadedApk?.takeIf { it.exists() && it.length() > 0L }
      ?: File(activity.cacheDir, "updates")
        .listFiles { f -> f.isFile && f.name.endsWith(".apk") }
        ?.maxByOrNull { it.lastModified() }

    if (file == null || !file.exists()) {
      emitUpdateEvent("error", 0, "No downloaded update found. Please download again.")
      return
    }

    launchApkInstaller(file)
  }

  private fun launchApkInstaller(apkFile: File) {
    activity.runOnUiThread {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
          !activity.packageManager.canRequestPackageInstalls()
        ) {
          emitUpdateEvent(
            "permission_required",
            100,
            "Allow 'Install unknown apps' for remot, then tap Install Update.",
          )
          val settingsIntent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${activity.packageName}"),
          ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          }
          activity.startActivity(settingsIntent)
          return@runOnUiThread
        }

        val apkUri = FileProvider.getUriForFile(
          activity,
          "${activity.packageName}.fileprovider",
          apkFile,
        )
        val installIntent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(apkUri, "application/vnd.android.package-archive")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.startActivity(installIntent)
        emitUpdateEvent(
          "ready",
          100,
          "Installer opened. Confirm update to switch to the new version.",
        )
      } catch (e: Exception) {
        emitUpdateEvent("error", 0, e.message ?: "Could not open package installer.")
      }
    }
  }

  private fun emitUpdateEvent(phase: String, progress: Int, message: String) {
    val payload = JSONObject().apply {
      put("phase", phase)
      put("progress", progress)
      put("message", message)
    }.toString()

    webView.post {
      webView.evaluateJavascript(
        "window.__remotAndroidUpdateEvent && window.__remotAndroidUpdateEvent($payload);",
        null,
      )
    }
  }
}
