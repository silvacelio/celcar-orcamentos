# Cel-Car Funilaria & Pintura — Orçamentos

App de orçamento em tela única para funilaria, pintura e peças: cadastro do cliente e do veículo,
itens com subtotal automático, estimativa de mercado assistida, assinaturas na tela, PDF A4 e
envio pelo WhatsApp.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000 (desenvolvimento)
npm run build      # build de produção
npm run start      # servidor de produção na porta 3000
```

## O que está implementado

- **Tela única** com 4 blocos: cliente e veículo, itens, resumo e assinaturas.
- **Itens** por tipo (Peça nova, Recuperação/Funilaria, Pintura, Polimento), com quantidade,
  valor unitário e subtotal calculados.
- **Valor de mercado** por item: consulta anúncios e devolve uma faixa sugerida com o selo
  “Estimativa — sujeito a confirmação de estoque/fornecedor”. O valor é editado à mão e a
  consulta nunca bloqueia o orçamento (se falhar, o campo de valor recebe o foco).
- **Resumo**: subtotal de peças, subtotal de serviços, desconto opcional, total e prazo em dias.
- **Assinaturas** em canvas (cliente e responsável), com botão “Limpar” e aceite.
- **PDF A4** (jsPDF) com cabeçalho, CNPJ, tabela legível, condições, assinaturas lado a lado,
  data/hora, validade e páginação — gerado e baixado no navegador.
- **WhatsApp**: texto pronto com itens, total e validade, para o cliente ou para a oficina.
- **Rascunho automático** no `localStorage` do aparelho e **histórico** com exportação JSON/CSV.

## Onde ficam os dados

- Rascunho e configurações da oficina: `localStorage` do navegador.
- Histórico de orçamentos gerados: `.data/orcamentos.json` (até 200 registros), servido por
  `/api/orcamentos`.

Em hospedagem serverless (Vercel, por exemplo) o diretório do app é somente leitura: o app detecta
isso e grava automaticamente em `/tmp` — sem configuração necessária. Lá o histórico é efêmero
(por instância e a cada deploy). Para histórico permanente, aponte a rota para um banco (Postgres,
Upstash etc.) — o formato salvo já é o orçamento completo em JSON. Também é possível forçar o
caminho com a variável de ambiente `DATA_DIR`.

## Consulta de preço de mercado

A rota `/api/market-price` tenta, nesta ordem:

1. `ZAI_BASE_URL` + `ZAI_API_KEY` no ambiente → SDK (`z-ai-web-dev-sdk`), recomendado em produção.
2. CLI local `/usr/local/bin/z-ai` → usado no sandbox.
3. **Tabela interna de referência** (`lib/prices.ts`) → nunca falha.

Para peças usa anúncios de mercado (o “miolo” da amostra, descartando kits e acessórios) e,
sem anúncios suficientes, um modelo de linguagem. Para serviços (funilaria, pintura e polimento)
usa a tabela por peça/painel, porque anúncios de “pintura” costumam ser de carro inteiro.

Sem credenciais no ambiente, o botão continua funcionando com a faixa de referência — é só
menos “mercado” e mais “tabela”. O valor sugerido é sempre editável.

## Deploy

- Vercel: importar o repositório (Next.js 16, sem configuração extra). Para a consulta de preço
  com IA, definir `ZAI_BASE_URL` e `ZAI_API_KEY` nas variáveis de ambiente.
- Qualquer Node.js: `npm run build && npm start` na porta 3000.
