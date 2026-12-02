---
# Copy this file to content/events/<year>/<slug>.md and fill it in.
# Absent data is `null` or omitted — never `TBD`, never a number as text.
# Categories must be canonical slugs from content/taxonomy.yml.
name: Nome do evento
status: confirmed # announced | confirmed | tbd | postponed | cancelled
startDate: "2026-03-01T09:00:00-03:00" # ISO date or datetime with offset
endDate: "2026-03-02T18:00:00-03:00"
timezone: America/Sao_Paulo
allDay: false
format: in-person # in-person | online | hybrid
city: Cidade # only omittable when format is online
state: SP
country: BR
venue: Nome do local
isFree: false
price:
  from: 100
  currency: BRL
  # note: "meia-entrada para estudantes"  # optional free-form note
categories:
  - frontend
  - web
image:
  src: /img/sample-event.jpg # https://… or /img/…; use `image: null` when there is none
  alt: Nome do evento
  # credit: "Foto: alguém"  # optional
links:
  - title: Website
    url: https://example.com
    icon: GlobeAltIcon
  - title: Comunidade no Discord
    url: https://discord.gg/example
    icon: ChatBubbleLeftIcon
  - title: Repositório no GitHub
    url: https://github.com/example
    icon: CodeBracketIcon
tickets:
  url: https://example.com/ingressos
  startDate: "2026-12-01T00:00:00-03:00"
  endDate: "2026-03-01T00:00:00-03:00"
  available: true
  couponCodes:
    - EARLY10
c4p:
  url: https://example.com/cfp
  description: Descrição da chamada de trabalhos
  requirements:
    - Requisito 1
    - Requisito 2
  suggestions:
    - Tópico sugerido 1
  startDate: "2026-11-01T00:00:00-03:00"
  endDate: "2026-02-15T23:59:00-03:00"
submitter:
  github: seu_usuario_github
  name: Seu Nome
sources:
  - provider: sessionize
    url: https://sessionize.com/example
    fetchedAt: "2025-12-01T10:00:00-03:00"
verifiedAt: "2025-12-01"
---

# Nome do evento

Descrição do evento em prosa, em pt-BR.
