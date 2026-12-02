# Guia de Contribuição

Obrigado por considerar contribuir para o **Eventos Tech**! Aqui estão as diretrizes para ajudar você a começar.

## Como Contribuir

### Relatando Problemas

Se você encontrar um bug ou tiver uma sugestão de melhoria, abra uma [issue](https://github.com/datacareer-guide/eventos-tech/issues) no GitHub. Inclua o máximo de detalhes possível para que possamos entender e reproduzir o problema.

### Adicionando um Novo Evento

O evento fica versionado como um arquivo Markdown em `content/events/<ano>/<slug>.md`.

1. Abra uma Pull Request adicionando o arquivo do evento.
2. Use [`content/template.md`](./content/template.md) como base e preencha:
   - Nome e descrição
   - Data de início e de término (`YYYY-MM-DDTHH:mm:ss`)
   - Cidade e local
   - Categorias
   - Links relevantes
   - Ingressos (link, datas, preço, cupons) e CFP, quando existirem
   - `submitter`: seu usuário do GitHub
3. Aguarde a revisão e aprovação.

A issue template "New Event" continua disponível para quem preferir propor o evento antes de escrever o arquivo. Um fluxo de submissão pelo site (rota `/submeter`) está em desenvolvimento e ainda não está no ar.

## Enviando Pull Requests

1. Faça um fork do repositório.
2. Crie uma branch para sua feature ou correção:

   ```bash
   git checkout -b minha-feature
   ```

3. Faça suas alterações seguindo o [`.editorconfig`](./.editorconfig) do projeto.
4. Rode a verificação local antes de commitar:

   ```bash
   npm ci
   npm run generate
   ```

5. Commit suas mudanças com uma mensagem clara e descritiva:

   ```bash
   git commit -m "Descrição clara da mudança"
   ```

6. Envie suas mudanças para o seu fork:

   ```bash
   git push origin minha-feature
   ```

7. Abra um Pull Request no repositório original e descreva suas mudanças.

### O que a CI verifica

O workflow [`Checks`](./.github/workflows/checks.yml) roda em todo Pull Request e em pushes para `main` e `feat/**`:

- `npm ci`
- `npx nuxi typecheck` — informativo por enquanto (depende de `typescript` e `vue-tsc` no `devDependencies`)
- `npm run lint --if-present`
- `npm run test --if-present`
- `npm run validate:events --if-present`
- `npm run generate`

Os scripts `lint`, `test` e `validate:events` ainda não existem no `package.json`; por isso são invocados com `--if-present`. Hoje a checagem realmente bloqueante é a geração estática.

### Padrões de Código

- Siga os padrões de código existentes no projeto.
- Mantenha a indentação em 2 espaços e o fim de linha em LF (ver `.editorconfig`).
- Componentes em Vue 3 com `<script setup lang="ts">`.

### Testes

Ainda não há suíte de testes configurada. Se você adicionar uma, exponha-a como `npm run test` para que a CI passe a executá-la automaticamente.

### Documentação

- Atualize a documentação conforme necessário para refletir suas mudanças.
- Mantenha o README e este guia atualizados.

## Código de Conduta

Este projeto adota o [Código de Conduta](https://www.contributor-covenant.org/version/2/0/code_of_conduct/) do Pacto do Contribuinte. Ao participar, você concorda em seguir este código.

## Agradecimentos

Agradecemos a todos os contribuidores! Seu apoio e contribuições são muito importantes para nós.
