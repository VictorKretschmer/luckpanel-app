package net.luckcraft.panel

data class Release(val tag: String, val code: Int, val apkUrl: String, val apkSize: Long, val notes: String)

object UpdateChecker {
    fun versionCode(tag: String): Int = 0
    fun parse(json: String): Release? = null
    fun isNewer(r: Release, installedCode: Int): Boolean = true
    fun isComplete(fileSize: Long, r: Release): Boolean = true
}
