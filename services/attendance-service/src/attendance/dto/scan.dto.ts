import { IsNotEmpty, IsString } from 'class-validator';

// Body of POST /attendance/scan: the text inside the child's QR code (the child's code).
export class ScanDto {
  @IsString()
  @IsNotEmpty({ message: 'QR code value is required' })
  code: string;
}
