package net.luckcraft.panel

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UpdateCheckerTest {
    private val dl = "https://github.com/VictorKretschmer/luckpanel-app/releases/download"

    private fun release(tag: String, assets: String) =
        """{"tag_name":"$tag","body":"Novidades da versao","assets":[$assets]}"""

    private fun asset(name: String, size: Long, url: String = "$dl/v1.2.3/$name") =
        """{"name":"$name","size":$size,"browser_download_url":"$url"}"""

    @Test fun versionCodeFromTag() {
        assertEquals(10203, UpdateChecker.versionCode("v1.2.3"))
        assertEquals(11000, UpdateChecker.versionCode("v1.10.0"))
    }

    @Test fun minorTenIsNewerThanMinorNine() =
        assertTrue(UpdateChecker.versionCode("v1.10.0") > UpdateChecker.versionCode("v1.9.9"))

    @Test fun invalidTagGivesMinusOne() {
        assertEquals(-1, UpdateChecker.versionCode("junk"))
        assertEquals(-1, UpdateChecker.versionCode("v1.2"))
        assertEquals(-1, UpdateChecker.versionCode("v1.100.0"))
    }

    @Test fun parsePicksTheApkAsset() {
        val json = release("v1.2.3", asset("notes.txt", 5) + "," + asset("LuckPanel-v1.2.3.apk", 3_000_000))
        val r = UpdateChecker.parse(json)
        assertNotNull(r)
        assertEquals("v1.2.3", r!!.tag)
        assertEquals(10203, r.code)
        assertEquals(3_000_000L, r.apkSize)
        assertEquals("$dl/v1.2.3/LuckPanel-v1.2.3.apk", r.apkUrl)
        assertEquals("Novidades da versao", r.notes)
    }

    @Test fun parseWithoutApkGivesNull() =
        assertNull(UpdateChecker.parse(release("v1.2.3", asset("notes.txt", 5))))

    @Test fun parseRejectsApkOutsideTheRepository() =
        assertNull(UpdateChecker.parse(release("v1.2.3", asset("LuckPanel-v1.2.3.apk", 10, "https://evil.com/LuckPanel-v1.2.3.apk"))))

    @Test fun parseRejectsBrokenJson() = assertNull(UpdateChecker.parse("{oops"))

    @Test fun sameVersionIsNotNewer() {
        val r = UpdateChecker.parse(release("v1.2.3", asset("LuckPanel-v1.2.3.apk", 10)))!!
        assertFalse(UpdateChecker.isNewer(r, 10203))
        assertTrue(UpdateChecker.isNewer(r, 10202))
    }

    @Test fun rejectsFileWhoseSizeDiffersFromAssetSize() {
        val r = UpdateChecker.parse(release("v1.2.3", asset("LuckPanel-v1.2.3.apk", 120)))!!
        assertFalse(UpdateChecker.isComplete(100, r))
        assertTrue(UpdateChecker.isComplete(120, r))
    }

    // DownloadManager: PENDING=1, RUNNING=2, PAUSED=4, SUCCESSFUL=8, FAILED=16
    @Test fun downloadStillGoingIsBusy() {
        assertTrue(UpdateChecker.isBusy(1))
        assertTrue(UpdateChecker.isBusy(2))
        assertTrue(UpdateChecker.isBusy(4))
    }

    @Test fun finishedOrMissingDownloadIsNotBusy() {
        assertFalse(UpdateChecker.isBusy(8))
        assertFalse(UpdateChecker.isBusy(16))
        assertFalse(UpdateChecker.isBusy(null))
    }
}
