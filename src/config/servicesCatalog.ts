export type ServiceCatalogItem = {
  name: string;
  description: string;
  startingPrice?: string;
  questionsToQualify: string[];
};

export const servicesCatalog: ServiceCatalogItem[] = [
  {
    name: "Diagnostico Digital Express",
    description:
      "Analise do Instagram, Google Meu Negocio, site quando existir e WhatsApp comercial, com 5 melhorias praticas e plano de acao curto.",
    startingPrice: "R$ 97 a R$ 197 unico",
    questionsToQualify: ["Qual e o Instagram ou Google da empresa?", "Voce quer apenas o diagnostico ou tambem ajuda para executar?"]
  },
  {
    name: "Aureon Local Start",
    description:
      "Plano principal de entrada para organizar Google, Instagram e WhatsApp: Google Meu Negocio, bio, link de WhatsApp, 4 posts, 4 legendas, 1 arte de oferta, mini relatorio e suporte por WhatsApp.",
    startingPrice: "R$ 497/mes, contrato recomendado de 3 meses",
    questionsToQualify: ["Sua empresa depende de clientes locais?", "Hoje o maior problema esta no Google, Instagram ou WhatsApp?"]
  },
  {
    name: "Aureon Presenca Local",
    description:
      "Plano enxuto para empresas pequenas que precisam parecer ativas e organizadas: Google Meu Negocio basico, 4 posts, 4 legendas, bio e WhatsApp organizados.",
    startingPrice: "R$ 397/mes",
    questionsToQualify: ["Voce precisa manter a empresa ativa na internet?", "Ja existe perfil no Instagram e Google Meu Negocio?"]
  },
  {
    name: "Aureon Google + WhatsApp",
    description:
      "Organizacao para negocios locais serem encontrados no Google e atenderem melhor pelo WhatsApp: perfil, fotos, servicos, link direto, mensagem inicial e roteiro simples.",
    startingPrice: "R$ 497/mes",
    questionsToQualify: ["Sua empresa recebe clientes pelo Google?", "Como voces atendem hoje pelo WhatsApp?"]
  },
  {
    name: "Aureon Social Start",
    description:
      "Instagram basico com 8 posts simples, 8 legendas, calendario basico, padronizacao visual simples, 1 campanha ou oferta do mes e suporte por WhatsApp.",
    startingPrice: "R$ 597/mes",
    questionsToQualify: ["Voce precisa manter o Instagram ativo?", "Tem fotos e materiais da empresa para usar nos posts?"]
  },
  {
    name: "Pacote Simples",
    description:
      "Presenca digital organizada: planejamento mensal simples, criativos limitados, legendas, ajustes basicos, Google Meu Negocio, suporte por WhatsApp e relatorio simples.",
    startingPrice: "R$ 1.200/mes",
    questionsToQualify: ["Voce quer organizar a presenca digital sem entrar em um projeto completo?", "Qual canal mais precisa de organizacao hoje?"]
  },
  {
    name: "Pacote Premium",
    description:
      "Pacote principal: marketing, tecnologia e automacao em um unico contrato com planejamento, criativos, copy, trafego acompanhado, landing page ou ajustes, SEO local, Google Meu Negocio, automacoes simples, reunioes e relatorios.",
    startingPrice: "R$ 2.000/mes",
    questionsToQualify: ["Voce quer uma estrutura digital mais completa?", "Ja existe verba separada para anuncios?"]
  },
  {
    name: "Plano Crescimento Local Aureon",
    description:
      "Oferta central do Premium: presenca profissional, pagina ou landing page de conversao, Google Meu Negocio, criativos, copy de vendas, suporte para campanhas, automacao simples de WhatsApp e relatorio mensal.",
    startingPrice: "R$ 2.000/mes",
    questionsToQualify: ["Sua empresa quer atrair e atender melhor clientes locais?", "Voce ja tem site ou landing page funcionando?"]
  },
  {
    name: "Pacote Direcao Total",
    description:
      "Direcao estrategica de marketing e tecnologia para clientes maiores, com campanhas, site, landing pages ou sistemas conforme escopo, automacoes, funil, materiais comerciais e suporte mais proximo.",
    startingPrice: "R$ 3.000/mes",
    questionsToQualify: ["Voce procura um setor de marketing e tecnologia externo?", "Quais metas comerciais precisam de acompanhamento?"]
  },
  {
    name: "Landing page",
    description: "Pagina de conversao para campanhas, lancamentos ou captacao de leads.",
    startingPrice: "Express R$ 797 a R$ 997 unico; profissional R$ 1.497 a R$ 2.497",
    questionsToQualify: ["Qual produto ou servico sera divulgado?", "Ja existe identidade visual e textos?"]
  },
  {
    name: "Site institucional",
    description: "Site profissional para apresentar a empresa, servicos, portfolio e canais de contato.",
    startingPrice: "Site Essencial R$ 1.497 unico; simples R$ 2.497 a R$ 3.497; premium R$ 3.997 a R$ 5.997",
    questionsToQualify: ["Quantas paginas o site precisa ter?", "Voce ja possui dominio e hospedagem?"]
  },
  {
    name: "Loja virtual",
    description: "E-commerce com catalogo, checkout, meios de pagamento e gestao de produtos.",
    startingPrice: "R$ 5.997 a R$ 8.997, conforme escopo",
    questionsToQualify: ["Quantos produtos serao vendidos?", "Ja existe plataforma ou sera tudo do zero?"]
  },
  {
    name: "Sistema sob medida",
    description: "Aplicacao web para processos internos, atendimento, gestao ou operacao.",
    startingPrice: "a partir de R$ 4.997; projetos maiores de R$ 8.000 a R$ 30.000+",
    questionsToQualify: ["Qual processo o sistema precisa resolver?", "Quem vai usar o sistema no dia a dia?"]
  },
  {
    name: "Automacao com IA",
    description: "Fluxos automatizados com IA para atendimento, vendas, suporte ou backoffice.",
    startingPrice: "a partir de R$ 4.997 quando for sob medida; automacoes simples podem entrar no Premium",
    questionsToQualify: ["Qual tarefa voce quer automatizar?", "Quais ferramentas usa hoje?"]
  },
  {
    name: "Atendimento automatizado WhatsApp",
    description: "Agente oficial via WhatsApp Cloud API para responder clientes e qualificar leads.",
    startingPrice: "como automacao simples no Premium a partir de R$ 2.000/mes; sob medida a partir de R$ 4.997",
    questionsToQualify: ["O numero ja esta no WhatsApp Business?", "Precisa integrar com CRM ou planilha?"]
  },
  {
    name: "Trafego pago",
    description: "Gestao de anuncios em Meta Ads, Google Ads e funis de captacao.",
    startingPrice: "Trafego Inicial R$ 497/mes + verba de anuncio; gestao estrategica dentro do Premium a partir de R$ 2.000/mes",
    questionsToQualify: ["Qual objetivo da campanha?", "Ja existe verba mensal definida?"]
  },
  {
    name: "Social media",
    description: "Planejamento, criativos e publicacoes para redes sociais.",
    startingPrice: "Presenca Local R$ 397/mes; Social Start R$ 597/mes; Simples R$ 1.200/mes",
    questionsToQualify: ["Quais redes sociais quer trabalhar?", "Quantos posts por semana precisa?"]
  },
  {
    name: "Identidade visual",
    description: "Logo, paleta, tipografia e materiais base para posicionamento da marca.",
    startingPrice: "a partir de R$ 1.200",
    questionsToQualify: ["A marca e nova ou sera redesenhada?", "Quais materiais precisa receber?"]
  },
  {
    name: "Manutencao de notebook/computador",
    description: "Diagnostico, formatacao, limpeza, upgrades e suporte tecnico.",
    startingPrice: "sob diagnostico",
    questionsToQualify: ["Qual problema o equipamento apresenta?", "E notebook ou desktop?"]
  }
];
