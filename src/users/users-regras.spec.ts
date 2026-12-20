import { UsersService } from './users.service';
import { semSegredos } from './users.controller';
import { User, UserRole, UserStatus } from './entities/user.entity';
import { ehDaIa } from '../settings/settings.controller';

const usuario = (over: Partial<User> = {}) =>
  ({
    id: 'u1',
    email: 'a@b.com',
    name: 'Ana',
    password: 'hash',
    role: UserRole.ADMIN,
    tabs: ['usuarios'],
    status: UserStatus.ACTIVE,
    inviteCode: null,
    inviteToken: null,
    ...over,
  }) as User;

function servico(existente: User) {
  const repo = {
    findOne: async () => existente,
    save: async (u: User) => u,
    create: (u: Partial<User>) => u,
    remove: jest.fn(async () => undefined),
    count: async () => 0,
    createQueryBuilder: () => ({
      where: () => ({ getOne: async () => existente }),
    }),
  };
  const email = { sendEmail: async () => true };
  const settings = { findByKey: async () => null };
  return {
    repo,
    svc: new UsersService(repo as never, email as never, settings as never),
  };
}

describe('regras de usuários e configurações', () => {
  it('o papel enviado no pedido é ignorado', async () => {
    const { svc } = servico(usuario());
    const salvo = await svc.update(
      'u1',
      { role: UserRole.MASTER },
      { role: UserRole.ADMIN },
    );
    expect(salvo.role).toBe(UserRole.ADMIN);
  });

  it('a resposta não leva senha nem códigos', () => {
    const limpo = semSegredos(
      usuario({ inviteCode: '123456', inviteToken: 't' }),
    );
    expect(Object.keys(limpo)).not.toEqual(
      expect.arrayContaining(['password']),
    );
    expect(limpo).not.toHaveProperty('inviteCode');
    expect(limpo).not.toHaveProperty('inviteToken');
  });

  it('convite vencido é substituído; convite válido bloqueia', async () => {
    const pendente = (ms: number) =>
      usuario({
        status: UserStatus.PENDING,
        inviteCode: '123456',
        inviteExpiresAt: new Date(Date.now() + ms),
      });
    const valido = servico(pendente(60_000));
    await expect(
      valido.svc.createInvite('u1', 'a@b.com', ['ia']),
    ).rejects.toThrow();
    expect(valido.repo.remove).not.toHaveBeenCalled();

    const vencido = pendente(-60_000);
    const { repo, svc } = servico(vencido);
    // o convidante (findOne) precisa ser admin
    repo.findOne = async () => usuario();
    await svc.createInvite('u1', 'a@b.com', ['ia']);
    expect(repo.remove).toHaveBeenCalledWith(vencido);
  });

  it('a tela de Configurações não alcança o que é da IA', () => {
    for (const k of [
      'CHATBOT_CONTENT_PUBLISHED',
      'OPENAI_API_KEY',
      'CRM_API_KEY',
    ])
      expect(ehDaIa(k)).toBe(true);
    expect(ehDaIa('SMTP_HOST', 'email')).toBe(false);
  });
});
