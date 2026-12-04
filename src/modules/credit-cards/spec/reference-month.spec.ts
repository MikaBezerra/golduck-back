import { isBillSettled, latestOpenMonth, resolveReferenceMonth } from '../service/reference-month.js';

const month = (value: string): Date => new Date(`${value}-01T00:00:00.000Z`);

/** Ciclo atual (função pura): o mês das faturas que acabaram de fechar enquanto alguma estiver pendente. */
describe('ciclo atual', () => {
    describe('isBillSettled', () => {
        it.each([
            ['paga', 'paid', 100_000n, true],
            ['fechada sem compras', 'closed', 0n, true],
            ['vencida só com estorno', 'overdue', -5_000n, true],
            ['aberta sem compras', 'open', 0n, true],
            ['fechada com o que pagar', 'closed', 100_000n, false],
            ['vencida com o que pagar', 'overdue', 1n, false],
            ['aberta com compras', 'open', 30_000n, false]
        ] as const)('%s: %s', (_, status, totalCents, settled) => {
            expect(isBillSettled({ status, totalCents })).toBe(settled);
        });
    });

    describe('latestOpenMonth', () => {
        it('o mês mais adiantado entre os cartões; sem cartões, null', () => {
            expect(latestOpenMonth([month('2026-12'), month('2027-01'), month('2026-12')])).toEqual(month('2027-01'));
            expect(latestOpenMonth([])).toBeNull();
        });
    });

    describe('resolveReferenceMonth', () => {
        // Em 28/11: as faturas de dezembro fecharam e as compras de hoje vão para janeiro.
        const OPEN = month('2027-01');

        it('alguma fatura de dezembro sem pagar: dezembro', () => {
            expect(resolveReferenceMonth(OPEN, [
                { status: 'paid', totalCents: 100_000n },
                { status: 'closed', totalCents: 25_000n }
            ])).toEqual(month('2026-12'));
        });

        it('todas pagas ou sem o que pagar: janeiro', () => {
            expect(resolveReferenceMonth(OPEN, [
                { status: 'paid', totalCents: 100_000n },
                { status: 'closed', totalCents: 0n }
            ])).toEqual(OPEN);
        });

        it('cartão que fecha depois, com a fatura de dezembro ainda aberta e com compras: dezembro', () => {
            expect(resolveReferenceMonth(OPEN, [
                { status: 'paid', totalCents: 100_000n },
                { status: 'open', totalCents: 8_000n }
            ])).toEqual(month('2026-12'));
        });
    });
});
