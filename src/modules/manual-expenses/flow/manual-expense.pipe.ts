import Joi from 'joi';

import { splitSchemas } from '../../common/expense-split/expense-split.js';
import { JoiValidationPipePtbr } from '../../common/index.js';
import {
    CreateManualExpenseDto,
    DeleteManualExpensesDto,
    ListManualExpensesDto,
    ManualExpenseChangesDto,
    UpdateManualExpensesDto
} from '../dto/manual-expense.dto.js';

const monthSchema = Joi.string().pattern(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/).messages({
    'string.pattern.base': 'O mês deve estar no formato AAAA-MM'
});
const titleSchema = Joi.string().trim().min(1).max(160);
// Negativo é um acerto entre pessoas (ver regras-de-negocio.md); 21 caracteres = sinal + 20.
const amountSchema = Joi.string().pattern(/^-?(?:0|[1-9]\d*)(?:\.\d{1,2})?$/).max(21).messages({
    'string.pattern.base': 'O valor deve estar em reais, por exemplo 100.00 ou -100.00'
});
const idSchema = Joi.string().guid({ version: 'uuidv4' });
const idsSchema = Joi.array().items(idSchema.required()).min(1).unique().required();

export class CreateManualExpensePipe extends JoiValidationPipePtbr {
    public buildSchema(): Joi.Schema {
        return Joi.object<CreateManualExpenseDto>({
            month: monthSchema.required(),
            title: titleSchema.required(),
            amount: amountSchema.required(),
            ...splitSchemas(idSchema, { required: true }),
            replicateUntilYearEnd: Joi.boolean().optional()
        }).unknown(false);
    }
}

export class UpdateManualExpensesPipe extends JoiValidationPipePtbr {
    public buildSchema(): Joi.Schema {
        return Joi.object<UpdateManualExpensesDto>({
            ids: idsSchema,
            changes: Joi.object<ManualExpenseChangesDto>({
                title: titleSchema.optional(),
                amount: amountSchema.optional(),
                ...splitSchemas(idSchema, { required: false }),
                paid: Joi.boolean().optional()
            }).min(1).unknown(false).required()
        }).unknown(false);
    }
}

export class DeleteManualExpensesPipe extends JoiValidationPipePtbr {
    public buildSchema(): Joi.Schema {
        return Joi.object<DeleteManualExpensesDto>({
            ids: idsSchema
        }).unknown(false);
    }
}

export class ListManualExpensesPipe extends JoiValidationPipePtbr {
    public buildSchema(): Joi.Schema {
        return Joi.object<ListManualExpensesDto>({
            month: monthSchema.required()
        }).unknown(false);
    }
}

export class ManualExpenseIdPipe extends JoiValidationPipePtbr {
    public buildSchema(): Joi.Schema {
        return idSchema.required().label('id');
    }
}
