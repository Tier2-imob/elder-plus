/**
 * Plugin de configuração: deixa o deslize das telas empilhadas (Minha conta e as demais telas abertas sobre
 * as abas) com a mesma duração e curva do deslize entre abas: 190 ms, desacelerando (cúbica).
 *
 * No Android, o `animationDuration` da pilha nativa é ignorado: o react-native-screens usa as animações
 * `rns_slide_*` com a duração "média" do sistema (~400 ms). Arquivos com o mesmo nome em `res/anim` do app
 * têm prioridade sobre os da biblioteca, então este plugin os escreve no prebuild.
 */
const fs = require('fs')
const path = require('path')
const { withDangerousMod } = require('expo/config-plugins')

const DURATION_MS = 190

/**
 * nome do arquivo → [de, para] em porcentagem da largura.
 *
 * Ao ABRIR uma tela, a de baixo fica parada (0% → 0%) e a nova desliza por cima. A tela nova começa a se
 * mover alguns milissegundos depois (o tempo de ser criada); se a de baixo também saísse, abriria um vão
 * escuro entre as duas. Ao VOLTAR, a de baixo já existe e as duas deslizam juntas.
 */
const SLIDES = {
  rns_slide_in_from_right: ['100%', '0%'],
  rns_slide_out_to_left: ['0%', '0%'],
  rns_slide_in_from_left: ['-100%', '0%'],
  rns_slide_out_to_right: ['0%', '100%'],
}

function xml(from, to) {
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Gerado por plugins/with-screen-slide-speed.js: não edite à mão. -->
<translate xmlns:android="http://schemas.android.com/apk/res/android"
    android:duration="${DURATION_MS}"
    android:interpolator="@android:interpolator/decelerate_cubic"
    android:fromXDelta="${from}"
    android:toXDelta="${to}" />
`
}

module.exports = function withScreenSlideSpeed(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'anim')
      fs.mkdirSync(dir, { recursive: true })
      for (const [name, [from, to]] of Object.entries(SLIDES)) {
        fs.writeFileSync(path.join(dir, `${name}.xml`), xml(from, to))
      }
      return cfg
    },
  ])
}
