// Keep these redirects after the source articles are archived in the CRM.
type LocalizedSlugs = [pt: string, en: string | null, es: string | null];

const consolidations: Array<[LocalizedSlugs, LocalizedSlugs]> = [
  [
    ["visto-tecnico-rn-03-voce-realmente-sabe-quando-usar","technical-visa-rn-03-do-you-really-know-when-to-use-it","sabe-realmente-cuando-utilizar-el-visto-tecnico-rn-03"],
    ["visto-tecnico-rn03-quando-usar-a-assistencia-sem-vinculo","technical-visa-rn03-when-using-non-binding-assistance","certificado-tecnico-rn03-cuando-recurrir-a-la-asistencia-sin-vinculo"],
  ],
  [
    ["visto-tecnico-rn03-como-solicitar-regras-e-documentos","technical-visa-rn03-how-to-apply-rules-and-documents","visado-tecnico-rn03-como-solicitarlo-normas-y-documentos"],
    ["visto-tecnico-rn03-quando-usar-a-assistencia-sem-vinculo","technical-visa-rn03-when-using-non-binding-assistance","certificado-tecnico-rn03-cuando-recurrir-a-la-asistencia-sin-vinculo"],
  ],
  [
    ["uniao-estavel-com-estrangeiro-caminho-legal-para-residencia-no-brasil","stable-union-with-foreigner-legal-path-to-residence-in-brazil","union-estable-con-extranjero-via-legal-para-la-residencia-en-brasil"],
    ["uniao-estavel-para-estrangeiros","common-law-marriage-for-foreigners","union-estable-para-extranjeros"],
  ],
  [
    ["naturalizacao-no-brasil-quando-o-estrangeiro-pode-se-tornar-cidadao-brasileiro","naturalization-in-brazil-when-a-foreigner-can-become-a-brazilian-citizen","naturalizacion-en-brasil-cuando-un-extranjero-puede-convertirse-en-ciudadano-brasileno"],
    ["naturalizacao-para-estrangeiros-tipos-e-requisitos","naturalization-for-foreigners-types-and-requirements","naturalizacion-para-extranjeros-tipos-y-requisitos"],
  ],
  [
    ["naturalizacao-para-estrangeiros-transformando-residencia-em-cidadania-brasileira","naturalization-for-foreigners-transforming-residence-into-brazilian-citizenship","naturalizacion-para-extranjeros-convertir-la-residencia-en-ciudadania-brasilena"],
    ["naturalizacao-para-estrangeiros-tipos-e-requisitos","naturalization-for-foreigners-types-and-requirements","naturalizacion-para-extranjeros-tipos-y-requisitos"],
  ],
  [
    ["naturalizacao-no-brasil-entenda-o-que-muda-na-vida-do-estrangeiro","naturalization-in-brazil-understand-what-changes-in-the-life-of-a-foreigner","naturalizacion-en-brasil-entender-que-cambia-en-la-vida-de-un-extranjero"],
    ["naturalizacao-para-estrangeiros-tipos-e-requisitos","naturalization-for-foreigners-types-and-requirements","naturalizacion-para-extranjeros-tipos-y-requisitos"],
  ],
  [
    ["naturalizacao-brasileira","brazilian-naturalization","naturalizacion-brasilena"],
    ["naturalizacao-para-estrangeiros-tipos-e-requisitos","naturalization-for-foreigners-types-and-requirements","naturalizacion-para-extranjeros-tipos-y-requisitos"],
  ],
  [
    ["o-guia-completo-sobre-visto-de-trabalho-para-estrangeiros-no-brasil","the-complete-guide-to-work-visas-for-foreigners-in-brazil","la-guia-completa-sobre-los-visados-de-trabajo-para-extranjeros-en-brasil"],
    ["visto-de-trabalho-para-estrangeiros","work-visa-for-foreigners","visado-de-trabajo-para-extranjeros"],
  ],
  [
    ["visto-de-trabalho-para-estrangeiros-no-brasil-conheca-os-principais-caminhos-para-a-contratacao-internacional","work-visa-for-foreigners-in-brazil-learn-about-the-main-paths-to-international-employment","visa-de-trabajo-para-extranjeros-en-brasil-conozca-las-principales-vias-para-la-contratacion-internacional"],
    ["visto-de-trabalho-para-estrangeiros","work-visa-for-foreigners","visado-de-trabajo-para-extranjeros"],
  ],
  [
    ["tudo-o-que-voce-precisa-saber-sobre-autorizacoes-de-residencia-e-visto-de-trabalho-no-brasil","everything-you-need-to-know-about-residence-permits-and-work-visas-in-brazil","todo-lo-que-debe-saber-sobre-permisos-de-residencia-y-visados-de-trabajo-en-brasil"],
    ["visto-de-trabalho-para-estrangeiros","work-visa-for-foreigners","visado-de-trabajo-para-extranjeros"],
  ],
  [
    ["visto-de-trabalho-para-estrangeiros-no-brasil-modalidades-prazos-e-como-solicitar","work-visa-for-foreigners-in-brazil-terms-and-how-to-apply","visado-de-trabajo-para-extranjeros-en-brasil-condiciones-y-como-solicitarlo"],
    ["visto-de-trabalho-para-estrangeiros","work-visa-for-foreigners","visado-de-trabajo-para-extranjeros"],
  ],
  [
    ["visto-de-investidor-no-brasil-entenda-o-processo","investor-visa-in-brazil-understand-the-process","visado-de-inversor-en-brasil-conoce-el-proceso"],
    ["visto-de-investidor-no-brasil-empresa-ou-imovel","investor-visa-in-brazil-company-or-real-estate","visado-de-inversor-en-brasil-empresa-o-inmueble"],
  ],
  [
    ["invista-em-imoveis-no-brasil-e-conquiste-sua-residencia-legal","invest-in-real-estate-in-brazil-and-get-your-legal-residence","invierta-en-inmuebles-en-brasil-y-obtenga-su-residencia-legal"],
    ["visto-de-investidor-no-brasil-empresa-ou-imovel","investor-visa-in-brazil-company-or-real-estate","visado-de-inversor-en-brasil-empresa-o-inmueble"],
  ],
  [
    ["visto-de-investidor-em-empresa-no-brasil","investor-visa-for-companies-in-brazil","visado-de-inversor-para-empresas-en-brasil"],
    ["visto-de-investidor-no-brasil-empresa-ou-imovel","investor-visa-in-brazil-company-or-real-estate","visado-de-inversor-en-brasil-empresa-o-inmueble"],
  ],
  [
    ["escolas-para-estrangeiros-no-brasil-o-que-muda-na-matricula","schools-for-foreigners-in-brazil-what-changes-in-enrollment","escuelas-para-extranjeros-en-brasil-que-cambia-en-la-matricula"],
    ["escolas-para-estrangeiros-guia-do-school-hunting-no-brasil","schools-for-foreigners-a-guide-to-school-hunting-in-brazil","escuelas-para-extranjeros-guia-para-la-busqueda-de-escuelas-en-brasil"],
  ],
  [
    ["filhos-de-expatriados-como-escolher-a-escola-certa-no-brasil","children-of-expatriates-how-to-choose-the-right-school-in-brazil","hijos-de-expatriados-como-elegir-la-escuela-adecuada-en-brasil"],
    ["escolas-para-estrangeiros-guia-do-school-hunting-no-brasil","schools-for-foreigners-a-guide-to-school-hunting-in-brazil","escuelas-para-extranjeros-guia-para-la-busqueda-de-escuelas-en-brasil"],
  ],
  [
    ["cpf-para-estrangeiros-no-brasil-o-primeiro-passo-para-se-integrar-de-verdade","cpf-for-foreigners-in-brazil-the-first-step-to-real-integration","el-pfc-para-extranjeros-en-brasil-el-primer-paso-hacia-una-integracion-real"],
    ["cpf-para-estrangeiros","cpf-for-foreigners","cpf-para-extranjeros"],
  ],
  [
    ["estrangeiros-precisam-declarar-imposto-de-renda-no-brasil","foreigners-need-to-declare-income-tax-in-brazil","los-extranjeros-deben-declarar-el-impuesto-sobre-la-renta-en-brasil"],
    ["residencia-fiscal-expatriados-brasil-imposto-de-renda","tax-residency-for-expatriates-in-brazil-income-tax","residencia-fiscal-de-los-expatriados-en-brasil-impuesto-sobre-la-renta"],
  ],
  [
    ["relocation-no-brasil-o-que-e-para-quem-e-e-como-funciona-o-servico-que-facilita-a-vida-de-estrangeiros","relocation-in-brazil-what-it-is-who-it-is-for-and-how-the-service-that-makes-life-easier-for-foreigners-works","relocation-en-brasil-que-es-a-quien-va-dirigido-y-como-funciona-el-servicio-que-facilita-la-vida-a-los-extranjeros"],
    ["o-que-e-relocation",null,null],
  ],
  [
    ["quer-trabalhar-no-chile-em-2025","wants-to-work-in-chile-in-2025","quiere-trabajar-en-chile-en-2025"],
    ["entenda-como-funciona-o-visto-de-trabalho-no-chile-em-2026","understand-how-work-visas-work-in-chile-in-2026","entiende-como-funciona-el-visado-de-trabajo-en-chile-en-2026"],
  ],
];

export const CONSOLIDATED_BLOG_REDIRECTS = [...new Map(consolidations.flatMap(([source, target]) => {
  const [pt, en, es] = source;
  const [targetPt, targetEn, targetEs] = target;
  const ptPath = `/${targetPt}`;
  const enPath = targetEn ? `/en/${targetEn}` : ptPath;
  const esPath = targetEs ? `/es/${targetEs}` : ptPath;
  const redirects: Array<[string, string]> = [
    [`/${pt}`, ptPath],
    [`/blog/${pt}`, ptPath],
    [`/en/${pt}`, enPath],
    [`/es/${pt}`, esPath],
  ];
  if (en) redirects.push([`/en/${en}`, enPath]);
  if (es) redirects.push([`/es/${es}`, esPath]);
  return redirects;
})).entries()];

const consolidatedSlugs = new Set(consolidations.map(([source]) => source[0]));

export function isCanonicalBlogPost(post: { slug: string; canonical_path: string }): boolean {
  return !consolidatedSlugs.has(post.slug) &&
    (post.canonical_path === `/${post.slug}` || post.canonical_path === `/blog/${post.slug}`);
}
