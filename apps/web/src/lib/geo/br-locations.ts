/**
 * Estados e principais cidades do Brasil para as páginas locais (/cidades).
 * Lista curada: capitais, regiões metropolitanas e polos regionais de cada UF.
 * Para incluir uma cidade, basta acrescentar o nome no array do estado.
 */

export type BrRegion = "norte" | "nordeste" | "centro-oeste" | "sudeste" | "sul";

export type BrState = {
  uf: string;
  name: string;
  region: BrRegion;
  capital: string;
  cities: string[];
};

export const BR_REGION_LABEL: Record<BrRegion, string> = {
  norte: "Norte",
  nordeste: "Nordeste",
  "centro-oeste": "Centro-Oeste",
  sudeste: "Sudeste",
  sul: "Sul",
};

export const BR_STATES: BrState[] = [
  { uf: "AC", name: "Acre", region: "norte", capital: "Rio Branco", cities: ["Rio Branco", "Cruzeiro do Sul", "Sena Madureira", "Tarauacá"] },
  { uf: "AL", name: "Alagoas", region: "nordeste", capital: "Maceió", cities: ["Maceió", "Arapiraca", "Rio Largo", "Palmeira dos Índios", "Penedo", "Marechal Deodoro"] },
  { uf: "AP", name: "Amapá", region: "norte", capital: "Macapá", cities: ["Macapá", "Santana", "Laranjal do Jari", "Oiapoque"] },
  { uf: "AM", name: "Amazonas", region: "norte", capital: "Manaus", cities: ["Manaus", "Parintins", "Itacoatiara", "Manacapuru", "Coari", "Tefé"] },
  { uf: "BA", name: "Bahia", region: "nordeste", capital: "Salvador", cities: ["Salvador", "Feira de Santana", "Vitória da Conquista", "Camaçari", "Itabuna", "Juazeiro", "Lauro de Freitas", "Ilhéus", "Porto Seguro", "Barreiras", "Teixeira de Freitas", "Jequié"] },
  { uf: "CE", name: "Ceará", region: "nordeste", capital: "Fortaleza", cities: ["Fortaleza", "Caucaia", "Juazeiro do Norte", "Maracanaú", "Sobral", "Crato", "Itapipoca", "Maranguape", "Eusébio", "Aquiraz"] },
  { uf: "DF", name: "Distrito Federal", region: "centro-oeste", capital: "Brasília", cities: ["Brasília", "Taguatinga", "Ceilândia", "Águas Claras", "Samambaia", "Gama", "Sobradinho", "Guará"] },
  { uf: "ES", name: "Espírito Santo", region: "sudeste", capital: "Vitória", cities: ["Vitória", "Vila Velha", "Serra", "Cariacica", "Cachoeiro de Itapemirim", "Linhares", "Guarapari", "Colatina"] },
  { uf: "GO", name: "Goiás", region: "centro-oeste", capital: "Goiânia", cities: ["Goiânia", "Aparecida de Goiânia", "Anápolis", "Rio Verde", "Águas Lindas de Goiás", "Luziânia", "Valparaíso de Goiás", "Trindade", "Catalão", "Jataí"] },
  { uf: "MA", name: "Maranhão", region: "nordeste", capital: "São Luís", cities: ["São Luís", "Imperatriz", "São José de Ribamar", "Timon", "Caxias", "Paço do Lumiar", "Codó", "Bacabal"] },
  { uf: "MT", name: "Mato Grosso", region: "centro-oeste", capital: "Cuiabá", cities: ["Cuiabá", "Várzea Grande", "Rondonópolis", "Sinop", "Tangará da Serra", "Sorriso", "Lucas do Rio Verde", "Primavera do Leste"] },
  { uf: "MS", name: "Mato Grosso do Sul", region: "centro-oeste", capital: "Campo Grande", cities: ["Campo Grande", "Dourados", "Três Lagoas", "Corumbá", "Ponta Porã", "Naviraí"] },
  { uf: "MG", name: "Minas Gerais", region: "sudeste", capital: "Belo Horizonte", cities: ["Belo Horizonte", "Uberlândia", "Contagem", "Juiz de Fora", "Betim", "Montes Claros", "Ribeirão das Neves", "Uberaba", "Governador Valadares", "Ipatinga", "Sete Lagoas", "Divinópolis", "Santa Luzia", "Poços de Caldas", "Pouso Alegre", "Varginha", "Nova Lima"] },
  { uf: "PA", name: "Pará", region: "norte", capital: "Belém", cities: ["Belém", "Ananindeua", "Santarém", "Marabá", "Parauapebas", "Castanhal", "Abaetetuba", "Cametá"] },
  { uf: "PB", name: "Paraíba", region: "nordeste", capital: "João Pessoa", cities: ["João Pessoa", "Campina Grande", "Santa Rita", "Patos", "Bayeux", "Cabedelo", "Sousa", "Cajazeiras", "Guarabira", "Sapé", "Conde", "Mamanguape"] },
  { uf: "PR", name: "Paraná", region: "sul", capital: "Curitiba", cities: ["Curitiba", "Londrina", "Maringá", "Ponta Grossa", "Cascavel", "São José dos Pinhais", "Foz do Iguaçu", "Colombo", "Guarapuava", "Paranaguá", "Toledo", "Apucarana"] },
  { uf: "PE", name: "Pernambuco", region: "nordeste", capital: "Recife", cities: ["Recife", "Jaboatão dos Guararapes", "Olinda", "Caruaru", "Petrolina", "Paulista", "Cabo de Santo Agostinho", "Camaragibe", "Garanhuns", "Vitória de Santo Antão", "Igarassu", "Ipojuca"] },
  { uf: "PI", name: "Piauí", region: "nordeste", capital: "Teresina", cities: ["Teresina", "Parnaíba", "Picos", "Piripiri", "Floriano", "Campo Maior"] },
  { uf: "RJ", name: "Rio de Janeiro", region: "sudeste", capital: "Rio de Janeiro", cities: ["Rio de Janeiro", "São Gonçalo", "Duque de Caxias", "Nova Iguaçu", "Niterói", "Belford Roxo", "Campos dos Goytacazes", "São João de Meriti", "Petrópolis", "Volta Redonda", "Macaé", "Magé", "Itaboraí", "Cabo Frio", "Angra dos Reis", "Nova Friburgo", "Teresópolis", "Resende"] },
  { uf: "RN", name: "Rio Grande do Norte", region: "nordeste", capital: "Natal", cities: ["Natal", "Mossoró", "Parnamirim", "São Gonçalo do Amarante", "Macaíba", "Ceará-Mirim", "Caicó"] },
  { uf: "RS", name: "Rio Grande do Sul", region: "sul", capital: "Porto Alegre", cities: ["Porto Alegre", "Caxias do Sul", "Canoas", "Pelotas", "Santa Maria", "Gravataí", "Viamão", "Novo Hamburgo", "São Leopoldo", "Rio Grande", "Alvorada", "Passo Fundo", "Sapucaia do Sul", "Santa Cruz do Sul", "Cachoeirinha", "Bento Gonçalves"] },
  { uf: "RO", name: "Rondônia", region: "norte", capital: "Porto Velho", cities: ["Porto Velho", "Ji-Paraná", "Ariquemes", "Vilhena", "Cacoal", "Rolim de Moura"] },
  { uf: "RR", name: "Roraima", region: "norte", capital: "Boa Vista", cities: ["Boa Vista", "Rorainópolis", "Caracaraí"] },
  { uf: "SC", name: "Santa Catarina", region: "sul", capital: "Florianópolis", cities: ["Florianópolis", "Joinville", "Blumenau", "São José", "Itajaí", "Chapecó", "Palhoça", "Criciúma", "Jaraguá do Sul", "Lages", "Balneário Camboriú", "Brusque", "Tubarão"] },
  { uf: "SP", name: "São Paulo", region: "sudeste", capital: "São Paulo", cities: ["São Paulo", "Guarulhos", "Campinas", "São Bernardo do Campo", "Santo André", "Osasco", "São José dos Campos", "Ribeirão Preto", "Sorocaba", "Mauá", "São José do Rio Preto", "Mogi das Cruzes", "Santos", "Diadema", "Jundiaí", "Piracicaba", "Carapicuíba", "Bauru", "Itaquaquecetuba", "São Vicente", "Franca", "Praia Grande", "Guarujá", "Taubaté", "Limeira", "Suzano", "Barueri", "Presidente Prudente", "Marília", "Araraquara", "São Carlos", "Americana", "Indaiatuba", "Cotia", "Jacareí", "Santana de Parnaíba"] },
  { uf: "SE", name: "Sergipe", region: "nordeste", capital: "Aracaju", cities: ["Aracaju", "Nossa Senhora do Socorro", "Lagarto", "Itabaiana", "São Cristóvão", "Estância"] },
  { uf: "TO", name: "Tocantins", region: "norte", capital: "Palmas", cities: ["Palmas", "Araguaína", "Gurupi", "Porto Nacional", "Paraíso do Tocantins"] },
];

/** "São José dos Campos" -> "sao-jose-dos-campos" */
export function slugifyCity(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function findState(ufParam: string): BrState | null {
  const uf = ufParam.toUpperCase();
  return BR_STATES.find((s) => s.uf === uf) ?? null;
}

export function findCity(ufParam: string, citySlug: string): { state: BrState; city: string } | null {
  const state = findState(ufParam);
  if (!state) return null;
  const city = state.cities.find((c) => slugifyCity(c) === citySlug);
  return city ? { state, city } : null;
}

export function statePath(state: BrState): string {
  return `/cidades/${state.uf.toLowerCase()}`;
}

export function cityPath(state: BrState, city: string): string {
  return `${statePath(state)}/${slugifyCity(city)}`;
}

export function allCityPaths(): string[] {
  return BR_STATES.flatMap((s) => s.cities.map((c) => cityPath(s, c)));
}

/** Nome sem acento e minúsculo, para comparar com o que o parceiro digitou no cadastro. */
export function normalizeCityName(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}
