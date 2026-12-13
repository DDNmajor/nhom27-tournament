import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

// Owner: Hòa (việc #16). Dùng chung cho báo tỉ số (POST /matches/:id/reports)
// và ban tổ chức phân xử (PATCH /matches/:id/resolve).
export class ScoreDto {
  @ApiProperty({ minimum: 0, example: 2 })
  @IsInt()
  @Min(0)
  score1: number;

  @ApiProperty({ minimum: 0, example: 1 })
  @IsInt()
  @Min(0)
  score2: number;
}
