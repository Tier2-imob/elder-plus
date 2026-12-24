// Configuração do autolinking do React Native.
//
// O @react-native-firebase/app-check inicializa o app padrão do Firebase assim que o aplicativo abre.
// Sem google-services.json esse app nativo não existe e o aplicativo fecha na abertura
// ("Default FirebaseApp is not initialized"). Por isso, sem o arquivo os módulos nativos do RN Firebase nem
// entram na build (mesma regra do app.config.js); com o arquivo, entram normalmente.
const fs = require('node:fs')

const LOCAL_FILE = './secrets/google-services.json'
const hasGoogleServices = Boolean(process.env.GOOGLE_SERVICES_JSON) || fs.existsSync(LOCAL_FILE)

module.exports = hasGoogleServices
  ? {}
  : {
      dependencies: {
        '@react-native-firebase/app': { platforms: { android: null } },
        '@react-native-firebase/app-check': { platforms: { android: null } },
        '@react-native-firebase/crashlytics': { platforms: { android: null } },
      },
    }
