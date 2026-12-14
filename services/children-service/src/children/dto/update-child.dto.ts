import { PartialType } from '@nestjs/mapped-types';
import { CreateChildDto } from './create-child.dto.js';

// Every field of CreateChildDto becomes optional, with the same rules
// when a field is sent (for example age must still be 1 to 6).
export class UpdateChildDto extends PartialType(CreateChildDto) {}
