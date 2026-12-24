// Configuração dinâmica do Expo: parte do app.json e acrescenta o que muda por ambiente.
//
// App Check e Crashlytics (@react-native-firebase) precisam do google-services.json do app Android registrado no
// projeto Firebase de cada ambiente. Ele não vai para o repositório: nas builds do EAS vem da variável
// de ambiente de arquivo GOOGLE_SERVICES_JSON (uma por ambiente: development/preview → homologação,
// production → produção); localmente, de secrets/google-services.json (pasta fora do Git).
// Sem o arquivo, os plugins do RN Firebase saem da configuração e a build sai sem App Check
// (o app funciona do mesmo jeito; o App Check apenas fica desligado).
const fs = require('node:fs')

const RNFB_PLUGINS = ['@react-native-firebase/app', '@react-native-firebase/app-check', '@react-native-firebase/crashlytics']
const LOCAL_FILE = './secrets/google-services.json'

module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync(LOCAL_FILE) ? LOCAL_FILE : undefined)
  if (!googleServicesFile) {
    return { ...config, plugins: (config.plugins ?? []).filter((p) => !RNFB_PLUGINS.includes(Array.isArray(p) ? p[0] : p)) }
  }
  return { ...config, android: { ...config.android, googleServicesFile } }
}
