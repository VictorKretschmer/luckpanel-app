package net.luckcraft.panel

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AssetRouterTest {
    private val base = "https://painel.luckcraft.qd.je"

    @Test fun appRootServesIndex() =
        assertEquals(Route.Local("www/index.html"), AssetRouter.route("$base/app/"))

    @Test fun siteRootServesIndex() =
        assertEquals(Route.Local("www/index.html"), AssetRouter.route("$base/"))

    @Test fun appScriptServedFromAssets() =
        assertEquals(Route.Local("www/js/app.js"), AssetRouter.route("$base/app/js/app.js"))

    @Test fun queryStringIgnored() =
        assertEquals(Route.Local("www/index.html"), AssetRouter.route("$base/app/?v=2"))

    @Test fun backgroundServedFromAssets() =
        assertEquals(Route.Local("www/bg/1.jpg"), AssetRouter.route("$base/bg/1.jpg"))

    @Test fun apiGoesToNetwork() =
        assertEquals(Route.Network, AssetRouter.route("$base/api/overview"))

    @Test fun apiPostGoesToNetwork() =
        assertEquals(Route.Network, AssetRouter.route("$base/api/login", "POST"))

    @Test fun pathEscapeIsBlocked() =
        assertEquals(Route.Blocked, AssetRouter.route("$base/app/../../etc/x"))

    @Test fun encodedPathEscapeIsBlocked() =
        assertEquals(Route.Blocked, AssetRouter.route("$base/app/%2e%2e/%2e%2e/etc/x"))

    @Test fun otherHostIsBlocked() =
        assertEquals(Route.Blocked, AssetRouter.route("https://evil.com/x"))

    @Test fun plainHttpPanelIsBlocked() =
        assertEquals(Route.Blocked, AssetRouter.route("http://painel.luckcraft.qd.je/api/overview"))

    @Test fun pluginIconsGoToNetwork() =
        assertEquals(Route.Network, AssetRouter.route("https://cdn.modrinth.com/x.png"))

    @Test fun musicEmbedGoesToNetwork() {
        assertEquals(Route.Network, AssetRouter.route("https://www.youtube-nocookie.com/embed/x"))
        assertEquals(Route.Network, AssetRouter.route("https://i.ytimg.com/x"))
    }

    @Test fun lookalikeHostIsBlocked() =
        assertEquals(Route.Blocked, AssetRouter.route("https://painel.luckcraft.qd.je.evil.com/app/"))

    @Test fun isPanelRecognizesOnlyThePanel() {
        assertTrue(AssetRouter.isPanel("$base/app/"))
        assertFalse(AssetRouter.isPanel("https://discord.com/invite/x"))
    }
}
