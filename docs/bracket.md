# Dữ liệu nhánh đấu

Dũng (sinh nhánh), Hòa (vẽ nhánh, báo tỉ số) và Khánh (trang giải) dùng chung một dạng dữ liệu.
Nhờ vậy ba người làm song song được: Dũng test thuật toán bằng hàm thuần, Hòa vẽ bằng dữ liệu
giả, khi ghép chỉ đổi nguồn dữ liệu.

- Kiểu dữ liệu: `server/src/modules/brackets/bracket.types.ts` (server) và
  `client/src/api/types.ts` (client). Sửa một bên thì sửa cả bên kia và file này.
- API: `GET /api/tournaments/:id/bracket` trả `BracketResponse`. Đã chạy được với dữ liệu mẫu
  (`npm run db:seed`).
- Dữ liệu giả bên client: `client/src/features/bracket/fixtures.ts`, xem trực tiếp ở
  http://localhost:5173/dev/bracket.

## Quy ước

1. **Vòng và vị trí.** `round` tính từ 1, vòng cuối là chung kết. `position` tính từ 0, từ trên
   xuống. Nhánh N ô (N = 2, 4, 8, 16…) có N/2 trận ở vòng 1, rồi mỗi vòng giảm một nửa.
2. **Đi tiếp.** Trận vòng r, vị trí p → người thắng vào vòng r + 1, vị trí ⌊p / 2⌋,
   ô `nextMatchSlot` = (p mod 2) + 1. Server trả sẵn `nextMatchId` và `nextMatchSlot`.
3. **Bye.** Khi số người không phải lũy thừa của 2, vài trận vòng 1 chỉ có một người. Trận đó:
   `isBye = true`, `status = completed`, `winnerEntryId` = người đó, không có tỉ số, và người đó
   đã có mặt ở trận vòng 2. Vẽ ô còn lại là "BYE" mờ, không ẩn trận, để cây nhánh luôn đủ hình.
4. **Tỉ số.** `score1` / `score2` là số ván thắng của `player1` / `player2`. Hợp lệ khi người thắng
   thắng đúng ⌈bestOf / 2⌉ ván (Bo3: 2-0, 2-1). Kiểm tra bằng `isValidScore` trong
   `server/src/modules/tournaments/best-of.ts`.
5. **Số ván từng trận.** `bestOf` của mỗi trận được ghi lúc sinh nhánh, theo
   `singleEliminationBestOf(round, totalRounds, tournament)` (cùng file `best-of.ts`).
6. **Người chơi.** `player1` / `player2` trỏ tới lượt đăng ký (`entryId`), kèm `userId`,
   `displayName`, `seed`. `null` nghĩa là chưa có người (đang chờ trận trước) hoặc ô trống của bye.

## Trạng thái trận (`status`)

| Giá trị                 | Nghĩa                                  | Gợi ý vẽ           |
| ----------------------- | -------------------------------------- | ------------------ |
| `pending`               | Chưa đủ 2 người, đang chờ trận trước   | Mờ                 |
| `ready`                 | Đủ 2 người, chờ báo tỉ số              | Bình thường        |
| `awaiting_confirmation` | Một bên đã báo, chờ bên kia xác nhận   | Viền vàng          |
| `disputed`              | Hai bên báo khác nhau, chờ ban tổ chức | Viền đỏ            |
| `completed`             | Đã có kết quả (hoặc bye)               | Tô đậm người thắng |

## Ví dụ: nhánh 4 người, xong bán kết

```json
{
  "tournamentId": 12,
  "format": "single_elimination",
  "tournamentStatus": "ongoing",
  "rounds": 2,
  "matches": [
    {
      "id": 101,
      "round": 1,
      "position": 0,
      "groupNo": null,
      "bestOf": 3,
      "status": "completed",
      "player1": { "entryId": 1, "userId": 5, "displayName": "Akira", "seed": 1 },
      "player2": { "entryId": 4, "userId": 8, "displayName": "Dũng Sĩ", "seed": 4 },
      "score1": 2,
      "score2": 1,
      "winnerEntryId": 1,
      "nextMatchId": 103,
      "nextMatchSlot": 1,
      "isBye": false
    },
    {
      "id": 102,
      "round": 1,
      "position": 1,
      "groupNo": null,
      "bestOf": 3,
      "status": "completed",
      "player1": { "entryId": 2, "userId": 6, "displayName": "Bình An", "seed": 2 },
      "player2": { "entryId": 3, "userId": 7, "displayName": "Cáo Đen", "seed": 3 },
      "score1": 0,
      "score2": 2,
      "winnerEntryId": 3,
      "nextMatchId": 103,
      "nextMatchSlot": 2,
      "isBye": false
    },
    {
      "id": 103,
      "round": 2,
      "position": 0,
      "groupNo": null,
      "bestOf": 5,
      "status": "ready",
      "player1": { "entryId": 1, "userId": 5, "displayName": "Akira", "seed": 1 },
      "player2": { "entryId": 3, "userId": 7, "displayName": "Cáo Đen", "seed": 3 },
      "score1": null,
      "score2": null,
      "winnerEntryId": null,
      "nextMatchId": null,
      "nextMatchSlot": null,
      "isBye": false
    }
  ]
}
```
