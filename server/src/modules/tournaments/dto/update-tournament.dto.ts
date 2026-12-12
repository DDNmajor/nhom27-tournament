import { ApiProperty, PartialType } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { TournamentStatus } from '../tournament.entity';
import { MANUAL_NEXT_STATUS } from '../tournament-status';
import { CreateTournamentDto } from './create-tournament.dto';

// Owner: Lợi (việc #9).

/**
 * Thân của PATCH /tournaments/:id: giống POST nhưng gửi khóa nào thì đổi khóa đó.
 * skipNullProperties: false để null vẫn bị kiểm tra: tên, game, thể thức, số ván, số người tối đa,
 * cần duyệt gửi null → 400. Ô được để trống (giới thiệu, luật, ảnh bìa, ngày giờ, số ván riêng) vẫn
 * nhận null như lúc tạo. Không đổi được trạng thái ở đây: dùng UpdateTournamentStatusDto.
 */
export class UpdateTournamentDto extends PartialType(CreateTournamentDto, {
  skipNullProperties: false,
}) {}

/** Thân của PATCH /tournaments/:id/status. */
export class UpdateTournamentStatusDto {
  @ApiProperty({
    enum: Object.values(MANUAL_NEXT_STATUS),
    description:
      'Trạng thái mới. Chỉ đi tới: nháp → đăng ký → check-in; đang đấu → kết thúc. ' +
      'Check-in → đang đấu do API sinh nhánh (POST /tournaments/:id/bracket).',
  })
  @IsEnum(TournamentStatus)
  status: TournamentStatus;
}
