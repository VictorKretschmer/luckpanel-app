package net.luckcraft.panel

import org.json.JSONException
import org.json.JSONObject

data class Release(val tag: String, val code: Int, val apkUrl: String, val apkSize: Long, val notes: String)

/** Regras puras da atualizacao: ler a versao publicada no GitHub e decidir se instala. */
object UpdateChecker {
    private val TAG = Regex("""v(\d{1,2})\.(\d{1,2})\.(\d{1,2})""")
    private val APK_NAME = Regex("""LuckPanel-v\d{1,2}\.\d{1,2}\.\d{1,2}\.apk""")
    private const val DOWNLOAD_PREFIX = "https://github.com/VictorKretschmer/luckpanel-app/releases/download/"

    /** "v1.2.3" -> 10203. Qualquer outra coisa -> -1. */
    fun versionCode(tag: String): Int {
        val m = TAG.matchEntire(tag) ?: return -1
        val (x, y, z) = m.destructured
        return x.toInt() * 10000 + y.toInt() * 100 + z.toInt()
    }

    fun parse(json: String): Release? = try {
        val o = JSONObject(json)
        val tag = o.getString("tag_name")
        val code = versionCode(tag)
        val assets = o.optJSONArray("assets")
        var found: Release? = null
        if (code > 0 && assets != null) {
            for (i in 0 until assets.length()) {
                val a = assets.getJSONObject(i)
                val url = a.optString("browser_download_url")
                if (APK_NAME.matches(a.optString("name")) && url.startsWith(DOWNLOAD_PREFIX)) {
                    found = Release(tag, code, url, a.optLong("size"), o.optString("body"))
                    break
                }
            }
        }
        found
    } catch (e: JSONException) {
        null
    }

    fun isNewer(r: Release, installedCode: Int): Boolean = r.code > installedCode

    fun isComplete(fileSize: Long, r: Release): Boolean = r.apkSize > 0 && fileSize == r.apkSize

    /** Status do DownloadManager ainda em andamento (PENDING=1, RUNNING=2, PAUSED=4). */
    fun isBusy(status: Int?): Boolean = status == 1 || status == 2 || status == 4
}
