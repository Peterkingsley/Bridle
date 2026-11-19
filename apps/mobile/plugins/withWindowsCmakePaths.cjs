const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

function managed(result, name, body) {
  if (result.modResults.language !== 'groovy') throw new Error('Bridle native path setup requires the pinned Groovy Android template.');
  const begin = '// @generated begin ' + name;
  const end = '// @generated end ' + name;
  const existing = new RegExp('\\n?' + begin + '[\\s\\S]*?' + end + '\\n?', 'g');
  result.modResults.contents = result.modResults.contents.replace(existing, '\n').trimEnd() + '\n\n' + begin + '\n' + body + end + '\n';
  return result;
}

const keyAndRoot = `    def bridleCmakeKey = java.security.MessageDigest.getInstance('SHA-256')
        .digest(rootDir.absolutePath.getBytes('UTF-8')).encodeHex().toString().take(12)
    def bridleCmakeRoot = new File(System.getProperty('user.home'), '.bridle/cxx/' + bridleCmakeKey)
`;
const argumentsList = `'-DCMAKE_OBJECT_PATH_MAX=240',
                            '-DCMAKE_JOB_POOLS=bridle_compile=2;bridle_link=1',
                            '-DCMAKE_JOB_POOL_COMPILE=bridle_compile',
                            '-DCMAKE_JOB_POOL_LINK=bridle_link'`;

module.exports = config => {
  config = withAppBuildGradle(config, result => managed(result, 'bridle-windows-cmake-app', `
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
${keyAndRoot}
    android {
        externalNativeBuild { cmake { buildStagingDirectory = bridleCmakeRoot } }
        defaultConfig { externalNativeBuild { cmake { arguments ${argumentsList} } } }
    }
}
`));
  return withProjectBuildGradle(config, result => managed(result, 'bridle-windows-cmake-libraries', `
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
${keyAndRoot}
    subprojects { nativeProject ->
        nativeProject.plugins.withId('com.android.library') {
            nativeProject.extensions.getByName('androidComponents').finalizeDsl { androidDsl ->
                if (androidDsl.externalNativeBuild.cmake.path != null) {
                    def moduleKey = java.security.MessageDigest.getInstance('SHA-256')
                        .digest(nativeProject.path.getBytes('UTF-8')).encodeHex().toString().take(12)
                    androidDsl.externalNativeBuild.cmake.buildStagingDirectory = new File(bridleCmakeRoot, moduleKey)
                    androidDsl.defaultConfig.externalNativeBuild.cmake.arguments.addAll([
                        ${argumentsList}
                    ])
                }
            }
        }
    }
}
`));
};
