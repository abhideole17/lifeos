const {
  withProjectBuildGradle,
  withAppBuildGradle,
  withGradleProperties,
} = require("expo/config-plugins");

// Pin the native toolchain so builds do not depend on AGP's changing NDK default.
module.exports = (config) => {
  config = withGradleProperties(config, (config) => {
    const values = {
      "org.gradle.jvmargs": "-Xmx1536m -XX:MaxMetaspaceSize=512m",
      "kotlin.daemon.jvmargs": "-Xmx512m",
      "org.gradle.parallel": "false",
      "org.gradle.workers.max": "2",
    };
    for (const [key, value] of Object.entries(values)) {
      const old = config.modResults.find(
        (entry) => entry.type === "property" && entry.key === key,
      );
      if (old) old.value = value;
      else config.modResults.push({ type: "property", key, value });
    }
    return config;
  });
  config = withProjectBuildGradle(config, (config) => {
    const marker = "// LIFEOS native toolchain";
    if (!config.modResults.contents.includes(marker)) {
      config.modResults.contents = config.modResults.contents.replace(
        'apply plugin: "expo-root-project"',
        `${marker}\next.ndkVersion = "28.2.13676358"\napply plugin: "expo-root-project"`,
      );
    }
    // Register before Expo/React root plugins eagerly evaluate the app project.
    config.modResults.contents = config.modResults.contents.replace(
      /\n\/\/ LIFEOS bounded library object paths[\s\S]*?^}\r?\n/gm, "",
    );
    const libraryConfig = `// LIFEOS bounded library object paths
subprojects { nativeProject ->
  nativeProject.afterEvaluate {
    if (nativeProject.plugins.hasPlugin("com.android.library")) {
      def cmakeOptions = nativeProject.extensions.getByName("android").defaultConfig.externalNativeBuild.cmake
      cmakeOptions.arguments.removeAll { it.startsWith("-DCMAKE_OBJECT_PATH_MAX=") }
      cmakeOptions.arguments.add("-DCMAKE_OBJECT_PATH_MAX=240")
    }
  }
}
`;
    config.modResults.contents = config.modResults.contents.replace(
      'apply plugin: "expo-root-project"', libraryConfig + 'apply plugin: "expo-root-project"',
    );
    return config;
  });
  return withAppBuildGradle(config, (config) => {
    const marker = "// LIFEOS bounded native object paths";
    if (!config.modResults.contents.includes(marker)) {
      config.modResults.contents = config.modResults.contents.replace(
        "defaultConfig {",
        `defaultConfig {\n        ${marker}\n        externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" } }`,
      );
    }
    config.modResults.contents = config.modResults.contents.replace(
      "-DCMAKE_OBJECT_PATH_MAX=128",
      "-DCMAKE_OBJECT_PATH_MAX=240",
    );
    return config;
  });
};
