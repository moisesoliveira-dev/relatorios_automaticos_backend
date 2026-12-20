import { EcoRegistry } from '../domain/eco';

describe('eco das mensagens do bot', () => {
  it('reconhece o que o bot enviou, mesmo com espaços, marcas invisíveis ou assinatura', () => {
    const eco = new EcoRegistry();
    eco.registrar(1, 'Olá!\nComo posso ajudar?');
    expect(eco.ehDoBot(1, '\u200eOlá!\r\nComo posso ajudar? ')).toBe(true);
    expect(eco.ehDoBot(1, '*Vera:*\nOlá!\nComo posso ajudar?')).toBe(true);
    expect(eco.ehDoBot(1, 'Oi, aqui é a Ana')).toBe(false);
    expect(eco.ehDoBot(2, 'Olá!\nComo posso ajudar?')).toBe(false);
  });

  it('esquece depois de um tempo', () => {
    jest.useFakeTimers();
    const eco = new EcoRegistry();
    eco.registrar(1, 'oi');
    jest.advanceTimersByTime(16 * 60_000);
    expect(eco.ehDoBot(1, 'oi')).toBe(false);
    jest.useRealTimers();
  });
});
