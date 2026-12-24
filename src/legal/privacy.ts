import { COMPANY, companyField } from './company.ts'
import type { LegalDoc } from './types'

/** Política de Privacidade do Elder+ (rascunho técnico, a ser revisado por assessoria jurídica de LGPD). */
export const PRIVACY_POLICY: LegalDoc = {
  title: 'Política de Privacidade',
  intro:
    'Aqui explicamos, em linguagem simples, quais dados o Elder+ guarda, para que servem, com quem são compartilhados e como você pode controlá-los.',
  sections: [
    {
      title: '1. Quem é responsável pelos seus dados',
      paragraphs: [
        'O Elder+ é um aplicativo para organizar o cuidado de uma pessoa idosa em família. O responsável pelo tratamento dos dados (controlador, nos termos da Lei Geral de Proteção de Dados – LGPD, Lei 13.709/2018) é:',
      ],
      bullets: [
        `Razão social: ${companyField(COMPANY.name)}`,
        `CNPJ: ${companyField(COMPANY.cnpj)}`,
        `Endereço: ${companyField(COMPANY.address)}`,
        `Encarregado pelo tratamento de dados (DPO): ${companyField(COMPANY.dpoName)}`,
        `Contato para assuntos de privacidade: ${companyField(COMPANY.contactEmail)}`,
      ],
    },
    {
      title: '2. Quais dados coletamos',
      paragraphs: ['Guardamos apenas o que o aplicativo precisa para funcionar. Os dados vêm de você ou de outros membros do mesmo círculo de cuidado.'],
      bullets: [
        'Conta: nome, e-mail, perfil de uso (idoso ou família), foto de perfil (opcional) e a data e a versão do aceite destes documentos. A senha é tratada pelo serviço de autenticação do Google/Firebase; o Elder+ não tem acesso a ela. Se você entra com a conta Google, recebemos o nome, o e-mail e a foto que o Google informa.',
        'Contatos de emergência: nome, telefone e parentesco das pessoas que você cadastra.',
        'Pessoa assistida: nome, data de nascimento e telefone (opcionais) e foto, quando informados.',
        'Rotina do cuidado: tarefas, categorias, recados do mural e recados diretos entre membros.',
        'Saúde: medicamentos (nome, dose, horários, estoque), registro de doses tomadas, cartão de saúde e documentos do prontuário (arquivos como exames, receitas e laudos, com título, categoria e data). Quando quem criou uma tarefa pede comprovante, também a foto ou o PDF que o responsável anexa para avisar que a fez.',
        'Círculo de cuidado: quem participa, o papel e as permissões de cada pessoa, e os convites gerados.',
        'Notificações: o código (token) do seu aparelho, necessário para enviar os avisos, e as suas escolhas (quais avisos receber, silêncio à noite e se o texto mostra detalhes).',
        'Dados técnicos: o aplicativo usa o Firebase App Check (Play Integrity) para confirmar que o acesso vem de um aplicativo legítimo, o que pode envolver informações do aparelho. Não usamos ferramentas de publicidade nem de análise de comportamento.',
        'Relatórios de erro: quando o aplicativo trava ou encontra um erro, o Firebase Crashlytics envia um relatório técnico com o modelo e a versão do sistema do aparelho, a versão do aplicativo, o ponto do código onde o erro aconteceu e um identificador aleatório da instalação. O relatório não leva seu nome, e-mail nem o conteúdo do cuidado (tarefas, saúde, recados).',
      ],
    },
    {
      title: '3. Dados de saúde e seu consentimento',
      paragraphs: [
        'Medicamentos, doses, cartão de saúde e documentos do prontuário são dados pessoais sensíveis (LGPD, art. 5º, II e art. 11). Só os tratamos com o consentimento específico da pessoa assistida ou de quem a representa legalmente.',
        'Quem cria um círculo declara ser a pessoa assistida ou ter autorização dela (ou ser responsável legal) para cadastrar esses dados. Quem entra por convite aceita participar nessas condições. Esses aceites ficam registrados, com data e versão do texto.',
        'Você pode retirar o consentimento a qualquer momento, excluindo os dados ou a conta (item 8). A retirada não afeta o que já foi tratado com base no consentimento anterior.',
      ],
    },
    {
      title: '4. Para que usamos os dados',
      bullets: [
        'Criar e manter a sua conta e identificar você no aplicativo.',
        'Organizar a rotina, os medicamentos e os documentos do cuidado e compartilhá-los com os membros do círculo.',
        'Enviar notificações com lembretes (remédios e tarefas) e avisos do círculo (recados, pedidos de entrada, emergência), conforme as suas escolhas, e permitir ligar para os seus contatos de emergência.',
        'Proteger o serviço contra acessos indevidos e uso abusivo.',
        'Encontrar e corrigir erros e travamentos do aplicativo (relatórios de erro).',
        'Cumprir obrigações legais e atender pedidos dos titulares.',
      ],
      after: ['Não vendemos dados pessoais e não os usamos para publicidade.'],
    },
    {
      title: '5. Com quem os dados são compartilhados',
      bullets: [
        'Membros do círculo de cuidado: veem o que as permissões de cada um permitem. O titular e os gerentes definem essas permissões.',
        'Google (Firebase e Google Cloud): é o nosso operador de infraestrutura, que hospeda autenticação, banco de dados e arquivos e entrega as notificações (Firebase Cloud Messaging). Ele trata os dados apenas para nos prestar o serviço, conforme contrato.',
        'Autoridades públicas: somente quando a lei ou uma ordem judicial exigir.',
      ],
      after: [
        'Os dados podem ser processados em servidores do Google fora do Brasil. Nesse caso, a transferência se apoia nas garantias contratuais do Google e na LGPD (art. 33).',
      ],
    },
    {
      title: '6. Como protegemos os dados',
      bullets: [
        'A comunicação com os servidores é criptografada (HTTPS/TLS).',
        'O acesso aos dados é controlado por regras no servidor: cada pessoa só lê e altera o que as permissões do seu círculo permitem.',
        'Os dados guardados no aparelho (sessão, conta e tarefas) são criptografados com uma chave protegida pelo sistema Android.',
        'Documentos do prontuário e comprovantes de tarefas ficam em armazenamento privado, acessível apenas a membros autorizados (o comprovante, só a quem criou a tarefa e a quem confirma tarefas).',
        'Notificações: por padrão, o texto na tela bloqueada é neutro, sem nomes nem dados de saúde (por exemplo, “Hora do medicamento”). Você pode ligar os detalhes e desligar qualquer tipo de aviso em Minha conta > Notificações.',
      ],
      after: ['Nenhum sistema é totalmente imune a falhas. Se houver um incidente que possa causar dano relevante, avisaremos os titulares afetados e a ANPD, como a lei determina.'],
    },
    {
      title: '7. Por quanto tempo guardamos',
      paragraphs: [
        'Mantemos os dados enquanto a sua conta e o círculo existirem. Ao excluir a conta, os dados são apagados conforme o item 8. Registros que a lei obrigue a manter podem ficar guardados pelo prazo legal.',
        'Os relatórios de erro ficam guardados por até 90 dias e depois são apagados automaticamente.',
      ],
    },
    {
      title: '8. Excluir a conta e os dados',
      paragraphs: ['Você pode excluir a conta no próprio aplicativo: Minha conta > Excluir minha conta. O que acontece:'],
      bullets: [
        'Se você é o titular do círculo (a pessoa assistida com conta), o círculo é encerrado para todos e seus dados são apagados: tarefas (com os comprovantes anexados), medicamentos, doses, recados, cartão de saúde e documentos com os arquivos.',
        'Se você é apenas um membro, você sai do círculo. Seus recados (do mural e diretos) são apagados. Tarefas, medicamentos e documentos ficam, porque fazem parte do cuidado da pessoa assistida.',
        'Se você é o único gerente de um círculo que continua com outras pessoas, a exclusão é bloqueada até que outra pessoa assuma a gestão.',
        'Seus dados pessoais da conta (perfil, contatos de emergência, categorias, aparelhos e preferências de notificação) e o login são apagados.',
      ],
      after: ['Cópias de segurança do provedor podem levar um tempo adicional para serem removidas definitivamente.'],
    },
    {
      title: '9. Seus direitos',
      paragraphs: ['A LGPD (art. 18) garante a você, a qualquer momento e mediante pedido:'],
      bullets: [
        'confirmar que tratamos seus dados e acessá-los;',
        'corrigir dados incompletos ou desatualizados (você faz isso no aplicativo);',
        'pedir anonimização, bloqueio ou eliminação de dados desnecessários ou tratados fora da lei;',
        'pedir a portabilidade dos dados;',
        'saber com quem os dados foram compartilhados;',
        'retirar o consentimento e pedir a eliminação dos dados tratados com base nele;',
        'reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
      ],
      after: [`Para exercer esses direitos, fale com a gente em ${companyField(COMPANY.contactEmail)}. Respondemos em prazo razoável, conforme a lei.`],
    },
    {
      title: '10. Pessoas idosas e crianças',
      paragraphs: [
        'O Elder+ é voltado a adultos e a famílias que cuidam de pessoas idosas. Quem cadastra dados de outra pessoa assume a responsabilidade de ter a autorização dela. O aplicativo não é destinado a menores de 18 anos, e não coletamos conscientemente dados de crianças.',
      ],
    },
    {
      title: '11. Mudanças nesta política',
      paragraphs: [
        'Podemos atualizar esta política. Quando a mudança for relevante, avisaremos no aplicativo e, se necessário, pediremos um novo aceite. A versão em vigor sempre fica disponível em Minha conta.',
      ],
    },
  ],
}
