# AchaLá — sistema visual

## Identidade

AchaLá apresenta experiências e espaços locais com uma voz curiosa e acolhedora. O visual combina energia urbana e confiança operacional, preservando o logotipo PNG transparente aprovado.

## Tokens

| Papel | Token | Cor |
| --- | --- | --- |
| Marca e ação principal | Pitaya | `#C21874` |
| Estados de ação e foco | Pitaya profundo | `#961057` |
| Texto e navegação de equipe | Grafite | `#202027` |
| Fundo de apoio | Gelo | `#EEF1F5` |
| Superfícies | Branco | `#FFFFFF` |
| Texto secundário | Cinza | `#6E717C` |
| Divisórias | Linha | `#E3E5E9` |

## Tipografia

- **Space Grotesk** em títulos, métricas e códigos de reserva.
- **IBM Plex Sans** em navegação, formulários, regras, estados e conteúdo.
- Fontes de sistema permanecem como fallback para ambientes sem conexão com Google Fonts.
- Corpo a partir de 16 px, controles e rótulos a partir de 13 px.

## Composição

- Hero fotográfico de litoral com contraste alto e busca integrada.
- Catálogo em cartões com imagem individual, categoria, localização, duração e capacidade.
- Reserva em janela focada: descrição e regras ao lado de calendário, vagas, participantes e confirmação.
- Operação em navegação escura e conteúdo em cartões. Gráficos em barras e anel, sem grade de dados tabular.
- Estados vazios, erro, carregamento, indisponibilidade e confirmação usam a mesma linguagem visual.
- Painel do cliente destaca a próxima experiência em pitaya sobre grafite, com resumo clicável, filtros por estado e busca por nome, local ou código.
- Painel de gestão reúne visão geral, disponibilidade, reservas, experiências, clientes e relatórios; sua marca e navegação ficam dentro da própria área operacional.
- Catálogo e histórico de clientes usam cartões de operação com ações diretas; relatórios permitem exportar reservas em CSV.
- Ícones dos painéis do cliente e da equipe são PNGs rasterizados a partir da biblioteca própria em `public/icons/achala`, com traço bicolor e fundo transparente. O gerador fica em `scripts/generate-achala-icons.mjs`.
- Acesso usa o mesmo layout em tela cheia, com a marca integrada ao cartão, sem barra de navegação separada e sem rolagem vertical. A observação sobre demonstração aparece uma vez no rodapé.

## Responsividade e acessibilidade

- Grade do catálogo: quatro colunas em telas largas, duas em tablet e uma em celular estreito.
- Navegação vira menu móvel; cartões e filtros permitem rolagem horizontal apenas quando necessário.
- Painel de equipe reorganiza a navegação e o calendário para uma coluna em telas menores.
- A reserva abre como diálogo com foco inicial, Escape, contenção de Tab, rótulos e ações com nomes acessíveis.
- Foco visível, estados com texto além de cor, alvos de toque e preferência por movimento reduzido.
- Filtros, cartões de resumo, métricas e datas podem ser operados por teclado; as seleções apresentam estados acessíveis além da cor.
