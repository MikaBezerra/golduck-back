import { addMonths } from '../../common/date/month.js';
import { BillStatus } from './bill-status.js';

/*
 * Mês de referência (o "ciclo atual"): o mês que as telas mensais abrem por padrão. Não é o mês do
 * calendário, e sim o do ciclo das faturas dos cartões:
 *
 * - enquanto alguma fatura anterior à aberta (a que acabou de fechar) tiver o que pagar e não estiver
 *   paga, é o mês dela;
 * - quando todas estão pagas (ou não têm compras), é o mês das faturas abertas.
 *
 * Exemplo: em 28/11 os cartões já fecharam a fatura de dezembro e as compras de hoje vão para janeiro.
 * Com alguma fatura de dezembro sem pagar, o ciclo atual é dezembro; com todas pagas, janeiro. Nunca
 * novembro: faturas mais antigas sem pagar não puxam o mês para trás.
 *
 * Funções puras; o service lê os cartões, as faturas e os totais.
 */

/** Fatura de um cartão no mês anterior ao das abertas. */
export type ReferenceBill = {
    status: BillStatus;
    /** Total sem as compras excluídas. */
    totalCents: bigint;
};

/** A fatura não deixa nada pendente: foi paga ou não tem o que pagar (sem compras ou só estornos). */
export function isBillSettled(bill: ReferenceBill): boolean {
    return bill.status === 'paid' || bill.totalCents <= 0n;
}

/** Mês das faturas abertas: o mais adiantado entre os cartões (cada um fecha num dia). */
export function latestOpenMonth(openMonths: Date[]): Date | null {
    return openMonths.reduce<Date | null>((latest, month) => latest === null || month > latest ? month : latest, null);
}

/** Ciclo atual: o mês anterior ao das abertas enquanto alguma fatura dele estiver pendente. */
export function resolveReferenceMonth(openMonth: Date, previousBills: ReferenceBill[]): Date {
    return previousBills.every(isBillSettled) ? openMonth : addMonths(openMonth, -1);
}
