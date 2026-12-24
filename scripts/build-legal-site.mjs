/**
 * Gera as páginas públicas dos textos legais (fonte: src/legal, os mesmos textos do app) em site/, para
 * o Firebase Hosting. A Play Store exige a Política de Privacidade e o pedido de exclusão de conta em
 * endereços públicos. Uso: node scripts/build-legal-site.mjs (o deploy roda isto antes, via firebase.json).
 *
 * Páginas: / (índice), /privacidade, /termos e /excluir-conta.
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

import { COMPANY, LEGAL_IS_DRAFT, companyField } from '../src/legal/company.ts'
import { PRIVACY_POLICY } from '../src/legal/privacy.ts'
import { TERMS_OF_USE } from '../src/legal/terms.ts'

const OUT = new URL('../site/', import.meta.url)

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const DRAFT_NOTICE = LEGAL_IS_DRAFT
  ? '<p class="draft">Versão de testes, em revisão jurídica. Os campos “[a definir]” dependem dos dados da empresa responsável.</p>'
  : ''

function page(title, body) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Elder+</title>
<meta name="robots" content="index, follow">
<style>
  :root { --navy: #11375C; --page: #FDF9F6; --ink: #1F2A37; --muted: #5B6675; --edge: #B4C1CF; --accent: #D9734E; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--page); color: var(--ink); font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  header { background: #fff; border-bottom: 1px solid var(--edge); }
  .bar { max-width: 760px; margin: 0 auto; padding: 16px 20px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
  .bar img { height: 34px; }
  nav { display: flex; gap: 14px; flex-wrap: wrap; font-size: 15px; }
  nav a { color: var(--navy); text-decoration: none; font-weight: 600; }
  nav a:hover { text-decoration: underline; }
  main { max-width: 760px; margin: 0 auto; padding: 28px 20px 64px; }
  h1 { color: var(--navy); font-size: 30px; line-height: 1.2; margin: 0 0 12px; }
  h2 { color: var(--navy); font-size: 21px; margin: 32px 0 8px; }
  ul { padding-left: 22px; }
  li { margin: 6px 0; }
  .intro { font-size: 18px; color: var(--muted); }
  .draft { background: #FFF4E5; border: 1px solid #F0C48A; border-radius: 10px; padding: 10px 14px; font-size: 15px; }
  .card { background: #fff; border: 1.4px solid var(--edge); border-radius: 16px; padding: 18px 20px; margin: 16px 0; }
  footer { max-width: 760px; margin: 0 auto; padding: 0 20px 40px; color: var(--muted); font-size: 14px; }
</style>
</head>
<body>
<header><div class="bar">
  <a href="/"><img src="/logo.png" alt="Elder+"></a>
  <nav><a href="/privacidade">Privacidade</a><a href="/termos">Termos de Uso</a><a href="/excluir-conta">Excluir conta</a></nav>
</div></header>
<main>
${body}
</main>
<footer>Elder+ · ${esc(companyField(COMPANY.name))}</footer>
</body>
</html>
`
}

function legalBody(doc) {
  const out = [`<h1>${esc(doc.title)}</h1>`, DRAFT_NOTICE, `<p class="intro">${esc(doc.intro)}</p>`]
  for (const s of doc.sections) {
    out.push(`<h2>${esc(s.title)}</h2>`)
    for (const p of s.paragraphs ?? []) out.push(`<p>${esc(p)}</p>`)
    if (s.bullets) out.push('<ul>' + s.bullets.map((b) => `<li>${esc(b)}</li>`).join('') + '</ul>')
    for (const p of s.after ?? []) out.push(`<p>${esc(p)}</p>`)
  }
  return out.join('\n')
}

// A seção de exclusão da própria política, para a página de exclusão dizer exatamente o mesmo.
const deletion = PRIVACY_POLICY.sections.find((s) => s.title.includes('Excluir a conta'))
if (!deletion) throw new Error('Seção "Excluir a conta" não encontrada em src/legal/privacy.ts')

const deletionBody = [
  '<h1>Excluir sua conta do Elder+</h1>',
  DRAFT_NOTICE,
  '<p class="intro">Você pode excluir sua conta e seus dados a qualquer momento.</p>',
  '<div class="card"><h2 style="margin-top:0">Pelo aplicativo</h2><ol>',
  '<li>Abra o Elder+ e toque na sua foto, no canto superior esquerdo, para abrir <strong>Minha conta</strong>.</li>',
  '<li>Role até o final e toque em <strong>Excluir minha conta</strong>.</li>',
  '<li>Confira o que será apagado, confirme sua identidade (senha ou conta Google) e digite a palavra pedida.</li>',
  '<li>Toque em <strong>Excluir minha conta</strong>. A exclusão não pode ser desfeita.</li>',
  '</ol></div>',
  '<div class="card"><h2 style="margin-top:0">Sem o aplicativo</h2>',
  `<p>Se você não tem mais o aplicativo instalado, peça a exclusão pelo e-mail <strong>${esc(companyField(COMPANY.contactEmail))}</strong>, a partir do endereço cadastrado na conta, com o assunto “Excluir minha conta”.</p>`,
  '</div>',
  '<h2>O que é apagado</h2>',
  ...(deletion.paragraphs ?? []).slice(1).map((p) => `<p>${esc(p)}</p>`),
  '<ul>' + (deletion.bullets ?? []).map((b) => `<li>${esc(b)}</li>`).join('') + '</ul>',
  ...(deletion.after ?? []).map((p) => `<p>${esc(p)}</p>`),
  '<p>Detalhes completos na <a href="/privacidade">Política de Privacidade</a>.</p>',
].join('\n')

const indexBody = [
  '<h1>Elder+</h1>',
  '<p class="intro">Aplicativo para organizar o cuidado de uma pessoa idosa em família: rotina, medicamentos, documentos e emergência, num só lugar.</p>',
  '<ul>',
  '<li><a href="/privacidade">Política de Privacidade</a></li>',
  '<li><a href="/termos">Termos de Uso</a></li>',
  '<li><a href="/excluir-conta">Como excluir sua conta e seus dados</a></li>',
  '</ul>',
].join('\n')

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
writeFileSync(new URL('index.html', OUT), page('Elder+', indexBody))
writeFileSync(new URL('privacidade.html', OUT), page(PRIVACY_POLICY.title, legalBody(PRIVACY_POLICY)))
writeFileSync(new URL('termos.html', OUT), page(TERMS_OF_USE.title, legalBody(TERMS_OF_USE)))
writeFileSync(new URL('excluir-conta.html', OUT), page('Excluir conta', deletionBody))
copyFileSync(new URL('../assets/images/brand/Logo Horizontal - azul.png', import.meta.url), new URL('logo.png', OUT))
console.log('Páginas geradas em site/')
