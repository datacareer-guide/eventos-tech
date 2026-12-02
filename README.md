# Eventos Tech 🎯

![Status](https://img.shields.io/badge/Status-Em%20Desenvolvimento-yellow)

Portal para listagem e descoberta de eventos de tecnologia no Brasil.

## 💻 Sobre

Uma plataforma web para facilitar a descoberta de eventos de tecnologia no Brasil: meetups, conferências, workshops e outros encontros da área tech.

Os eventos ficam versionados como arquivos Markdown no próprio repositório, o que deixa a curadoria revisável em Pull Request e mantém o conteúdo independente de qualquer banco de dados.

## 🛠️ Tecnologias

- [Nuxt 3](https://nuxt.com/) (Vue 3 + TypeScript)
- [Nuxt Content](https://content.nuxt.com/) para os eventos em Markdown
- [Tailwind CSS](https://tailwindcss.com/) para o estilo
- Geração estática (`nuxt generate`)

## 🚀 Funcionalidades

- Listagem de eventos tech com busca por nome e cidade
- Filtro por categoria, ordenação e paginação
- Página de detalhe do evento com:
  - Data e local
  - Informações sobre Call for Papers (CFP)
  - Informações sobre ingressos e cupons
  - Descrição e links úteis
- Página "Sobre" e compartilhamento social dos eventos
- Tema claro/escuro

## 📦 Requisitos

- Node.js 22
- npm

## 🧑‍💻 Instalação e desenvolvimento

```bash
# Clone o repositório
git clone https://github.com/datacareer-guide/eventos-tech.git

# Entre no diretório
cd eventos-tech

# Instale as dependências (o script postinstall roda `nuxt prepare`)
npm ci

# Inicie o servidor de desenvolvimento em http://localhost:3000
npm run dev
```

## 🔧 Scripts

| Comando             | Descrição                                              |
| ------------------- | ------------------------------------------------------ |
| `npm run dev`       | Servidor de desenvolvimento com hot reload             |
| `npm run generate`  | Gera o site estático em `.output/public`                |
| `npm run build`     | Build de produção                                       |
| `npm run preview`   | Pré-visualiza o build de produção                       |

Os comandos `npm run lint`, `npm run test` e `npm run validate:events` ainda não existem no `package.json`. A esteira de checagem (`.github/workflows/checks.yml`) já os invoca com `--if-present`, de modo que passam a valer automaticamente quando forem adicionados.

## ✅ Verificação antes de abrir um Pull Request

```bash
npm run generate
```

O workflow `Checks` roda em todo Pull Request e em pushes para `main` e `feat/**`: instala dependências, executa o typecheck (informativo por enquanto), lint, testes, validação de eventos e a geração estática. Para rodar o typecheck localmente use `npx nuxi typecheck` — hoje ele depende de `typescript` e `vue-tsc` no `devDependencies`.

## 📝 Como Adicionar um Evento

Hoje o fluxo é manual, por issue + Pull Request:

1. Abra uma issue usando o template "New Event".
2. Preencha os dados do evento (nome, datas, cidade, local, categorias, links, ingressos e CFP).
3. Adicione um arquivo em `content/events/<ano>/<slug>.md`, usando [`content/template.md`](./content/template.md) como base.
4. Abra um Pull Request e aguarde a revisão.

Um fluxo de submissão pelo próprio site (rota `/submeter`) está em desenvolvimento e ainda não está disponível — enquanto isso, use o fluxo acima.

## 🗂️ Estrutura

```
content/
  events/<ano>/*.md   # eventos (frontmatter + descrição)
  sobre.md            # página "Sobre"
  template.md         # modelo para novos eventos
components/           # cards, grid, timeline, navegação
pages/                # index, /events/<ano>, /events/<slug>, /sobre
types/                # tipos TypeScript (Event)
.github/workflows/    # CI de checagem
```

## 🚀 Deploy

O site é estático: `npm run generate` produz `.output/public`. A configuração atual do Nuxt usa o preset `github-pages`; a publicação está em migração para o **Cloudflare Pages**, ainda não ativa. O deploy não é feito pelo workflow de checagem — `checks.yml` apenas valida o código.

## 📄 Licença

Este projeto está sob a licença MIT. Veja [LICENSE](./LICENSE).
