/**
 * O GOSAC devolve no webhook (fromMe) tanto o que o bot enviou quanto o que a atendente escreveu.
 * Guardamos o que o bot enviou há pouco: o que sair do nosso número e não estiver aqui é de uma pessoa.
 */
const VALIDADE_MS = 15 * 60_000;
const MAX_POR_TICKET = 40;

const normalizar = (texto: string) =>
  texto
    .replace(/[\u200B-\u200F\u2060\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Tira a assinatura "*Nome:*" que o GOSAC pode acrescentar no começo. */
const semAssinatura = (texto: string) =>
  texto.replace(/^[\s\u200B-\u200F]*\*[^*\n]+:\s*\*[ \t]*\n/, '');

export class EcoRegistry {
  private readonly enviadas = new Map<
    number,
    Array<{ texto: string; em: number }>
  >();

  registrar(ticketId: number, texto: string): void {
    const agora = Date.now();
    for (const [id, lista] of this.enviadas)
      if (agora - lista[lista.length - 1].em > VALIDADE_MS)
        this.enviadas.delete(id);
    const lista = this.enviadas.get(ticketId) ?? [];
    lista.push({ texto: normalizar(texto), em: agora });
    this.enviadas.set(ticketId, lista.slice(-MAX_POR_TICKET));
  }

  ehDoBot(ticketId: number, texto: string): boolean {
    const candidatos = [normalizar(texto), normalizar(semAssinatura(texto))];
    return (this.enviadas.get(ticketId) ?? []).some(
      (e) => Date.now() - e.em <= VALIDADE_MS && candidatos.includes(e.texto),
    );
  }
}
