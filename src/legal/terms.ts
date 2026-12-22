import { COMPANY, companyField } from './company.ts'
import type { LegalDoc } from './types'

/** Termos de Uso do Elder+ (rascunho técnico, a ser revisado por assessoria jurídica). */
export const TERMS_OF_USE: LegalDoc = {
  title: 'Termos de Uso',
  intro: 'Estas são as regras para usar o Elder+. Ao criar a conta, você declara que leu e concorda com elas e com a Política de Privacidade.',
  sections: [
    {
      title: '1. O que é o Elder+',
      paragraphs: [
        `O Elder+ é um aplicativo, oferecido por ${companyField(COMPANY.name)} (CNPJ ${companyField(COMPANY.cnpj)}), para a família organizar o cuidado de uma pessoa idosa: rotina, medicamentos, recados, contatos de emergência e documentos de saúde.`,
      ],
    },
    {
      title: '2. O Elder+ não é um serviço médico nem de emergência',
      paragraphs: [
        'O aplicativo organiza informações e lembra de tarefas. Ele não faz diagnóstico, não indica tratamento e não substitui profissionais de saúde. As informações cadastradas são de responsabilidade de quem as insere.',
        'Em caso de urgência, ligue para o SAMU (192), os Bombeiros (193) ou a Polícia (190). Não dependa do aplicativo para situações de risco à vida.',
      ],
    },
    {
      title: '3. Sua conta',
      bullets: [
        'Você deve ter 18 anos ou mais e informar dados verdadeiros.',
        'A conta é pessoal. Guarde sua senha e avise a gente se suspeitar de uso indevido.',
        'Você pode ter mais de um perfil de uso (idoso e família) na mesma conta.',
      ],
    },
    {
      title: '4. Círculo de cuidado, titular e gerentes',
      paragraphs: ['O círculo reúne as pessoas que acompanham o cuidado de uma pessoa assistida.'],
      bullets: [
        'O titular é a pessoa assistida (quando tem conta) ou, se ela não usa o aplicativo, quem a representa na criação do círculo.',
        'Quem cria o círculo declara ser a pessoa assistida ou ter a autorização dela, ou ser seu responsável legal, para cadastrar os dados dela.',
        'Os gerentes convidam e removem membros e definem as permissões de cada um.',
        'Cada membro vê apenas o que a sua permissão autoriza. Convites têm um código e devem ser enviados somente a pessoas de confiança.',
      ],
    },
    {
      title: '5. Suas responsabilidades',
      bullets: [
        'Cadastrar apenas informações que você tenha o direito de cadastrar.',
        'Não enviar conteúdo ilegal, ofensivo, que viole direitos de terceiros ou que contenha vírus.',
        'Não tentar acessar dados de outros círculos, burlar a segurança ou sobrecarregar o serviço.',
        'Não usar o aplicativo para fins diferentes do cuidado familiar.',
        'Conferir as informações de medicamentos e horários com a orientação médica.',
      ],
    },
    {
      title: '6. Seus dados e seu conteúdo',
      paragraphs: [
        'O que você cadastra continua sendo seu. Você nos autoriza apenas a guardar, exibir aos membros do círculo e processar esse conteúdo para o aplicativo funcionar. Como tratamos os dados está na Política de Privacidade.',
      ],
    },
    {
      title: '7. Disponibilidade e versão de testes',
      paragraphs: [
        'Trabalhamos para manter o serviço disponível, mas ele pode ficar indisponível por manutenção, falhas ou causas fora do nosso controle, e pode receber mudanças.',
        'Enquanto o aplicativo estiver em fase de testes com um grupo selecionado, podem existir erros e os dados podem ser apagados para correções. Mantenha uma cópia das informações importantes.',
      ],
    },
    {
      title: '8. Encerramento',
      paragraphs: [
        'Você pode excluir a conta quando quiser em Minha conta > Excluir minha conta; o que acontece com os dados está descrito na Política de Privacidade. Podemos suspender ou encerrar contas que violem estes termos, com aviso quando possível.',
      ],
    },
    {
      title: '9. Responsabilidade',
      paragraphs: [
        'Dentro do que a lei permite, não nos responsabilizamos por decisões tomadas com base em informações cadastradas por usuários, por indisponibilidade temporária do serviço ou por uso indevido da conta por quem tenha acesso ao seu aparelho ou à sua senha. Isso não afasta direitos que o Código de Defesa do Consumidor garanta a você.',
      ],
    },
    {
      title: '10. Mudanças nos termos',
      paragraphs: ['Podemos alterar estes termos. Se a mudança for relevante, avisaremos no aplicativo e pediremos um novo aceite. Continuar usando o Elder+ depois disso significa concordar com a nova versão.'],
    },
    {
      title: '11. Lei aplicável e contato',
      paragraphs: [
        `Estes termos seguem a lei brasileira. Fica eleito o foro de ${companyField(COMPANY.forum)} para resolver conflitos, ressalvado o direito do consumidor de ajuizar a ação no foro de seu domicílio.`,
        `Dúvidas e pedidos: ${companyField(COMPANY.contactEmail)}.`,
      ],
    },
  ],
}
