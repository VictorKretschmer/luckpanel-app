package net.luckcraft.panel

sealed class Route {
    data class Local(val assetPath: String) : Route()
    object Network : Route()
    object Blocked : Route()
}

object AssetRouter {
    fun route(url: String, method: String = "GET"): Route = Route.Network

    fun isPanel(url: String): Boolean = false
}
