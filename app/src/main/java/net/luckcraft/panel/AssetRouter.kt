package net.luckcraft.panel

import java.net.URI
import java.net.URISyntaxException

sealed class Route {
    data class Local(val assetPath: String) : Route()
    object Network : Route()
    object Blocked : Route()
}

/**
 * Decide de onde vem cada pedido do WebView.
 * Tudo do painel que nao for /api/ sai de dentro do APK (assets/www); /api/ vai para a internet.
 * Fora do painel, so os hosts de icones de plugin e da musica podem ir para a rede.
 */
object AssetRouter {
    const val PANEL_HOST = "painel.luckcraft.qd.je"

    private val NETWORK_HOSTS = setOf(
        "cdn.modrinth.com",
        "hangarcdn.papermc.io",
        "www.youtube-nocookie.com",
        "www.youtube.com",
        "i.ytimg.com",
        "s.ytimg.com",
    )

    fun route(url: String, method: String = "GET"): Route {
        val uri = parse(url) ?: return Route.Blocked
        val host = uri.host?.lowercase() ?: return Route.Blocked
        if (uri.scheme != "https") return Route.Blocked
        if (host != PANEL_HOST) {
            return if (host in NETWORK_HOSTS || host.endsWith(".googlevideo.com")) Route.Network else Route.Blocked
        }
        val path = uri.path.orEmpty()
        if (path.startsWith("/api/")) return Route.Network
        if (path.split('/').any { it == ".." || it == "." }) return Route.Blocked
        var rel = when {
            path == "/app" -> ""
            path.startsWith("/app/") -> path.removePrefix("/app/")
            else -> path.removePrefix("/")
        }
        if (rel.isEmpty() || rel.endsWith("/")) rel += "index.html"
        return Route.Local("www/$rel")
    }

    fun isPanel(url: String): Boolean {
        val uri = parse(url) ?: return false
        return uri.scheme == "https" && uri.host?.lowercase() == PANEL_HOST
    }

    private fun parse(url: String): URI? = try {
        URI(url)
    } catch (e: URISyntaxException) {
        null
    }
}
