import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  FilePlus2,
  Images,
  MapPin,
  RotateCcw,
  Send,
  Timer,
} from 'lucide-react';
import type { ItemType, QuoteItem, WorkshopSettings } from '../types';
import { createId, getSafePortfolioUrl } from '../lib/calc';
import { lookupReferencePrice } from '../lib/prices';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'client';
  text: string;
  time: string;
}

interface QuickReply {
  id: string;
  title: string;
  text: string;
}

interface AtendimentoViewProps {
  settings: WorkshopSettings;
  onStartQuoteFromChat: (suggestedItems: QuoteItem[]) => void;
}

function nowTime(): string {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function buildWelcomeMessage(settings: WorkshopSettings): string {
  return [
    `Olá! Seja bem-vindo à ${settings.nome}.`,
    '',
    'Como podemos te ajudar hoje?',
    '• 1. Orçamento',
    '• 2. Agendar avaliação presencial',
    '• 3. Endereço e localização',
    '• 4. Nossos serviços',
    '• 5. Falar com a equipe',
  ].join('\n');
}

function buildBotReply(input: string, settings: WorkshopSettings): string {
  const norm = normalize(input);

  // Out-of-scope mechanics check
  if (
    /mecanica|motor|oleo|freio|suspensao|cambio|revisao|injecao|alinhamento de roda|balanceamento|eletrica/.test(
      norm
    )
  ) {
    return [
      'Aqui na Cel-Car nosso foco exclusivo é em Funilaria, Pintura Automotiva, Polimento e Martelinho de Ouro.',
      '',
      'Não realizamos serviços de mecânica geral, revisão de motor ou elétrica.',
      '',
      'Se precisar de reparo na lataria, pintura ou polimento, estamos à disposição!',
    ].join('\n');
  }

  // Option 3 / address / location / hours
  if (
    norm === '3' ||
    /onde fica|endereco|localizacao|bairro|inhauma|horario|funciona|abre|fecha/.test(norm)
  ) {
    return [
      `Estamos localizados em: ${settings.endereco}.`,
      `Horário de atendimento: ${settings.horarioAtendimento}.`,
      '',
      'Pode trazer o veículo para uma avaliação presencial sem compromisso ou enviar fotos por aqui para pré-orçamento.',
    ].join('\n');
  }

  // Option 2 / scheduling
  if (norm === '2' || /agendar|avaliacao|marcar|visita|levar o carro/.test(norm)) {
    return [
      'Perfeito! Para agendar sua avaliação presencial, me informe por favor:',
      '• Seu nome',
      '• Marca, modelo e ano do veículo',
      '• Melhor dia e período (manhã ou tarde)',
      '',
      `Atendimento: ${settings.horarioAtendimento}`,
      `Endereço: ${settings.endereco}`,
    ].join('\n');
  }

  // Polishing
  if (/polir|polimento|cristaliza|vitrifica|farol|risco/.test(norm)) {
    const ref = lookupReferencePrice('polimento', 'polimento tecnico');
    return [
      'Trabalhamos com polimento comercial, polimento técnico, cristalização, vitrificação cerâmica e revitalização de faróis.',
      '',
      `Para polimento técnico completo, a faixa de referência é a partir de R$ ${ref.min} (podendo variar conforme o porte e o estado do verniz).`,
      '',
      'O valor exato é confirmado após avaliação presencial ou fotos bem iluminadas do veículo.',
      `Prazo de retorno: ${settings.prazoRetorno}.`,
    ].join('\n');
  }

  // Option 1 / quote / parts / bodywork
  if (
    norm === '1' ||
    /orcamento|preco|valor|quanto custa|para-choque|parachoque|porta|capo|amassado|batida|funilaria|pintura|martelinho/.test(
      norm
    )
  ) {
    return [
      'Ótimo! Para prepararmos seu orçamento com agilidade, envie por favor:',
      '• Marca, modelo, ano e cor do veículo',
      '• Fotos nítidas da área avariada (de perto e mais afastada)',
      '• Se o atendimento será particular ou por seguradora',
      '',
      `Nosso prazo de resposta é ${settings.prazoRetorno.toLowerCase()}.`,
    ].join('\n');
  }

  // Option 4 / services
  if (norm === '4' || /servico|fazem o que|trabalha com|portfolio|foto|trabalho/.test(norm)) {
    const portfolioUrl = getSafePortfolioUrl(settings.portfolioUrl);
    return [
      'Nossos serviços especializados:',
      '• Funilaria e recuperação de chapas e para-choques',
      '• Pintura automotiva em estufa e acerto de cor',
      '• Martelinho de ouro',
      '• Polimento técnico, cristalização e vitrificação',
      '• Revitalização de faróis e troca de peças de carroceria',
      ...(portfolioUrl ? ['', `Veja alguns trabalhos prontos: ${portfolioUrl}`] : []),
      '',
      'Deseja pedir um orçamento (digite 1) ou agendar avaliação presencial (digite 2)?',
    ].join('\n');
  }

  // Option 5 / human team
  if (norm === '5' || /equipe|atendente|falar com|celio|humano|telefone/.test(norm)) {
    return [
      `Encaminhando para a equipe da ${settings.nome} (${settings.responsavelPadrao}).`,
      `Horário de retorno: ${settings.horarioAtendimento} · ${settings.prazoRetorno}.`,
      `Telefone / WhatsApp: ${settings.telefone}.`,
    ].join('\n');
  }

  // Greetings / fallback
  return buildWelcomeMessage(settings);
}

function extractSuggestedItemsFromMessages(messages: ChatMessage[]): QuoteItem[] {
  const userText = normalize(
    messages
      .filter((m) => m.sender === 'client')
      .map((m) => m.text)
      .join(' ')
  );

  const items: QuoteItem[] = [];
  const pushRef = (tipo: ItemType, descricao: string) => {
    const ref = lookupReferencePrice(tipo, descricao);
    items.push({
      id: createId('chat'),
      tipo,
      descricao,
      quantidade: 1,
      valorUnitario: ref.suggested,
    });
  };

  if (/para-choque|parachoque/.test(userText)) {
    pushRef('funilaria', 'Recuperação de para-choque plástico');
    pushRef('pintura', 'Pintura de para-choque');
  }
  if (/porta/.test(userText)) {
    pushRef('funilaria', 'Funilaria de porta');
    pushRef('pintura', 'Pintura de porta');
  }
  if (/capo/.test(userText)) {
    pushRef('funilaria', 'Funilaria / alinhamento de capô');
    pushRef('pintura', 'Pintura de capô');
  }
  if (/para-lama|paralama/.test(userText)) {
    pushRef('pintura', 'Pintura de para-lama');
  }
  if (/polir|polimento|cristaliza|vitrifica/.test(userText)) {
    pushRef('polimento', 'Polimento técnico completo');
  }
  if (/farol/.test(userText)) {
    pushRef('polimento', 'Revitalização de faróis (par)');
  }
  if (/martelinho/.test(userText)) {
    pushRef('funilaria', 'Martelinho de ouro (por peça)');
  }

  return items;
}

const SIMULATED_PROMPTS = [
  'Olá, boa tarde!',
  'Onde fica a oficina?',
  'Orçamento para-choque',
  'Quanto custa polir?',
  'Vocês fazem revisão de motor ou mecânica?',
  'Quero agendar avaliação',
];

export function AtendimentoView({ settings, onStartQuoteFromChat }: AtendimentoViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: createId('msg'),
      sender: 'bot',
      text: buildWelcomeMessage(settings),
      time: nowTime(),
    },
  ]);
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const portfolioUrl = useMemo(
    () => getSafePortfolioUrl(settings.portfolioUrl),
    [settings.portfolioUrl]
  );

  const quickReplies = useMemo<QuickReply[]>(() => {
    const base: QuickReply[] = [
      {
        id: 'boas-vindas',
        title: 'Boas-vindas e menu',
        text: buildWelcomeMessage(settings),
      },
      {
        id: 'pedir-fotos',
        title: 'Pedir fotos para orçamento',
        text: buildBotReply('orcamento', settings),
      },
      {
        id: 'endereco',
        title: 'Endereço e horário',
        text: buildBotReply('onde fica', settings),
      },
      {
        id: 'nao-mecanica',
        title: 'Aviso: sem mecânica geral',
        text: buildBotReply('mecanica', settings),
      },
      {
        id: 'polimento',
        title: 'Informações de polimento',
        text: buildBotReply('polimento', settings),
      },
      {
        id: 'agendar',
        title: 'Agendar avaliação',
        text: buildBotReply('agendar', settings),
      },
    ];
    if (portfolioUrl) {
      base.splice(2, 0, {
        id: 'portfolio',
        title: 'Enviar portfólio de fotos',
        text: `Veja alguns trabalhos realizados pela ${settings.nome}:\n${portfolioUrl}`,
      });
    }
    return base;
  }, [settings, portfolioUrl]);

  const detectedItems = useMemo(() => extractSuggestedItemsFromMessages(messages), [messages]);

  const sendMessage = (textRaw: string) => {
    const text = textRaw.trim();
    if (!text) return;

    const clientMsg: ChatMessage = {
      id: createId('msg'),
      sender: 'client',
      text,
      time: nowTime(),
    };

    const replyMsg: ChatMessage = {
      id: createId('msg'),
      sender: 'bot',
      text: buildBotReply(text, settings),
      time: nowTime(),
    };

    setMessages((prev) => [...prev, clientMsg, replyMsg]);
    setDraft('');
  };

  const handleReset = () => {
    setMessages([
      {
        id: createId('msg'),
        sender: 'bot',
        text: buildWelcomeMessage(settings),
        time: nowTime(),
      },
    ]);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs text-slate-500">
            Triagem, respostas rápidas e simulador do WhatsApp · funciona mesmo offline
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Atendimento da oficina
          </h1>
        </div>

        <button
          type="button"
          onClick={() => onStartQuoteFromChat(detectedItems)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A61B1B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="h-4 w-4" />
          {detectedItems.length > 0
            ? `Criar orçamento (${detectedItems.length} ${detectedItems.length === 1 ? 'sugestão' : 'sugestões'})`
            : 'Abrir novo orçamento'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left column: Official rules + Simulator prompts + Quick copy replies */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Official workshop rules */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Regras ativas do assistente
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Foco exclusivo em Funilaria, Pintura, Polimento e Martelinho de Ouro (sem mecânica geral).
              </p>
            </div>

            <dl className="space-y-2 pt-1 text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#C81E1E] shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Endereço</dt>
                  <dd className="text-slate-900">{settings.endereco}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 text-[#C81E1E] shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Horário</dt>
                  <dd className="text-slate-900">{settings.horarioAtendimento}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Timer className="h-4 w-4 text-[#C81E1E] shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Prazo de retorno</dt>
                  <dd className="text-slate-900">{settings.prazoRetorno}</dd>
                </div>
              </div>
              {portfolioUrl && (
                <div className="flex items-start gap-2.5 pt-1">
                  <Images className="h-4 w-4 text-[#C81E1E] shrink-0 mt-0.5" />
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Portfólio público</dt>
                    <dd>
                      <a
                        href={portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#C81E1E] hover:underline"
                      >
                        Abrir álbum de serviços
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          </section>

          {/* Simulate client messages */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Simular mensagens de clientes
            </h3>
            <div className="flex flex-wrap gap-2">
              {SIMULATED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  “{prompt}”
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-rose-100 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar conversa
            </button>
          </section>

          {/* Quick Replies for Real WhatsApp */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Respostas prontas para copiar no WhatsApp
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Use em 1 clique ao responder clientes reais fora do app.
              </p>
            </div>
            <ul className="divide-y divide-slate-100">
              {quickReplies.map((reply) => {
                const isCopied = copiedId === reply.id;
                return (
                  <li key={reply.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-800 truncate">
                      {reply.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(reply.id, reply.text)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Right column: Authentic WhatsApp simulator phone frame */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white min-h-[540px]">
            {/* WhatsApp header */}
            <div className="flex items-center justify-between gap-3 bg-[#075E54] px-4 py-3 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#C81E1E] text-xs font-extrabold text-white">
                  CC
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{settings.nome}</p>
                  <p className="text-[11px] text-emerald-100/90">
                    Simulador de atendimento
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-50 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Limpar
              </button>
            </div>

            {/* Chat canvas */}
            <div className="flex-1 overflow-y-auto bg-[#EFEAE2] px-4 py-5 space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.sender === 'client' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs whitespace-pre-line ${
                      msg.sender === 'client'
                        ? 'bg-[#D9FDD3] text-slate-900 rounded-tr-xs'
                        : 'bg-white text-slate-900 rounded-tl-xs'
                    }`}
                  >
                    <p>{msg.text}</p>
                    <div className="mt-1 flex items-center justify-end gap-2">
                      {msg.sender === 'bot' && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="text-[11px] font-medium text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {copiedId === msg.id ? 'Copiado' : 'Copiar'}
                        </button>
                      )}
                      <span className="font-mono text-[10px] text-slate-400">{msg.time}</span>
                    </div>
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {/* Input bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(draft);
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-[#F0F2F5] px-3 py-2.5"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Digite como cliente para testar a resposta..."
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#075E54] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#075E54] text-white transition-colors hover:bg-[#064E46] disabled:opacity-40 cursor-pointer"
                aria-label="Enviar mensagem"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>

          <p className="mt-2.5 text-xs text-slate-500">
            Nota: este simulador serve para testar o roteiro, copiar respostas rápidas e iniciar orçamentos. Ele não envia respostas automáticas no WhatsApp real.
          </p>
        </div>
      </div>
    </div>
  );
}
