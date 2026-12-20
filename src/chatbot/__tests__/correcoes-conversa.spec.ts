import { ChatbotHumanizerService } from '../services/chatbot-humanizer.service';
import { InterpreterAgent } from '../agents/interpreter.agent';
import { validateWriterOutput } from '../domain/writer.validator';
import { parseText, stepFlow } from '../engine/flow.engine';
import { DEFAULT_SYSTEM, seedFlows } from '../engine/flow.seed';

const p = { fluxos: seedFlows(), sistema: { ...DEFAULT_SYSTEM } };
const flow = p.fluxos.find((f) => f.id === 'planta')!;
const no = (tipo: string) => flow.nos.find((n) => n.tipo === tipo) as any;
const estado = (nodeId: string) => ({
  flowId: flow.id,
  nodeId,
  historico: ['nome'],
  vars: {},
  arquivos: 0,
  invalidos: 0,
});
const opts = { maxInvalid: 3 };

describe('correções vistas nos testes com IA', () => {
  const ambientes = no('multipla');

  it('"todos menos banheiro" anota todos os outros e a lista é escrita pelo código', () => {
    const input = parseText(
      p,
      estado(ambientes.id),
      'todos menos banheiro',
      false,
    )!;
    expect(input).toMatchObject({ kind: 'itens', substituir: true });
    const r = stepFlow(p, estado(ambientes.id), input, opts);
    const texto = r.replies[0].texto;
    for (const i of ambientes.itens)
      expect(texto.includes(i.rotulo)).toBe(!/banheiro/i.test(i.rotulo));
  });

  it('trocar o item substitui em vez de somar', () => {
    const s = { ...estado(ambientes.id), escolhidos: [1] };
    const r = stepFlow(
      p,
      s,
      { kind: 'itens', indices: [3], substituir: true },
      opts,
    );
    expect(r.state!.escolhidos).toEqual([3]);
  });

  it('a confirmação dos itens não passa pela IA', async () => {
    const attendant = { run: jest.fn() };
    const h = new ChatbotHumanizerService(
      { chatbot: { humanize: true, atendente: true } } as never,
      { enabled: true, breakerOpen: false } as never,
      {} as never,
      attendant as never,
    );
    const texto = 'Anotei: Cozinha.';
    const saida = await h.compose({ contactId: 1, history: [] } as never, [
      { texto, aviso: 'itens' },
    ]);
    expect(saida).toEqual([texto]);
    expect(attendant.run).not.toHaveBeenCalled();
  });

  it('"não, troca para dormitório" deixa só o dormitório', () => {
    const s = { ...estado(ambientes.id), escolhidos: [1] };
    const input = parseText(p, s, 'não, troca para dormitório', false)!;
    const r = stepFlow(p, s, input, opts);
    expect(r.replies[0].texto).toContain('Anotei: Dormitório.');
  });

  it('pedir para voltar em palavras volta, sem IA', () => {
    const s = estado(no('arquivos').id);
    expect(parseText(p, s, 'errei, quero voltar', false)).toEqual({
      kind: 'voltar',
    });
  });

  it('voltar pula a etapa automática em vez de retornar ao mesmo lugar', () => {
    const s = { ...estado(no('arquivos').id), historico: ['pasta'] };
    const r = stepFlow(p, s, { kind: 'voltar' }, opts);
    expect(r.state?.nodeId).not.toBe(no('arquivos').id);
  });

  it('cortesia não conta como desvio', () => {
    const ctx = {
      node: null,
      validOptions: [1],
      message: 'valeu',
    } as any;
    const i = InterpreterAgent.validate(ctx, {
      acao: 'conversa',
    } as any) as any;
    expect(i.input.cortesia).toBe(true);
    let s: any = estado(no('multipla').id);
    for (let n = 0; n < 10; n++) s = stepFlow(p, s, i.input, opts).state;
    expect(s).toBeTruthy();
  });

  it('prazo inventado é reprovado; o que está no texto do fluxo passa', () => {
    const revisar = (abertura: string, reference = '') =>
      validateWriterOutput(
        { abertura, fechamento: null },
        {
          spec: { objetivo: '', pontos: [] },
          reference,
          block: '',
          recentBot: [],
          conversa: true,
        },
      );
    expect(
      revisar('Geralmente em torno de algumas semanas, o projetista confirma.')
        .ok,
    ).toBe(false);
    expect(revisar('Leva uns 30 dias.', '30').ok).toBe(false);
    expect(revisar('Quem passa o prazo é o projetista.').ok).toBe(true);
  });
});
