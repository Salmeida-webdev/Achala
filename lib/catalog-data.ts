export type DemoExperience = {
  id: string;
  title: string;
  category: string;
  tagline: string;
  description: string;
  location: string;
  durationMinutes: number;
  maxParticipants: number;
  rules: string;
  imageUrl: string;
  accent: string;
  featured: boolean;
  times: string[];
};

const photo = (id: string, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export const demoExperiences: DemoExperience[] = [
  {
    id: "caminho-da-aurora",
    title: "Caminho da Aurora",
    category: "Trilha & natureza",
    tagline: "A primeira luz entre a mata e o mar.",
    description:
      "Uma caminhada guiada por trilhas costeiras tranquilas, com pausas para observar a paisagem e começar o dia sem pressa.",
    location: "Cabo Branco · João Pessoa",
    durationMinutes: 150,
    maxParticipants: 10,
    rules: "Chegue 15 minutos antes e use calçado fechado. O percurso é moderado e pode ser reagendado pela equipe em caso de clima inseguro.",
    imageUrl: photo("photo-1470252649378-9c29740c9fa8"),
    accent: "#C21874",
    featured: true,
    times: ["05:30", "07:00"],
  },
  {
    id: "velejo-dourado",
    title: "Velejo Dourado",
    category: "Mar & barco",
    tagline: "Vento leve e horizonte aberto.",
    description:
      "Um passeio intimista pelo litoral para sentir o ritmo do mar, aprender um pouco sobre navegação e ver o sol baixar da água.",
    location: "Marina do Seixas · João Pessoa",
    durationMinutes: 120,
    maxParticipants: 8,
    rules: "Leve documento e protetor solar. A saída depende das condições do mar; em cancelamento climático, a equipe oferece nova data.",
    imageUrl: photo("photo-1500375592092-40eb2168fd21"),
    accent: "#367D91",
    featured: true,
    times: ["16:30", "18:30"],
  },
  {
    id: "ceramica-viva",
    title: "Oficina de Cerâmica Viva",
    category: "Arte & cultura",
    tagline: "Suas mãos, uma peça só sua.",
    description:
      "Uma mesa de argila, ferramentas simples e orientação para você experimentar formas, texturas e criar sua primeira peça.",
    location: "Torre · João Pessoa",
    durationMinutes: 100,
    maxParticipants: 10,
    rules: "Todo o material está incluso na experiência. Use roupa confortável; a peça pode ser retirada depois da etapa de secagem.",
    imageUrl: photo("photo-1565193566173-7a0ee3dbe261"),
    accent: "#BA7754",
    featured: true,
    times: ["10:00", "14:00", "16:30"],
  },
  {
    id: "mesa-de-origem",
    title: "Mesa de Origem",
    category: "Gastronomia",
    tagline: "Sabores locais em boa companhia.",
    description:
      "Uma noite de menu sazonal que aproxima ingredientes paraibanos, histórias de quem produz e uma mesa feita para compartilhar.",
    location: "Altiplano · João Pessoa",
    durationMinutes: 150,
    maxParticipants: 12,
    rules: "Informe restrições alimentares no campo de observação. A reserva não inclui cobrança nem compra de refeições.",
    imageUrl: photo("photo-1517248135467-4c7edcad34c4"),
    accent: "#9C5363",
    featured: false,
    times: ["19:00", "20:30"],
  },
  {
    id: "casa-lume",
    title: "Casa Lume",
    category: "Espaço & encontro",
    tagline: "Um lugar pronto para a sua ideia.",
    description:
      "Loft claro e flexível para encontros, pequenas celebrações, sessões criativas ou um dia de trabalho compartilhado.",
    location: "Bessa · João Pessoa",
    durationMinutes: 240,
    maxParticipants: 20,
    rules: "A reserva cobre o período escolhido. A capacidade máxima é de 20 pessoas; montagem e desmontagem devem ocorrer dentro do horário.",
    imageUrl: photo("photo-1600210492486-724fe5c67fb0"),
    accent: "#7E7667",
    featured: true,
    times: ["09:00", "14:00", "18:00"],
  },
  {
    id: "ceu-aberto",
    title: "Noite de Céu Aberto",
    category: "Céu & ciência",
    tagline: "Constelações, silêncio e tempo.",
    description:
      "Encontro de observação guiada do céu. Um jeito leve de reconhecer constelações, ouvir histórias e contemplar sem pressa.",
    location: "Ponta do Seixas · João Pessoa",
    durationMinutes: 100,
    maxParticipants: 14,
    rules: "A programação depende do tempo aberto. Se a visibilidade ficar ruim, você poderá escolher outra data sem custo.",
    imageUrl: photo("photo-1519681393784-d120267933ba"),
    accent: "#5C5E9B",
    featured: false,
    times: ["18:00", "20:00"],
  },
  {
    id: "jardim-vivo",
    title: "Ateliê Jardim Vivo",
    category: "Oficina & bem-estar",
    tagline: "Um pequeno jardim para levar.",
    description:
      "Uma manhã prática para conhecer plantas fáceis de cuidar e montar uma composição verde para a sua casa.",
    location: "Tambaú · João Pessoa",
    durationMinutes: 100,
    maxParticipants: 10,
    rules: "A oficina inclui ferramentas compartilhadas e substrato. Use roupa confortável e leve uma ecobag para transportar sua composição.",
    imageUrl: photo("photo-1416879595882-3373a0480b5b"),
    accent: "#648355",
    featured: false,
    times: ["09:00", "14:00"],
  },
  {
    id: "ritual-das-aguas",
    title: "Ritual das Águas",
    category: "Pausa & cuidado",
    tagline: "Um intervalo que cabe no seu dia.",
    description:
      "Um circuito de relaxamento com água, respiração guiada e uma pausa para desacelerar em um ambiente reservado.",
    location: "Cabo Branco · João Pessoa",
    durationMinutes: 120,
    maxParticipants: 8,
    rules: "Leve roupa de banho e chegue 10 minutos antes. A experiência é para maiores de 16 anos e não substitui atendimento de saúde.",
    imageUrl: photo("photo-1540555700478-4be289fbecef"),
    accent: "#568D9D",
    featured: false,
    times: ["08:00", "10:30", "15:00"],
  },
  {
    id: "centro-em-camadas",
    title: "Centro em Camadas",
    category: "Caminhada cultural",
    tagline: "A cidade muda quando a gente escuta.",
    description:
      "Uma caminhada com histórias, fachadas e pequenos detalhes do centro histórico de João Pessoa, conduzida por um anfitrião local.",
    location: "Centro Histórico · João Pessoa",
    durationMinutes: 105,
    maxParticipants: 12,
    rules: "Percurso a pé, com paradas e terreno irregular. Recomendamos água, protetor solar e calçado confortável.",
    imageUrl: photo("photo-1511818966892-d7d671e672a2"),
    accent: "#B06A3B",
    featured: false,
    times: ["08:00", "10:30", "15:00"],
  },
];

export const demoCustomer = {
  name: "Marina Duarte",
  email: "convidado@achala.demo",
  code: "ACHA-V7M2",
};

export const seedBookings = [
  { code: "ACHA-V7M2", experienceId: "velejo-dourado", daysFromToday: 3, time: "18:30", participants: 2, status: "confirmada" },
  { code: "ACHA-H3Q8", experienceId: "ceramica-viva", daysFromToday: 5, time: "14:00", participants: 1, status: "solicitada" },
  { code: "ACHA-C4L9", experienceId: "mesa-de-origem", daysFromToday: -3, time: "19:00", participants: 2, status: "concluida" },
  { code: "ACHA-N2P5", experienceId: "jardim-vivo", daysFromToday: -1, time: "09:00", participants: 1, status: "nao_compareceu" },
  { code: "ACHA-R6D1", experienceId: "centro-em-camadas", daysFromToday: 2, time: "10:30", participants: 2, status: "cancelada" },
] as const;
