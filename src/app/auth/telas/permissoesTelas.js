import { IDS_PERFIS_EDITAVEIS, TELAS } from './catalogo';

const segmentos = (caminho) => String(caminho || '').split('?')[0].split('/').filter(Boolean);

const combina = (rota, caminho) => {
  const padrao = segmentos(rota);
  const partes = segmentos(caminho);
  return padrao.length === partes.length && padrao.every((s, i) => s.startsWith(':') || s === partes[i]);
};

export const telaDoCaminho = (caminho) => TELAS.find((t) => t.rotas.some((rota) => combina(rota, caminho)));

export const perfisEditaveis = (perfis = []) => perfis.filter((p) => IDS_PERFIS_EDITAVEIS.includes(p.id));

const estaAlterada = (tela, permissoes) => Boolean(tela?.editavel && permissoes?.personalizadas?.[tela.chave]);

/** Nomes dos perfis que acessam a tela hoje: o que foi salvo ou, sem alteração, o padrão. */
export function perfisDaTela(tela, permissoes) {
  if (!estaAlterada(tela, permissoes)) return tela.padrao;

  const editaveis = perfisEditaveis(permissoes.perfis);
  const nomesEditaveis = editaveis.map((p) => p.name);
  const escolhidos = editaveis.filter((p) => permissoes.personalizadas[tela.chave].includes(p.id)).map((p) => p.name);
  const fixos = tela.padrao.filter((nome) => !nomesEditaveis.includes(nome));
  return [...escolhidos, ...fixos];
}

/** `auth` de uma rota, considerando o que foi alterado para a tela dela. */
export function authDaRota(caminho, authOriginal, permissoes) {
  const tela = telaDoCaminho(caminho);
  return estaAlterada(tela, permissoes) ? perfisDaTela(tela, permissoes) : authOriginal;
}

// Passa o `auth` dos grupos para os itens e troca o dos itens de telas alteradas.
const distribuirAuth = (itens, permissoes, herdado) =>
  itens.map((item) => {
    const auth = item.auth ?? herdado;
    if (item.children) {
      return { ...item, auth: undefined, children: distribuirAuth(item.children, permissoes, auth) };
    }
    return { ...item, auth: authDaRota(item.url, auth, permissoes) };
  });

const contemTela = (itens, tela) =>
  itens.some((item) => (item.children ? contemTela(item.children, tela) : telaDoCaminho(item.url) === tela));

// Caminho (grupos + item) até a tela no menu completo.
const trilha = (itens, tela) => {
  for (const item of itens) {
    if (item.children) {
      const resto = trilha(item.children, tela);
      if (resto) return [item, ...resto];
    } else if (telaDoCaminho(item.url) === tela) {
      return [item];
    }
  }
  return null;
};

const inserir = (itens, [item, ...resto], auth) => {
  if (resto.length === 0) return [...itens, { ...item, auth }];

  const existente = itens.find((i) => i.id === item.id && i.children);
  if (!existente) {
    return [...itens, { ...item, auth: undefined, children: inserir([], resto, auth) }];
  }
  return itens.map((i) => (i === existente ? { ...i, children: inserir(i.children, resto, auth) } : i));
};

const semGruposVazios = (itens) =>
  itens
    .map((item) => (item.children ? { ...item, children: semGruposVazios(item.children) } : item))
    .filter((item) => !item.children || item.children.length > 0);

/**
 * Menu do perfil com as alterações de acesso: esconde o que foi retirado e acrescenta, a partir do
 * menu completo, o que foi concedido. Sem alteração salva (ou para perfil externo) o menu não muda.
 */
export function menuDoPerfil(menu, menuCompleto, perfil, permissoes) {
  const alteradas = TELAS.filter((t) => estaAlterada(t, permissoes));
  if (alteradas.length === 0 || !perfisEditaveis(permissoes.perfis).some((p) => p.name === perfil)) {
    return menu;
  }

  let resultado = distribuirAuth(menu, permissoes);
  alteradas.forEach((tela) => {
    const auth = perfisDaTela(tela, permissoes);
    const caminho = trilha(menuCompleto, tela);
    if (auth.includes(perfil) && caminho && !contemTela(resultado, tela)) {
      resultado = inserir(resultado, caminho, auth);
    }
  });

  const visiveis = (itens) =>
    itens
      .filter((item) => !item.auth || item.auth.includes(perfil))
      .map((item) => (item.children ? { ...item, children: visiveis(item.children) } : item));
  return semGruposVazios(visiveis(resultado));
}
