/**
 * Dados da empresa responsável (controladora) e do encarregado pelo tratamento de dados (DPO).
 *
 * PENDENTE: preencher quando a razão social do Elder+ e o CNPJ forem definidos. Enquanto um campo
 * for `null`, os textos mostram "a definir" e o aviso de versão de testes continua aparecendo.
 * Depois de preencher e de o jurídico aprovar os textos, suba TERMS_VERSION em constants.ts.
 */
export const COMPANY: {
  /** Razão social. */
  name: string | null
  /** CNPJ, no formato 00.000.000/0000-00. */
  cnpj: string | null
  /** Endereço completo da sede. */
  address: string | null
  /** Nome do encarregado (DPO). */
  dpoName: string | null
  /** E-mail para pedidos de titulares e dúvidas de privacidade. */
  contactEmail: string | null
  /** Cidade/UF do foro. */
  forum: string | null
} = {
  name: null,
  cnpj: null,
  address: null,
  dpoName: null,
  contactEmail: null,
  forum: null,
}

/** Texto de um campo da empresa, ou um marcador quando ainda não foi definido. */
export const companyField = (value: string | null): string => value ?? '[a definir]'

/** Enquanto faltar a razão social, os textos são uma versão de testes, em revisão jurídica. */
export const LEGAL_IS_DRAFT = COMPANY.name === null || COMPANY.cnpj === null || COMPANY.contactEmail === null
