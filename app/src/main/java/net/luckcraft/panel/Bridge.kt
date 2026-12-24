package net.luckcraft.panel

import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Environment
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * Ponte entre a interface e o Android, exposta como window.LuckApp.
 * So paginas do proprio painel (quadro principal) conseguem falar com ela:
 * o video da musica, que roda num quadro do YouTube, nao tem acesso.
 * Pedido: {"id":1,"cmd":"info","args":{}}  Resposta: {"id":1,"ok":true,"value":...}
 * Avisos sem pedido: {"event":"update","state":"downloading","msg":"..."}
 */
class Bridge(private val activity: Activity, private val web: WebView) {

    private var proxy: JavaScriptReplyProxy? = null
    private val updater = Updater(activity) { state, msg ->
        push(JSONObject().put("event", "update").put("state", state).put("msg", msg))
    }

    fun install() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(web, "LuckApp", setOf("https://" + AssetRouter.PANEL_HOST)) { _, msg, _, isMainFrame, reply ->
            if (!isMainFrame) return@addWebMessageListener
            proxy = reply
            val req = try {
                JSONObject(msg.data ?: return@addWebMessageListener)
            } catch (e: Exception) {
                return@addWebMessageListener
            }
            handle(req, reply)
        }
    }

    private fun handle(req: JSONObject, reply: JavaScriptReplyProxy) {
        val id = req.optInt("id")
        val a = req.optJSONObject("args") ?: JSONObject()
        fun answer(value: Any?) =
            reply.postMessage(JSONObject().put("id", id).put("ok", true).put("value", value ?: JSONObject.NULL).toString())
        fun fail(text: String) =
            reply.postMessage(JSONObject().put("id", id).put("ok", false).put("error", text).toString())

        when (req.optString("cmd")) {
            "info" -> answer(
                JSONObject().put("version", updater.installedName).put("versionCode", updater.installedCode).put("network", network()),
            )
            "network" -> answer(network())
            "checkUpdate" -> thread(name = "update-check") {
                val r = JSONObject(updater.check(a.optBoolean("force")))
                activity.runOnUiThread { answer(r) }
            }
            "startUpdate" -> { updater.start(); answer(null) }
            "canInstall" -> answer(updater.canInstall())
            "installSettings" -> { updater.openInstallSettings(); answer(null) }
            "download" -> if (download(a.optString("url"), a.optString("name"))) answer(null) else fail("Endereço inválido")
            "copy" -> { copy(a.optString("text")); answer(null) }
            "secure" -> { secure(a.optBoolean("on")); answer(null) }
            "open" -> { open(a.optString("url")); answer(null) }
            else -> fail("Comando desconhecido")
        }
    }

    private fun push(event: JSONObject) = activity.runOnUiThread { proxy?.postMessage(event.toString()) }

    private fun network(): String {
        val cm = activity.getSystemService(ConnectivityManager::class.java)
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "none"
        return when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "wifi"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) -> "wifi"
            else -> "none"
        }
    }

    /** Baixa um arquivo do painel para a pasta Downloads do celular, levando o cookie da sessao. */
    private fun download(url: String, name: String): Boolean {
        if (!AssetRouter.isPanel(url)) return false
        val safe = name.replace(Regex("[\\\\/:*?\"<>|]"), "_").take(120).ifBlank { "arquivo" }
        val req = DownloadManager.Request(Uri.parse(url))
            .setTitle(safe)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safe)
        CookieManager.getInstance().getCookie(url)?.let { req.addRequestHeader("Cookie", it) }
        activity.getSystemService(DownloadManager::class.java).enqueue(req)
        return true
    }

    private fun copy(text: String) =
        activity.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("LuckPanel", text))

    /** Liga/desliga a protecao contra captura de tela (tela de login). */
    private fun secure(on: Boolean) =
        if (on) activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)

    private fun open(url: String) {
        if (!url.startsWith("https://")) return
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (e: ActivityNotFoundException) {
            // nenhum app abre esse link
        }
    }
}
