// Proyecto JVM independiente para ejecutar los tests de la lógica pura del módulo nativo
// (paquete `core`, sin dependencias de Android) sin necesitar el Android SDK.
// El proyecto Android real ejecuta los mismos tests con `:cora-diagnostics:testDebugUnitTest`.
rootProject.name = "cora-diagnostics-core-tests"

pluginManagement {
  repositories {
    gradlePluginPortal()
    mavenCentral()
  }
}

dependencyResolutionManagement {
  repositories {
    mavenCentral()
  }
}
