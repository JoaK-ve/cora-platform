plugins {
  kotlin("jvm") version "2.2.0"
}


sourceSets {
  main {
    kotlin.srcDir("../android/src/main/java/digital/joak/cora/spike/diagnostics/core")
  }
  test {
    kotlin.srcDir("../android/src/test/java/digital/joak/cora/spike/diagnostics/core")
  }
}

dependencies {
  testImplementation("junit:junit:4.13.2")
}

tasks.test {
  useJUnit()
  testLogging {
    events("passed", "failed", "skipped")
    showStandardStreams = false
  }
}
