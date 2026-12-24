package net.luckcraft.panel

import android.app.Activity
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Environment
import android.provider.Settings
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** Confere no GitHub se ha versao nova, baixa o APK e abre o instalador. */
class Updater(private val activity: Activity, private val notify: (String, String) -> Unit) {

    private val prefs = activity.getSharedPreferences("updater", Context.MODE_PRIVATE)
    private var pending: Release? = null
    private var downloadId = -1L
    private var receiver: BroadcastReceiver? = null

    val installedCode: Int
        get() = PackageInfoCompat.getLongVersionCode(
            activity.packageManager.getPackageInfo(activity.packageName, 0),
        ).toInt()

    val installedName: String
        get() = activity.packageManager.getPackageInfo(activity.packageName, 0).versionName ?: "?"

    /** Roda fora da thread principal. Devolve o JSON que vai para a interface. */
    fun check(force: Boolean): String {
        val now = System.currentTimeMillis()
        val cached = prefs.getString("last_json", null)
        if (!force && cached != null && now - prefs.getLong("last_check", 0) < SIX_HOURS) {
            return result(UpdateChecker.parse(cached))
        }
        return try {
            val body = httpGet(LATEST_URL)
            prefs.edit().putString("last_json", body).putLong("last_check", now).apply()
            result(UpdateChecker.parse(body))
        } catch (e: Exception) {
            JSONObject().put("error", "Sem conexão para verificar atualização").toString()
        }
    }

    private fun result(r: Release?): String {
        val out = JSONObject()
        if (r != null && UpdateChecker.isNewer(r, installedCode)) {
            pending = r
            out.put("available", true).put("tag", r.tag).put("size", r.apkSize).put("notes", r.notes)
        } else {
            pending = null
            out.put("available", false)
        }
        return out.put("current", installedName).toString()
    }

    fun canInstall(): Boolean = activity.packageManager.canRequestPackageInstalls()

    /** Abre a tela do Android "Instalar apps desconhecidos" do LuckPanel (a interface explica antes). */
    fun openInstallSettings() {
        activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName)))
    }

    private fun statusOf(id: Long): Int? {
        val dm = activity.getSystemService(DownloadManager::class.java)
        dm.query(DownloadManager.Query().setFilterById(id)).use { c ->
            if (c == null || !c.moveToFirst()) return null
            return c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
        }
    }

    fun start() {
        val r = pending ?: return notify("error", "Nenhuma atualização disponível")
        if (!canInstall()) return notify("permission", "Falta permitir que o LuckPanel instale atualizações")
        if (downloadId != -1L && UpdateChecker.isBusy(statusOf(downloadId))) return notify("downloading", "A atualização já está baixando...")
        val file = apkFile()
        file.delete()
        val dm = activity.getSystemService(DownloadManager::class.java)
        val req = DownloadManager.Request(Uri.parse(r.apkUrl))
            .setTitle("LuckPanel ${r.tag}")
            .setDescription("Baixando atualização")
            .setDestinationUri(Uri.fromFile(file))
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
        downloadId = dm.enqueue(req)
        notify("downloading", "Baixando ${r.tag}...")
        receiver?.let { runCatching { activity.unregisterReceiver(it) } }
        val rec = object : BroadcastReceiver() {
            override fun onReceive(ctx: Context, intent: Intent) {
                if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != downloadId) return
                runCatching { activity.unregisterReceiver(this) }
                receiver = null
                downloadId = -1L
                finish(r, file)
            }
        }
        receiver = rec
        ContextCompat.registerReceiver(activity, rec, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED)
    }

    private fun finish(r: Release, file: File) {
        if (!file.exists() || !UpdateChecker.isComplete(file.length(), r)) {
            file.delete()
            notify("error", "O download não terminou direito. Tente de novo.")
            return
        }
        notify("installing", "Abrindo o instalador...")
        val uri = FileProvider.getUriForFile(activity, activity.packageName + ".files", file)
        activity.startActivity(
            Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
        )
    }

    private fun apkFile() = File(activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "LuckPanel-update.apk")

    private fun httpGet(url: String): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15_000
        c.readTimeout = 15_000
        c.setRequestProperty("Accept", "application/vnd.github+json")
        c.setRequestProperty("User-Agent", "LuckPanel-App")
        try {
            if (c.responseCode != 200) throw IllegalStateException("HTTP ${c.responseCode}")
            return c.inputStream.bufferedReader().use { it.readText() }
        } finally {
            c.disconnect()
        }
    }

    companion object {
        const val LATEST_URL = "https://api.github.com/repos/VictorKretschmer/luckpanel-app/releases/latest"
        private const val SIX_HOURS = 6L * 60 * 60 * 1000
    }
}
