package net.luckcraft.panel

import android.content.res.AssetManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import java.io.IOException

/** Serve a interface de dentro do APK e deixa so o /api/ ir para a internet. */
class Interceptor(
    private val assets: AssetManager,
    private val openExternal: (String) -> Unit,
) : WebViewClient() {

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
        when (val r = AssetRouter.route(request.url.toString(), request.method)) {
            is Route.Local -> local(r.assetPath)
            Route.Network -> null
            Route.Blocked -> empty(403, "Forbidden")
        }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url.toString()
        if (AssetRouter.isPanel(url)) return false
        openExternal(url)
        return true
    }

    private fun local(path: String): WebResourceResponse = try {
        WebResourceResponse(mime(path), if (isText(path)) "utf-8" else null, assets.open(path)).apply {
            responseHeaders = mapOf("Cache-Control" to "no-store")
        }
    } catch (e: IOException) {
        empty(404, "Not Found")
    }

    private fun empty(code: Int, reason: String) =
        WebResourceResponse("text/plain", "utf-8", code, reason, emptyMap(), ByteArrayInputStream(ByteArray(0)))

    private fun isText(path: String) = mime(path).let { it.startsWith("text/") || it.endsWith("json") || it.endsWith("svg+xml") }

    private fun mime(path: String): String = when (path.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html"
        "css" -> "text/css"
        "js", "mjs" -> "text/javascript"
        "json" -> "application/json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "jpg", "jpeg" -> "image/jpeg"
        "webp" -> "image/webp"
        "ico" -> "image/x-icon"
        else -> "application/octet-stream"
    }
}
