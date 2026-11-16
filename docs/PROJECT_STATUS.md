# Castle War Project Status

Project: Castle War  
Engine: Three.js r169 + React 18 + R3F 8  
Backend: Node.js + TypeScript (authoritative sim)  
Target: TikTok LIVE (adapter contract only — chưa kết nối thật)  
Screen: Portrait 9:16 (+ OBS `?obs=1`)

**Phase:** Client/server đã triển khai; **MAP 02 MOBA** (curved lanes, graph navigation, terrain/heroes refresh). Build chưa chạy lại trong pass này — kiểm thử nghiệm thu deferred.

## Current Progress

- [x] Shared types/config + server match/combat/WS/HTTP ingest
- [x] Playable React client (dashboard + OBS, 3D board, instanced units)
- [x] Admin/owner controls, mock live events qua WS, spectator commands
- [x] `npm run build` + `npm start` static `dist/client`
- [ ] Automated / manual QA pass
- [ ] Real TikTok LIVE provider adapter (ngoài repo)

## Limitations

- Trạng thái chỉ trong memory
- 100–500 players: supported by server config; client không benchmark
- Tests deferred — xem `docs/QA_REPORT.md`

## Current Blockers

None for local demo; production TikTok integration là việc adapter bên ngoài.
